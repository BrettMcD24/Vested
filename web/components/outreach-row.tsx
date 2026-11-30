"use client";

// One person to reach this week, as a quiet table row: household and occasion, a status dot, the due date,
// and one action that fits where the letter is. The circle completes it (with Undo); the rest is in the menu.
// Clicking the name opens the household drawer instead of leaving the page.
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Check, FileText, Mail, PenLine, Phone, Printer } from "lucide-react";
import { apiSend } from "@/lib/api";
import { monthDay, shortDate } from "@/lib/format";
import type { WeekTask } from "@/lib/types";
import { useToast } from "./toast";
import { OverflowMenu, StatusDot, type MenuItem, type PillTone } from "./ui";

const OCCASION: Record<string, string> = { birthday: "Birthday", anniversary: "Anniversary" };
const PIECE: Record<string, string> = { birthday: "Card", anniversary: "Card", thank_you: "Thank-you letter" };
const SHORT: Record<string, string> = { birthday: "card", anniversary: "card" };

// What the row is about, in a few plain words
export function describeTask(t: WeekTask): string {
  if (t.occasion_on && OCCASION[t.rule]) return `${OCCASION[t.rule]} · ${monthDay(t.occasion_on)}`;
  if (t.rule === "thank_you") return "Thank-you for their gift";
  if (t.rule === "check_in") return "Six-month check-in";
  if (t.rule === "will_review") return "Three-year will review";
  if (t.rule === "life_event") return t.reason.replace(/^Follow up after/, "After");
  if (t.rule === "legacy_page") return t.reason.replace(/^Legacy page: /, "From the legacy page: ");
  return t.reason;
}

export function taskStatus(t: WeekTask): { text: string; tone: PillTone } {
  if (t.done) return { text: "Done", tone: "ready" };
  if (t.letter_status === "draft") return { text: "With pastor", tone: "waiting" };
  if (t.letter_status === "approved") return { text: t.letter_delivery === "email" ? "Ready to email" : "Ready to print", tone: "ready" };
  if (t.letter_status === "sent") return { text: "Sent", tone: "neutral" };
  if (t.rule === "will_review") return { text: "Letter to write", tone: "neutral" };
  return { text: t.preferred_contact === "email" ? "Email or call" : "Call", tone: "neutral" };
}

// Columns shared with the header row in the page
export const QUEUE_COLS = "grid grid-cols-[20px_minmax(0,1fr)_auto_28px] items-center gap-x-3 sm:grid-cols-[20px_minmax(0,1.6fr)_minmax(0,1fr)_88px_112px_28px]";

const actionClass =
  "inline-flex h-8 items-center gap-1.5 rounded-control px-2 text-[13px] font-semibold text-ink-2 transition-colors hover:bg-hover hover:text-ink disabled:opacity-50";

