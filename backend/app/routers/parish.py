"""Parish-side screens. No dollar figures here: the parish view shows people and dates, not amounts.
Estimated and received amounts live only in the Vested team console."""

from collections import Counter, defaultdict
from datetime import date, datetime, timedelta

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from ..db import get_db
from ..deps import current_user, parish_access
from ..models import (
    Campaign, Donor, GiftIntention, GiftStage, Interaction, InteractionKind, Letter, LetterStatus, Parish, Role, Task,
    TaskStatus, User,
)

router = APIRouter(prefix="/api", tags=["parish"])

STAGE_ORDER = [s.value for s in GiftStage]
MEMBER_STAGES = {GiftStage.told_parish, GiftStage.received}

# Dates first: the office told us it would use this for birthdays, anniversaries and thank-yous
RULE_LABELS = {
    "birthday": "Birthdays",
    "anniversary": "Anniversaries",
    "thank_you": "Thank-yous",
    "legacy_page": "From the legacy page",
    "life_event": "Life events",
    "check_in": "Check-ins",
    "will_review": "Will reviews",
}
RULE_INTERACTION = {
    "thank_you": InteractionKind.letter,
    "birthday": InteractionKind.card,
    "anniversary": InteractionKind.card,
    "legacy_page": InteractionKind.call,
    "life_event": InteractionKind.call,
    "check_in": InteractionKind.call,
    "will_review": InteractionKind.letter,
}


def _effective_due(t: Task) -> date:
    return t.snoozed_until or t.due_on


def _at_least(stage: GiftStage, floor: GiftStage) -> bool:
    return STAGE_ORDER.index(stage.value) >= STAGE_ORDER.index(floor.value)


def _task_out(t: Task, letter: Letter | None, today: date) -> dict:
    d = t.donor
    return {
        "id": t.id,
        "donor_id": d.id,
        "household": d.household_name,
        "reason": t.reason,
        "due_on": _effective_due(t).isoformat(),
        "overdue": t.status != TaskStatus.done and _effective_due(t) < today,
        "done": t.status == TaskStatus.done,
        "completed_on": t.completed_at and t.completed_at.date().isoformat(),
        "preferred_contact": d.preferred_contact,
        "phone": d.phone,
        "anonymous": d.anonymous,
        "letter_id": letter.id if letter else None,
        "letter_status": letter.status.value if letter else None,
        "letter_delivery": letter.delivery.value if letter else None,
        "rule": t.rule,
        # the day itself, for birthdays and anniversaries (the task is due a week before so the card arrives)
        "occasion_on": (t.due_on + timedelta(days=7)).isoformat() if t.rule in ("birthday", "anniversary") else None,
    }


def _occurs_in(d: date | None, days: list[date]) -> date | None:
    if not d:
        return None
    for day in days:
        if (day.month, day.day) == (d.month, d.day) or (d.month == 2 and d.day == 29 and (day.month, day.day) == (2, 28)):
            return day
    return None


