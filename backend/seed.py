"""Rebuilds the demo database with fictional data (illustrative only).

    python seed.py

St. Agnes (Arlington, MA) is the main demo parish, shown as it might look after the pilot.
Every donor, number and other parish is made up; fictional parish staff are labeled "Demo".
Dates are relative to today so the demo always looks current.
"""

import random
from datetime import date, datetime, timedelta

from app.db import Base, SessionLocal, engine
from app.models import (
    Campaign, Donor, Fund, GiftIntention, GiftStage, GiftType, Interaction, InteractionKind, Invoice, LifeEvent,
    LifeEventKind, Letter, LetterBatch, LetterStatus, Parish, PipelineStage, Role, Subscription, SubscriptionStatus, Task, TaskStatus, User,
)
from sqlalchemy import select
from app.letters import TEMPLATES, default_delivery, merge
from app.reminders import generate_tasks

rng = random.Random(7)
TODAY = date.today()


def days(n: int) -> date:
    return TODAY + timedelta(days=n)


def last_sunday_before(d: date) -> date:
    return d - timedelta(days=(d.weekday() + 1) % 7)


SURNAMES = [
    "Sullivan", "Murphy", "Kelly", "Walsh", "O'Brien", "Ryan", "Connolly", "Doherty", "Fitzgerald", "Lynch",
    "Russo", "Romano", "DeLuca", "Ferraro", "Marino", "Costa", "Silva", "Pereira", "Nguyen", "Tran",
    "Kowalski", "Nowak", "Mahoney", "Callahan", "Quinlan", "Brennan", "Gallagher", "Keane", "Duffy", "Moran",
    "Hughes", "Burke", "Shea", "Flynn", "Regan", "Coyle", "McCarthy", "Healy", "Lombardi", "Santos",
    "Hayes", "Malone", "Byrne", "Carroll", "Dolan", "Grady", "Joyce", "Kenney", "Lennon", "Nolan",
]
COUPLES = [
    ("John", "Mary"), ("Robert", "Patricia"), ("James", "Linda"), ("Michael", "Barbara"), ("William", "Elizabeth"),
    ("Richard", "Susan"), ("Joseph", "Margaret"), ("Thomas", "Dorothy"), ("Charles", "Joan"), ("Paul", "Carol"),
    ("Edward", "Kathleen"), ("Frank", "Anne"), ("Gerald", "Rita"), ("Daniel", "Theresa"), ("Peter", "Maureen"),
]
SINGLES = ["Eileen", "Helen", "Rose", "Frances", "Catherine", "Agnes", "Martin", "Walter", "Gloria", "Marie"]
STREETS = ["Mass Ave", "Pleasant St", "Jason St", "Highland Ave", "Oak St", "Summer St", "Park Ave", "Gray St"]
ATTORNEYS = ["", "", "", "Brennan & Shea LLP", "Costa Law Group", "Hughes Estate Planning", "own attorney"]


def make_household(i: int) -> tuple[str, str]:
    surname = SURNAMES[i % len(SURNAMES)]
    if rng.random() < 0.7:
        a, b = rng.choice(COUPLES)
        return f"{a} and {b} {surname}", f"{a} and {b}"
    first = rng.choice(SINGLES)
    return f"{first} {surname}", first


def birthday_for(age_min=60, age_max=88) -> date:
    return date(TODAY.year - rng.randint(age_min, age_max), rng.randint(1, 12), rng.randint(1, 28))