export function OutreachRow({ task: t, parishId, onChange, onOpen }: {
  task: WeekTask; parishId: string; onChange: () => void; onOpen: (t: WeekTask) => void;
}) {
  const toast = useToast();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [doneLocally, setDoneLocally] = useState(false);
  const done = t.done || doneLocally;
  const st = taskStatus(t);
  const piece = PIECE[t.rule] ?? "letter";
  const letterView = t.letter_id ? `/parish/${parishId}/letters/print?id=${t.letter_id}` : null;

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      toast.show(e instanceof Error ? e.message : "That didn't work", { tone: "error" });
    } finally {
      setBusy(false);
      onChange();
    }
  }

  const complete = (note?: string, message = `Done: ${t.household}`) => run(async () => {
    setDoneLocally(true);
    const res = await apiSend<{ interaction_id: number }>(`/api/tasks/${t.id}/complete`, "POST", note ? { note } : undefined);
    toast.show(message, {
      undo: async () => {
        await apiSend(`/api/tasks/${t.id}/reopen`, "POST", { interaction_id: res.interaction_id });
        setDoneLocally(false);
        onChange();
      },
    });
  });

  const snooze = () => run(async () => {
    const res = await apiSend<{ snoozed_until: string }>(`/api/tasks/${t.id}/snooze`, "POST");
    toast.show(`${t.household} moved to ${shortDate(res.snoozed_until)}`, {
      undo: async () => { await apiSend(`/api/tasks/${t.id}/reopen`, "POST"); onChange(); },
    });
  });

  const sendEmail = () => run(async () => {
    const res = await apiSend<{ interaction_ids: number[] }>(`/api/letters/${t.letter_id}/send`, "POST");
    toast.show(`${piece} emailed to ${t.household} (simulated in the demo)`, {
      undo: async () => {
        await apiSend(`/api/parishes/${parishId}/letters/unsend`, "POST", { ids: [t.letter_id], interaction_ids: res.interaction_ids });
        onChange();
      },
    });
  });

  // One quiet action, chosen by where the letter is
  let action: React.ReactNode = null;
  if (done) {
    action = <span className="px-2 text-meta text-ink-3">{t.completed_on ? shortDate(t.completed_on) : "Today"}</span>;
  } else if (t.letter_status === "approved" && t.letter_delivery === "email") {
    action = <button type="button" className={`${actionClass} text-burgundy`} disabled={busy} onClick={sendEmail}><Mail size={15} /> Send</button>;
  } else if (t.letter_status === "approved" && letterView) {
    action = <a className={`${actionClass} text-burgundy`} href={letterView} target="_blank" rel="noreferrer"><Printer size={15} /> Print</a>;
  } else if (t.letter_status === "draft" && letterView) {
    action = <a className={actionClass} href={letterView} target="_blank" rel="noreferrer"><FileText size={15} /> View {SHORT[t.rule] ?? "letter"}</a>;
  } else if (t.rule === "will_review") {
    action = <button type="button" className={actionClass} onClick={() => router.push(`/parish/${parishId}/correspondence/new?to=${t.donor_id}&template=will_review`)}><PenLine size={15} /> Write</button>;
  } else {
    action = <button type="button" className={actionClass} disabled={busy} onClick={() => complete(`Called: ${describeTask(t)}`, `Call logged for ${t.household}`)}><Phone size={15} /> Log call</button>;
  }

  const menu: MenuItem[] = [{ label: "Preview household", onSelect: () => onOpen(t) }];
  if (!done) {
    if (t.letter_status === "approved" && t.letter_delivery === "mail") {
      menu.push({ label: "Mark as mailed", onSelect: () => complete(undefined, `${piece} to ${t.household} marked mailed`) });
    }
    menu.push({ label: "Snooze a week", onSelect: snooze });
    if (t.letter_status === null && t.rule !== "will_review") {
      menu.push({ label: "Write a letter instead", onSelect: () => router.push(`/parish/${parishId}/correspondence/new?to=${t.donor_id}`) });
    }
    menu.push({ label: "Mark done without logging", onSelect: () => complete("Marked done") });
  }
  menu.push({ label: "Open full profile", onSelect: () => router.push(`/parish/${parishId}/households/${t.donor_id}`) });

  const checkLabel = t.letter_status === "approved" && t.letter_delivery === "mail" ? `Mark ${piece.toLowerCase()} to ${t.household} as mailed` : `Mark ${t.household} done`;

  return (
    <li className={`${QUEUE_COLS} px-4 py-2.5 transition-colors hover:bg-canvas ${done ? "text-ink-3" : ""}`}>
      <button type="button" role="checkbox" aria-checked={done} aria-label={checkLabel} disabled={busy || done}
              onClick={() => complete(undefined, t.letter_status === "approved" && t.letter_delivery === "mail" ? `${piece} to ${t.household} marked mailed` : undefined)}
              className={`flex h-[18px] w-[18px] items-center justify-center rounded-full border transition-colors ${done ? "border-success bg-success text-white" : "border-line-strong text-transparent hover:border-success hover:text-success"}`}>
        <Check size={12} strokeWidth={3} />
      </button>

      <div className="min-w-0">
        <button type="button" onClick={() => onOpen(t)}
                className={`block max-w-full truncate text-left font-semibold hover:underline ${done ? "text-ink-2 line-through decoration-ink-3/50" : "text-ink"}`}>
          {t.household}
        </button>
        <div className="truncate text-meta text-ink-2">
          {describeTask(t)}
          <span className="sm:hidden"> · <span className={t.overdue ? "text-overdue" : ""}>{st.text}</span></span>
        </div>
      </div>

      <div className="hidden min-w-0 sm:block"><StatusDot tone={st.tone}>{st.text}</StatusDot></div>

      <div className={`hidden text-meta tabular-nums sm:block ${t.overdue ? "font-semibold text-overdue" : "text-ink-2"}`}>
        {t.overdue && <span className="sr-only">Overdue, </span>}{shortDate(t.due_on)}
      </div>

      <div className="justify-self-end sm:justify-self-start">{action}</div>

      <OverflowMenu items={menu} label={`More for ${t.household}`} />
    </li>
  );
}
