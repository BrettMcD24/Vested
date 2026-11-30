"use client";

// A household at a glance, without leaving the page: contact details, the occasions coming up,
// what we've sent them before, and the card or letter on its way to them now.
import useSWR from "swr";
import { useEffect, useRef } from "react";
import { ArrowUpRight, Mail, MapPin, PenLine, Phone, X } from "lucide-react";
import { swrFetcher } from "@/lib/api";
import { CONTACT_LABELS, LEGACY_STATUS, longDate, nextOccurrence, shortDate, todayIso } from "@/lib/format";
import type { DonorDetail, Letter, WeekTask } from "@/lib/types";
import { useUser } from "./user-context";
import { LetterSheet, letterDate } from "./letter-sheet";
import { Avatar, ButtonLink, ErrorState, Pill, Skeleton, StatusDot } from "./ui";
import { describeTask, taskStatus } from "./outreach-row";

const KIND_LABEL: Record<string, string> = { card: "Card", letter: "Letter", call: "Call", email: "Email", visit: "Visit", note: "Note", meeting: "Meeting" };

export function HouseholdDrawer({ task, parishId, onClose }: { task: WeekTask | null; parishId: string; onClose: () => void }) {
  const open = task !== null;
  const closeRef = useRef<HTMLButtonElement>(null);
  const returnTo = useRef<Element | null>(null);

  // Escape closes; focus moves into the drawer and back to where it came from
  useEffect(() => {
    if (!open) return;
    returnTo.current = document.activeElement;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      (returnTo.current as HTMLElement | null)?.focus?.();
    };
  }, [open, onClose]);

  return (
    <div aria-hidden={!open} className={`fixed inset-0 z-40 ${open ? "" : "pointer-events-none"}`}>
      <div onClick={onClose} className={`absolute inset-0 bg-ink/20 transition-opacity duration-200 ${open ? "opacity-100" : "opacity-0"}`} />
      <aside role="dialog" aria-modal="true" aria-label={task ? `${task.household}` : "Household"}
             className={`absolute inset-y-0 right-0 flex w-full max-w-[480px] flex-col border-l border-line bg-surface shadow-[-8px_0_24px_rgba(41,39,36,0.08)] transition-transform duration-200 ease-out motion-reduce:transition-none ${open ? "translate-x-0" : "translate-x-full"}`}>
        <div className="flex items-center justify-between border-b border-line px-5 py-3">
          <span className="text-meta font-semibold text-ink-2">Household</span>
          <button ref={closeRef} type="button" onClick={onClose} aria-label="Close"
                  className="flex h-8 w-8 items-center justify-center rounded-control text-ink-2 hover:bg-hover hover:text-ink">
            <X size={18} />
          </button>
        </div>
        {task && <DrawerBody key={task.id} task={task} parishId={parishId} />}
      </aside>
    </div>
  );
}

