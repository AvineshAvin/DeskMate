from contextlib import asynccontextmanager
import json
import logging
import os
from pathlib import Path
import tempfile
from typing import Any, Literal

from fastapi import FastAPI, File, UploadFile
from fastapi.concurrency import run_in_threadpool
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, Response, StreamingResponse
import psycopg
from pydantic import BaseModel, Field

from app.agent.graph import agent_graph
from app.config import settings
from app.guardrails.pii import redact_pii
from app.rag.chunker import load_all_policy_chunks
from app.rag.ingest import ingest_policies
from app.voice.providers import stt_provider, tts_provider

logger = logging.getLogger("deskmate.api")


def _ensure_db_initialized() -> None:
    """Idempotently initialize schema and fictional seed data on fresh Postgres (e.g., Render)."""
    db_dir = Path("/app/db")
    if not db_dir.exists():
        db_dir = Path(__file__).resolve().parents[2] / "db"
    init_sql = db_dir / "init.sql"
    seed_sql = db_dir / "seed.sql"
    if not init_sql.exists() or not seed_sql.exists():
        return
    with psycopg.connect(settings.database_url) as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT to_regclass('public.employees')")
            exists = cur.fetchone()[0] is not None
            if not exists:
                cur.execute(init_sql.read_text(encoding="utf-8"))
                cur.execute(seed_sql.read_text(encoding="utf-8"))
        conn.commit()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    try:
        _ensure_db_initialized()
    except Exception as exc:
        logger.warning("Startup DB initialization skipped/failed: %s", exc)
    if settings.gemini_api_key and settings.gemini_api_key != "your_gemini_api_key_here":
        try:
            inserted = ingest_policies(force=False)
            if inserted:
                logger.info("Seeded %d policy chunks into pgvector.", inserted)
        except Exception as exc:
            logger.warning("Startup policy ingestion skipped/failed: %s", exc)
    yield


app = FastAPI(title="WorkPilot API", version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=4000)
    signed_in_as: str = Field(default="HR Admin")
    channel: Literal["text", "voice"] = "text"


@app.get("/health")
async def health() -> dict[str, Any]:
    db_ok = False
    chunk_count = 0
    try:
        with psycopg.connect(settings.database_url) as conn:
            with conn.cursor() as cur:
                cur.execute("SELECT COUNT(*) FROM policy_chunks")
                chunk_count = cur.fetchone()[0]
                db_ok = True
    except Exception:
        db_ok = False
    return {"status": "ok" if db_ok else "degraded", "db": db_ok, "policy_chunks": chunk_count}


@app.get("/api/policies")
async def list_policies() -> dict[str, Any]:
    policies_dir = Path("/app/data/policies")
    if not policies_dir.exists():
        policies_dir = Path(__file__).resolve().parents[2] / "data" / "policies"
    chunks = load_all_policy_chunks(policies_dir)
    grouped: dict[str, list[dict[str, str]]] = {}
    for c in chunks:
        grouped.setdefault(c.document, []).append({"section": c.section, "content": c.content})
    return {
        "documents": [
            {"document": doc, "sections": secs}
            for doc, secs in grouped.items()
        ]
    }


@app.get("/api/employees")
async def list_employees() -> dict[str, Any]:
    try:
        with psycopg.connect(settings.database_url) as conn:
            with conn.cursor() as cur:
                cur.execute(
                    "SELECT employee_id, full_name, role, department FROM employees ORDER BY employee_id"
                )
                rows = cur.fetchall()
        return {
            "employees": [
                {"employee_id": r[0], "full_name": r[1], "role": r[2], "department": r[3]}
                for r in rows
            ]
        }
    except Exception as exc:
        return {"employees": [], "error": str(exc)}


def _build_initial_state(req: ChatRequest) -> dict[str, Any]:
    return {
        "raw_input": req.message,
        "signed_in_as": req.signed_in_as,
        "channel": req.channel,
        "traces": [],
    }


@app.post("/api/chat")
async def chat_sync(req: ChatRequest) -> dict[str, Any]:
    result = await agent_graph.ainvoke(_build_initial_state(req))
    return {
        "answer": result.get("final_answer", ""),
        "redacted_input": result.get("redacted_input", req.message),
        "redactions": result.get("redactions", []),
        "blocked": bool(result.get("blocked", False)),
        "sources": result.get("passages", []),
        "cards": result.get("cards", []),
        "traces": result.get("traces", []),
    }


@app.post("/api/chat/stream")
async def chat_stream(req: ChatRequest) -> StreamingResponse:
    async def event_generator():
        accumulated: dict[str, Any] = {
            "redacted_input": req.message,
            "redactions": [],
            "blocked": False,
            "passages": [],
            "cards": [],
            "final_answer": "",
            "traces": [],
        }
        try:
            async for update in agent_graph.astream(_build_initial_state(req), stream_mode="updates"):
                for _node_name, node_payload in update.items():
                    if not isinstance(node_payload, dict):
                        continue
                    for key in ("redacted_input", "redactions", "blocked", "passages", "cards", "final_answer"):
                        if key in node_payload:
                            accumulated[key] = node_payload[key]
                    for trace in node_payload.get("traces", []):
                        accumulated["traces"].append(trace)
                        yield f"event: trace\ndata: {json.dumps(trace)}\n\n"

            final_payload = {
                "answer": accumulated["final_answer"],
                "redacted_input": accumulated["redacted_input"],
                "redactions": accumulated["redactions"],
                "blocked": accumulated["blocked"],
                "sources": accumulated["passages"],
                "cards": accumulated["cards"],
                "traces": accumulated["traces"],
            }
            yield f"event: final\ndata: {json.dumps(final_payload)}\n\n"
        except Exception as exc:
            yield f"event: error\ndata: {json.dumps({'error': str(exc)})}\n\n"

    return StreamingResponse(event_generator(), media_type="text/event-stream")


class SpeakRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=4000)


@app.post("/api/voice/transcribe")
async def voice_transcribe(audio: UploadFile = File(...)) -> JSONResponse:
    raw_bytes = await audio.read()
    if not raw_bytes or len(raw_bytes) < 200:
        return JSONResponse({"error": "Empty audio received."}, status_code=400)

    suffix = Path(audio.filename or "voice.webm").suffix or ".webm"
    tmp_path = ""
    try:
        with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
            tmp.write(raw_bytes)
            tmp_path = tmp.name

        raw_transcript = await run_in_threadpool(stt_provider.transcribe, tmp_path)
        if not raw_transcript.strip():
            return JSONResponse({"error": "No speech detected in audio."}, status_code=400)

        redacted = redact_pii(raw_transcript)
        return JSONResponse(
            {
                "transcript": redacted.redacted_text,
                "redactions": [{"entity": r.entity_type, "tag": r.tag} for r in redacted.redactions],
            }
        )
    except Exception as exc:
        return JSONResponse({"error": f"Transcription failed: {exc}"}, status_code=500)
    finally:
        if tmp_path and os.path.exists(tmp_path):
            os.remove(tmp_path)


@app.post("/api/voice/speak")
async def voice_speak(req: SpeakRequest) -> Response:
    try:
        audio_bytes = await tts_provider.synthesize(req.text)
        if not audio_bytes:
            return JSONResponse({"error": "Empty TTS audio"}, status_code=503)
        return Response(content=audio_bytes, media_type="audio/mpeg")
    except Exception as exc:
        return JSONResponse({"error": f"TTS unavailable: {exc}"}, status_code=503)
