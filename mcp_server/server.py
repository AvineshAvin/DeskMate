import os
import re
import uuid
from typing import Any, Literal

import psycopg
from psycopg.rows import dict_row
from mcp.server.fastmcp import FastMCP
from starlette.requests import Request
from starlette.responses import JSONResponse

MCP_DATABASE_URL = os.environ.get(
    "MCP_DATABASE_URL",
    "postgresql://mcp_reader:mcp_reader_pw@db:5432/deskmate",
)

_EMP_ID_RE = re.compile(r"^E\d{3,6}$")
_TKT_ID_RE = re.compile(r"^TKT-[A-Z0-9-]{4,20}$")

mcp = FastMCP(
    "DeskMateMCP",
    host="0.0.0.0",
    port=8001,
)


def _validate_employee_id(employee_id: str) -> str:
    emp_id = employee_id.strip().upper()
    if not _EMP_ID_RE.match(emp_id):
        raise ValueError(f"Invalid employee_id format: {employee_id!r}")
    return emp_id


def _get_conn() -> psycopg.Connection[dict[str, Any]]:
    return psycopg.connect(MCP_DATABASE_URL, row_factory=dict_row)


@mcp.custom_route("/health", methods=["GET"])
async def health_check(_request: Request) -> JSONResponse:
    try:
        with _get_conn() as conn:
            with conn.cursor() as cur:
                cur.execute("SELECT 1")
                cur.fetchone()
        return JSONResponse({"status": "ok", "service": "mcp"})
    except Exception as exc:
        return JSONResponse({"status": "error", "detail": str(exc)}, status_code=503)


@mcp.tool()
def get_employee(employee_id: str) -> dict[str, Any]:
    """Fetch profile details for an employee by employee_id (e.g., E102)."""
    emp_id = _validate_employee_id(employee_id)
    with _get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT employee_id, full_name, email, department, role, location, manager_id, joined_date::text
                FROM employees
                WHERE employee_id = %s
                """,
                (emp_id,),
            )
            row = cur.fetchone()
    if not row:
        return {"found": False, "employee_id": emp_id}
    return {"found": True, **dict(row)}


@mcp.tool()
def get_leave_balance(employee_id: str) -> dict[str, Any]:
    """Fetch annual, sick, and WFH leave balances for an employee."""
    emp_id = _validate_employee_id(employee_id)
    with _get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT e.employee_id, e.full_name,
                       lb.annual_total, lb.annual_used, lb.annual_remaining,
                       lb.sick_total, lb.sick_used,
                       (lb.sick_total - lb.sick_used) AS sick_remaining,
                       lb.wfh_weekly_limit
                FROM leave_balances lb
                JOIN employees e ON e.employee_id = lb.employee_id
                WHERE lb.employee_id = %s
                """,
                (emp_id,),
            )
            row = cur.fetchone()
    if not row:
        return {"found": False, "employee_id": emp_id}
    return {"found": True, **dict(row)}


@mcp.tool()
def get_it_assets(employee_id: str) -> dict[str, Any]:
    """Fetch assigned IT hardware assets for an employee."""
    emp_id = _validate_employee_id(employee_id)
    with _get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT asset_id, employee_id, asset_type, model, serial_number, assigned_date::text, status
                FROM it_assets
                WHERE employee_id = %s
                ORDER BY assigned_date DESC
                """,
                (emp_id,),
            )
            rows = cur.fetchall()
    return {"employee_id": emp_id, "assets": [dict(r) for r in rows]}


@mcp.tool()
def create_ticket(
    employee_id: str,
    category: Literal["HR", "IT", "Security", "Facilities", "Other"],
    summary: str,
) -> dict[str, Any]:
    """Create a new HR/IT support ticket for an employee."""
    emp_id = _validate_employee_id(employee_id)
    clean_summary = summary.strip()
    if not clean_summary:
        raise ValueError("Ticket summary cannot be empty")
    if len(clean_summary) > 1000:
        clean_summary = clean_summary[:1000]

    ticket_id = f"TKT-{uuid.uuid4().hex[:8].upper()}"
    with _get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT 1 FROM employees WHERE employee_id = %s",
                (emp_id,),
            )
            if not cur.fetchone():
                return {"created": False, "error": f"Unknown employee_id: {emp_id}"}

            cur.execute(
                """
                INSERT INTO tickets (ticket_id, employee_id, category, summary, status)
                VALUES (%s, %s, %s, %s, 'open')
                RETURNING ticket_id, employee_id, category, summary, status, created_at::text
                """,
                (ticket_id, emp_id, category, clean_summary),
            )
            row = cur.fetchone()
        conn.commit()
    return {"created": True, **dict(row)}


@mcp.tool()
def get_ticket(ticket_id: str) -> dict[str, Any]:
    """Fetch a support ticket by ticket_id (e.g., TKT-1001)."""
    tkt_id = ticket_id.strip().upper()
    if not _TKT_ID_RE.match(tkt_id):
        raise ValueError(f"Invalid ticket_id format: {ticket_id!r}")
    with _get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT ticket_id, employee_id, category, summary, status, created_at::text
                FROM tickets
                WHERE ticket_id = %s
                """,
                (tkt_id,),
            )
            row = cur.fetchone()
    if not row:
        return {"found": False, "ticket_id": tkt_id}
    return {"found": True, **dict(row)}


if __name__ == "__main__":
    mcp.run(transport="streamable-http")
