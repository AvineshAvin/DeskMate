from dataclasses import dataclass
import re
from google import genai
from google.genai import types
from pydantic import BaseModel

from app.config import settings


@dataclass(frozen=True)
class ScopeResult:
    allowed: bool
    is_greeting: bool
    refusal_message: str | None
    reason: str


class _ScopeClassifierOutput(BaseModel):
    in_scope: bool
    is_greeting: bool
    reason: str


_GREETING_RE = re.compile(
    r"^\s*(hi|hello|hey|good\s+(morning|afternoon|evening)|thanks|thank\s+you|bye|goodbye)[!.\s]*$",
    re.I,
)

_HR_IT_KEYWORDS = re.compile(
    r"\b(leave|pto|vacation|holiday|sick|wfh|work\s+from\s+home|remote|password|mfa|2fa|security|phishing|"
    r"vpn|it\s+support|helpdesk|ticket|laptop|monitor|equipment|hardware|keyboard|mouse|headset|"
    r"expense|reimburse|reimbursement|internet|travel|policy|policies|employee|asset|assets|"
    r"balance|E\d{3,6}|TKT-[A-Z0-9-]+|AST-\d{3,6})\b",
    re.I,
)


def check_scope(text: str, use_llm: bool = True) -> ScopeResult:
    """Allow greetings and HR/IT helpdesk topics; politely refuse everything else."""
    if _GREETING_RE.match(text):
        return ScopeResult(allowed=True, is_greeting=True, refusal_message=None, reason="Greeting")

    if _HR_IT_KEYWORDS.search(text):
        return ScopeResult(allowed=True, is_greeting=False, refusal_message=None, reason="HR/IT keyword match")

    if not use_llm:
        return ScopeResult(
            allowed=False,
            is_greeting=False,
            refusal_message=(
                "I can only help with DeskMate HR and IT helpdesk topics such as leave, "
                "work-from-home, passwords, VPN, equipment, expenses, and support tickets."
            ),
            reason="No HR/IT topic detected",
        )

    try:
        client = genai.Client(
            api_key=settings.gemini_api_key,
            http_options=types.HttpOptions(timeout=20_000),
        )
        prompt = (
            "Classify whether the user's message is a greeting OR an HR / IT helpdesk question "
            "(even if it asks about an HR/IT policy we might not have, like pet insurance or dental benefits, "
            "which is still in-scope HR!).\n"
            "Cooking recipes, general trivia, coding homework, weather, and unrelated requests are OUT of scope.\n\n"
            f"Message: {text}"
        )
        response = client.models.generate_content(
            model=settings.gemini_model,
            contents=prompt,
            config=types.GenerateContentConfig(
                temperature=0.0,
                response_mime_type="application/json",
                response_schema=_ScopeClassifierOutput,
                thinking_config=types.ThinkingConfig(thinking_budget=0),
            ),
        )
        parsed = _ScopeClassifierOutput.model_validate_json(response.text)
        if parsed.in_scope or parsed.is_greeting:
            return ScopeResult(
                allowed=True,
                is_greeting=parsed.is_greeting,
                refusal_message=None,
                reason=parsed.reason,
            )
        return ScopeResult(
            allowed=False,
            is_greeting=False,
            refusal_message=(
                "I'm DeskMate, your HR and IT helpdesk assistant, so I can only help with workplace, "
                "policy, and IT support questions. Let me know if you need help with leave, VPN, equipment, or a ticket!"
            ),
            reason=parsed.reason or "Out of HR/IT scope",
        )
    except Exception:
        return ScopeResult(
            allowed=False,
            is_greeting=False,
            refusal_message=(
                "I can only help with HR and IT helpdesk topics. "
                "Please ask about company policies, employee records, or IT support."
            ),
            reason="Scope check fallback refusal",
        )