@router.get("/parishes/{parish_id}/dashboard")
def parish_dashboard(parish_id: int, week: date | None = None, user: User = Depends(current_user),
                     db: Session = Depends(get_db)):
    """week: the Monday of the week to show (defaults to this week). The current week also carries anything overdue."""
    parish_access(parish_id, user, db)
    parish = db.get(Parish, parish_id)
    if not parish:
        raise HTTPException(404, "Parish not found")
    today = date.today()
    this_monday = today - timedelta(days=today.weekday())
    week_start = (week - timedelta(days=week.weekday())) if week else this_monday
    week_end = week_start + timedelta(days=7)
    is_current = week_start == this_monday

    letters_by_task = {
        l.task_id: l for l in db.scalars(select(Letter).where(Letter.parish_id == parish_id)).all() if l.task_id
    }

    # Open tasks due in the week (the current week also carries everything overdue), and what got done in it
    tasks = db.scalars(
        select(Task).options(selectinload(Task.donor)).where(Task.parish_id == parish_id)
    ).all()
    due = [
        t for t in tasks
        if t.status in (TaskStatus.open, TaskStatus.snoozed)
        and _effective_due(t) < week_end and (is_current or _effective_due(t) >= week_start)
    ]
    due.sort(key=lambda t: (_effective_due(t), t.rule))
    done = [
        t for t in tasks
        if t.status == TaskStatus.done and t.completed_at and week_start <= t.completed_at.date() < week_end
    ]
    done.sort(key=lambda t: t.completed_at, reverse=True)
    groups: dict[str, list] = defaultdict(list)
    for t in due:
        groups[t.rule].append(_task_out(t, letters_by_task.get(t.id), today))
    this_week = [
        {"rule": rule, "label": RULE_LABELS.get(rule, rule), "tasks": groups[rule]}
        for rule in RULE_LABELS if groups.get(rule)
    ]

    intentions = db.scalars(
        select(GiftIntention).options(selectinload(GiftIntention.fund)).where(GiftIntention.parish_id == parish_id)
    ).all()
    stage_counts = Counter(i.stage.value for i in intentions)
    members = [i for i in intentions if i.stage in MEMBER_STAGES]
    by_fund = Counter(i.fund.name if i.fund else "Not chosen yet" for i in members)

    # Legacy members over time: a count, never dollars
    member_timeline = []
    for n, i in enumerate(sorted((i for i in members if i.documented_on), key=lambda i: i.documented_on), start=1):
        point = {"date": i.documented_on.isoformat(), "members": n}
        if member_timeline and member_timeline[-1]["date"] == point["date"]:
            member_timeline[-1] = point
        else:
            member_timeline.append(point)

    donors = db.scalars(select(Donor).options(selectinload(Donor.intentions)).where(Donor.parish_id == parish_id)).all()
    donor_by_id = {d.id: d for d in donors}

    # Birthdays and anniversaries that fall on each day of the week, for households who get cards
    week_days = [week_start + timedelta(days=i) for i in range(7)]
    occasions = []
    for d in donors:
        if not any(i.stage != GiftStage.stopped_at_table for i in d.intentions):
            continue
        for kind, when in (("birthday", d.birthday), ("anniversary", d.anniversary)):
            day = _occurs_in(when, week_days)
            if day:
                occasions.append({"date": day.isoformat(), "kind": kind, "donor_id": d.id, "household": d.household_name})
    occasions.sort(key=lambda o: (o["date"], o["kind"]))
    roster = sorted(
        (
            {
                "donor_id": i.donor_id,
                "household": donor_by_id[i.donor_id].household_name,
                "anonymous": donor_by_id[i.donor_id].anonymous,
                "fund": i.fund.name if i.fund else None,
                "stage": i.stage.value,
                "documented_on": i.documented_on and i.documented_on.isoformat(),
            }
            for i in members if i.donor_id in donor_by_id
        ),
        key=lambda r: r["documented_on"] or "",
        reverse=True,
    )

    letter_counts = Counter(
        l.status.value for l in db.scalars(select(Letter).where(Letter.parish_id == parish_id)).all()
    )

    recent = db.scalars(
        select(Interaction).options(selectinload(Interaction.donor))
        .where(Interaction.parish_id == parish_id).order_by(Interaction.date.desc(), Interaction.id.desc()).limit(8)
    ).all()

    campaign = db.scalars(
        select(Campaign).where(Campaign.parish_id == parish_id).order_by(Campaign.first_weekend.desc())
    ).first()

    return {
        "parish": {
            "id": parish.id, "name": parish.name, "slug": parish.slug, "town": parish.town,
            "diocese": parish.diocese, "households": parish.households, "pastor_name": parish.pastor_name,
        },
        "today": today.isoformat(),
        "week_start": week_start.isoformat(),
        "week_end": (week_end - timedelta(days=1)).isoformat(),
        "is_current_week": is_current,
        "this_week": this_week,
        "done_this_week": [_task_out(t, letters_by_task.get(t.id), today) for t in done],
        "summary": {
            "done": len(done),
            "total": len(done) + len(due),
            "attention": sum(1 for t in due if _effective_due(t) < today),
            "ready": sum(1 for t in due if (l := letters_by_task.get(t.id)) and l.status == LetterStatus.approved),
            "with_pastor": sum(1 for t in due if (l := letters_by_task.get(t.id)) and l.status == LetterStatus.draft),
        },
        "occasions": occasions,
        "this_week_count": len(due),
        "overdue_count": sum(1 for t in due if _effective_due(t) < today),
        "stats": {
            "legacy_households": len(donors),
            "legacy_members": len({i.donor_id for i in members}),
            "took_language": sum(1 for i in intentions if _at_least(i.stage, GiftStage.took_language)),
            "acted": sum(1 for i in intentions if _at_least(i.stage, GiftStage.acted)),
            "received_gifts": stage_counts.get(GiftStage.received.value, 0),
            "letters_to_sign": letter_counts.get(LetterStatus.draft.value, 0),
            "letters_to_mail": letter_counts.get(LetterStatus.approved.value, 0),
        },
        "stages": [{"stage": s, "count": stage_counts.get(s, 0)} for s in STAGE_ORDER],
        "funds": [{"fund": f, "gifts": n} for f, n in by_fund.most_common()],
        "legacy_roster": roster,
        "member_timeline": member_timeline,
        "recent_activity": [
            {"date": r.date.isoformat(), "household": r.donor.household_name, "kind": r.kind.value, "note": r.note}
            for r in recent
        ],
        "campaign": campaign and {
            "legacy_sunday": campaign.first_weekend.isoformat(),
            "will_crafting_sunday": campaign.second_weekend and campaign.second_weekend.isoformat(),
            "households_reached": campaign.households_reached,
            "stopped_at_table": len(intentions),
            "took_language": sum(1 for i in intentions if _at_least(i.stage, GiftStage.took_language)),
            "acted": sum(1 for i in intentions if _at_least(i.stage, GiftStage.acted)),
            "told_parish": len(members),
        },
    }


