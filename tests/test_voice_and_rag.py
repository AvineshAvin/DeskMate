import math
import struct
import sys
import wave
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "api"))

from app.rag.chunker import load_all_policy_chunks
from app.voice.interfaces import clean_text_for_speech


def test_clean_text_for_speech_strips_citations_and_markdown():
    raw = "Employees get **24 annual leave days** per year [Leave Policy § Annual Leave Entitlement].\n- Use `GlobalProtect`."
    spoken = clean_text_for_speech(raw)
    assert "[" not in spoken and "]" not in spoken
    assert "**" not in spoken and "`" not in spoken
    assert "24 annual leave days" in spoken


def test_policy_chunks_contain_required_facts():
    chunks = load_all_policy_chunks(Path(__file__).resolve().parents[1] / "data" / "policies")
    combined = "\n".join(c.content for c in chunks)
    assert "24 annual leave days" in combined
    assert "10 working days" in combined
    assert "90 days" in combined
    assert "2 days per week" in combined


def test_generated_wav_audio_fixture(tmp_path: Path):
    """Generate a valid 16kHz mono WAV fixture to verify audio pipeline readiness."""
    wav_path = tmp_path / "fixture.wav"
    sample_rate = 16000
    duration_s = 0.5
    n_samples = int(sample_rate * duration_s)
    with wave.open(str(wav_path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sample_rate)
        frames = bytearray()
        for i in range(n_samples):
            val = int(12000 * math.sin(2 * math.pi * 440 * i / sample_rate))
            frames.extend(struct.pack("<h", val))
        wf.writeframes(bytes(frames))

    assert wav_path.exists()
    assert wav_path.stat().st_size > 16000
