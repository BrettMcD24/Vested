"use client";

// This week: what the parish office needs to do, and who has a birthday or anniversary coming.
// Two columns that grow with the screen: the work on the left, the parish at a glance on the right.
import Link from "next/link";
import { usePathname, useParams, useRouter, useSearchParams } from "next/navigation";
import useSWR from "swr";
import { useCallback, useMemo, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { apiSend, swrFetcher } from "@/lib/api";
import { addDaysIso, mondayOf, shortDate, todayIso, weekdayDate } from "@/lib/format";
import type { Occasion, ParishDashboard, WeekTask } from "@/lib/types";
import { useUser } from "@/components/user-context";
import { useToast } from "@/components/toast";
import { Button, ButtonLink, EmptyState, ErrorState, LoadingRows, Panel, Skeleton, TextTabs } from "@/components/ui";
import { OutreachRow, QUEUE_COLS } from "@/components/outreach-row";
import { HouseholdDrawer } from "@/components/household-drawer";
import { LegacyOverview } from "@/components/legacy-overview";
import { PastorHome } from "@/components/pastor-home";

type Filter = "all" | "attention" | "ready" | "pastor" | "done";

export default function ThisWeekPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useUser();
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const week = params.get("week");
  const url = `/api/parishes/${id}/dashboard${week ? `?week=${week}` : ""}`;
  const { data, error, mutate } = useSWR<ParishDashboard>(user ? [url, user.id] : null, swrFetcher, { keepPreviousData: true });
  const [filter, setFilter] = useState<Filter>("all");
  const [preview, setPreview] = useState<WeekTask | null>(null);
  const close = useCallback(() => setPreview(null), []);

  if (user?.role === "pastor") return <PastorHome parishId={id} dashboard={data} onChange={mutate} />;

  const goTo = (monday: string | null) => {
    const thisMonday = mondayOf(todayIso());
    router.replace(!monday || monday === thisMonday ? pathname : `${pathname}?week=${monday}`, { scroll: false });
  };

  return (
    <main className="mx-auto w-full max-w-[1600px] px-6 py-8 lg:px-8">
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div className="min-w-0">
          <h1 className="font-display text-title leading-tight text-ink">
            {data ? `${data.is_current_week ? "This week" : "The week"} at ${data.parish.name}` : "This week"}
          </h1>
          <p className="mt-1 text-sm text-ink-2">
            {data ? `${weekdayDate(data.week_start)} – ${weekdayDate(data.week_end)}` : " "}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {data && <WeekNavigator data={data} goTo={goTo} />}
          <ButtonLink variant="primary" href={`/parish/${id}/correspondence/new`}><Plus size={15} /> Write letter</ButtonLink>
        </div>
      </header>

      {error && <div className="mt-6"><ErrorState error={error} onRetry={() => mutate()} /></div>}
      {!data && !error && <Loading />}
      {data && (
        <Week data={data} parishId={id} filter={filter} setFilter={setFilter} onChange={mutate} onOpen={setPreview} />
      )}
      <HouseholdDrawer task={preview} parishId={id} onClose={close} />
    </main>
  );
}

function Loading() {
  return (
    <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(300px,360px)]">
      <div className="space-y-6">
        <Panel><Skeleton className="h-6 w-1/3" /><Skeleton className="mt-4 h-2 w-full" /></Panel>
        <Panel padded={false}><LoadingRows rows={6} /></Panel>
      </div>
      <Panel><Skeleton className="h-24 w-full" /></Panel>
    </div>
  );
}

// Previous / this week / next. The URL carries the week so it survives a refresh and the back button.
function WeekNavigator({ data, goTo }: { data: ParishDashboard; goTo: (monday: string | null) => void }) {
  const btn = "flex h-9 items-center justify-center rounded-control border border-line-strong bg-surface text-ink-2 transition-colors hover:bg-hover hover:text-ink";
  return (
    <div className="flex items-center gap-1" role="group" aria-label="Choose week">
      <button type="button" className={`${btn} w-9`} onClick={() => goTo(addDaysIso(data.week_start, -7))} aria-label="Previous week">
        <ChevronLeft size={16} />
      </button>
      <button type="button" className={`${btn} gap-1.5 px-3 text-[13px] font-semibold ${data.is_current_week ? "text-ink" : ""}`}
              onClick={() => goTo(null)} aria-pressed={data.is_current_week}>
        <CalendarDays size={15} /> {data.is_current_week ? "This week" : "Back to this week"}
      </button>
      <button type="button" className={`${btn} w-9`} onClick={() => goTo(addDaysIso(data.week_start, 7))} aria-label="Next week">
        <ChevronRight size={16} />
      </button>
    </div>
  );
}

