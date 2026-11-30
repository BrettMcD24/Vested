"""Donor detail: the record, gift intention, timeline, open tasks and life events."""

import datetime
from datetime import date

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..db import get_db
from ..deps import current_user, parish_access
from ..models import (
    Letter,
    Donor, Fund, GiftIntention, GiftStage, GiftType, Interaction, InteractionKind, LifeEvent, LifeEventKind, Role,
    Task, TaskStatus, User,
)
from ..reminders import generate_tasks

router = APIRouter(prefix="/api", tags=["donors"])

STAGE_ORDER = [s.value for s in GiftStage]


def _can_edit(user: User) -> None:
    """Pastors can log contacts and notes; gift details and contact info are edited by staff or Vested."""
    if user.role == Role.pastor:
        raise HTTPException(403, "Ask the parish office to change donor details")


def _donor(donor_id: int, user: User, db: Session) -> Donor:
    donor = db.get(Donor, donor_id)
    if not donor:
        raise HTTPException(404, "Donor not found")
    parish_access(donor.parish_id, user, db)
    return donor


def _intention_out(i: GiftIntention, user: User) -> dict:
    out = {
        "id": i.id, "type": i.type.value, "percent": float(i.percent) if i.percent else None,
        "fund_id": i.fund_id, "fund": i.fund.name if i.fund else None, "stage": i.stage.value,
        "documented_on": i.documented_on and i.documented_on.isoformat(), "source": i.source,
    }
    if user.role == Role.vested_admin:  # dollar figures stay out of the parish's view
        out["est_amount"] = float(i.est_amount) if i.est_amount else None
        out["received_amount"] = float(i.received_amount) if i.received_amount else None
        out["received_on"] = i.received_on and i.received_on.isoformat()
    return out


@router.get("/donors/{donor_id}")
def donor_detail(donor_id: int, user: User = Depends(current_user), db: Session = Depends(get_db)):
    d = _donor(donor_id, user, db)
    users = {u.id: u.name for u in db.scalars(select(User)).all()}
    interactions = db.scalars(
        select(Interaction).where(Interaction.donor_id == d.id).order_by(Interaction.date.desc(), Interaction.id.desc())
    ).all()
    tasks = db.scalars(
        select(Task).where(Task.donor_id == d.id, Task.status.in_([TaskStatus.open, TaskStatus.snoozed]))
        .order_by(Task.due_on)
    ).all()
    events = db.scalars(select(LifeEvent).where(LifeEvent.donor_id == d.id).order_by(LifeEvent.date.desc())).all()
    letters = db.scalars(select(Letter).where(Letter.donor_id == d.id).order_by(Letter.id.desc())).all()
    return {
        "id": d.id, "parish_id": d.parish_id, "household_name": d.household_name, "first_names": d.first_names,
        "address": d.address, "phone": d.phone, "email": d.email,
        "birthday": d.birthday and d.birthday.isoformat(), "anniversary": d.anniversary and d.anniversary.isoformat(),
        "preferred_contact": d.preferred_contact, "anonymous": d.anonymous, "attorney": d.attorney, "notes": d.notes,
        "can_edit": user.role != Role.pastor,
        "show_amounts": user.role == Role.vested_admin,
        "intentions": [_intention_out(i, user) for i in d.intentions],
        "timeline": [
            {"id": x.id, "date": x.date.isoformat(), "kind": x.kind.value, "note": x.note, "by": users.get(x.user_id)}
            for x in interactions
        ],
        "open_tasks": [
            {"id": t.id, "reason": t.reason, "due_on": (t.snoozed_until or t.due_on).isoformat(),
             "overdue": (t.snoozed_until or t.due_on) < date.today()}
            for t in tasks
        ],
        "life_events": [{"id": e.id, "kind": e.kind.value, "date": e.date.isoformat(), "note": e.note} for e in events],
        "letters": [
            {"id": l.id, "kind": l.kind, "subject": l.subject, "status": l.status.value, "delivery": l.delivery.value,
             "task_id": l.task_id, "sent_on": l.sent_on and l.sent_on.isoformat(),
             "drafted_on": l.drafted_on and l.drafted_on.isoformat()}
            for l in letters
        ],
    }


