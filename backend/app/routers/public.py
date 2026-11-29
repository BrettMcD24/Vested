"""The parish's public legacy page: no login. Parishioners read the bequest language and send requests,
which land in the parish office's This Week list."""

from datetime import date

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..db import get_db
from ..models import Donor, Fund, GiftIntention, GiftStage, LegacyResponse, Parish, Task

router = APIRouter(prefix="/api/public", tags=["public"])

STAGE_ORDER = [s.value for s in GiftStage]


def _parish(slug: str, db: Session) -> Parish:
    p = db.scalar(select(Parish).where(Parish.slug == slug))
    if not p:
        raise HTTPException(404, "Parish not found")
    return p


def _beneficiary(p: Parish) -> str:
    return f"the {p.legal_beneficiary}, to be used for the benefit of {p.name} Parish, {p.address}, {p.town}, Massachusetts"


@router.get("/parishes/{slug}/legacy")
def legacy_page(slug: str, db: Session = Depends(get_db)):
    p = _parish(slug, db)
    funds = db.scalars(select(Fund).where(Fund.parish_id == p.id).order_by(Fund.id)).all()
    who = _beneficiary(p)
    return {
        "parish": {"name": p.name, "town": p.town, "diocese": p.diocese, "pastor_name": p.pastor_name},
        "bequest_language": [
            {"key": "residue", "label": "A share of what remains of your estate",
             "text": f"I give ____% of the residue of my estate to {who}."},
            {"key": "specific", "label": "A specific amount",
             "text": f"I give the sum of $______ to {who}."},
            {"key": "contingent", "label": "As a backup, if your first beneficiaries are not living",
             "text": f"If none of the beneficiaries named above survive me, I give the residue of my estate to {who}."},
        ],
        "flexibility_clause": (
            "If the purpose I name for this gift can no longer be carried out, the gift may be used for the "
            f"general needs of {p.name} Parish."
        ),
        "beneficiary_designation": {
            "name": f"{p.legal_beneficiary}, for the benefit of {p.name} Parish, {p.town}",
            "tax_id": p.tax_id,
            "address": p.address,
        },
        "funds": [{"id": f.id, "name": f.name} for f in funds],
    }


class ResponseIn(BaseModel):
    name: str = Field(min_length=2, max_length=160)
    email: str = Field(default="", max_length=160)
    phone: str = Field(default="", max_length=40)
    wants_attorney: bool = False
    backup_beneficiary: bool = False
    already_included: bool = False
    fund_id: int | None = None
    note: str = Field(default="", max_length=2000)


@router.post("/parishes/{slug}/responses")
def submit_response(slug: str, body: ResponseIn, db: Session = Depends(get_db)):
    p = _parish(slug, db)
    if not (body.email.strip() or body.phone.strip()):
        raise HTTPException(400, "Leave an email or phone number so the parish can reach you")
    fund = db.get(Fund, body.fund_id) if body.fund_id else None
    if fund and fund.parish_id != p.id:
        raise HTTPException(400, "Fund not found")

    # Match an existing household by email, then by name; otherwise start a new record
    donor = None
    if body.email.strip():
        donor = db.scalar(select(Donor).where(Donor.parish_id == p.id, func.lower(Donor.email) == body.email.strip().lower()))
    if not donor:
        donor = db.scalar(select(Donor).where(Donor.parish_id == p.id, func.lower(Donor.household_name) == body.name.strip().lower()))
    if not donor:
        donor = Donor(parish_id=p.id, household_name=body.name.strip(), first_names=body.name.strip().split(" ")[0],
                      email=body.email.strip(), phone=body.phone.strip(),
                      preferred_contact="email" if body.email.strip() else "phone")
        db.add(donor)
        db.flush()

    # Move their gift forward, never backward
    target = GiftStage.told_parish if body.already_included else GiftStage.took_language
    intention = db.scalar(select(GiftIntention).where(GiftIntention.donor_id == donor.id))
    if not intention:
        intention = GiftIntention(parish_id=p.id, donor_id=donor.id, stage=target, source="legacy_page")
        db.add(intention)
    elif STAGE_ORDER.index(intention.stage.value) < STAGE_ORDER.index(target.value):
        intention.stage = target
    if target == GiftStage.told_parish and not intention.documented_on:
        intention.documented_on = date.today()
    if fund:
        intention.fund_id = fund.id

    db.add(LegacyResponse(parish_id=p.id, donor_id=donor.id, name=body.name.strip(), email=body.email.strip(),
                          phone=body.phone.strip(), wants_attorney=body.wants_attorney,
                          backup_beneficiary=body.backup_beneficiary, already_included=body.already_included,
                          fund_id=fund.id if fund else None, note=body.note.strip()))

    asks = []
    if body.wants_attorney:
        asks.append("wants to meet an attorney")
    if body.backup_beneficiary:
        asks.append("naming the parish as a backup beneficiary")
    if body.already_included:
        asks.append("says the parish is in their plan")
    if fund:
        asks.append(f"gift for the {fund.name.lower()}")
    reason = "Legacy page: " + ("; ".join(asks) if asks else "sent a note") + (f'. "{body.note.strip()[:120]}"' if body.note.strip() else "")
    exists = db.scalar(select(Task.id).where(Task.donor_id == donor.id, Task.rule == "legacy_page", Task.due_on == date.today()))
    if not exists:
        db.add(Task(parish_id=p.id, donor_id=donor.id, rule="legacy_page", reason=reason, due_on=date.today()))
    db.commit()

    from ..reminders import generate_tasks  # the thank-you letter, if they told us the gift is in their plan
    generate_tasks(db, parish_id=p.id)
    return {"ok": True}