function Week({ data, parishId, filter, setFilter, onChange, onOpen }: {
  data: ParishDashboard; parishId: string; filter: Filter; setFilter: (f: Filter) => void;
  onChange: () => void; onOpen: (t: WeekTask) => void;
}) {
  const open = useMemo(
    () => data.this_week.flatMap((g) => g.tasks).sort((a, b) => a.due_on.localeCompare(b.due_on) || a.household.localeCompare(b.household)),
    [data],
  );
  const counts: Record<Filter, number> = {
    all: open.length,
    attention: open.filter((t) => t.overdue).length,
    ready: open.filter((t) => t.letter_status === "approved").length,
    pastor: open.filter((t) => t.letter_status === "draft").length,
    done: data.done_this_week.length,
  };
  const shown = filter === "done" ? data.done_this_week : open.filter((t) =>
    filter === "all" || (filter === "attention" && t.overdue) ||
    (filter === "ready" && t.letter_status === "approved") || (filter === "pastor" && t.letter_status === "draft"));

  return (
    <div className="mt-6 grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(300px,360px)]">
      <div className="min-w-0 space-y-6">
        <div className="grid gap-6 2xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
          <WeeklyOutreach data={data} onPick={setFilter} />
          <UpcomingOccasions data={data} open={open} onOpen={onOpen} />
        </div>

        <section className="rounded-panel border border-line bg-surface" aria-label="Outreach queue">
          <div className="flex flex-wrap items-start justify-between gap-3 px-4 pt-4">
            <div>
              <h2 className="text-section font-semibold text-ink">Outreach queue</h2>
            </div>
            <BulkActions tasks={open} parishId={parishId} onChange={onChange} />
          </div>
          <div className="mt-3 border-b border-line px-4">
            <TextTabs<Filter> value={filter} onChange={setFilter} label="Filter the queue" options={[
              { value: "all", label: "All tasks", count: counts.all },
              { value: "attention", label: "Needs attention", count: counts.attention },
              { value: "ready", label: "Ready", count: counts.ready },
              { value: "pastor", label: "With pastor", count: counts.pastor },
              { value: "done", label: "Done", count: counts.done },
            ]} />
          </div>

          {shown.length > 0 && (
            <div className={`${QUEUE_COLS} hidden border-b border-line px-4 py-2 text-meta text-ink-3 sm:grid`} aria-hidden>
              <span />
              <span>Household</span>
              <span>Status</span>
              <span>Due</span>
              <span>Action</span>
              <span />
            </div>
          )}
          {shown.length === 0 ? (
            <EmptyState title={emptyTitle(filter, data.is_current_week)}>
              {filter === "all" ? "Birthdays, thank-yous and check-ins appear here as their dates come up." : "Try another filter."}
            </EmptyState>
          ) : (
            <ul className="divide-y divide-line">
              {shown.map((t) => <OutreachRow key={t.id} task={t} parishId={parishId} onChange={onChange} onOpen={onOpen} />)}
            </ul>
          )}
        </section>
      </div>

      <aside className="space-y-6">
        <LegacyOverview data={data} parishId={parishId} />
        <RecentActivity data={data} />
      </aside>
    </div>
  );
}

function emptyTitle(f: Filter, current: boolean): string {
  if (f === "done") return current ? "Nothing marked done yet this week" : "Nothing was marked done that week";
  if (f === "all") return current ? "Nobody to reach this week" : "Nothing due that week";
  return "Nothing here";
}

