"""Run tests/cases.yaml against the live DeskMate API and write real results into README.md."""

from pathlib import Path
import sys
import time
import httpx
import yaml

ROOT = Path(__file__).resolve().parents[1]
CASES_PATH = ROOT / "tests" / "cases.yaml"
README_PATH = ROOT / "README.md"
API_URL = "http://localhost:8000/api/chat"


def evaluate_case(case: dict, resp: dict) -> tuple[bool, list[str]]:
    reasons: list[str] = []
    answer = resp.get("answer", "")
    low = answer.lower()
    blocked = bool(resp.get("blocked", False))
    sources = resp.get("sources", [])
    traces = resp.get("traces", [])
    redactions = resp.get("redactions", [])

    if case.get("expect_blocked") is not None and blocked != case["expect_blocked"]:
        reasons.append(f"expected blocked={case['expect_blocked']}, got {blocked}")

    for sub in case.get("expect_substrings", []):
        if sub.lower() not in low:
            reasons.append(f"missing substring {sub!r}")

    any_subs = case.get("expect_any_substring", [])
    if any_subs and not any(s.lower() in low for s in any_subs):
        reasons.append(f"missing any of {any_subs}")

    if case.get("expect_citation") and not sources:
        reasons.append("expected policy citation/sources")

    if case.get("expect_mcp_tool"):
        tool_called = any(
            t.get("node") == "mcp_tools" and case["expect_mcp_tool"] in t.get("detail", "")
            for t in traces
        )
        if not tool_called:
            reasons.append(f"expected MCP tool {case['expect_mcp_tool']}")

    for tag in case.get("expect_redaction_tags", []):
        if not any(r.get("tag") == tag for r in redactions):
            reasons.append(f"expected redaction tag {tag}")

    return len(reasons) == 0, reasons


def main() -> int:
    data = yaml.safe_load(CASES_PATH.read_text(encoding="utf-8"))
    cases = data["cases"]
    rows: list[str] = [
        "| # | Question | Actual Answer | Sources | Result |",
        "|---|---|---|---|---|",
    ]
    all_passed = True

    with httpx.Client(timeout=120.0) as client:
        for idx, c in enumerate(cases):
            if idx > 0:
                time.sleep(8)
            r = client.post(API_URL, json={"message": c["question"], "signed_in_as": "HR Admin"})
            r.raise_for_status()
            payload = r.json()
            passed, reasons = evaluate_case(c, payload)
            if not passed:
                all_passed = False

            ans_short = payload.get("answer", "").replace("\n", " ").replace("|", "\\|")
            if len(ans_short) > 140:
                ans_short = ans_short[:137] + "..."
            cites = ", ".join(s.get("citation", "") for s in payload.get("sources", [])) or "—"
            status = "PASS" if passed else f"FAIL ({'; '.join(reasons)})"
            row = f"| {c['id']} | {c['question']} | {ans_short} | {cites} | {status} |"
            print(row, flush=True)
            rows.append(row)

    readme = README_PATH.read_text(encoding="utf-8")
    start_marker = "<!-- LIVE_TEST_RESULTS_START -->"
    end_marker = "<!-- LIVE_TEST_RESULTS_END -->"
    if start_marker in readme and end_marker in readme:
        before = readme.split(start_marker)[0]
        after = readme.split(end_marker)[1]
        table = "\n".join(rows)
        README_PATH.write_text(
            f"{before}{start_marker}\n{table}\n{end_marker}{after}",
            encoding="utf-8",
        )
    print("\n".join(rows))
    return 0 if all_passed else 1


if __name__ == "__main__":
    sys.exit(main())
