import io
import av
import edge_tts
from faster_whisper import WhisperModel
import numpy as np

from app.config import settings
from app.voice.interfaces import STTProvider, TTSProvider, clean_text_for_speech


def _decode_audio_to_16k_mono(audio_path: str) -> np.ndarray:
    """Decode browser audio (webm/ogg/wav/mp3) to 16kHz mono float32 using PyAV."""
    resampler = av.AudioResampler(format="fltp", layout="mono", rate=16000)
    chunks: list[np.ndarray] = []
    with av.open(audio_path) as container:
        stream = next((s for s in container.streams if s.type == "audio"), None)
        if stream is None:
            return np.zeros(0, dtype=np.float32)
        for frame in container.decode(stream):
            for resampled in resampler.resample(frame):
                chunks.append(resampled.to_ndarray().reshape(-1))
        for resampled in resampler.resample(None):
            chunks.append(resampled.to_ndarray().reshape(-1))
    if not chunks:
        return np.zeros(0, dtype=np.float32)
    return np.concatenate(chunks).astype(np.float32, copy=False)


class FasterWhisperSTT(STTProvider):
    def __init__(self, model_size: str | None = None) -> None:
        self._model_size = model_size or settings.whisper_model
        self._model: WhisperModel | None = None

    def _get_model(self) -> WhisperModel:
        if self._model is None:
            self._model = WhisperModel(
                self._model_size,
                device="cpu",
                compute_type="int8",
                cpu_threads=2,
            )
        return self._model

    def transcribe(self, audio_path: str) -> str:
        audio = _decode_audio_to_16k_mono(audio_path)
        if audio.size == 0:
            return ""
        model = self._get_model()
        segments, _info = model.transcribe(audio, beam_size=1, vad_filter=True)
        return " ".join(seg.text.strip() for seg in segments if seg.text.strip()).strip()


class EdgeTTSSynthesizer(TTSProvider):
    def __init__(self, voice: str | None = None) -> None:
        self._voice = voice or settings.edge_tts_voice

    async def synthesize(self, text: str) -> bytes:
        spoken_text = clean_text_for_speech(text)
        if not spoken_text:
            return b""
        communicate = edge_tts.Communicate(spoken_text, self._voice)
        buf = io.BytesIO()
        async for chunk in communicate.stream():
            if chunk["type"] == "audio":
                buf.write(chunk["data"])
        return buf.getvalue()


stt_provider: STTProvider = FasterWhisperSTT()
tts_provider: TTSProvider = EdgeTTSSynthesizer()
