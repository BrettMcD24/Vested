"""Database models. Every parish-owned table carries parish_id so one parish never sees another."""

import enum
from datetime import date, datetime

from sqlalchemy import Date, DateTime, Enum, ForeignKey, Integer, Numeric, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .db import Base


class Role(str, enum.Enum):
    vested_admin = "vested_admin"
    business_manager = "business_manager"
    pastor = "pastor"


class PipelineStage(str, enum.Enum):
    prospect = "prospect"
    contacted = "contacted"
    meeting_held = "meeting_held"
    letter_of_intent = "letter_of_intent"
    signed = "signed"
    campaign_scheduled = "campaign_scheduled"
    campaign_done = "campaign_done"
    subscribing = "subscribing"
    lost = "lost"
    churned = "churned"


class GiftStage(str, enum.Enum):
    """Matches the pitch: stop at a table, take the language home, act, tell the parish."""

    stopped_at_table = "stopped_at_table"
    took_language = "took_language"
    acted = "acted"  # contacted an attorney, updated a beneficiary form, or signed a will on site
    told_parish = "told_parish"  # a legacy member: the parish knows the gift is in their plan
    received = "received"


class GiftType(str, enum.Enum):
    specific_amount = "specific_amount"
    percentage = "percentage"
    residual = "residual"
    contingent = "contingent"
    beneficiary = "beneficiary"  # IRA, life insurance, bank account
    undecided = "undecided"


class LifeEventKind(str, enum.Enum):
    birth = "birth"
    marriage = "marriage"
    bereavement = "bereavement"
    inheritance = "inheritance"


class TaskStatus(str, enum.Enum):
    open = "open"
    done = "done"
    snoozed = "snoozed"


class InteractionKind(str, enum.Enum):
    call = "call"
    letter = "letter"
    visit = "visit"
    card = "card"
    email = "email"
    note = "note"


class LetterStatus(str, enum.Enum):
    draft = "draft"  # Vested drafted it, waiting for the pastor
    approved = "approved"  # pastor signed off, ready to send
    sent = "sent"  # printed and mailed, or emailed


class Delivery(str, enum.Enum):
    mail = "mail"
    email = "email"


class SubscriptionStatus(str, enum.Enum):
    active = "active"
    paused = "paused"
    churned = "churned"


class Parish(Base):
    __tablename__ = "parish"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(120))
    slug: Mapped[str] = mapped_column(String(80), unique=True)
    town: Mapped[str] = mapped_column(String(80))
    address: Mapped[str] = mapped_column(String(200), default="*Parish address*")
    # Who legally receives the gift. In Boston: the Archbishop as a corporation sole, for the parish's benefit.
    legal_beneficiary: Mapped[str] = mapped_column(String(200), default="Roman Catholic Archbishop of Boston, a Corporation Sole")
    tax_id: Mapped[str] = mapped_column(String(20), default="04-2106175")
    diocese: Mapped[str] = mapped_column(String(80), default="Archdiocese of Boston")
    households: Mapped[int] = mapped_column(Integer, default=0)
    size_rank: Mapped[int | None] = mapped_column(Integer, nullable=True)
    pastor_name: Mapped[str] = mapped_column(String(120), default="")
    business_manager_name: Mapped[str] = mapped_column(String(120), default="")
    pipeline_stage: Mapped[PipelineStage] = mapped_column(Enum(PipelineStage), default=PipelineStage.prospect)
    next_step: Mapped[str] = mapped_column(String(200), default="")
    next_step_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    last_contact: Mapped[date | None] = mapped_column(Date, nullable=True)
    signed_on: Mapped[date | None] = mapped_column(Date, nullable=True)
    lost_reason: Mapped[str] = mapped_column(String(200), default="")

    donors: Mapped[list["Donor"]] = relationship(back_populates="parish")
    funds: Mapped[list["Fund"]] = relationship(back_populates="parish")


class User(Base):
    __tablename__ = "user"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(120))
    email: Mapped[str] = mapped_column(String(160), unique=True)
    role: Mapped[Role] = mapped_column(Enum(Role))
    parish_id: Mapped[int | None] = mapped_column(ForeignKey("parish.id"), nullable=True)


class Fund(Base):
    __tablename__ = "fund"
    id: Mapped[int] = mapped_column(primary_key=True)
    parish_id: Mapped[int] = mapped_column(ForeignKey("parish.id"))
    name: Mapped[str] = mapped_column(String(120))
    preferred_use_text: Mapped[str] = mapped_column(Text, default="")
    parish: Mapped[Parish] = relationship(back_populates="funds")


