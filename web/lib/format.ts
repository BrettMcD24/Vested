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

// ---- Dates for people, not databases ----

const MONTHS_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export function longDate(iso: string | null | undefined): string {
  if (!iso) return "";
  const [, m, d] = iso.split("-").map(Number);
  return `${MONTHS_LONG[m - 1]} ${d}`;
}

export function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function addDaysIso(iso: string, n: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

// Next time a yearly date (birthday, anniversary) comes around, on or after today
export function nextOccurrence(iso: string | null | undefined, today = todayIso()): string | null {
  if (!iso) return null;
  const [, m, d] = iso.split("-").map(Number);
  const year = Number(today.slice(0, 4));
  for (const y of [year, year + 1]) {
    const candidate = `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    if (candidate >= today) return candidate;
  }
  return null;
}

export function upcomingOccasion(birthday: string | null, anniversary: string | null): { label: string; date: string } | null {
  const b = nextOccurrence(birthday);
  const a = nextOccurrence(anniversary);
  if (!b && !a) return null;
  if (b && (!a || b <= a)) return { label: "Birthday", date: b };
  return { label: "Anniversary", date: a! };
}

export const CONTACT_LABELS: Record<string, string> = { mail: "Postal mail", email: "Email", phone: "Phone" };

// Household-facing words for legacy status
export const LEGACY_STATUS: Record<string, { label: string; tone: "neutral" | "waiting" | "ready" | "brand" }> = {
  stopped_at_table: { label: "Stopped at a table", tone: "neutral" },
  took_language: { label: "Took bequest language", tone: "neutral" },
  acted: { label: "Acted on it", tone: "waiting" },
  told_parish: { label: "Legacy member", tone: "brand" },
  received: { label: "Gift received", tone: "ready" },
};

// "Nov 6" whatever the year, for dates that come around every year
export function monthDay(iso: string | null | undefined): string {
  if (!iso) return "";
  const [, m, d] = iso.split("-").map(Number);
  return `${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][m - 1]} ${d}`;
}

// "Monday, November 30"
export function weekdayDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
}

// Monday of the week containing iso
export function mondayOf(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  return addDaysIso(iso, -((dt.getDay() + 6) % 7));
}
