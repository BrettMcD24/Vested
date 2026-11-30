"""Donor care letters. Vested writes them (automatically for dates, or by hand for anything else);
the pastor approves; the office mails or emails them.

Templates use merge fields, filled in per household when the drafts are created:
  {first_names}  {household}  {parish}  {town}  {pastor}  {fund}
"""

from datetime import date

from .models import Delivery, Donor, Letter, Parish, Task

SIGN_OFF = "With gratitude and prayers,\n\n{pastor}\n{parish}, {town}"

TEMPLATES: dict[str, dict] = {
    "thank_you": {
        "label": "Thank-you for a planned gift",
        "subject": "Thank you for remembering {parish}",
        "body": (
            "Dear {first_names},\n\n"
            "Thank you for remembering {parish} in your plans. Few things say more about what you love than what "
            "you choose to pass on, and your gift will help this parish welcome the families who come after us, "
            "just as earlier parishioners did for us.\n\n"
            "You are now part of our legacy society. If you ever want to talk about your plans or update them, "
            "the parish office is always glad to help.\n\n" + SIGN_OFF
        ),
    },
    "birthday": {
        "label": "Birthday card",
        "subject": "Happy birthday from {parish}",
        "body": (
            "Dear {first_names},\n\n"
            "Happy birthday from all of us at {parish}. We are grateful for you and for all you give to this "
            "parish family. You will be in our prayers this week.\n\n" + SIGN_OFF
        ),
    },
    "anniversary": {
        "label": "Anniversary card",
        "subject": "Happy anniversary from {parish}",
        "body": (
            "Dear {first_names},\n\n"
            "Congratulations on your wedding anniversary. Thank you for the witness of your marriage to our "
            "parish. May God continue to bless your years together.\n\n" + SIGN_OFF
        ),
    },
    "check_in": {
        "label": "Check-in",
        "subject": "Thinking of you at {parish}",
        "body": (
            "Dear {first_names},\n\n"
            "I wanted to write simply to say we are thinking of you and grateful for you. If anything has changed "
            "in your family, or if you have any questions about the plans you made after Legacy Sunday, the parish "
            "office would be glad to hear from you.\n\n" + SIGN_OFF
        ),
    },
    "legacy_society": {
        "label": "Legacy society update",
        "subject": "An update for our legacy society",
        "body": (
            "Dear {first_names},\n\n"
            "As a member of the {parish} legacy society, you are part of something that will outlast all of us. "
            "This year more parishioners joined you in remembering the parish in their plans, and every one of "
            "those gifts helps the parish welcome the families who come after us.\n\n"
            "Thank you for your faith in the future of {parish}.\n\n" + SIGN_OFF
        ),
    },
    "christmas": {
        "label": "Christmas greeting",
        "subject": "A blessed Christmas from {parish}",
        "body": (
            "Dear {first_names},\n\n"
            "As we prepare to celebrate the birth of Christ, I give thanks for you and for all you have given to "
            "{parish}. May the peace of this season fill your home.\n\n" + SIGN_OFF
        ),
    },
    "will_review": {
        "label": "Will review reminder",
        "subject": "A gentle reminder from {parish}",
        "body": (
            "Dear {first_names},\n\n"
            "It has been a few years since you made your plans, and families change. If it would help, this may be "
            "a good time to look over your will or beneficiary forms with your attorney. The parish office can put "
            "you in touch with one of our partner attorneys.\n\n" + SIGN_OFF
        ),
    },
    "blank": {
        "label": "Blank letter",
        "subject": "",
        "body": "Dear {first_names},\n\n\n\n" + SIGN_OFF,
    },
}

AUTO_RULES = {"thank_you", "birthday", "anniversary"}  # dates that get a drafted letter automatically


def merge(text: str, donor: Donor, parish: Parish, fund_name: str | None = None) -> str:
    values = {
        "first_names": donor.first_names or donor.household_name,
        "household": donor.household_name,
        "parish": parish.name,
        "town": parish.town,
        "pastor": parish.pastor_name,
        "fund": fund_name.lower() if fund_name else "the parish's general needs",
    }
    out = text
    for k, v in values.items():
        out = out.replace("{" + k + "}", v)
    return out


def default_delivery(donor: Donor) -> Delivery:
    """Email only for people who asked for it and gave an address; everyone else gets paper."""
    return Delivery.email if donor.preferred_contact == "email" and donor.email else Delivery.mail


def draft_for_task(task: Task, donor: Donor, parish: Parish, fund_name: str | None = None) -> Letter | None:
    if task.rule not in AUTO_RULES:
        return None
    t = TEMPLATES[task.rule]
    body = t["body"]
    if task.rule == "thank_you" and fund_name and fund_name != "General parish needs":
        body = body.replace("in your plans.", f"in your plans and for choosing to support the {fund_name.lower()}.", 1)
    return Letter(
        parish_id=parish.id, donor_id=donor.id, task_id=task.id, kind=task.rule,
        subject=merge(t["subject"], donor, parish, fund_name), body=merge(body, donor, parish, fund_name),
        delivery=default_delivery(donor), drafted_on=date.today(),
    )
