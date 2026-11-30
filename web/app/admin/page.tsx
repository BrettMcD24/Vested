"use client";

// Vested team console: analytical and dense. The only screen with dollar figures
// (estimated gifts and what parishes report they've received).
import Link from "next/link";
import useSWR from "swr";
import { useState } from "react";
import { apiSend, swrFetcher } from "@/lib/api";
import { PIPELINE_LABELS, money, shortDate } from "@/lib/format";
import type { AdminDashboard, AdminParishRow } from "@/lib/types";
import { useUser } from "@/components/user-context";
import { useToast } from "@/components/toast";
import { EmptyState, ErrorState, FilterTabs, LoadingRows, PageHeader, Panel, Pill } from "@/components/ui";

const HAS_APP = new Set(["campaign_done", "subscribing"]);

export default function AdminPage() {
  const { user } = useUser();
  const toast = useToast();
  const { data, error, mutate } = useSWR<AdminDashboard>(user?.role === "vested_admin" ? ["/api/admin/dashboard", user.id] : null, swrFetcher);
  const [stage, setStage] = useState("all");

  if (user && user.role !== "vested_admin") {
    return <main className="px-6 py-8"><EmptyState title="The team console is for the Vested team" /></main>;
  }

  async function changeStage(p: AdminParishRow, next: string) {
    const prev = p.stage;
    try {
      await apiSend(`/api/admin/parishes/${p.id}`, "PATCH", { stage: next });
      toast.show(`${p.name} moved to ${PIPELINE_LABELS[next]}`, {
        undo: async () => { await apiSend(`/api/admin/parishes/${p.id}`, "PATCH", { stage: prev }); mutate(); },
      });
    } catch (e) {
      toast.show(e instanceof Error ? e.message : "Couldn't update", { tone: "error" });
    }
    mutate();
  }

  const s = data?.stats;
  const rows = data?.parishes.filter((p) => stage === "all" || p.stage === stage) ?? [];

  return (
    <main className="mx-auto max-w-[1320px] px-6 py-8">
      <PageHeader title="Team console" meta="Every parish we're talking to, serving, or tracking gifts for." />

      {error && <div className="mt-6"><ErrorState error={error} onRetry={() => mutate()} /></div>}
      {!data && !error && <Panel className="mt-6"><LoadingRows /></Panel>}

      {data && s && (
        <>
          <dl className="mt-6 grid grid-cols-2 divide-line rounded-panel border border-line bg-surface sm:grid-cols-4 lg:grid-cols-7 lg:divide-x">
            <Metric label="In pipeline" value={String(s.parishes_in_pipeline)} sub={`${s.signed_this_year} signed this year`} />
            <Metric label="Donor care" value={money(s.mrr)} sub={`per month · ${s.active_subscriptions} parishes`} />
            <Metric label="Fees outstanding" value={money(s.fees_outstanding)} sub="invoiced, unpaid" />
            <Metric label="Behind on follow-up" value={String(s.parishes_with_overdue)} sub="parishes" />
            <Metric label="Legacy members" value={String(s.legacy_members)} sub="all parishes" />
            <Metric label="Estimated gifts" value={money(s.estimated_gifts)} sub="where shared" vested />
            <Metric label="Received" value={money(s.received_gifts)} sub="reported by parishes" vested />
          </dl>
          <p className="mt-2 text-meta text-ink-2">Dollar figures stay in this console. Parish staff and pastors never see them.</p>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <FilterTabs value={stage} onChange={setStage} options={[
              { value: "all", label: "All", count: data.parishes.length },
              ...data.pipeline.filter((p) => p.count > 0).map((p) => ({ value: p.stage, label: PIPELINE_LABELS[p.stage], count: p.count })),
            ]} />
          </div>

          <Panel padded={false} className="mt-3 overflow-x-auto">
            <table className="table-quiet w-full text-sm [&_td:first-child]:pl-4 [&_th:first-child]:pl-4 [&_th]:pt-3">
              <thead>
                <tr>
                  <th>Rank</th><th>Parish</th><th>Stage</th><th>Next step</th><th>Campaign fee</th><th>Donor care</th>
                  <th className="text-right">Members</th><th className="text-right">Estimated</th><th className="text-right">Received</th><th className="text-right">Overdue</th><th />
                </tr>
              </thead>
              <tbody>
                {rows.map((p) => (
                  <tr key={p.id} className="hover:bg-canvas">
                    <td className="tabular-nums text-ink-3">{p.size_rank ?? "—"}</td>
                    <td>
                      <div className="font-semibold text-ink">{p.name}</div>
                      <div className="text-meta text-ink-2">{p.town} · {p.diocese.replace("Archdiocese of ", "")} · {p.households.toLocaleString()} households</div>
                    </td>
                    <td>
                      <select className="h-8 rounded-control border border-line-strong bg-surface px-1.5 text-[13px]" value={p.stage}
                              onChange={(e) => changeStage(p, e.target.value)} aria-label={`Stage for ${p.name}`}>
                        {Object.entries(PIPELINE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                      </select>
                      {p.lost_reason && <div className="mt-1 max-w-48 text-meta text-ink-2">{p.lost_reason}</div>}
                    </td>
                    <td>
                      <div className="text-ink">{p.next_step || "—"}</div>
                      {p.next_step_date && <div className="text-meta text-ink-2">{shortDate(p.next_step_date)}</div>}
                    </td>
                    <td>
                      {p.fee_installments === 0
                        ? (HAS_APP.has(p.stage) ? <Pill tone="waiting">Free pilot</Pill> : <span className="text-ink-3">—</span>)
                        : <><div className="tabular-nums">{p.fee_installments_paid} of {p.fee_installments} paid</div><div className="text-meta text-ink-2 tabular-nums">{money(p.fee_paid)} of {money(p.fee_total)}</div></>}
                    </td>
                    <td>{p.subscription ? <Pill tone={p.subscription === "active" ? "ready" : "neutral"}>{p.subscription}</Pill> : <span className="text-ink-3">—</span>}</td>
                    <td className="text-right tabular-nums">{p.legacy_members || "—"}</td>
                    <td className="text-right tabular-nums">{p.legacy_members ? money(p.estimated_gifts) : "—"}</td>
                    <td className="text-right tabular-nums">{p.received_gifts ? money(p.received_gifts) : "—"}</td>
                    <td className={`text-right tabular-nums ${p.overdue_tasks ? "font-semibold text-overdue" : "text-ink-3"}`}>{p.overdue_tasks || "—"}</td>
                    <td className="whitespace-nowrap text-right">
                      {HAS_APP.has(p.stage) && (
                        <span className="flex justify-end gap-3">
                          <Link href={`/parish/${p.id}`} className="font-semibold text-burgundy hover:underline">Open</Link>
                          <Link href={`/legacy/${p.slug}`} target="_blank" className="text-ink-2 hover:text-ink">Legacy page</Link>
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Panel>
        </>
      )}
    </main>
  );
}

function Metric({ label, value, sub, vested }: { label: string; value: string; sub: string; vested?: boolean }) {
  return (
    <div className={`px-4 py-3 ${vested ? "bg-gold-tint/50" : ""}`}>
      <dt className="text-meta text-ink-2">{label}</dt>
      <dd className="mt-0.5 text-xl font-semibold tabular-nums text-ink">{value}</dd>
      <dd className="text-[12px] text-ink-3">{sub}</dd>
    </div>
  );
}
