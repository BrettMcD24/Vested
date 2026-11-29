"""Who is calling, and which parish they may see.

DEMO ONLY: the user is picked with the role switcher and sent as the X-User-Id header.
Swap this for JWT (same as Ted's Scheduler) before any real data goes in. Every route that
touches parish data goes through parish_access(), so that swap is one file.
"""

from fastapi import Depends, Header, HTTPException
from sqlalchemy.orm import Session

from .db import get_db
from .models import AuditLog, Role, User


def current_user(x_user_id: int | None = Header(default=None), db: Session = Depends(get_db)) -> User:
    if x_user_id is None:
        raise HTTPException(401, "Pick a user in the role switcher")
    user = db.get(User, x_user_id)
    if not user:
        raise HTTPException(401, "Unknown user")
    return user


def require_admin(user: User = Depends(current_user)) -> User:
    if user.role != Role.vested_admin:
        raise HTTPException(403, "Vested team only")
    return user


def parish_access(parish_id: int, user: User, db: Session) -> None:
    """Parish users see only their own parish; a 404 (not 403) so other parishes' existence isn't leaked."""
    if user.role == Role.vested_admin:
        db.add(AuditLog(user_id=user.id, parish_id=parish_id, action="viewed parish"))
        db.commit()
        return
    if user.parish_id != parish_id:
        raise HTTPException(404, "Parish not found")
