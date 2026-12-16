from operator import add
from typing import Annotated, Any, Literal, TypedDict


class TraceEvent(TypedDict, total=False):
    node: str
    status: Literal["ok", "blocked", "warning"]
    duration_ms: int
    detail: str
    redactions: list[dict[str, str]]


class AgentState(TypedDict, total=False):
    raw_input: str
    signed_in_as: str
    channel: Literal["text", "voice"]

    redacted_input: str
    redactions: list[dict[str, str]]

    blocked: bool
    block_reason: str
    is_greeting: bool
    is_refusal: bool

    route: Literal["rag", "mcp", "both", "ticket", "greeting"]
    target_employee_id: str | None
    mcp_tool_needed: Literal["get_leave_balance", "get_employee", "get_it_assets", "get_ticket", "create_ticket"] | None
    ticket_category: Literal["HR", "IT", "Security", "Facilities", "Other"] | None
    ticket_id_arg: str | None

    passages: list[dict[str, Any]]
    tool_results: dict[str, Any]
    cards: list[dict[str, Any]]

    draft_answer: str
    final_answer: str
    traces: Annotated[list[TraceEvent], add]
