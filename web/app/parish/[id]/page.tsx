"use client";

// This week: what the parish office needs to do, in order. Birthdays and anniversaries first.
import Link from "next/link";
import { useParams } from "next/navigation";
import useSWR from "swr";
import { useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { apiSend, swrFetcher } from "@/lib/api";
import { addDaysIso, shortDate } from "@/lib/format";
import type { ParishDashboard, WeekTask } from "@/lib/types";
import { useUser } from "@/components/user-context";
import { useToast } from "@/components/toast";
import { Button, ButtonLink, EmptyState, ErrorState, FilterTabs, LoadingRows, PageHeader, Panel } from "@/components/ui";
import { OutreachRow } from "@/components/outreach-row";
import { LegacyOverview } from "@/components/legacy-overview";
import { PastorHome } from "@/components/pastor-home";

type Filter = "all" | "overdue" | "ready" | "pastor";

export default function ThisWeekPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useUser();
  const { data, error, mutate } = useSWR<ParishDashboard>(user ? [`/api/parishes/${id}/dashboard`, user.id] : null, swrFetcher);
  const [filter, setFilter] = useState<Filter>("all");

  if (user?.role === "pastor") return <PastorHome parishId={id} dashboard={data} onChange={mutate} />;

  return (
    <main className="mx-auto max-w-[1180px] px-6 py-8">
      <PageHeader
        title="This week"
        meta={data ? `${data.parish.name}, ${data.parish.town} · ${shortDate(data.today)} to ${shortDate(addDaysIso(data.today, 6))}` : " "}
        actions={<ButtonLink variant="primary" href={`/parish/${id}/correspondence/new`}><Plus size={15} /> Write letter</ButtonLink>}
      />
      {error && <div className="mt-6"><ErrorState error={error} onRetry={() => mutate()} /></div>}
      {!data && !error && <Panel className="mt-6"><LoadingRows rows={6} /></Panel>}
      {data && <Week data={data} parishId={id} filter={filter} setFilter={setFilter} onChange={mutate} />}
    </main>
  );
}

function Week({ data, parishId, filter, setFilter, onChange }: {
  data: ParishDashboard; parishId: string; filter: Filter; setFilter: (f: Filter) => void; onChange: () => void;
}) {
  const all = useMemo(() => data.this_week.flatMap((g) => g.tasks), [data]);
  const counts = {
    all: all.length,
    overdue: all.filter((t) => t.overdue).length,
    ready: all.filter((t) => t.letter_status === "approved").length,
    pastor: all.filter((t) => t.letter_status === "draft").length,
  };
  const keep = (t: WeekTask) =>
    filter === "all" || (filter === "overdue" && t.overdue) ||
    (filter === "ready" && t.letter_status === "approved") || (filter === "pastor" && t.letter_status === "draft");
  const groups = data.this_week.map((g) => ({ ...g, tasks: g.tasks.filter(keep) })).filter((g) => g.tasks.length);

  return (
    <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_300px]">
      <div className="min-w-0">
        <FilterTabs<Filter> value={filter} onChange={setFilter} options={[
          { value: "all", label: "All", count: counts.all },
          { value: "overdue", label: "Overdue", count: counts.overdue },
          { value: "ready", label: "Ready to send", count: counts.ready },
          { value: "pastor", label: "Awaiting pastor", count: counts.pastor },
        ]} />

        <Panel padded={false} className="mt-3">
          {groups.length === 0 && (
            <EmptyState title={filter === "all" ? "Nobody to reach this week" : "Nothing here"}>
              {filter === "all" ? "New birthdays, thank-yous and check-ins appear as their dates come up." : "Try another filter."}
            </EmptyState>
          )}
          {groups.map((g, i) => (
            <section key={g.rule} className={i > 0 ? "border-t border-line" : ""} aria-label={g.label}>
              <GroupHeader label={g.label} tasks={g.tasks} parishId={parishId} onChange={onChange} />
              <ul className="divide-y divide-line">
                {g.tasks.map((t) => <OutreachRow key={t.id} task={t} parishId={parishId} onChange={onChange} />)}
              </ul>
            </section>
          ))}
        </Panel>
      </div>

      <aside className="space-y-6">
        <LegacyOverview data={data} parishId={parishId} />
        <RecentActivity data={data} />
      </aside>
    </div>
  );
}

// Group header with a bulk action when several letters in the group are ready to go
function GroupHeader({ label, tasks, parishId, onChange }: { label: string; tasks: WeekTask[]; parishId: string; onChange: () => void }) {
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

  return (
    <div className="flex items-center justify-between gap-3 bg-canvas/60 px-4 py-2">
      <h2 className="text-[13px] font-semibold text-ink-2">
        {label} <span className="font-normal text-ink-3">· {tasks.length}</span>
      </h2>
      <div className="flex gap-1">
        {toPrint.length > 1 && (
          <ButtonLink size="sm" variant="ghost" target="_blank" href={`/parish/${parishId}/letters/print?ids=${toPrint.map((t) => t.letter_id).join(",")}`}>
            Print {toPrint.length} ready
          </ButtonLink>
        )}
        {toEmail.length > 1 && <Button size="sm" variant="ghost" disabled={busy} onClick={sendEmails}>Send {toEmail.length} emails</Button>}
      </div>
    </div>
  );
}

function RecentActivity({ data }: { data: ParishDashboard }) {
  const items = data.recent_activity.slice(0, 5);
  if (!items.length) return null;
  return (
    <section>
      <h2 className="mb-2 text-[13px] font-semibold text-ink-2">Recent activity</h2>
      <ol className="space-y-2.5 text-sm">
        {items.map((a, i) => (
          <li key={i} className="leading-snug">
            <span className="text-ink">{a.household}</span>
            <span className="text-ink-2"> · {a.note}</span>
            <div className="text-meta text-ink-3">{shortDate(a.date)}</div>
          </li>
        ))}
      </ol>
      <Link href={`/parish/${data.parish.id}/households`} className="mt-3 inline-block text-sm font-semibold text-burgundy hover:underline">All households →</Link>
    </section>
  );
}
