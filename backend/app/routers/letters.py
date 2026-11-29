"""Letters: Vested drafts, the pastor approves (or edits), the office prints and mails."""

from datetime import date

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from ..db import get_db
from ..deps import current_user, parish_access
from ..models import Interaction, InteractionKind, Letter, LetterStatus, Parish, Role, TaskStatus, User

router = APIRouter(prefix="/api", tags=["letters"])

KIND_LABELS = {"thank_you": "Thank-you", "birthday": "Birthday card", "anniversary": "Anniversary card"}


def _out(l: Letter, parish: Parish) -> dict:
    d = l.donor
    return {
        "id": l.id, "kind": l.kind, "kind_label": KIND_LABELS.get(l.kind, l.kind), "status": l.status.value,
        "body": l.body, "drafted_on": l.drafted_on.isoformat(),
        "approved_on": l.approved_on and l.approved_on.isoformat(),
        "due_on": l.task.due_on.isoformat() if l.task else None,
        "donor_id": d.id, "household": d.household_name, "address": d.address, "anonymous": d.anonymous,
        "parish_name": parish.name, "parish_town": parish.town,
    }


def _letter(letter_id: int, user: User, db: Session) -> Letter:
    l = db.get(Letter, letter_id)
    if not l:
        raise HTTPException(404, "Letter not found")
    parish_access(l.parish_id, user, db)
    return l


def _can_sign(user: User) -> None:
    if user.role not in (Role.pastor, Role.vested_admin):
        raise HTTPException(403, "Only the pastor approves letters")


@router.get("/parishes/{parish_id}/letters")
def list_letters(parish_id: int, status: LetterStatus | None = None, user: User = Depends(current_user),
                 db: Session = Depends(get_db)):
    parish_access(parish_id, user, db)
    parish = db.get(Parish, parish_id)
    q = select(Letter).options(selectinload(Letter.donor), selectinload(Letter.task)).where(Letter.parish_id == parish_id)
    if status:
        q = q.where(Letter.status == status)
    letters = db.scalars(q).all()
    letters.sort(key=lambda l: (l.task.due_on if l.task else l.drafted_on, l.id))
    return [_out(l, parish) for l in letters]


@router.get("/letters/{letter_id}")
def get_letter(letter_id: int, user: User = Depends(current_user), db: Session = Depends(get_db)):
    l = _letter(letter_id, user, db)
    return _out(l, db.get(Parish, l.parish_id))


class LetterEdit(BaseModel):
    body: str


@router.patch("/letters/{letter_id}")
def edit_letter(letter_id: int, body: LetterEdit, user: User = Depends(current_user), db: Session = Depends(get_db)):
    l = _letter(letter_id, user, db)
    _can_sign(user)
    if l.status != LetterStatus.draft:
        raise HTTPException(400, "Only drafts can be edited")
    l.body = body.body
    db.commit()
    return {"ok": True}


@router.post("/letters/{letter_id}/approve")
def approve_letter(letter_id: int, user: User = Depends(current_user), db: Session = Depends(get_db)):
    l = _letter(letter_id, user, db)
    _can_sign(user)
    l.status = LetterStatus.approved
    l.approved_by = user.id
    l.approved_on = date.today()
    db.commit()
    return {"ok": True}


@router.post("/letters/{letter_id}/mailed")
def mark_mailed(letter_id: int, user: User = Depends(current_user), db: Session = Depends(get_db)):
    l = _letter(letter_id, user, db)
    if l.status != LetterStatus.approved:
        raise HTTPException(400, "The pastor approves a letter before it is mailed")
    l.status = LetterStatus.mailed
    if l.task and l.task.status != TaskStatus.done:
        l.task.status = TaskStatus.done
        l.task.completed_by = user.id
    kind = InteractionKind.letter if l.kind == "thank_you" else InteractionKind.card
    db.add(Interaction(parish_id=l.parish_id, donor_id=l.donor_id, kind=kind, date=date.today(), user_id=user.id,
                       note=f"{KIND_LABELS.get(l.kind, 'Letter')} mailed, signed by the pastor"))
    db.commit()
    return {"ok": True}