function DrawerBody({ task, parishId }: { task: WeekTask; parishId: string }) {
  const { user } = useUser();
  const { data: d, error, mutate } = useSWR<DonorDetail>(user ? [`/api/donors/${task.donor_id}`, user.id] : null, swrFetcher);
  // The piece going to them now: this task's letter, or else the newest one not yet sent
  const pendingId = task.letter_id ?? d?.letters?.find((l) => l.status !== "sent")?.id ?? null;
  const { data: letter } = useSWR<Letter>(user && pendingId ? [`/api/letters/${pendingId}`, user.id] : null, swrFetcher);

  if (error) return <div className="p-5"><ErrorState error={error} onRetry={() => mutate()} /></div>;
  if (!d) {
    return (
      <div className="space-y-3 p-5">
        <Skeleton className="h-8 w-2/3" /><Skeleton className="h-4 w-1/2" /><Skeleton className="mt-6 h-24 w-full" /><Skeleton className="h-40 w-full" />
      </div>
    );
  }

  const stage = d.intentions[0]?.stage;
  const status = stage ? LEGACY_STATUS[stage] : null;
  const today = todayIso();
  const occasions = [
    d.birthday && { label: "Birthday", date: nextOccurrence(d.birthday, today)! },
    d.anniversary && { label: "Wedding anniversary", date: nextOccurrence(d.anniversary, today)! },
  ].filter(Boolean).sort((a, b) => (a as { date: string }).date.localeCompare((b as { date: string }).date)) as { label: string; date: string }[];
  const history = [
    ...(d.letters ?? []).filter((l) => l.status === "sent").map((l) => ({ key: `l${l.id}`, date: l.sent_on ?? l.drafted_on ?? "", what: l.subject || "Letter", kind: l.delivery === "email" ? "Email" : "Letter" })),
    ...d.timeline.filter((x) => x.kind !== "letter").map((x) => ({ key: `i${x.id}`, date: x.date, what: x.note, kind: KIND_LABEL[x.kind] ?? x.kind })),
  ].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6);
  const st = taskStatus(task);

  return (
    <>
      <div className="flex-1 overflow-y-auto">
        <header className="flex items-start gap-3 px-5 pb-4 pt-5">
          <Avatar name={d.household_name} size="lg" />
          <div className="min-w-0">
            <h2 className="font-display text-[24px] leading-tight text-ink">{d.household_name}</h2>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-meta text-ink-2">
              {status && <Pill tone={status.tone}>{status.label}</Pill>}
              {d.anonymous && <span>Prefers to stay anonymous</span>}
            </div>
          </div>
        </header>

        {task.id > 0 && <section className="border-t border-line px-5 py-4">
          <p className="text-meta text-ink-2">This week</p>
          <p className="mt-0.5 font-semibold text-ink">{describeTask(task)}</p>
          <div className="mt-1 flex items-center gap-3">
            <StatusDot tone={st.tone}>{st.text}</StatusDot>
            <span className={`text-meta ${task.overdue ? "font-semibold text-overdue" : "text-ink-2"}`}>
              {task.overdue ? "Overdue since" : "Due"} {shortDate(task.due_on)}
            </span>
          </div>
        </section>}

        <section className="border-t border-line px-5 py-4">
          <h3 className="text-[13px] font-semibold text-ink-2">Contact</h3>
          <dl className="mt-2 space-y-1.5 text-sm">
            <Row icon={<MapPin size={14} />} label="Address">{d.address || "—"}</Row>
            <Row icon={<Phone size={14} />} label="Phone">{d.phone ? <a className="hover:underline" href={`tel:${d.phone}`}>{d.phone}</a> : "—"}</Row>
            <Row icon={<Mail size={14} />} label="Email">{d.email ? <a className="hover:underline" href={`mailto:${d.email}`}>{d.email}</a> : "—"}</Row>
          </dl>
          <p className="mt-2 text-meta text-ink-2">Prefers {(CONTACT_LABELS[d.preferred_contact] ?? d.preferred_contact).toLowerCase()}</p>
        </section>

        <section className="border-t border-line px-5 py-4">
          <h3 className="text-[13px] font-semibold text-ink-2">Upcoming occasions</h3>
          {occasions.length ? (
            <ul className="mt-2 space-y-1 text-sm">
              {occasions.map((o) => (
                <li key={o.label} className="flex justify-between gap-3">
                  <span className="text-ink">{o.label}</span>
                  <span className="tabular-nums text-ink-2">{longDate(o.date)}</span>
                </li>
              ))}
            </ul>
          ) : <p className="mt-2 text-sm text-ink-2">No birthday or anniversary on file.</p>}
        </section>

        {letter && (
          <section className="border-t border-line px-5 py-4">
            <div className="flex items-baseline justify-between gap-3">
              <h3 className="text-[13px] font-semibold text-ink-2">
                {letter.kind === "birthday" || letter.kind === "anniversary" ? "The card they're receiving" : "The letter they're receiving"}
              </h3>
              <StatusDot tone={letter.status === "draft" ? "waiting" : "ready"}>
                {letter.status === "draft" ? "With the pastor" : letter.delivery === "email" ? "Signed · by email" : "Signed · by mail"}
              </StatusDot>
            </div>
            <div className="mt-3 max-h-[340px] overflow-hidden rounded-control border border-line bg-canvas p-3">
              <div className="origin-top scale-[0.82]">
                <LetterSheet compact parishName={letter.parish_name} parishTown={letter.parish_town} date={letterDate()}
                             recipient={letter.household} address={letter.address} body={letter.body} />
              </div>
            </div>
            <a href={`/parish/${parishId}/letters/print?id=${letter.id}`} target="_blank" rel="noreferrer"
               className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-burgundy hover:underline">
              Open full size <ArrowUpRight size={14} />
            </a>
          </section>
        )}

        <section className="border-t border-line px-5 py-4">
          <h3 className="text-[13px] font-semibold text-ink-2">Previous correspondence</h3>
          {history.length ? (
            <ol className="mt-2 space-y-2.5">
              {history.map((h) => (
                <li key={h.key} className="text-sm leading-snug">
                  <div className="text-ink">{h.what}</div>
                  <div className="text-meta text-ink-3">{h.kind} · {shortDate(h.date)}</div>
                </li>
              ))}
            </ol>
          ) : <p className="mt-2 text-sm text-ink-2">Nothing sent yet.</p>}
        </section>
      </div>

      <footer className="flex gap-2 border-t border-line px-5 py-3">
        <ButtonLink variant="primary" href={`/parish/${parishId}/correspondence/new?to=${d.id}`}><PenLine size={15} /> Write letter</ButtonLink>
        <ButtonLink href={`/parish/${parishId}/households/${d.id}`}>Open full profile</ButtonLink>
      </footer>
    </>
  );
}

function Row({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-2">
      <dt className="mt-0.5 text-ink-3"><span className="sr-only">{label}</span>{icon}</dt>
      <dd className="min-w-0 break-words text-ink">{children}</dd>
    </div>
  );
}
