export const GIFT_STAGE_LABELS: Record<string, string> = {
  interested: "Interested",
  card_returned: "Card returned",
  met: "Met",
  documented: "Documented",
  confirmed: "Confirmed in writing",
  received: "Gift received",
};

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
