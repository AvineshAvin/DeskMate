from dataclasses import dataclass
import re
from typing import Any

try:
    from presidio_analyzer import AnalyzerEngine, Pattern, PatternRecognizer
    from presidio_analyzer.nlp_engine import NlpEngineProvider
    _PRESIDIO_AVAILABLE = True
except ImportError:
    _PRESIDIO_AVAILABLE = False


@dataclass(frozen=True)
class RedactionItem:
    entity_type: str
    tag: str
    start: int
    end: int


@dataclass(frozen=True)
class RedactionResult:
    redacted_text: str
    redactions: list[RedactionItem]


_PRESERVE_ID_RE = re.compile(r"\b(?:E\d{3,6}|TKT-[A-Z0-9-]+|AST-\d{3,6})\b", re.IGNORECASE)

_INDIAN_PHONE_RE = re.compile(r"(?<!\d)(?:\+91[\-\s]?)?[6-9]\d{9}(?!\d)")
_AADHAAR_RE = re.compile(r"(?<!\d)\d{4}[\s-]?\d{4}[\s-]?\d{4}(?!\d)")
_PAN_RE = re.compile(r"\b[A-Z]{5}\d{4}[A-Z]\b")
_EMAIL_RE = re.compile(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b")

_ENTITY_TAGS = {
    "IN_PHONE": "[PHONE]",
    "PHONE_NUMBER": "[PHONE]",
    "IN_AADHAAR": "[AADHAAR]",
    "IN_PAN": "[PAN]",
    "EMAIL_ADDRESS": "[EMAIL]",
    "PERSON": "[PERSON]",
    "CREDIT_CARD": "[CARD]",
    "IP_ADDRESS": "[IP]",
}

_analyzer: Any = None


def _build_analyzer() -> Any:
    global _analyzer
    if _analyzer is not None:
        return _analyzer
    if not _PRESIDIO_AVAILABLE:
        return None

    try:
        provider = NlpEngineProvider(
            nlp_configuration={
                "nlp_engine_name": "spacy",
                "models": [{"lang_code": "en", "model_name": "en_core_web_sm"}],
            }
        )
        nlp_engine = provider.create_engine()
        engine = AnalyzerEngine(nlp_engine=nlp_engine, supported_languages=["en"])
    except Exception:
        # Fallback if spaCy model is not downloaded in minimal test env
        engine = AnalyzerEngine()

    engine.registry.add_recognizer(
        PatternRecognizer(
            supported_entity="IN_PHONE",
            patterns=[Pattern("in_phone", _INDIAN_PHONE_RE.pattern, 0.85)],
        )
    )
    engine.registry.add_recognizer(
        PatternRecognizer(
            supported_entity="IN_AADHAAR",
            patterns=[Pattern("in_aadhaar", _AADHAAR_RE.pattern, 0.85)],
        )
    )
    engine.registry.add_recognizer(
        PatternRecognizer(
            supported_entity="IN_PAN",
            patterns=[Pattern("in_pan", _PAN_RE.pattern, 0.90)],
        )
    )
    _analyzer = engine
    return _analyzer


def _overlaps_preserved_id(start: int, end: int, preserved_spans: list[tuple[int, int]]) -> bool:
    return any(not (end <= ps or start >= pe) for ps, pe in preserved_spans)


def redact_pii(text: str) -> RedactionResult:
    """Redact PII (Presidio + Indian phone, Aadhaar, PAN) while preserving employee/ticket/asset IDs."""
    if not text:
        return RedactionResult(redacted_text="", redactions=[])

    preserved_spans = [(m.start(), m.end()) for m in _PRESERVE_ID_RE.finditer(text)]
    candidates: list[tuple[int, int, str]] = []

    # Always run deterministic regexes for Indian PII + email
    for regex, entity in (
        (_INDIAN_PHONE_RE, "IN_PHONE"),
        (_AADHAAR_RE, "IN_AADHAAR"),
        (_PAN_RE, "IN_PAN"),
        (_EMAIL_RE, "EMAIL_ADDRESS"),
    ):
        for m in regex.finditer(text):
            if not _overlaps_preserved_id(m.start(), m.end(), preserved_spans):
                candidates.append((m.start(), m.end(), entity))

    analyzer = _build_analyzer()
    if analyzer is not None:
        try:
            results = analyzer.analyze(
                text=text,
                language="en",
                entities=[
                    "IN_PHONE",
                    "IN_AADHAAR",
                    "IN_PAN",
                    "PHONE_NUMBER",
                    "EMAIL_ADDRESS",
                    "PERSON",
                    "CREDIT_CARD",
                ],
                score_threshold=0.6,
            )
            for res in results:
                if not _overlaps_preserved_id(res.start, res.end, preserved_spans):
                    candidates.append((res.start, res.end, res.entity_type))
        except Exception:
            pass

    if not candidates:
        return RedactionResult(redacted_text=text, redactions=[])

    # Sort by start asc, length desc, and deduplicate overlapping spans
    candidates.sort(key=lambda c: (c[0], -(c[1] - c[0])))
    merged: list[tuple[int, int, str]] = []
    for start, end, entity in candidates:
        if not merged or start >= merged[-1][1]:
            merged.append((start, end, entity))

    redactions: list[RedactionItem] = []
    parts: list[str] = []
    cursor = 0
    for start, end, entity in merged:
        tag = _ENTITY_TAGS.get(entity, f"[{entity}]")
        parts.append(text[cursor:start])
        parts.append(tag)
        redactions.append(RedactionItem(entity_type=entity, tag=tag, start=start, end=end))
        cursor = end
    parts.append(text[cursor:])

    return RedactionResult(redacted_text="".join(parts), redactions=redactions)
