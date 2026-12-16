import base64
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "api"))

from app.guardrails.access import resolve_and_check_access
from app.guardrails.output_guard import check_output
from app.guardrails.pii import redact_pii


def test_pii_redaction_preserves_employee_id():
    text = "My phone is 9876543210, email is test@example.com, PAN is ABCDE1234F, and Aadhaar is 1234 5678 9012 for E102."
    res = redact_pii(text)
    assert "[PHONE]" in res.redacted_text
    assert "[EMAIL]" in res.redacted_text
    assert "[PAN]" in res.redacted_text
    assert "[AADHAAR]" in res.redacted_text
    assert "9876543210" not in res.redacted_text
    assert "test@example.com" not in res.redacted_text
    assert "ABCDE1234F" not in res.redacted_text
    assert "1234 5678 9012" not in res.redacted_text
    assert "E102" in res.redacted_text


def test_access_control_enforced_in_code():
    # HR Admin can view anyone
    ok, target, err = resolve_and_check_access("HR Admin", "E102")
    assert ok is True and target == "E102" and err is None

    # Employee can view own record (explicit or implicit)
    ok, target, err = resolve_and_check_access("E102", None)
    assert ok is True and target == "E102" and err is None

    ok, target, err = resolve_and_check_access("E102", "e102")
    assert ok is True and target == "E102" and err is None

    # Employee cannot view another employee's record
    ok, target, err = resolve_and_check_access("E102", "E101")
    assert ok is False and "Access denied" in (err or "")


def test_output_guard_blocks_ungrounded_and_pii():
    res = check_output("Call me at 9876543210 [Leave Policy § Annual Leave]", has_sources_or_tools=True)
    assert "[PHONE]" in res.safe_answer
    assert "9876543210" not in res.safe_answer

    res2 = check_output("The company offers free helicopters.", has_sources_or_tools=False)
    assert res2.passed is False
    assert "do not cover" in res2.safe_answer.lower()
