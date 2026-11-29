"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import useSWR from "swr";
import { useState } from "react";
import { apiSend, swrFetcher } from "@/lib/api";
import { GIFT_STAGE_HELP, GIFT_STAGE_LABELS, shortDate } from "@/lib/format";
import type { ParishDashboard, WeekTask } from "@/lib/types";
import { useUser } from "@/components/user-context";
import { Badge, Button, ButtonLink, Card, PageTitle, Stat } from "@/components/ui";
import { PastorSummary } from "@/components/pastor-summary";
import { CampaignCard } from "@/components/campaign-card";

export default function ParishDashboardPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useUser();
  const { data, error, mutate } = useSWR<ParishDashboard>(
    user ? [`/api/parishes/${id}/dashboard`, user.id] : null,
    swrFetcher,
  );

  if (error) return <Main><p className="text-burgundy">{error.message}</p></Main>;
  if (!data) return <Main><p>Loading...</p></Main>;
  if (user?.role === "pastor") return <Main><PastorSummary data={data} onChange={mutate} /></Main>;

  const { parish, stats } = data;
  const maxStage = Math.max(1, ...data.stages.map((s) => s.count));

  return (
    <Main>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <PageTitle
          eyebrow={`This week · ${shortDate(data.today)} to ${shortDate(addDays(data.today, 6))}`}
          title={`${parish.name}, ${parish.town}`}
          sub={`${parish.diocese} · ${parish.households.toLocaleString()} registered households`}
        />
        <div className="flex flex-wrap gap-2">
          <ButtonLink href={`/parish/${parish.id}/donor-care`} variant="primary">Donor care: write a letter</ButtonLink>
          <ButtonLink href={`/legacy/${parish.slug}`} target="_blank">Open the parish legacy page</ButtonLink>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat accent label="To do this week" value={String(data.this_week_count)}
              sub={data.overdue_count ? `${data.overdue_count} overdue` : "Nothing overdue"} />
        <Stat label="Letters ready to send" value={String(stats.letters_to_mail)}
              sub={`${stats.letters_to_sign} waiting on the pastor`} />
        <Stat label="Legacy members" value={String(stats.legacy_members)} sub="told the parish their gift is in their plan" />
        <Stat label="Took bequest language" value={String(stats.took_language)} sub={`${stats.acted} have acted on it`} />
      </div>

      <div className="mt-6 grid gap-6 md:grid-cols-3">
        <div className="md:col-span-2">
          <Card title="Who to reach this week">
            {data.this_week.length === 0 && <p className="text-sm text-muted">Nobody to contact this week.</p>}
            {data.this_week.map((group) => (
              <section key={group.rule} className="mb-6 last:mb-0">
                <h3 className="mb-2 flex items-baseline gap-2 text-lg">
                  {group.label} <span className="font-body text-sm text-muted">{group.tasks.length}</span>
                </h3>
                <ul className="divide-y divide-taupe-light rounded border border-taupe-light">
                  {group.tasks.map((t) => <TaskRow key={t.id} task={t} parishId={id} onChange={mutate} />)}
                </ul>
              </section>
            ))}
          </Card>
        </div>

        <div className="space-y-6">
          {data.campaign && <CampaignCard campaign={data.campaign} />}

          <Card title="Where people are">
            <ul className="space-y-2.5 text-sm">
              {data.stages.map((s) => (
                <li key={s.stage} title={GIFT_STAGE_HELP[s.stage]}>
                  <div className="flex justify-between text-ink">
                    <span>{GIFT_STAGE_LABELS[s.stage] ?? s.stage}</span>
                    <span>{s.count}</span>
                  </div>
                  <div className="mt-1 h-1.5 rounded-full bg-taupe-light">
                    <div className="h-1.5 rounded-full bg-burgundy" style={{ width: `${(s.count / maxStage) * 100}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          </Card>

          <Card title="Recent activity">
            <ul className="space-y-2 text-sm">
              {data.recent_activity.map((a, i) => (
                <li key={i}>
                  <span className="text-muted">{shortDate(a.date)}</span> · <span className="text-ink">{a.household}</span>: {a.note}
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </Main>
  );
}

function TaskRow({ task: t, parishId, onChange }: { task: WeekTask; parishId: string; onChange: () => void }) {
  const [busy, setBusy] = useState(false);
  async function act(action: "complete" | "snooze") {
    setBusy(true);
    try {
      await apiSend(`/api/tasks/${t.id}/${action}`, "POST");
      onChange();
    } finally {
      setBusy(false);
    }
  }
  return (
    <li className="flex flex-wrap items-center gap-3 px-3 py-2.5 text-sm">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <Link href={`/parish/${parishId}/donors/${t.donor_id}`} className="font-medium text-ink hover:text-burgundy hover:underline">
            {t.household}
          </Link>
          {t.anonymous && <Badge>Anonymous</Badge>}
          {t.letter_status === "draft" && <Badge tone="gold">Pastor reviewing letter</Badge>}
          {t.letter_status === "approved" && <Badge tone="good">Letter approved</Badge>}
        </div>
        <div className="text-muted">
          {t.reason} · prefers {t.preferred_contact}
          {t.preferred_contact === "phone" && t.phone ? ` (${t.phone})` : ""}
        </div>
      </div>
      <span className={t.overdue ? "font-medium text-burgundy" : "text-muted"}>
        {t.overdue ? "Overdue, " : "Due "}{shortDate(t.due_on)}
      </span>
      {t.letter_status === "approved" && t.letter_id && (
        <ButtonLink href={`/parish/${parishId}/letters/print?id=${t.letter_id}`} target="_blank">Print</ButtonLink>
      )}
      <Button variant="primary" disabled={busy} onClick={() => act("complete")}>
        {t.letter_status === "approved" ? "Mailed" : "Done"}
      </Button>
      <Button variant="quiet" disabled={busy} onClick={() => act("snooze")}>Snooze a week</Button>
    </li>
  );
}

function Main({ children }: { children: React.ReactNode }) {
  return <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>;
}

function addDays(iso: string, n: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}