class Donor(Base):
    """One household on the parish's legacy list."""

    __tablename__ = "donor"
    id: Mapped[int] = mapped_column(primary_key=True)
    parish_id: Mapped[int] = mapped_column(ForeignKey("parish.id"), index=True)
    household_name: Mapped[str] = mapped_column(String(160))  # "John and Mary Hubbard"
    first_names: Mapped[str] = mapped_column(String(120))  # "John and Mary" for letters
    address: Mapped[str] = mapped_column(String(200), default="")
    phone: Mapped[str] = mapped_column(String(40), default="")
    email: Mapped[str] = mapped_column(String(160), default="")
    birthday: Mapped[date | None] = mapped_column(Date, nullable=True)
    anniversary: Mapped[date | None] = mapped_column(Date, nullable=True)
    preferred_contact: Mapped[str] = mapped_column(String(20), default="mail")
    anonymous: Mapped[bool] = mapped_column(default=False)
    attorney: Mapped[str] = mapped_column(String(160), default="")
    notes: Mapped[str] = mapped_column(Text, default="")

    parish: Mapped[Parish] = relationship(back_populates="donors")
    intentions: Mapped[list["GiftIntention"]] = relationship(back_populates="donor")


class GiftIntention(Base):
    __tablename__ = "gift_intention"
    id: Mapped[int] = mapped_column(primary_key=True)
    parish_id: Mapped[int] = mapped_column(ForeignKey("parish.id"), index=True)
    donor_id: Mapped[int] = mapped_column(ForeignKey("donor.id"))
    type: Mapped[GiftType] = mapped_column(Enum(GiftType), default=GiftType.undecided)
    est_amount: Mapped[float | None] = mapped_column(Numeric(12, 2), nullable=True)
    percent: Mapped[float | None] = mapped_column(Numeric(5, 2), nullable=True)
    fund_id: Mapped[int | None] = mapped_column(ForeignKey("fund.id"), nullable=True)
    stage: Mapped[GiftStage] = mapped_column(Enum(GiftStage), default=GiftStage.stopped_at_table)
    documented_on: Mapped[date | None] = mapped_column(Date, nullable=True)  # date they told the parish
    # Vested-only: what actually arrived, collected from the parish later
    received_amount: Mapped[float | None] = mapped_column(Numeric(12, 2), nullable=True)
    received_on: Mapped[date | None] = mapped_column(Date, nullable=True)
    source: Mapped[str] = mapped_column(String(30), default="response_card")  # response_card, legacy_page, office

    donor: Mapped[Donor] = relationship(back_populates="intentions")
    fund: Mapped[Fund | None] = relationship()


class LifeEvent(Base):
    __tablename__ = "life_event"
    id: Mapped[int] = mapped_column(primary_key=True)
    parish_id: Mapped[int] = mapped_column(ForeignKey("parish.id"), index=True)
    donor_id: Mapped[int] = mapped_column(ForeignKey("donor.id"))
    kind: Mapped[LifeEventKind] = mapped_column(Enum(LifeEventKind))
    date: Mapped[date] = mapped_column(Date)
    note: Mapped[str] = mapped_column(String(200), default="")


