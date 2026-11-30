from collections import Counter
from datetime import date

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..db import get_db
from ..deps import current_user, require_admin
from ..models import (
    Campaign, GiftIntention, GiftStage, Invoice, Parish, PipelineStage, Role, Subscription, SubscriptionStatus, Task, TaskStatus, User,
)
from ..reminders import generate_tasks

router = APIRouter(prefix="/api", tags=["admin"])

PIPELINE_ORDER = [s.value for s in PipelineStage]
SIGNED_OR_LATER = {
    PipelineStage.signed, PipelineStage.campaign_scheduled, PipelineStage.campaign_done, PipelineStage.subscribing,
}


@router.get("/users")
def list_users(db: Session = Depends(get_db)):
    """DEMO ONLY: feeds the role switcher. Remove when real login lands."""
    users = db.scalars(select(User).order_by(User.role, User.name)).all()
    parishes = {p.id: p.name for p in db.scalars(select(Parish)).all()}
    return [
        {"id": u.id, "name": u.name, "role": u.role.value, "parish_id": u.parish_id,
         "parish_name": parishes.get(u.parish_id)}
        for u in users
    ]


@router.get("/workspaces")
def workspaces(user: User = Depends(current_user), db: Session = Depends(get_db)):
    """Parishes this user can open: their own, or (for Vested) every parish that has finished a campaign."""
    if user.role == Role.vested_admin:
        q = select(Parish).where(Parish.pipeline_stage.in_([PipelineStage.campaign_done, PipelineStage.subscribing]))
    else:
        q = select(Parish).where(Parish.id == user.parish_id)
    return [{"id": p.id, "name": p.name, "town": p.town, "slug": p.slug} for p in db.scalars(q.order_by(Parish.name)).all()]


@router.get("/me")
def me(user: User = Depends(current_user)):
    return {"id": user.id, "name": user.name, "role": user.role.value, "parish_id": user.parish_id}


@router.get("/admin/dashboard")
def admin_dashboard(_: User = Depends(require_admin), db: Session = Depends(get_db)):
    today = date.today()
    parishes = db.scalars(select(Parish).order_by(Parish.size_rank.is_(None), Parish.size_rank)).all()
    invoices = db.scalars(select(Invoice)).all()
    subs = {s.parish_id: s for s in db.scalars(select(Subscription)).all()}
    overdue = Counter(
        t.parish_id for t in db.scalars(
            select(Task).where(Task.status == TaskStatus.open, Task.due_on < today)
        ).all()
    )
    campaigns = {c.parish_id: c for c in db.scalars(select(Campaign).order_by(Campaign.first_weekend)).all()}

    # Dollars live here only: the parish view never shows them
    gifts: dict[int, dict] = {}
    for i in db.scalars(select(GiftIntention)).all():
        g = gifts.setdefault(i.parish_id, {"members": 0, "estimated": 0.0, "received": 0.0, "received_count": 0})
        if i.stage in (GiftStage.told_parish, GiftStage.received):
            g["members"] += 1
            g["estimated"] += float(i.est_amount or 0)
        if i.received_amount:
            g["received"] += float(i.received_amount)
            g["received_count"] += 1

    inv_by_parish: dict[int, list[Invoice]] = {}
    for inv in invoices:
        inv_by_parish.setdefault(inv.parish_id, []).append(inv)

    rows = []
    for p in parishes:
        fees = [i for i in inv_by_parish.get(p.id, []) if i.kind.startswith("fee")]
        sub = subs.get(p.id)
        camp = campaigns.get(p.id)
        rows.append({
            "id": p.id, "name": p.name, "town": p.town, "diocese": p.diocese, "households": p.households,
            "size_rank": p.size_rank, "pastor_name": p.pastor_name, "stage": p.pipeline_stage.value,
            "next_step": p.next_step, "next_step_date": p.next_step_date and p.next_step_date.isoformat(),
            "last_contact": p.last_contact and p.last_contact.isoformat(),
            "fee_total": sum(float(i.amount) for i in fees),
            "fee_paid": sum(float(i.amount) for i in fees if i.paid_on),
            "fee_installments_paid": sum(1 for i in fees if i.paid_on),
            "fee_installments": len(fees),
            "subscription": sub.status.value if sub else None,
            "overdue_tasks": overdue.get(p.id, 0),
            "slug": p.slug,
            "legacy_members": gifts.get(p.id, {}).get("members", 0),
            "estimated_gifts": gifts.get(p.id, {}).get("estimated", 0.0),
            "received_gifts": gifts.get(p.id, {}).get("received", 0.0),
            "received_count": gifts.get(p.id, {}).get("received_count", 0),
            "legacy_sunday": camp.first_weekend.isoformat() if camp else None,
            "lost_reason": p.lost_reason,
        })

    stage_counts = Counter(p.pipeline_stage.value for p in parishes)
    active_subs = [s for s in subs.values() if s.status == SubscriptionStatus.active]
    return {
        "today": today.isoformat(),
        "stats": {
            "parishes_in_pipeline": sum(1 for p in parishes if p.pipeline_stage not in (PipelineStage.lost, PipelineStage.churned)),
            "signed_this_year": sum(
                1 for p in parishes if p.pipeline_stage in SIGNED_OR_LATER and p.signed_on and p.signed_on.year == today.year
            ),
            "active_subscriptions": len(active_subs),
            "mrr": sum(float(s.monthly_amount) for s in active_subs),
            "fees_outstanding": sum(float(i.amount) for i in invoices if i.invoiced_on and not i.paid_on),
            "parishes_with_overdue": sum(1 for v in overdue.values() if v),
            "legacy_members": sum(g["members"] for g in gifts.values()),
            "estimated_gifts": sum(g["estimated"] for g in gifts.values()),
            "received_gifts": sum(g["received"] for g in gifts.values()),
        },
        "pipeline": [{"stage": s, "count": stage_counts.get(s, 0)} for s in PIPELINE_ORDER],
        "parishes": rows,
    }


class ParishPatch(BaseModel):
    stage: PipelineStage | None = None
    next_step: str | None = None
    next_step_date: date | None = None
    lost_reason: str | None = None


@router.patch("/admin/parishes/{parish_id}")
def update_parish(parish_id: int, body: ParishPatch, _: User = Depends(require_admin), db: Session = Depends(get_db)):
    p = db.get(Parish, parish_id)
    if not p:
        raise HTTPException(404, "Parish not found")
    if body.stage is not None:
        p.pipeline_stage = body.stage
        if body.stage in SIGNED_OR_LATER and not p.signed_on:
            p.signed_on = date.today()
    for field in ("next_step", "next_step_date", "lost_reason"):
        val = getattr(body, field)
        if val is not None:
            setattr(p, field, val)
    p.last_contact = date.today()
    db.commit()
    return {"ok": True}


@router.post("/admin/jobs/run-reminders")
def run_reminders(_: User = Depends(require_admin), db: Session = Depends(get_db)):
    return {"created": generate_tasks(db)}
