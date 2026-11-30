"""Turns birthdays, anniversaries and follow-up rules into tasks, and drafts the letters that go with them.

Idempotent: a task is unique on (donor, rule, due_on), so running this twice never duplicates.
The This Week screen is then just a query over open tasks.
"""

from datetime import date, timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from .letters import draft_for_task
from .models import Campaign, Donor, GiftStage, Interaction, InteractionKind, LifeEvent, Parish, Task

HORIZON_DAYS = 14  # how far ahead the job looks
CARD_LEAD_DAYS = 7  # birthday/anniversary cards go out a week early
COMMITTED = {GiftStage.told_parish}

LIFE_EVENT_WORDS = {
    "birth": "a new grandchild or child",
    "marriage": "a marriage in the family",
    "bereavement": "a death in the family",
    "inheritance": "an inheritance",
}


def _next_occurrence(d: date, today: date) -> date:
    """Next date on or after today with the same month/day as d (Feb 29 falls back to Feb 28)."""
    for year in (today.year, today.year + 1):
        try:
            candidate = d.replace(year=year)
        except ValueError:
            candidate = date(year, 2, 28)
        if candidate >= today:
            return candidate
    return candidate


def _periodic_due(start: date, first_gap: int, every: int, today: date) -> date | None:
    """Latest date in start+first_gap, +every, +2*every... that falls on or before today+horizon."""
    due = start + timedelta(days=first_gap)
    if due > today + timedelta(days=HORIZON_DAYS):
        return None
    while due + timedelta(days=every) <= today + timedelta(days=HORIZON_DAYS):
        due += timedelta(days=every)
    return due


def generate_tasks(db: Session, today: date | None = None, parish_id: int | None = None) -> int:
    today = today or date.today()
    horizon = today + timedelta(days=HORIZON_DAYS)

    donor_q = select(Donor)
    if parish_id is not None:
        donor_q = donor_q.where(Donor.parish_id == parish_id)
    donors = db.scalars(donor_q).all()
    if not donors:
        return 0

    existing = {(t.donor_id, t.rule, t.due_on) for t in db.scalars(select(Task)).all()}
    last_campaign = {}
    for c in db.scalars(select(Campaign).order_by(Campaign.first_weekend)).all():
        last_campaign[c.parish_id] = c

    new_tasks: list[tuple[Task, Donor, str | None]] = []

    def add(donor: Donor, rule: str, due_on: date, reason: str, fund_name: str | None = None):
        key = (donor.id, rule, due_on)
        if key in existing:
            return
        task = Task(parish_id=donor.parish_id, donor_id=donor.id, rule=rule, due_on=due_on, reason=reason)
        db.add(task)
        existing.add(key)
        new_tasks.append((task, donor, fund_name))

    for donor in donors:
        engaged = any(i.stage != GiftStage.stopped_at_table for i in donor.intentions)
        acted = any(i.stage in (GiftStage.acted, GiftStage.told_parish, GiftStage.received) for i in donor.intentions)

        # Birthday and anniversary cards for anyone who took the language home or further
        for rule, d, label in (("birthday", donor.birthday, "Birthday"), ("anniversary", donor.anniversary, "Wedding anniversary")):
            if not d or not engaged:
                continue
            occurs = _next_occurrence(d, today)
            due = occurs - timedelta(days=CARD_LEAD_DAYS)
            if due <= horizon:
                add(donor, rule, due, f"{label} on {occurs.strftime('%b')} {occurs.day}: card from the pastor")

        committed = [i for i in donor.intentions if i.stage in COMMITTED and i.documented_on]
        for intention in committed:
            # Thank-you within 7 days of the parish hearing about the gift, unless a letter already went out
            thanked = db.scalar(
                select(Interaction.id).where(
                    Interaction.donor_id == donor.id,
                    Interaction.kind == InteractionKind.letter,
                    Interaction.date >= intention.documented_on,
                )
            )
            if not thanked and intention.documented_on >= today - timedelta(days=60):
                add(donor, "thank_you", intention.documented_on + timedelta(days=7),
                    "Told the parish about their gift: thank-you letter from the pastor",
                    intention.fund.name if intention.fund else None)

            # Will review every 3 years after telling the parish
            due = _periodic_due(intention.documented_on, 3 * 365, 3 * 365, today)
            if due and due >= today - timedelta(days=30):
                add(donor, "will_review", due, "3 years since they told the parish: suggest a will review")

        # Check-in 6 months after Legacy Sunday, then yearly, for anyone who acted on it
        campaign = last_campaign.get(donor.parish_id)
        if campaign and acted:
            # Spread check-ins over 4 weeks so one campaign doesn't land 50 calls in a single week
            spread = timedelta(days=donor.id % 28)
            due = _periodic_due(campaign.first_weekend + spread, 182, 365, today)
            if due and due >= today - timedelta(days=30):
                add(donor, "check_in", due, "Check in: how are they, any questions about their plans?")

    # Life events: follow up two weeks later
    ev_q = select(LifeEvent).where(LifeEvent.date >= today - timedelta(days=60))
    if parish_id is not None:
        ev_q = ev_q.where(LifeEvent.parish_id == parish_id)
    donor_by_id = {d.id: d for d in donors}
    for ev in db.scalars(ev_q).all():
        donor = donor_by_id.get(ev.donor_id)
        if donor:
            words = LIFE_EVENT_WORDS.get(ev.kind.value, ev.kind.value)
            add(donor, "life_event", ev.date + timedelta(days=14), f"Follow up after {words}")

    # Draft the letters for the new tasks that need one
    db.flush()
    parishes = {p.id: p for p in db.scalars(select(Parish)).all()}
    for task, donor, fund_name in new_tasks:
        letter = draft_for_task(task, donor, parishes[donor.parish_id], fund_name)
        if letter:
            db.add(letter)

    db.commit()
    return len(new_tasks)