@router.get("/parishes/{parish_id}/donors")
def list_donors(parish_id: int, user: User = Depends(current_user), db: Session = Depends(get_db)):
    parish_access(parish_id, user, db)
    show_amounts = user.role == Role.vested_admin
    donors = db.scalars(
        select(Donor).options(selectinload(Donor.intentions).selectinload(GiftIntention.fund))
        .where(Donor.parish_id == parish_id).order_by(Donor.household_name)
    ).all()
    last_contact: dict[int, date] = {}
    for x in db.scalars(select(Interaction).where(Interaction.parish_id == parish_id)).all():
        if x.donor_id not in last_contact or x.date > last_contact[x.donor_id]:
            last_contact[x.donor_id] = x.date
    out = []
    for d in donors:
        best = max(d.intentions, key=lambda i: STAGE_ORDER.index(i.stage.value), default=None)
        row = {
            "id": d.id, "household": d.household_name, "first_names": d.first_names, "phone": d.phone, "email": d.email,
            "preferred_contact": d.preferred_contact, "anonymous": d.anonymous,
            "stage": best.stage.value if best else None,
            "gift_type": best.type.value if best else None,
            "percent": float(best.percent) if best and best.percent else None,
            "fund": best.fund.name if best and best.fund else None,
            "address": d.address,
            "birthday": d.birthday and d.birthday.isoformat(),
            "anniversary": d.anniversary and d.anniversary.isoformat(),
            "member_since": best.documented_on.isoformat() if best and best.documented_on else None,
            "last_contact": last_contact[d.id].isoformat() if d.id in last_contact else None,
        }
        if show_amounts:
            row["est_amount"] = float(best.est_amount) if best and best.est_amount else None
            row["received_amount"] = float(best.received_amount) if best and best.received_amount else None
        out.append(row)
    return out


class CompleteBody(BaseModel):
    note: str = ""


def _task_for(task_id: int, user: User, db: Session) -> Task:
    task = db.get(Task, task_id)
    if not task:
        raise HTTPException(404, "Task not found")
    parish_access(task.parish_id, user, db)
    return task


@router.post("/tasks/{task_id}/complete")
def complete_task(task_id: int, body: CompleteBody | None = None, user: User = Depends(current_user),
                  db: Session = Depends(get_db)):
    task = _task_for(task_id, user, db)
    task.status = TaskStatus.done
    task.completed_by = user.id
    task.completed_at = datetime.utcnow()
    note = (body.note if body else "") or task.reason
    interaction = Interaction(parish_id=task.parish_id, donor_id=task.donor_id,
                              kind=RULE_INTERACTION.get(task.rule, InteractionKind.note),
                              date=date.today(), user_id=user.id, note=note)
    db.add(interaction)
    letter = db.scalar(select(Letter).where(Letter.task_id == task.id))
    if letter and letter.status == LetterStatus.approved:
        letter.status = LetterStatus.sent
        letter.sent_on = date.today()
    db.commit()
    return {"ok": True, "interaction_id": interaction.id}


@router.post("/tasks/{task_id}/snooze")
def snooze_task(task_id: int, user: User = Depends(current_user), db: Session = Depends(get_db)):
    task = _task_for(task_id, user, db)
    task.status = TaskStatus.snoozed
    task.snoozed_until = max(date.today(), _effective_due(task)) + timedelta(days=7)
    db.commit()
    return {"ok": True, "snoozed_until": task.snoozed_until.isoformat()}


class ReopenBody(BaseModel):
    interaction_id: int | None = None  # the contact logged when it was marked done, to take back


@router.post("/tasks/{task_id}/reopen")
def reopen_task(task_id: int, body: ReopenBody | None = None, user: User = Depends(current_user),
                db: Session = Depends(get_db)):
    """Undo for Done and Snooze: put the task back on the list exactly as it was."""
    task = _task_for(task_id, user, db)
    task.status = TaskStatus.open
    task.snoozed_until = None
    task.completed_by = None
    task.completed_at = None
    if body and body.interaction_id:
        x = db.get(Interaction, body.interaction_id)
        if x and x.donor_id == task.donor_id and x.date == date.today():
            db.delete(x)
    letter = db.scalar(select(Letter).where(Letter.task_id == task.id))
    if letter and letter.status == LetterStatus.sent and letter.sent_on == date.today():
        letter.status = LetterStatus.approved
        letter.sent_on = None
    db.commit()
    return {"ok": True}
