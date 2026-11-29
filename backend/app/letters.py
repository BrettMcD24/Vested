"""Letter drafts. Vested writes them; the pastor approves; the office prints and mails.

Plain templates for the demo. Every draft can be edited before it is approved.
"""

from datetime import date

from .models import Donor, Letter, Parish, Task

LETTER_RULES = {"thank_you", "birthday", "anniversary"}


def _sign_off(parish: Parish) -> str:
    return f"With gratitude and prayers,\n\n{parish.pastor_name}\n{parish.name}, {parish.town}"


def draft_body(rule: str, donor: Donor, parish: Parish, fund_name: str | None = None) -> str:
    dear = f"Dear {donor.first_names},"
    if rule == "thank_you":
        purpose = f" and for choosing to support the {fund_name.lower()}" if fund_name and fund_name != "General parish needs" else ""
        return (
            f"{dear}\n\n"
            f"Thank you for remembering {parish.name} in your plans{purpose}. "
            f"Few things say more about what you love than what you choose to pass on, and your gift will help "
            f"this parish welcome the families who come after us, just as earlier parishioners did for us.\n\n"
            f"You are now part of our legacy society. If you ever want to talk about your plans or update them, "
            f"the parish office is always glad to help.\n\n"
            f"{_sign_off(parish)}"
        )
    if rule == "birthday":
        return (
            f"{dear}\n\n"
            f"Happy birthday from all of us at {parish.name}. We are grateful for you and for all you give to "
            f"this parish family. You will be in our prayers this week.\n\n"
            f"{_sign_off(parish)}"
        )
    if rule == "anniversary":
        return (
            f"{dear}\n\n"
            f"Congratulations on your wedding anniversary. Thank you for the witness of your marriage to our "
            f"parish. May God continue to bless your years together.\n\n"
            f"{_sign_off(parish)}"
        )
    raise ValueError(f"No letter template for {rule}")


def draft_for_task(task: Task, donor: Donor, parish: Parish, fund_name: str | None = None) -> Letter | None:
    if task.rule not in LETTER_RULES:
        return None
    return Letter(
        parish_id=parish.id, donor_id=donor.id, task_id=task.id, kind=task.rule,
        body=draft_body(task.rule, donor, parish, fund_name), drafted_on=date.today(),
    )
