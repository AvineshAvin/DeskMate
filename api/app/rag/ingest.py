from pathlib import Path
import psycopg

from app.config import settings
from app.rag.chunker import load_all_policy_chunks
from app.rag.embedder import embed_text


def ingest_policies(policies_dir: Path | None = None, force: bool = False) -> int:
    """Chunk policies, compute embeddings, and upsert into policy_chunks."""
    target_dir = policies_dir or Path("/app/data/policies")
    if not target_dir.exists():
        target_dir = Path(__file__).resolve().parents[3] / "data" / "policies"

    chunks = load_all_policy_chunks(target_dir)
    if not chunks:
        return 0

    with psycopg.connect(settings.database_url) as conn:
        with conn.cursor() as cur:
            if not force:
                cur.execute("SELECT COUNT(*) FROM policy_chunks")
                existing = cur.fetchone()[0]
                if existing >= len(chunks):
                    return 0

            cur.execute("TRUNCATE TABLE policy_chunks RESTART IDENTITY")
            for chunk in chunks:
                text_for_embedding = f"{chunk.document} — {chunk.section}\n{chunk.content}"
                vector = embed_text(text_for_embedding, task_type="RETRIEVAL_DOCUMENT")
                vec_literal = "[" + ",".join(f"{v:.8f}" for v in vector) + "]"
                cur.execute(
                    """
                    INSERT INTO policy_chunks (document, section, content, embedding)
                    VALUES (%s, %s, %s, %s::vector)
                    ON CONFLICT (document, section, content) DO NOTHING
                    """,
                    (chunk.document, chunk.section, chunk.content, vec_literal),
                )
        conn.commit()
    return len(chunks)


if __name__ == "__main__":
    count = ingest_policies(force=True)
    print(f"Ingested {count} policy chunks.")