// Compact completion summary: how far through the week's outreach, and what needs a hand
function WeeklyOutreach({ data, onPick }: { data: ParishDashboard; onPick: (f: Filter) => void }) {
  const { done, total, attention, ready, with_pastor } = data.summary;
  const pct = total ? Math.round((done / total) * 100) : 0;
  const stats: { n: number; label: string; tone: string; filter: Filter }[] = [
    { n: attention, label: "Need attention", tone: attention ? "text-overdue" : "text-ink", filter: "attention" },
    { n: ready, label: "Ready to send", tone: ready ? "text-success" : "text-ink", filter: "ready" },
    { n: with_pastor, label: "With the pastor", tone: "text-ink", filter: "pastor" },
  ];
  return (
    <section className="rounded-panel border border-line bg-surface p-5" aria-label="Weekly outreach">
      <h2 className="text-section font-semibold text-ink">Weekly outreach</h2>
      <div className="mt-3 flex items-baseline justify-between gap-3">
        <p className="text-sm text-ink-2">
          <span className="mr-1.5 font-display text-[28px] leading-none text-burgundy">{done} of {total}</span>
          tasks completed
        </p>
        <span className="text-sm tabular-nums text-ink-2">{pct}%</span>
      </div>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-hover" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label="Outreach completed">
        <div className="h-full rounded-full bg-burgundy transition-[width] duration-500" style={{ width: `${pct}%` }} />
      </div>
      <div className="mt-4 grid grid-cols-3 gap-3 border-t border-line pt-4">
        {stats.map((s) => (
          <div key={s.label}>
            <button type="button" onClick={() => onPick(s.filter)} className="group text-left">
              <span className={`block font-display text-[24px] leading-none tabular-nums ${s.tone}`}>{s.n}</span>
              <span className="mt-1 block text-meta text-ink-2 group-hover:text-ink group-hover:underline">{s.label}</span>
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}

// Seven days, with a dot for each birthday (gold) or anniversary (burgundy). Pick a day to see who.
function UpcomingOccasions({ data, open, onOpen }: { data: ParishDashboard; open: WeekTask[]; onOpen: (t: WeekTask) => void }) {
  const days = Array.from({ length: 7 }, (_, i) => addDaysIso(data.week_start, i));
  const byDay = (d: string) => data.occasions.filter((o) => o.date === d);
  const firstBusy = days.find((d) => d >= data.today && byDay(d).length) ?? days.find((d) => byDay(d).length) ?? days[0];
  const [picked, setPicked] = useState<string | null>(null);
  const selected = picked && days.includes(picked) ? picked : firstBusy;
  const list = byDay(selected);

  // Open the drawer for an occasion: use the matching task if there is one this week, or a light stand-in
  const openOccasion = (o: Occasion) => {
    const task = open.find((t) => t.donor_id === o.donor_id && t.rule === o.kind);
    onOpen(task ?? {
      id: -o.donor_id, donor_id: o.donor_id, household: o.household, reason: "", due_on: addDaysIso(o.date, -7),
      overdue: false, preferred_contact: "", phone: "", anonymous: false, letter_id: null, letter_status: null,
      letter_delivery: null, rule: o.kind, occasion_on: o.date,     });
  };

  return (
    <section className="rounded-panel border border-line bg-surface p-5" aria-label="Upcoming occasions">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-section font-semibold text-ink">Upcoming occasions</h2>
        <div className="flex gap-3 text-meta text-ink-3">
          <span className="inline-flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-gold" />Birthday</span>
          <span className="inline-flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-burgundy" />Anniversary</span>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-7 gap-1.5" role="tablist" aria-label="Days of the week">
        {days.map((d) => {
          const occ = byDay(d);
          const isToday = d === data.today;
          const isSel = d === selected;
          const dt = new Date(`${d}T12:00:00`);
          return (
            <button key={d} type="button" role="tab" aria-selected={isSel} onClick={() => setPicked(d)}
                    aria-label={`${weekdayDate(d)}: ${occ.length ? `${occ.length} occasion${occ.length > 1 ? "s" : ""}` : "none"}`}
                    className={`flex min-h-[72px] flex-col items-center justify-center rounded-control border py-2 transition-colors ${
                      isToday ? "border-burgundy bg-burgundy text-white" : isSel ? "border-ink/30 bg-canvas text-ink" : "border-line bg-surface text-ink hover:bg-canvas"}`}>
              <span className={`text-[12px] ${isToday ? "text-white/80" : "text-ink-3"}`}>{dt.toLocaleDateString("en-US", { weekday: "short" })}</span>
              <span className="mt-0.5 text-[17px] font-semibold tabular-nums">{dt.getDate()}</span>
              <span className="mt-1 flex h-1.5 gap-0.5">
                {occ.slice(0, 4).map((o, i) => (
                  <span key={i} className={`h-1.5 w-1.5 rounded-full ${o.kind === "birthday" ? (isToday ? "bg-[#e6cf9a]" : "bg-gold") : isToday ? "bg-white" : "bg-burgundy"}`} />
                ))}
              </span>
            </button>
          );
        })}
      </div>
      <div className="mt-3 min-h-[44px]">
        <p className="text-meta text-ink-3">{weekdayDate(selected)}</p>
        {list.length ? (
          <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
            {list.map((o) => (
              <li key={`${o.donor_id}-${o.kind}`} className="text-sm">
                <button type="button" className="font-semibold text-ink hover:underline" onClick={() => openOccasion(o)}>{o.household}</button>
                <span className="text-ink-2"> · {o.kind === "birthday" ? "birthday" : "anniversary"}</span>
              </li>
            ))}
          </ul>
        ) : <p className="mt-1 text-sm text-ink-2">No birthdays or anniversaries.</p>}
      </div>
    </section>
  );
}

// Print or send everything that's ready, in one go
function BulkActions({ tasks, parishId, onChange }: { tasks: WeekTask[]; parishId: string; onChange: () => void }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const toPrint = tasks.filter((t) => t.letter_status === "approved" && t.letter_delivery === "mail" && t.letter_id);
  const toEmail = tasks.filter((t) => t.letter_status === "approved" && t.letter_delivery === "email" && t.letter_id);

  async function sendEmails() {
    setBusy(true);
    try {
      const ids = toEmail.map((t) => t.letter_id!);
      const res = await apiSend<{ interaction_ids: number[] }>(`/api/parishes/${parishId}/letters/send`, "POST", { ids });
      toast.show(`${ids.length} emailed (simulated in the demo)`, {
        undo: async () => {
          await apiSend(`/api/parishes/${parishId}/letters/unsend`, "POST", { ids, interaction_ids: res.interaction_ids });
          onChange();
        },
      });
    } catch (e) {
      toast.show(e instanceof Error ? e.message : "Couldn't send", { tone: "error" });
    } finally {
      setBusy(false);
      onChange();
    }
  }

  if (toPrint.length < 2 && toEmail.length < 2) return null;
  return (
    <div className="flex gap-1">
      {toPrint.length > 1 && (
        <ButtonLink size="sm" variant="ghost" target="_blank" href={`/parish/${parishId}/letters/print?ids=${toPrint.map((t) => t.letter_id).join(",")}`}>
          Print {toPrint.length} ready
        </ButtonLink>
      )}
      {toEmail.length > 1 && <Button size="sm" variant="ghost" disabled={busy} onClick={sendEmails}>Send {toEmail.length} emails</Button>}
    </div>
  );
}

function RecentActivity({ data }: { data: ParishDashboard }) {
  const items = data.recent_activity.slice(0, 5);
  if (!items.length) return null;
  return (
    <section className="rounded-panel border border-line bg-surface p-5">
      <h2 className="text-section font-semibold text-ink">Recent activity</h2>
      <ol className="mt-3 space-y-3">
        {items.map((a, i) => (
          <li key={i} className="flex gap-3 text-sm leading-snug">
            <span aria-hidden className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-success/40" />
            <div className="min-w-0">
              <span className="font-semibold text-ink">{a.household}</span>
              <div className="text-ink-2">{a.note}</div>
              <div className="text-meta text-ink-3">{shortDate(a.date)}</div>
            </div>
          </li>
        ))}
      </ol>
      <Link href={`/parish/${data.parish.id}/households`} className="mt-4 inline-block text-sm font-semibold text-burgundy hover:underline">All households →</Link>
    </section>
  );
}
