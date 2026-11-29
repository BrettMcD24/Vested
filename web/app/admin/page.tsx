"use client";

import Link from "next/link";
import useSWR from "swr";
import { useState } from "react";
import { apiSend, swrFetcher } from "@/lib/api";
import { PIPELINE_LABELS, money, shortDate } from "@/lib/format";
import type { AdminDashboard, AdminParishRow } from "@/lib/types";
import { useUser } from "@/components/user-context";
import { Card, Stat } from "@/components/ui";

const PARISHES_WITH_APP = new Set(["campaign_done", "subscribing"]);

export default function AdminPage() {
  const { user } = useUser();
  const { data, error, mutate } = useSWR<AdminDashboard>(
    user?.role === "vested_admin" ? ["/api/admin/dashboard", user.id] : null,
    swrFetcher,
  );
  const [stageFilter, setStageFilter] = useState<string>("all");

  if (user && user.role !== "vested_admin") return <p>The team console is for the Vested team only.</p>;
  if (error) return <p className="text-red-700">{error.message}</p>;
  if (!data) return <p>Loading...</p>;

  const s = data.stats;
  const rows = data.parishes.filter((p) => stageFilter === "all" || p.stage === stageFilter);

  async function changeStage(p: AdminParishRow, stage: string) {
    await apiSend(`/api/admin/parishes/${p.id}`, "PATCH", { stage });
    await mutate();
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Team console</h1>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-6">
        <Stat label="In pipeline" value={String(s.parishes_in_pipeline)} />
        <Stat label="Signed this year" value={String(s.signed_this_year)} />
        <Stat label="Subscribing" value={String(s.active_subscriptions)} />
        <Stat label="Monthly recurring" value={money(s.mrr)} />
        <Stat label="Fees outstanding" value={money(s.fees_outstanding)} />
        <Stat label="Parishes behind" value={String(s.parishes_with_overdue)} sub="with overdue follow-ups" />
      </div>

      <Card title="Partnership pipeline">
        <div className="flex flex-wrap gap-2 text-sm">
          <button onClick={() => setStageFilter("all")}
                  className={`rounded border px-2 py-1 ${stageFilter === "all" ? "border-gray-800 bg-gray-800 text-white" : "border-gray-300"}`}>
            All ({data.parishes.length})
          </button>
          {data.pipeline.map((p) => (
            <button key={p.stage} onClick={() => setStageFilter(p.stage)}
                    className={`rounded border px-2 py-1 ${stageFilter === p.stage ? "border-gray-800 bg-gray-800 text-white" : "border-gray-300"}`}>
              {PIPELINE_LABELS[p.stage]} ({p.count})
            </button>
          ))}
        </div>
      </Card>

      <Card title="Parishes">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-gray-600">
              <tr>
                <th className="pb-2 pr-4 font-normal">Rank</th>
                <th className="pb-2 pr-4 font-normal">Parish</th>
                <th className="pb-2 pr-4 font-normal">Stage</th>
                <th className="pb-2 pr-4 font-normal">Next step</th>
                <th className="pb-2 pr-4 font-normal">Campaign fee</th>
                <th className="pb-2 pr-4 font-normal">Subscription</th>
                <th className="pb-2 pr-4 font-normal">Overdue</th>
                <th className="pb-2 pr-4 font-normal"></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id} className="border-t border-gray-200 align-top">
                  <td className="py-2">{p.size_rank ?? "-"}</td>
                  <td className="py-2">
                    <div className="font-medium">{p.name}</div>
                    <div className="text-gray-600">{p.town} · {p.diocese.replace("Archdiocese of ", "")} · {p.households.toLocaleString()} hh</div>
                    <div className="text-gray-600">{p.pastor_name}</div>
                  </td>
                  <td className="py-2">
                    <select className="rounded border border-gray-300 px-1 py-0.5" value={p.stage}
                            onChange={(e) => changeStage(p, e.target.value)}>
                      {Object.entries(PIPELINE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                    </select>
                    {p.lost_reason && <div className="mt-1 text-xs text-gray-600">{p.lost_reason}</div>}
                  </td>
                  <td className="py-2">
                    {p.next_step || "-"}
                    {p.next_step_date && <div className="text-gray-600">{shortDate(p.next_step_date)}</div>}
                  </td>
                  <td className="py-2">
                    {p.fee_installments === 0
                      ? (p.stage === "subscribing" ? "Free pilot" : "-")
                      : <>{p.fee_installments_paid} of {p.fee_installments} paid<div className="text-gray-600">{money(p.fee_paid)} / {money(p.fee_total)}</div></>}
                  </td>
                  <td className="py-2">{p.subscription ?? "-"}</td>
                  <td className={`py-2 ${p.overdue_tasks ? "text-red-700" : ""}`}>{p.overdue_tasks || "-"}</td>
                  <td className="py-2">
                    {PARISHES_WITH_APP.has(p.stage) && <Link href={`/parish/${p.id}`} className="underline">Open</Link>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
