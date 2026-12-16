import io
import edge_tts
from faster_whisper import WhisperModel

from app.config import settings
from app.voice.interfaces import STTProvider, TTSProvider, clean_text_for_speech


class FasterWhisperSTT(STTProvider):
    def __init__(self, model_size: str | None = None) -> None:
        self._model_size = model_size or settings.whisper_model
        self._model: WhisperModel | None = None

    def _get_model(self) -> WhisperModel:
        if self._model is None:
            self._model = WhisperModel(self._model_size, device="cpu", compute_type="int8")
        return self._model

    def transcribe(self, audio_path: str) -> str:
        model = self._get_model()
        segments, _info = model.transcribe(audio_path, beam_size=1, vad_filter=True)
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
