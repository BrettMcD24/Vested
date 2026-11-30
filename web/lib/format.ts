// The pitch's words: stop at a table, take the language home, act, tell the parish.
export const GIFT_STAGE_LABELS: Record<string, string> = {
  stopped_at_table: "Stopped at table",
  took_language: "Took bequest language",
  acted: "Acted",
  told_parish: "Told the parish",
  received: "Gift received",
};

export const GIFT_STAGE_HELP: Record<string, string> = {
  stopped_at_table: "Stopped at a table after Mass",
  took_language: "Took the bequest language home",
  acted: "Contacted an attorney, updated a beneficiary form, or signed a will on site",
  told_parish: "Told the parish the gift is in their plan: a legacy member",
  received: "The parish received the gift",
};

// The demo label, shown on every screen
export const DEMO_NOTICE = "Illustrative demo: all St. Agnes data shown is fictional and for demonstration only.";

export const PIPELINE_LABELS: Record<string, string> = {
  prospect: "Prospect",
  contacted: "Contacted",
  meeting_held: "Meeting held",
  letter_of_intent: "Letter of intent",
  signed: "Signed",
  campaign_scheduled: "Campaign scheduled",
  campaign_done: "Campaign done",
  subscribing: "Subscribing",
  lost: "Lost",
  churned: "Churned",
};

export const GIFT_TYPE_LABELS: Record<string, string> = {
  specific_amount: "Specific amount",
  percentage: "Percentage",
  residual: "Residual estate",
  contingent: "Contingent",
  beneficiary: "Beneficiary (IRA/insurance)",
  undecided: "Undecided",
};

export const ROLE_LABELS: Record<string, string> = {
  vested_admin: "Vested team",
  business_manager: "Business manager",
  pastor: "Pastor",
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// ISO "2026-11-14" -> "Nov 14" without timezone drift
export function shortDate(iso: string | null | undefined): string {
  if (!iso) return "";
  const [y, m, d] = iso.split("-").map(Number);
  return `${MONTHS[m - 1]} ${d}${y !== new Date().getFullYear() ? `, ${y}` : ""}`;
}

export function money(n: number | null | undefined): string {
  if (n == null) return "";
  return n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
}
