"use client";

// One person to reach this week. The checkbox completes it (with Undo); one primary action that fits
// where the letter is; everything else in the overflow menu.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Check } from "lucide-react";
import { apiSend } from "@/lib/api";
import { longDate, shortDate } from "@/lib/format";
import type { WeekTask } from "@/lib/types";
import { useToast } from "./toast";
import { Avatar, Button, ButtonLink, OverflowMenu, Pill, type MenuItem, type PillTone } from "./ui";

const OCCASION: Record<string, string> = { birthday: "Birthday", anniversary: "Anniversary" };
const PIECE: Record<string, string> = { birthday: "Card", anniversary: "Card", thank_you: "Thank-you letter" };
const SHORT: Record<string, string> = { birthday: "card", anniversary: "card" }; // for button labels

function describe(t: WeekTask): string {
  if (t.occasion_on && OCCASION[t.rule]) return `${OCCASION[t.rule]} · ${longDate(t.occasion_on)}`;
  if (t.rule === "thank_you") return "Told the parish their gift is in their plan";
  if (t.rule === "check_in") return "Six-month check-in after Legacy Sunday";
  if (t.rule === "will_review") return "Three years since they made their plans";
  if (t.rule === "life_event") return t.reason.replace(/^Follow up after/, "Following up after");
  if (t.rule === "legacy_page") return t.reason.replace(/^Legacy page: /, "From the legacy page: ");
  return t.reason;
}

function status(t: WeekTask): { text: string; tone: PillTone } | null {
  const piece = PIECE[t.rule] ?? "Letter";
  if (t.letter_status === "draft") return { text: `${piece} with the pastor`, tone: "waiting" };
  if (t.letter_status === "approved") {
    return { text: t.letter_delivery === "email" ? `${piece} signed · ready to email` : `${piece} signed · ready to print`, tone: "ready" };
  }
  return null;
}

export function OutreachRow({ task: t, parishId, onChange }: { task: WeekTask; parishId: string; onChange: () => void }) {
  const toast = useToast();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [doneLocally, setDoneLocally] = useState(false);
  const st = status(t);
  const piece = PIECE[t.rule] ?? "letter";
  const household = `/parish/${parishId}/households/${t.donor_id}`;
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

  // One primary action, chosen by where the letter is
  let primary: React.ReactNode = null;
  if (t.letter_status === "draft" && letterView) {
    primary = <ButtonLink size="sm" href={letterView} target="_blank">View {SHORT[t.rule] ?? "letter"}</ButtonLink>;
  } else if (t.letter_status === "approved" && t.letter_delivery === "email") {
    primary = <Button size="sm" variant="primary" disabled={busy} onClick={sendEmail}>Send email</Button>;
  } else if (t.letter_status === "approved" && letterView) {
    primary = <ButtonLink size="sm" variant="primary" href={letterView} target="_blank">Print {SHORT[t.rule] ?? "letter"}</ButtonLink>;
  } else if (t.rule === "will_review") {
    primary = <ButtonLink size="sm" href={`/parish/${parishId}/correspondence/new?to=${t.donor_id}&template=will_review`}>Write letter</ButtonLink>;
  } else {
    primary = <Button size="sm" disabled={busy} onClick={() => complete(`Called: ${describe(t)}`, `Call logged for ${t.household}`)}>Log call</Button>;
  }

  const menu: MenuItem[] = [];
  if (t.letter_status === "approved" && t.letter_delivery === "mail") {
    menu.push({ label: "Mark as mailed", onSelect: () => complete(undefined, `${piece} to ${t.household} marked mailed`) });
  }
  menu.push({ label: "Snooze a week", onSelect: snooze });
  if (t.letter_status === null && t.rule !== "will_review") {
    menu.push({ label: "Write a letter instead", onSelect: () => router.push(`/parish/${parishId}/correspondence/new?to=${t.donor_id}`) });
  }
  menu.push({ label: "Open household", onSelect: () => router.push(household) });
  menu.push({ label: "Mark done without logging", onSelect: () => complete("Marked done") });

  const label = t.letter_status === "approved" && t.letter_delivery === "mail" ? `Mark ${piece.toLowerCase()} to ${t.household} as mailed` : `Mark ${t.household} done`;

  return (
    <li className={`group flex items-center gap-3 px-4 py-3 transition-colors hover:bg-canvas ${doneLocally ? "opacity-50" : ""}`}>
      <button type="button" role="checkbox" aria-checked={doneLocally} aria-label={label} disabled={busy || doneLocally}
              onClick={() => complete(undefined, t.letter_status === "approved" && t.letter_delivery === "mail" ? `${piece} to ${t.household} marked mailed` : undefined)}
              className={`flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border transition-colors ${doneLocally ? "border-success bg-success text-white" : "border-line-strong text-transparent hover:border-success hover:text-success"}`}>
        <Check size={12} strokeWidth={3} />
      </button>
      <span className="hidden sm:contents"><Avatar name={t.household} /></span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <Link href={household} className="truncate font-semibold text-ink hover:underline">{t.household}</Link>
          {st && <Pill tone={st.tone}>{st.text}</Pill>}
        </div>
        <div className="truncate text-meta text-ink-2">
          {describe(t)}
          {t.rule !== "birthday" && t.rule !== "anniversary" && t.preferred_contact === "phone" && t.phone ? ` · ${t.phone}` : ""}
        </div>
      </div>
      <div className={`hidden w-28 shrink-0 text-right text-meta tabular-nums sm:block ${t.overdue ? "font-semibold text-overdue" : "text-ink-2"}`}>
        {t.overdue ? `Overdue · ${shortDate(t.due_on)}` : `Due ${shortDate(t.due_on)}`}
      </div>
      <div className="flex shrink-0 items-center gap-1">
        {primary}
        <OverflowMenu items={menu} label={`More for ${t.household}`} />
      </div>
    </li>
  );
}