class DonorPatch(BaseModel):
    household_name: str | None = None
    first_names: str | None = None
    address: str | None = None
    phone: str | None = None
    email: str | None = None
    birthday: date | None = None
    anniversary: date | None = None
    preferred_contact: str | None = None
    anonymous: bool | None = None
    attorney: str | None = None
    notes: str | None = None


@router.patch("/donors/{donor_id}")
def update_donor(donor_id: int, body: DonorPatch, user: User = Depends(current_user), db: Session = Depends(get_db)):
    d = _donor(donor_id, user, db)
    _can_edit(user)
    for field, val in body.model_dump(exclude_unset=True).items():
        setattr(d, field, val)
    db.commit()
    generate_tasks(db, parish_id=d.parish_id)  # a new birthday may create a reminder
    return {"ok": True}


class IntentionPatch(BaseModel):
    type: GiftType | None = None
    percent: float | None = None
    fund_id: int | None = None
    stage: GiftStage | None = None
    # Vested team only
    est_amount: float | None = None
    received_amount: float | None = None
    received_on: datetime.date | None = None


VESTED_ONLY_FIELDS = {"est_amount", "received_amount", "received_on"}


@router.patch("/intentions/{intention_id}")
def update_intention(intention_id: int, body: IntentionPatch, user: User = Depends(current_user),
                     db: Session = Depends(get_db)):
    i = db.get(GiftIntention, intention_id)
    if not i:
        raise HTTPException(404, "Gift not found")
    parish_access(i.parish_id, user, db)
    _can_edit(user)
    data = body.model_dump(exclude_unset=True)
    if VESTED_ONLY_FIELDS & data.keys() and user.role != Role.vested_admin:
        raise HTTPException(403, "Gift amounts are tracked by the Vested team")
    if "fund_id" in data and data["fund_id"] is not None:
        fund = db.get(Fund, data["fund_id"])
        if not fund or fund.parish_id != i.parish_id:
            raise HTTPException(400, "Fund not found")
    for field, val in data.items():
        setattr(i, field, val)
    # Telling the parish stamps the date, which triggers the thank-you letter
    if i.stage in (GiftStage.told_parish, GiftStage.received) and not i.documented_on:
        i.documented_on = date.today()
    if data.get("received_amount") and i.stage != GiftStage.received:
        i.stage = GiftStage.received
        i.received_on = i.received_on or date.today()
    db.commit()
    generate_tasks(db, parish_id=i.parish_id)
    return {"ok": True}


class InteractionIn(BaseModel):
    kind: InteractionKind
    note: str
    date: datetime.date | None = None


@router.post("/donors/{donor_id}/interactions")
def log_interaction(donor_id: int, body: InteractionIn, user: User = Depends(current_user),
                    db: Session = Depends(get_db)):
    d = _donor(donor_id, user, db)
    db.add(Interaction(parish_id=d.parish_id, donor_id=d.id, kind=body.kind, note=body.note,
                       date=body.date or date.today(), user_id=user.id))
    db.commit()
    return {"ok": True}


class LifeEventIn(BaseModel):
    kind: LifeEventKind
    date: datetime.date
    note: str = ""


@router.post("/donors/{donor_id}/life-events")
def add_life_event(donor_id: int, body: LifeEventIn, user: User = Depends(current_user),
                   db: Session = Depends(get_db)):
    d = _donor(donor_id, user, db)
    db.add(LifeEvent(parish_id=d.parish_id, donor_id=d.id, kind=body.kind, date=body.date, note=body.note))
    db.commit()
    generate_tasks(db, parish_id=d.parish_id)  # creates the 2-week follow-up
    return {"ok": True}


@router.get("/parishes/{parish_id}/funds")
def list_funds(parish_id: int, user: User = Depends(current_user), db: Session = Depends(get_db)):
    parish_access(parish_id, user, db)
    funds = db.scalars(select(Fund).where(Fund.parish_id == parish_id).order_by(Fund.name)).all()
    return [{"id": f.id, "name": f.name, "preferred_use_text": f.preferred_use_text} for f in funds]
