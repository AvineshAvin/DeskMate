def resolve_and_check_access(
    signed_in_as: str,
    requested_employee_id: str | None,
) -> tuple[bool, str | None, str | None]:
    """
    Enforce record access control in code before any MCP tool call.
    Returns (allowed, effective_employee_id, denial_message).
    """
    identity = signed_in_as.strip()
    target = requested_employee_id.strip().upper() if requested_employee_id else None

    if identity.lower() == "hr admin":
        return True, target, None

    own_id = identity.upper()
    if target is None:
        return True, own_id, None

    if target != own_id:
        return (
            False,
            target,
            f"Access denied: signed in as {own_id}, you can only view or modify your own records (not {target}).",
        )
    return True, own_id, None
