"use client";

import { useParams } from "next/navigation";
import useSWR from "swr";
import { useState } from "react";
import { apiSend, swrFetcher } from "@/lib/api";
import { GIFT_STAGE_LABELS, money, shortDate } from "@/lib/format";
import type { ParishDashboard } from "@/lib/types";
import { useUser } from "@/components/user-context";
import { Card, Stat } from "@/components/ui";
import { PastorSummary } from "@/components/pastor-summary";
import Link from "next/link";

export default function ParishDashboardPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useUser();
  const { data, error, mutate } = useSWR<ParishDashboard>(
    user ? [`/api/parishes/${id}/dashboard`, user.id] : null,
    swrFetcher,
  );
  const [busy, setBusy] = useState<number | null>(null);

  if (error) return <p className="text-red-700">{error.message}</p>;
  if (!data) return <p>Loading...</p>;

  async function act(taskId: number, action: "complete" | "snooze") {
    setBusy(taskId);
    try {
      await apiSend(`/api/tasks/${taskId}/${action}`, "POST");
      await mutate();
    } finally {
      setBusy(null);
    }
  }

  if (user?.role === "pastor") return <PastorSummary data={data} />;

  const { parish, stats } = data;
  const maxStage = Math.max(1, ...data.stages.map((s) => s.count));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">{parish.name}, {parish.town}</h1>
        <p className="text-sm text-gray-600">
          {parish.diocese} · {parish.households.toLocaleString()} registered households · Pastor: {parish.pastor_name}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="To do this week" value={String(data.this_week_count)}
              sub={data.overdue_count ? `${data.overdue_count} overdue` : "Nothing overdue"} />
        <Stat label="Legacy members" value={String(stats.legacy_members)}
              sub={`of ${stats.legacy_households} households on the list`} />
        <Stat label="Documented gifts" value={String(stats.documented_gifts)}
              sub={stats.received_gifts ? `${stats.received_gifts} received` : "None received yet"} />
        <Stat label="Estimated future gifts" value={money(stats.estimated_future_gifts)}
              sub={stats.unestimated_gifts ? `plus ${stats.unestimated_gifts} % or residual gifts not estimated` : ""} />
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        <div className="md:col-span-2">
          <Card title={`This week (${shortDate(data.today)} to ${shortDate(addDays(data.today, 6))})`}>
            {data.this_week.length === 0 && <p className="text-sm text-gray-600">Nobody to contact this week.</p>}
            {data.this_week.map((group) => (
              <section key={group.rule} className="mb-5 last:mb-0">
                <h3 className="mb-2 font-medium">{group.label} ({group.tasks.length})</h3>
                <ul className="divide-y divide-gray-200 rounded border border-gray-200">
                  {group.tasks.map((t) => (
                    <li key={t.id} className="flex flex-wrap items-center gap-3 px-3 py-2 text-sm">
                      <div className="min-w-0 flex-1">
                        <div className="font-medium">
                          <Link href={`/parish/${id}/donors/${t.donor_id}`} className="hover:underline">{t.household}</Link>
                          {t.anonymous && <span className="ml-2 rounded bg-gray-200 px-1.5 text-xs">Anonymous</span>}
                        </div>
                        <div className="text-gray-600">
                          {t.reason} · prefers {t.preferred_contact}
                          {t.preferred_contact === "phone" && t.phone ? ` (${t.phone})` : ""}
                        </div>
                      </div>
                      <span className={t.overdue ? "text-red-700" : "text-gray-600"}>
                        {t.overdue ? "Overdue, " : "Due "}{shortDate(t.due_on)}
                      </span>
                      <button className="rounded border border-gray-400 px-2 py-1 hover:bg-gray-100 disabled:opacity-50"
                              disabled={busy === t.id} onClick={() => act(t.id, "complete")}>
                        Done
                      </button>
                      <button className="rounded border border-gray-300 px-2 py-1 text-gray-600 hover:bg-gray-100 disabled:opacity-50"
                              disabled={busy === t.id} onClick={() => act(t.id, "snooze")}>
                        Snooze 1 week
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </Card>
        </div>

        <div className="space-y-6">
          <Card title="Where gifts stand">
            <ul className="space-y-1.5 text-sm">
              {data.stages.map((s) => (
                <li key={s.stage}>
                  <div className="flex justify-between">
                    <span>{GIFT_STAGE_LABELS[s.stage] ?? s.stage}</span>
                    <span>{s.count}</span>
                  </div>
                  <div className="h-2 rounded bg-gray-200">
                    <div className="h-2 rounded bg-gray-600" style={{ width: `${(s.count / maxStage) * 100}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          </Card>

          <Card title="Documented gifts by fund">
            <table className="w-full text-sm">
              <thead className="text-left text-gray-600">
                <tr><th className="pb-1 font-normal">Fund</th><th className="pb-1 text-right font-normal">Gifts</th><th className="pb-1 text-right font-normal">Est.</th></tr>
              </thead>
              <tbody>
                {data.funds.map((f) => (
                  <tr key={f.fund} className="border-t border-gray-200">
                    <td className="py-1">{f.fund}</td>
                    <td className="py-1 text-right">{f.gifts}</td>
                    <td className="py-1 text-right">{f.estimated ? money(f.estimated) : "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>

          {data.campaign && (
            <Card title="Last Legacy Sunday">
              <p className="mb-2 text-sm text-gray-600">
                {shortDate(data.campaign.first_weekend)}
                {data.campaign.second_weekend ? ` and ${shortDate(data.campaign.second_weekend)}` : ""}
              </p>
              <dl className="grid grid-cols-2 gap-y-1 text-sm">
                <dt>Households reached</dt><dd className="text-right">{data.campaign.households_reached.toLocaleString()}</dd>
                <dt>Cards returned</dt><dd className="text-right">{data.campaign.cards}</dd>
                <dt>Meetings</dt><dd className="text-right">{data.campaign.meetings}</dd>
                <dt>Gifts documented</dt><dd className="text-right">{data.campaign.documented_gifts}</dd>
              </dl>
            </Card>
          )}

          <Card title="Recent activity">
            <ul className="space-y-1 text-sm">
              {data.recent_activity.map((a, i) => (
                <li key={i}>
                  <span className="text-gray-600">{shortDate(a.date)}</span> · {a.household}: {a.note}
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}

function addDays(iso: string, n: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  return dt.toISOString().slice(0, 10);
}