def build_donors(db, parish: Parish, funds: list[Fund], count: int, campaign_day: date, stage_plan: list[GiftStage],
                 offset: int, users: list[User]):
    donors = []
    for i in range(count):
        household, firsts = make_household(i + offset)
        d = Donor(
            parish_id=parish.id, household_name=household, first_names=firsts,
            address=f"{rng.randint(10, 299)} {rng.choice(STREETS)}, {parish.town}",
            phone=f"(781) 555-{rng.randint(1000, 9999)}",
            email="" if rng.random() < 0.45 else f"{household.split()[-1].lower().replace(chr(39), '')}{i}@example.com",
            birthday=birthday_for(),
            anniversary=date(TODAY.year - rng.randint(25, 60), rng.randint(1, 12), rng.randint(1, 28)) if " and " in household else None,
            preferred_contact=rng.choices(["mail", "phone", "email"], weights=[6, 3, 1])[0],
            anonymous=rng.random() < 0.15,
            attorney=rng.choice(ATTORNEYS),
        )
        db.add(d)
        db.flush()

        stage = stage_plan[i % len(stage_plan)]
        documented_on = None
        if stage in (GiftStage.told_parish, GiftStage.received):
            documented_on = campaign_day + timedelta(days=rng.randint(10, max(11, (TODAY - campaign_day).days - 20)))
        gtype = rng.choices(
            [GiftType.specific_amount, GiftType.percentage, GiftType.residual, GiftType.contingent, GiftType.beneficiary],
            weights=[5, 3, 1, 2, 2],
        )[0] if stage not in (GiftStage.stopped_at_table, GiftStage.took_language) else GiftType.undecided
        est = None
        pct = None
        if gtype == GiftType.specific_amount:
            est = rng.choice([10000, 15000, 25000, 25000, 50000, 75000, 100000])
        elif gtype == GiftType.beneficiary:
            est = rng.choice([20000, 40000, 60000])
        elif gtype == GiftType.percentage:
            pct = rng.choice([5, 10, 10, 15, 25])
        db.add(GiftIntention(
            parish_id=parish.id, donor_id=d.id, type=gtype, est_amount=est, percent=pct,
            fund_id=rng.choice(funds).id if stage != GiftStage.stopped_at_table and rng.random() < 0.8 else None,
            stage=stage, documented_on=documented_on,
            received_amount=est or 30000 if stage == GiftStage.received else None,
            received_on=TODAY - timedelta(days=40) if stage == GiftStage.received else None,
        ))

        # Some history on each donor's timeline
        db.add(Interaction(parish_id=parish.id, donor_id=d.id, kind=InteractionKind.card, date=campaign_day,
                           note="Stopped at the table after Mass on Legacy Sunday"))
        if stage != GiftStage.stopped_at_table:
            db.add(Interaction(parish_id=parish.id, donor_id=d.id, kind=InteractionKind.note, date=campaign_day,
                               note="Took the bequest language home"))
        if stage not in (GiftStage.stopped_at_table, GiftStage.took_language):
            db.add(Interaction(parish_id=parish.id, donor_id=d.id, kind=InteractionKind.visit,
                               date=campaign_day + timedelta(days=7), user_id=rng.choice(users).id,
                               note="Met a partner attorney at Will-Crafting Sunday"))
        if documented_on and documented_on < TODAY - timedelta(days=14):
            db.add(Interaction(parish_id=parish.id, donor_id=d.id, kind=InteractionKind.letter,
                               date=documented_on + timedelta(days=5), user_id=rng.choice(users).id,
                               note="Pastor thank-you letter mailed"))
        donors.append(d)
    return donors


def _fit_plan(pattern: list, counts: dict) -> list:
    """Reorder a repeating stage pattern so it holds exactly the counts wanted, keeping stages interleaved."""
    left = dict(counts)
    out = []
    for stage in pattern:
        if left.get(stage, 0) > 0:
            out.append(stage)
            left[stage] -= 1
    for stage, n in left.items():  # whatever the pattern ran short of
        out.extend([stage] * n)
    return out


