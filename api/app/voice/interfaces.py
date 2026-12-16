from abc import ABC, abstractmethod
import re

_CITATION_RE = re.compile(r"\s*\[[^\[\]]*§[^\[\]]*\]")
_MARKDOWN_LINK_RE = re.compile(r"\[([^\]]+)\]\([^\)]+\)")
_MARKDOWN_SYNTAX_RE = re.compile(r"[`*_#>~]+")
_BULLET_RE = re.compile(r"^\s*[-*•]\s+", re.MULTILINE)


def clean_text_for_speech(text: str) -> str:
    """Strip citation brackets and markdown formatting for natural spoken output."""
    cleaned = _CITATION_RE.sub("", text)
    cleaned = _MARKDOWN_LINK_RE.sub(r"\1", cleaned)
    cleaned = _BULLET_RE.sub("", cleaned)
    cleaned = _MARKDOWN_SYNTAX_RE.sub("", cleaned)
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    return cleaned


class STTProvider(ABC):
    @abstractmethod
    def transcribe(self, audio_path: str) -> str:
        """Transcribe an audio file path to text."""


class TTSProvider(ABC):
    @abstractmethod
    async def synthesize(self, text: str) -> bytes:
        """Synthesize spoken audio bytes (MP3) from plain text."""
