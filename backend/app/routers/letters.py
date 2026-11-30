"""Donor care letters: create (one household or many), pastor approves, office sends by mail or email.

Automatic letters come from reminders (birthdays, anniversaries, thank-yous). Anything else is written here
from a template and sent to the households picked in the donor database.

DEMO: "Send by email" records the letter as sent but does not send a real email yet.
"""

from datetime import date

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from ..db import get_db
from ..deps import current_user, parish_access
from ..letters import TEMPLATES, default_delivery, merge
from ..models import (
    Delivery, Donor, Interaction, InteractionKind, Letter, LetterBatch, LetterStatus, Parish, Role, TaskStatus, User,
)

router = APIRouter(prefix="/api", tags=["letters"])

EMAIL_IS_SIMULATED = True  # flip when a real email provider is connected


def _label(kind: str) -> str:
    return TEMPLATES.get(kind, {}).get("label", "Letter")


def _out(l: Letter, parish: Parish) -> dict:
    d = l.donor
    return {
        "id": l.id, "kind": l.kind, "kind_label": _label(l.kind), "status": l.status.value,
        "subject": l.subject, "body": l.body, "delivery": l.delivery.value,
        "drafted_on": l.drafted_on.isoformat(),
        "approved_on": l.approved_on and l.approved_on.isoformat(),
        "sent_on": l.sent_on and l.sent_on.isoformat(),
        "due_on": l.task.due_on.isoformat() if l.task else None,
        "automatic": l.task_id is not None,
        "batch_id": l.batch_id, "batch_title": l.batch.title if l.batch else None,
        "donor_id": d.id, "household": d.household_name, "address": d.address, "email": d.email,
        "anonymous": d.anonymous, "parish_name": parish.name, "parish_town": parish.town,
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


def _can_send(user: User) -> None:
    if user.role not in (Role.business_manager, Role.vested_admin):
        raise HTTPException(403, "The parish office sends letters")


@router.get("/letter-templates")
def list_templates(_: User = Depends(current_user)):
    return [{"key": k, "label": t["label"], "subject": t["subject"], "body": t["body"]} for k, t in TEMPLATES.items()]


@router.get("/parishes/{parish_id}/letters")
def list_letters(parish_id: int, status: LetterStatus | None = None, user: User = Depends(current_user),
                 db: Session = Depends(get_db)):
    parish_access(parish_id, user, db)
    parish = db.get(Parish, parish_id)
    q = (select(Letter).options(selectinload(Letter.donor), selectinload(Letter.task), selectinload(Letter.batch))
         .where(Letter.parish_id == parish_id))
    if status:
        q = q.where(Letter.status == status)
    letters = db.scalars(q).all()
    letters.sort(key=lambda l: (l.task.due_on if l.task else l.drafted_on, l.id))
    return [_out(l, parish) for l in letters]


@router.get("/letters/{letter_id}")
def get_letter(letter_id: int, user: User = Depends(current_user), db: Session = Depends(get_db)):
    l = _letter(letter_id, user, db)
    return _out(l, db.get(Parish, l.parish_id))


class NewLetters(BaseModel):
    donor_ids: list[int] = Field(min_length=1, max_length=2000)
    template_key: str
    subject: str = Field(default="", max_length=200)
    body: str = Field(min_length=1, max_length=20000)
    title: str = Field(default="", max_length=160)
    delivery: str = "auto"  # auto (each household's preference), mail, or email


@router.post("/parishes/{parish_id}/letters")
def create_letters(parish_id: int, body: NewLetters, user: User = Depends(current_user), db: Session = Depends(get_db)):
    """Write one letter and make a personalized draft for every household picked."""
    parish_access(parish_id, user, db)
    parish = db.get(Parish, parish_id)
    if body.template_key not in TEMPLATES:
        raise HTTPException(400, "Unknown template")
    donors = db.scalars(select(Donor).where(Donor.parish_id == parish_id, Donor.id.in_(body.donor_ids))).all()
    if len(donors) != len(set(body.donor_ids)):
        raise HTTPException(400, "Some households were not found in this parish")

    batch = LetterBatch(parish_id=parish_id, title=body.title.strip() or _label(body.template_key),
                        template_key=body.template_key, created_by=user.id, created_on=date.today())
    db.add(batch)
    db.flush()

    # The pastor signs, so a letter he writes himself is approved as soon as it's made
    signer = user.role == Role.pastor
    no_email = 0
    for d in donors:
        if body.delivery == "email":
            delivery = Delivery.email if d.email else Delivery.mail
            no_email += 0 if d.email else 1
        elif body.delivery == "mail":
            delivery = Delivery.mail
        else:
            delivery = default_delivery(d)
        db.add(Letter(
            parish_id=parish_id, donor_id=d.id, batch_id=batch.id, kind=body.template_key,
            subject=merge(body.subject, d, parish), body=merge(body.body, d, parish), delivery=delivery,
            status=LetterStatus.approved if signer else LetterStatus.draft, drafted_on=date.today(), created_by=user.id,
            approved_by=user.id if signer else None, approved_on=date.today() if signer else None,
        ))
    db.commit()
    return {"ok": True, "batch_id": batch.id, "created": len(donors), "mailed_instead_no_email": no_email,
            "status": "approved" if signer else "draft"}


class LetterEdit(BaseModel):
    body: str | None = None
    subject: str | None = None
    delivery: Delivery | None = None


@router.patch("/letters/{letter_id}")
def edit_letter(letter_id: int, body: LetterEdit, user: User = Depends(current_user), db: Session = Depends(get_db)):
    l = _letter(letter_id, user, db)
    if l.status == LetterStatus.sent:
        raise HTTPException(400, "This letter has already been sent")
    if body.body is not None or body.subject is not None:
        _can_sign(user)  # wording is the pastor's (or Vested's, drafting for him)
        if l.status != LetterStatus.draft:
            raise HTTPException(400, "Only drafts can be reworded")
        if body.body is not None:
            l.body = body.body
        if body.subject is not None:
            l.subject = body.subject
    if body.delivery is not None:
        if body.delivery == Delivery.email and not l.donor.email:
            raise HTTPException(400, "No email address on file for this household")
        l.delivery = body.delivery
    db.commit()
    return {"ok": True}


@router.delete("/letters/{letter_id}")
def discard_letter(letter_id: int, user: User = Depends(current_user), db: Session = Depends(get_db)):
    l = _letter(letter_id, user, db)
    if l.status == LetterStatus.sent:
        raise HTTPException(400, "This letter has already been sent")
    if l.task_id:
        raise HTTPException(400, "Automatic letters can be snoozed or marked done from This week instead")
    db.delete(l)
    db.commit()
    return {"ok": True}


def _approve(l: Letter, user: User) -> None:
    if l.status == LetterStatus.draft:
        l.status = LetterStatus.approved
        l.approved_by = user.id
        l.approved_on = date.today()


@router.post("/letters/{letter_id}/approve")
def approve_letter(letter_id: int, user: User = Depends(current_user), db: Session = Depends(get_db)):
    l = _letter(letter_id, user, db)
    _can_sign(user)
    _approve(l, user)
    db.commit()
    return {"ok": True}


def _send(l: Letter, user: User, db: Session) -> Interaction:
    if l.status != LetterStatus.approved:
        raise HTTPException(400, "The pastor approves a letter before it is sent")
    if l.delivery == Delivery.email and not l.donor.email:
        raise HTTPException(400, f"No email address on file for {l.donor.household_name}")
    l.status = LetterStatus.sent
    l.sent_on = date.today()
    if l.task and l.task.status != TaskStatus.done:
        l.task.status = TaskStatus.done
        l.task.completed_by = user.id
    how = "emailed" if l.delivery == Delivery.email else "mailed"
    kind = InteractionKind.email if l.delivery == Delivery.email else (
        InteractionKind.card if l.kind in ("birthday", "anniversary") else InteractionKind.letter)
    x = Interaction(parish_id=l.parish_id, donor_id=l.donor_id, kind=kind, date=date.today(), user_id=user.id,
                    note=f"{l.subject or _label(l.kind)}: {how}, signed by the pastor")
    db.add(x)
    return x


@router.post("/letters/{letter_id}/send")
def send_letter(letter_id: int, user: User = Depends(current_user), db: Session = Depends(get_db)):
    l = _letter(letter_id, user, db)
    _can_send(user)
    x = _send(l, user, db)
    db.commit()
    return {"ok": True, "interaction_ids": [x.id], "email_simulated": EMAIL_IS_SIMULATED and l.delivery == Delivery.email}


class LetterIds(BaseModel):
    ids: list[int] = Field(min_length=1, max_length=2000)


def _many(parish_id: int, ids: list[int], db: Session) -> list[Letter]:
    letters = db.scalars(select(Letter).where(Letter.parish_id == parish_id, Letter.id.in_(ids))).all()
    if len(letters) != len(set(ids)):
        raise HTTPException(400, "Some letters were not found in this parish")
    return letters


@router.post("/parishes/{parish_id}/letters/approve")
def approve_many(parish_id: int, body: LetterIds, user: User = Depends(current_user), db: Session = Depends(get_db)):
    parish_access(parish_id, user, db)
    _can_sign(user)
    for l in _many(parish_id, body.ids, db):
        _approve(l, user)
    db.commit()
    return {"ok": True}


@router.post("/parishes/{parish_id}/letters/send")
def send_many(parish_id: int, body: LetterIds, user: User = Depends(current_user), db: Session = Depends(get_db)):
    parish_access(parish_id, user, db)
    _can_send(user)
    letters = _many(parish_id, body.ids, db)
    logged = [_send(l, user, db) for l in letters]
    db.commit()
    emailed = sum(1 for l in letters if l.delivery == Delivery.email)
    return {"ok": True, "sent": len(letters), "emailed": emailed, "mailed": len(letters) - emailed,
            "interaction_ids": [x.id for x in logged], "email_simulated": EMAIL_IS_SIMULATED}


class UndoBody(BaseModel):
    ids: list[int] = Field(min_length=1, max_length=2000)
    interaction_ids: list[int] = []


@router.post("/parishes/{parish_id}/letters/unsend")
def unsend_many(parish_id: int, body: UndoBody, user: User = Depends(current_user), db: Session = Depends(get_db)):
    """Undo for Send / Mark mailed, the same day: back to approved, and the timeline entries removed."""
    parish_access(parish_id, user, db)
    _can_send(user)
    for l in _many(parish_id, body.ids, db):
        if l.status == LetterStatus.sent and l.sent_on == date.today():
            l.status = LetterStatus.approved
            l.sent_on = None
            if l.task and l.task.status == TaskStatus.done:
                l.task.status = TaskStatus.open
                l.task.completed_by = None
    for xid in body.interaction_ids:
        x = db.get(Interaction, xid)
        if x and x.parish_id == parish_id and x.date == date.today():
            db.delete(x)
    db.commit()
    return {"ok": True}


@router.post("/parishes/{parish_id}/letters/unapprove")
def unapprove_many(parish_id: int, body: LetterIds, user: User = Depends(current_user), db: Session = Depends(get_db)):
    """Undo for Approve: back to the pastor's drafts, as long as nothing has been sent."""
    parish_access(parish_id, user, db)
    _can_sign(user)
    for l in _many(parish_id, body.ids, db):
        if l.status == LetterStatus.approved:
            l.status = LetterStatus.draft
            l.approved_by = None
            l.approved_on = None
    db.commit()
    return {"ok": True}