def run():
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    db = SessionLocal()

    # ---- Parishes (St. Agnes real name; everything else fictional) ----
    p = {}
    specs = [
        # key, name, town, diocese, households, rank, pastor, stage, next step, next date (days), signed (days)
        ("agnes", "St. Agnes", "Arlington", "Archdiocese of Boston", 2500, 9, "Demo Pastor", PipelineStage.subscribing,
         "Share 6-month results with the pastor", 10, -200),
        ("brendan", "St. Brendan", "Millbridge", "Archdiocese of Boston", 3100, 12, "Demo Pastor",
         PipelineStage.subscribing, "Annual review with finance council", 40, -400),
        ("holyfamily", "Holy Family", "Westbrook", "Archdiocese of Boston", 2200, 14, "Demo Pastor",
         PipelineStage.campaign_scheduled, "Volunteer training night", 9, -45),
        ("grace", "Our Lady of Grace", "Eastham Falls", "Archdiocese of Boston", 1900, 18, "Demo Pastor",
         PipelineStage.signed, "Pick Legacy Sunday weekends", 6, -12),
        ("ignatius", "St. Ignatius", "Fairhaven Hills", "Archdiocese of Boston", 2700, 11, "Demo Pastor",
         PipelineStage.letter_of_intent, "Finance council vote", 15, None),
        ("sacredheart", "Sacred Heart", "North Cove", "Archdiocese of Boston", 1700, 21, "Demo Pastor",
         PipelineStage.meeting_held, "Send ROI one-pager", 3, None),
        ("kateri", "St. Kateri", "Brookdale", "Archdiocese of Boston", 1500, 25, "Demo Pastor",
         PipelineStage.contacted, "Follow up on intro from St. Agnes pastor", 2, None),
        ("immaculate", "Immaculate Conception", "Pine Ridge", "Archdiocese of Boston", 2400, 15, "Demo Pastor",
         PipelineStage.prospect, "Ask Knights council for intro", 20, None),
        ("monica", "St. Monica", "Glen Harbor", "Archdiocese of Boston", 1300, 30, "Demo Pastor",
         PipelineStage.prospect, "", None, None),
        ("patrick", "St. Patrick", "Ashford Center", "Archdiocese of Boston", 2000, 19, "Demo Pastor",
         PipelineStage.lost, "", None, None),
        ("holycross", "Holy Cross", "Lakemont", "Diocese of Worcester", 2600, None, "Demo Pastor",
         PipelineStage.contacted, "Year-3 expansion: hold until Boston results", 60, None),
    ]
    for key, name, town, dio, hh, rank, pastor, stage, nxt, nxt_d, signed in specs:
        parish = Parish(
            name=name, slug=key if key != "agnes" else "st-agnes", town=town, diocese=dio, households=hh, size_rank=rank, pastor_name=pastor,
            pipeline_stage=stage, next_step=nxt, next_step_date=days(nxt_d) if nxt_d is not None else None,
            last_contact=days(-rng.randint(2, 30)), signed_on=days(signed) if signed is not None else None,
            lost_reason="Finance council: no budget this year; revisit next fall" if stage == PipelineStage.lost else "",
        )
        db.add(parish)
        p[key] = parish
    db.flush()

    # ---- Users ----
    admins = [User(name=n, email=e, role=Role.vested_admin) for n, e in [
        ("Brett McDowell", "brett@vested.demo"), ("Dominic Landry", "dominic@vested.demo"),
        ("Enrico Faria", "enrico@vested.demo"), ("Quinn Hubbard", "quinn@vested.demo"),
        ("Jack Millar", "jack@vested.demo"),
    ]]
    agnes_bm = User(name="Demo Parish Business Manager", email="office@stagnes.demo", role=Role.business_manager, parish_id=p["agnes"].id)
    agnes_pastor = User(name="Demo Pastor", email="pastor@stagnes.demo", role=Role.pastor, parish_id=p["agnes"].id)
    brendan_bm = User(name="Demo Parish Business Manager", email="office@stbrendan.demo", role=Role.business_manager, parish_id=p["brendan"].id)
    brendan_pastor = User(name="Demo Pastor", email="pastor@stbrendan.demo", role=Role.pastor, parish_id=p["brendan"].id)
    db.add_all(admins + [agnes_bm, agnes_pastor, brendan_bm, brendan_pastor])
    db.flush()

    # ---- Funds ----
    def funds_for(parish, names):
        out = []
        for n in names:
            f = Fund(parish_id=parish.id, name=n,
                     preferred_use_text=f"I give this gift to {parish.name} Parish, {parish.town}, with the hope that it "
                                        f"supports the {n.lower()}. If that need no longer exists, the parish may use it "
                                        f"where it is most needed.")
            db.add(f)
            out.append(f)
        db.flush()
        return out

    agnes_funds = funds_for(p["agnes"], ["General parish needs", "Organ fund", "Christmas flowers", "Building and grounds",
                                         "Senior housing ministry", "Religious education"])
    brendan_funds = funds_for(p["brendan"], ["General parish needs", "Music ministry", "Food pantry", "Church restoration"])

    # ---- Campaigns ----
    agnes_day = last_sunday_before(days(-178))  # ~6 months ago, so check-ins are coming due now
    brendan_day = last_sunday_before(days(-370))
    agnes_camp = Campaign(parish_id=p["agnes"].id, first_weekend=agnes_day,
                          second_weekend=agnes_day + timedelta(days=7), households_reached=1150)
    brendan_camp = Campaign(parish_id=p["brendan"].id, first_weekend=brendan_day,
                            second_weekend=brendan_day + timedelta(days=7), households_reached=1240)
    db.add_all([
        agnes_camp,
        brendan_camp,
        Campaign(parish_id=p["holyfamily"].id, first_weekend=last_sunday_before(days(30)),
                 second_weekend=last_sunday_before(days(37))),
    ])

    # ---- Donors ----
    S = GiftStage
    # Funnel just above the pitch's bars, out of 1,150 households reached at Mass:
    # 130 stopped at a table (11%), 65 took the language home (5.7%), 28 acted (2.4%), 18 told the parish.
    # Spread across the list so every stage shows up throughout.
    agnes_plan = (
        [S.told_parish, S.stopped_at_table, S.took_language, S.stopped_at_table, S.acted,
         S.stopped_at_table, S.took_language, S.stopped_at_table, S.took_language, S.told_parish] * 13
    )
    agnes_plan = _fit_plan(agnes_plan, {S.told_parish: 18, S.acted: 10, S.took_language: 37, S.stopped_at_table: 65})
    agnes = build_donors(db, p["agnes"], agnes_funds, len(agnes_plan), agnes_day, agnes_plan, 0, [agnes_bm, agnes_pastor])
    brendan = build_donors(db, p["brendan"], brendan_funds, 18, brendan_day,
                           [S.told_parish, S.told_parish, S.acted, S.took_language, S.told_parish, S.received], 20,
                           [brendan_bm, brendan_pastor])

    # Make sure the demo week has something in every group at St. Agnes
    engaged_agnes = [d for d in agnes if any(i.stage != S.stopped_at_table for i in d.intentions)]
    for d, n in zip(engaged_agnes[1:5], (2, 5, 9, 12)):
        d.birthday = date(d.birthday.year, *(days(n).month, days(n).day))
    married = [d for d in engaged_agnes if d.anniversary][:2]
    for d, n in zip(married, (4, 11)):
        d.anniversary = date(d.anniversary.year, days(n).month, days(n).day)
    fresh = [i for d in agnes for i in d.intentions if i.stage == S.told_parish][:3]
    for i, n in zip(fresh, (-9, -6, -3)):
        i.documented_on = days(n)
        # Just documented, so no thank-you has gone out yet
        for x in db.query(Interaction).filter(Interaction.donor_id == i.donor_id,
                                              Interaction.kind == InteractionKind.letter).all():
            db.delete(x)
    db.add_all([
        LifeEvent(parish_id=p["agnes"].id, donor_id=agnes[6].id, kind=LifeEventKind.bereavement, date=days(-12),
                  note="Funeral at St. Agnes"),
        LifeEvent(parish_id=p["agnes"].id, donor_id=agnes[8].id, kind=LifeEventKind.birth, date=days(-10),
                  note="First great-grandchild baptized"),
        LifeEvent(parish_id=p["brendan"].id, donor_id=brendan[2].id, kind=LifeEventKind.marriage, date=days(-15),
                  note="Granddaughter's wedding"),
    ])
    # Campaign results match the seeded donor list
    for camp, group in ((agnes_camp, agnes), (brendan_camp, brendan)):
        stages = [i.stage for d in group for i in d.intentions]
        camp.cards = len(group)
        camp.meetings = sum(1 for s in stages if s not in (S.stopped_at_table, S.took_language))
        camp.documented_gifts = sum(1 for s in stages if s in (S.told_parish, S.received))

    agnes[3].notes = "Prefers handwritten notes. Daughter helps with email."
    agnes[0].notes = "Wants the gift to support the organ; asked to stay anonymous at the legacy society dinner."

    # ---- Billing ----
    db.add_all([
        Subscription(parish_id=p["agnes"].id, status=SubscriptionStatus.active, start_on=agnes_day + timedelta(days=14)),
        Subscription(parish_id=p["brendan"].id, status=SubscriptionStatus.active, start_on=brendan_day + timedelta(days=14)),
    ])
    for k, n in ((1, -380), (2, -365), (3, -358)):
        db.add(Invoice(parish_id=p["brendan"].id, kind=f"fee_{k}", amount=5000, invoiced_on=days(n), paid_on=days(n + 20)))
    db.add(Invoice(parish_id=p["holyfamily"].id, kind="fee_1", amount=3333.34, invoiced_on=days(-44), paid_on=days(-30)))
    db.add(Invoice(parish_id=p["holyfamily"].id, kind="fee_2", amount=3333.33))
    db.add(Invoice(parish_id=p["holyfamily"].id, kind="fee_3", amount=3333.33))
    db.add(Invoice(parish_id=p["grace"].id, kind="fee_1", amount=3333.34, invoiced_on=days(-11)))
    db.add(Invoice(parish_id=p["grace"].id, kind="fee_2", amount=3333.33))
    db.add(Invoice(parish_id=p["grace"].id, kind="fee_3", amount=3333.33))
    # St. Agnes ran the free pilot, so no campaign fee invoices

    db.commit()
    # The last few weeks' reminders, so the week navigator has history: most got done, a few slipped
    for back in (28, 21, 14):
        generate_tasks(db, today=TODAY - timedelta(days=back))
    created = generate_tasks(db)
    this_monday = TODAY - timedelta(days=TODAY.weekday())
    office = {u.parish_id: u.id for u in db.scalars(select(User).where(User.role == Role.business_manager)).all()}
    rule_kind = {"birthday": InteractionKind.card, "anniversary": InteractionKind.card, "thank_you": InteractionKind.letter,
                 "will_review": InteractionKind.letter}

    def finish(task: Task, on: date):
        task.status = TaskStatus.done
        task.completed_at = datetime.combine(on, datetime.min.time()) + timedelta(hours=10 + task.id % 6)
        task.completed_by = office.get(task.parish_id)
        note = {"birthday": "Birthday card mailed", "anniversary": "Anniversary card mailed",
                "thank_you": "Thank-you letter from the pastor sent", "check_in": "Called for their six-month check-in",
                "will_review": "Sent a note suggesting a will review"}.get(task.rule, task.reason.replace("Follow up after", "Called after"))
        db.add(Interaction(parish_id=task.parish_id, donor_id=task.donor_id, kind=rule_kind.get(task.rule, InteractionKind.call),
                           date=on, user_id=task.completed_by, note=note))
        letter = db.scalar(select(Letter).where(Letter.task_id == task.id))
        if letter:
            letter.status, letter.sent_on = LetterStatus.sent, on
            letter.approved_by, letter.approved_on = agnes_pastor.id if task.parish_id == p["agnes"].id else None, on - timedelta(days=2)

    open_tasks = db.scalars(select(Task).where(Task.status == TaskStatus.open).order_by(Task.id)).all()
    for t in open_tasks:
        # a few from last week slipped and are still overdue; anything older, or a card for a day that has passed, got done
        slipped = t.id % 2 == 0 and t.due_on >= this_monday - timedelta(days=7) and (t.rule not in ("birthday", "anniversary") or t.due_on + timedelta(days=7) >= TODAY)
        if t.due_on < this_monday and not slipped:
            finish(t, min(t.due_on + timedelta(days=t.id % 3), this_monday - timedelta(days=1)))
    # Earlier today the office already made a few check-in calls
    for t in [t for t in open_tasks if t.status == TaskStatus.open and t.rule == "check_in"
              and this_monday <= t.due_on < this_monday + timedelta(days=7)][:4]:
        finish(t, TODAY)
    db.commit()

    # Letters: Vested has drafted them all; the pastor already approved the two earliest birthday cards
    approved = 0
    for letter in db.scalars(select(Letter).join(Task, Letter.task_id == Task.id)
                             .where(Letter.parish_id == p["agnes"].id, Letter.kind == "birthday", Task.status == TaskStatus.open)
                             .order_by(Task.due_on)).all()[:2]:
        letter.status = LetterStatus.approved
        letter.approved_by = agnes_pastor.id
        letter.approved_on = TODAY
        approved += 1

    # Hand-written donor care: a legacy society update that went out in the fall,
    # and a Christmas greeting to every legacy member the pastor has approved and the office hasn't sent yet
    vested_writer = admins[0]
    members = [d for d in agnes if any(i.stage == GiftStage.told_parish for i in d.intentions)]
    for key, title, made, status in (("legacy_society", "Fall legacy society update", days(-45), LetterStatus.sent),
                                     ("christmas", "Christmas greeting to legacy members", days(-2), LetterStatus.approved)):
        batch = LetterBatch(parish_id=p["agnes"].id, title=title, template_key=key, created_by=vested_writer.id, created_on=made)
        db.add(batch)
        db.flush()
        t = TEMPLATES[key]
        for d in members:
            if status == LetterStatus.sent and d.intentions[0].documented_on and d.intentions[0].documented_on > made:
                continue  # wasn't a member yet
            db.add(Letter(parish_id=p["agnes"].id, donor_id=d.id, batch_id=batch.id, kind=key,
                          subject=merge(t["subject"], d, p["agnes"]), body=merge(t["body"], d, p["agnes"]),
                          delivery=default_delivery(d), status=status, drafted_on=made, created_by=vested_writer.id,
                          approved_by=agnes_pastor.id, approved_on=made + timedelta(days=1),
                          sent_on=made + timedelta(days=3) if status == LetterStatus.sent else None))
    db.commit()
    db.close()
    print(f"Seeded {len(specs)} parishes, {len(agnes) + len(brendan)} donors, {created} reminder tasks.")


if __name__ == "__main__":
    run()