class Task(Base):
    __tablename__ = "task"
    __table_args__ = (UniqueConstraint("donor_id", "rule", "due_on", name="uq_task_rule"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    parish_id: Mapped[int] = mapped_column(ForeignKey("parish.id"), index=True)
    donor_id: Mapped[int] = mapped_column(ForeignKey("donor.id"))
    rule: Mapped[str] = mapped_column(String(40))  # birthday, anniversary, thank_you, check_in, will_review, life_event
    reason: Mapped[str] = mapped_column(String(200))
    due_on: Mapped[date] = mapped_column(Date)
    status: Mapped[TaskStatus] = mapped_column(Enum(TaskStatus), default=TaskStatus.open)
    snoozed_until: Mapped[date | None] = mapped_column(Date, nullable=True)
    completed_by: Mapped[int | None] = mapped_column(ForeignKey("user.id"), nullable=True)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

    donor: Mapped[Donor] = relationship()


class LetterBatch(Base):
    """One letter written once and sent to many households (e.g. a Christmas note to every legacy member)."""

    __tablename__ = "letter_batch"
    id: Mapped[int] = mapped_column(primary_key=True)
    parish_id: Mapped[int] = mapped_column(ForeignKey("parish.id"), index=True)
    title: Mapped[str] = mapped_column(String(160))
    template_key: Mapped[str] = mapped_column(String(40))
    created_by: Mapped[int | None] = mapped_column(ForeignKey("user.id"), nullable=True)
    created_on: Mapped[date] = mapped_column(Date)


class Letter(Base):
    """Donor care: Vested drafts (automatically or by hand), the pastor approves, the office mails or emails it."""

    __tablename__ = "letter"
    id: Mapped[int] = mapped_column(primary_key=True)
    parish_id: Mapped[int] = mapped_column(ForeignKey("parish.id"), index=True)
    donor_id: Mapped[int] = mapped_column(ForeignKey("donor.id"))
    task_id: Mapped[int | None] = mapped_column(ForeignKey("task.id"), nullable=True, unique=True)  # set for automatic letters
    batch_id: Mapped[int | None] = mapped_column(ForeignKey("letter_batch.id"), nullable=True)  # set for hand-written ones
    kind: Mapped[str] = mapped_column(String(30))  # template key: thank_you, birthday, check_in, christmas, blank...
    subject: Mapped[str] = mapped_column(String(200), default="")
    body: Mapped[str] = mapped_column(Text)
    delivery: Mapped[Delivery] = mapped_column(Enum(Delivery), default=Delivery.mail)
    status: Mapped[LetterStatus] = mapped_column(Enum(LetterStatus), default=LetterStatus.draft)
    drafted_on: Mapped[date] = mapped_column(Date)
    created_by: Mapped[int | None] = mapped_column(ForeignKey("user.id"), nullable=True)
    approved_by: Mapped[int | None] = mapped_column(ForeignKey("user.id"), nullable=True)
    approved_on: Mapped[date | None] = mapped_column(Date, nullable=True)
    sent_on: Mapped[date | None] = mapped_column(Date, nullable=True)

    donor: Mapped[Donor] = relationship()
    task: Mapped["Task | None"] = relationship()
    batch: Mapped[LetterBatch | None] = relationship()


class LegacyResponse(Base):
    """What a parishioner sent from the parish's public legacy page."""

    __tablename__ = "legacy_response"
    id: Mapped[int] = mapped_column(primary_key=True)
    parish_id: Mapped[int] = mapped_column(ForeignKey("parish.id"), index=True)
    donor_id: Mapped[int | None] = mapped_column(ForeignKey("donor.id"), nullable=True)
    name: Mapped[str] = mapped_column(String(160))
    email: Mapped[str] = mapped_column(String(160), default="")
    phone: Mapped[str] = mapped_column(String(40), default="")
    wants_attorney: Mapped[bool] = mapped_column(default=False)
    backup_beneficiary: Mapped[bool] = mapped_column(default=False)
    already_included: Mapped[bool] = mapped_column(default=False)  # "I've put the parish in my plan"
    fund_id: Mapped[int | None] = mapped_column(ForeignKey("fund.id"), nullable=True)
    note: Mapped[str] = mapped_column(Text, default="")
    received_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)


class Interaction(Base):
    __tablename__ = "interaction"
    id: Mapped[int] = mapped_column(primary_key=True)
    parish_id: Mapped[int] = mapped_column(ForeignKey("parish.id"), index=True)
    donor_id: Mapped[int] = mapped_column(ForeignKey("donor.id"))
    kind: Mapped[InteractionKind] = mapped_column(Enum(InteractionKind))
    date: Mapped[date] = mapped_column(Date)
    user_id: Mapped[int | None] = mapped_column(ForeignKey("user.id"), nullable=True)
    note: Mapped[str] = mapped_column(String(300), default="")

    donor: Mapped[Donor] = relationship()


class Campaign(Base):
    """A Legacy Sunday: two weekends at Mass plus follow-up meetings."""

    __tablename__ = "campaign"
    id: Mapped[int] = mapped_column(primary_key=True)
    parish_id: Mapped[int] = mapped_column(ForeignKey("parish.id"), index=True)
    first_weekend: Mapped[date] = mapped_column(Date)
    second_weekend: Mapped[date | None] = mapped_column(Date, nullable=True)
    households_reached: Mapped[int] = mapped_column(Integer, default=0)
    cards: Mapped[int] = mapped_column(Integer, default=0)
    meetings: Mapped[int] = mapped_column(Integer, default=0)
    documented_gifts: Mapped[int] = mapped_column(Integer, default=0)


class Invoice(Base):
    __tablename__ = "invoice"
    id: Mapped[int] = mapped_column(primary_key=True)
    parish_id: Mapped[int] = mapped_column(ForeignKey("parish.id"), index=True)
    kind: Mapped[str] = mapped_column(String(30))  # fee_1, fee_2, fee_3, subscription
    amount: Mapped[float] = mapped_column(Numeric(10, 2))
    invoiced_on: Mapped[date | None] = mapped_column(Date, nullable=True)
    paid_on: Mapped[date | None] = mapped_column(Date, nullable=True)


class Subscription(Base):
    __tablename__ = "subscription"
    id: Mapped[int] = mapped_column(primary_key=True)
    parish_id: Mapped[int] = mapped_column(ForeignKey("parish.id"), unique=True)
    status: Mapped[SubscriptionStatus] = mapped_column(Enum(SubscriptionStatus), default=SubscriptionStatus.active)
    start_on: Mapped[date] = mapped_column(Date)
    monthly_amount: Mapped[float] = mapped_column(Numeric(8, 2), default=250)


class AuditLog(Base):
    __tablename__ = "audit_log"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int | None] = mapped_column(ForeignKey("user.id"), nullable=True)
    parish_id: Mapped[int | None] = mapped_column(ForeignKey("parish.id"), nullable=True)
    action: Mapped[str] = mapped_column(String(200))
    at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
