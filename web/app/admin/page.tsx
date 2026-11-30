"use client";

// Vested team console. The only place dollar figures appear: estimated gifts and what parishes have received.
import Link from "next/link";
import useSWR from "swr";
import { useState } from "react";
import { apiSend, swrFetcher } from "@/lib/api";
import { PIPELINE_LABELS, money, shortDate } from "@/lib/format";
import type { AdminDashboard, AdminParishRow } from "@/lib/types";
import { useUser } from "@/components/user-context";
import { Badge, Card, PageTitle, Stat } from "@/components/ui";

const PARISHES_WITH_APP = new Set(["campaign_done", "subscribing"]);

export default function AdminPage() {
  const { user } = useUser();
  const { data, error, mutate } = useSWR<AdminDashboard>(
    user?.role === "vested_admin" ? ["/api/admin/dashboard", user.id] : null,
    swrFetcher,
  );
  const [stageFilter, setStageFilter] = useState<string>("all");

  const wrap = (c: React.ReactNode) => <main className="mx-auto max-w-6xl px-4 py-8">{c}</main>;
  if (user && user.role !== "vested_admin") return wrap(<p>The team console is for the Vested team only.</p>);
  if (error) return wrap(<p className="text-burgundy">{error.message}</p>);
  if (!data) return wrap(<p>Loading...</p>);

  const s = data.stats;
  const rows = data.parishes.filter((p) => stageFilter === "all" || p.stage === stageFilter);

  async function changeStage(p: AdminParishRow, stage: string) {
    await apiSend(`/api/admin/parishes/${p.id}`, "PATCH", { stage });
    await mutate();
  }

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      <PageTitle eyebrow="Vested team" title="Team console" sub="Every parish we're talking to, serving, or tracking gifts for." />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat accent label="Parishes in pipeline" value={String(s.parishes_in_pipeline)} sub={`${s.signed_this_year} signed this year`} />
        <Stat label="Donor care" value={money(s.mrr)} sub={`a month, ${s.active_subscriptions} parishes`} />
        <Stat label="Fees outstanding" value={money(s.fees_outstanding)} sub="invoiced, not paid" />
        <Stat label="Parishes behind" value={String(s.parishes_with_overdue)} sub="with overdue follow-ups" />
      </div>

      <Card title="Gifts across our parishes" action={<Badge tone="gold">Vested only: parishes never see dollar figures</Badge>}>
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <div className="text-xs uppercase tracking-[0.08em] text-muted">Legacy members</div>
            <div className="font-display text-3xl text-burgundy">{s.legacy_members}</div>
          </div>
          <div>
            <div className="text-xs uppercase tracking-[0.08em] text-muted">Estimated future gifts</div>
            <div className="font-display text-3xl text-burgundy">{money(s.estimated_gifts)}</div>
            <div className="text-xs text-muted">where a donor shared an amount</div>
          </div>
          <div>
            <div className="text-xs uppercase tracking-[0.08em] text-muted">Received so far</div>
            <div className="font-display text-3xl text-burgundy">{money(s.received_gifts)}</div>
            <div className="text-xs text-muted">as reported by parishes; ask each one yearly</div>
          </div>
        </div>
      </Card>

      <div className="flex flex-wrap gap-2 text-sm">
        <FilterChip active={stageFilter === "all"} onClick={() => setStageFilter("all")}>All ({data.parishes.length})</FilterChip>
        {data.pipeline.filter((p) => p.count > 0).map((p) => (
          <FilterChip key={p.stage} active={stageFilter === p.stage} onClick={() => setStageFilter(p.stage)}>
            {PIPELINE_LABELS[p.stage]} ({p.count})
          </FilterChip>
        ))}
      </div>

      <Card>
        <div className="overflow-x-auto">
          <table className="ledger w-full text-sm">
            <thead>
              <tr>
                <th>Rank</th><th>Parish</th><th>Stage</th><th>Next step</th><th>Campaign fee</th>
                <th>Donor care</th><th>Members</th><th>Est. / received</th><th>Overdue</th><th></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id}>
                  <td className="text-muted">{p.size_rank ?? "-"}</td>
                  <td>
                    <div className="font-medium text-ink">{p.name}</div>
                    <div className="text-muted">{p.town} · {p.diocese.replace("Archdiocese of ", "")} · {p.households.toLocaleString()} hh</div>
                    <div className="text-muted">{p.pastor_name}</div>
                  </td>
                  <td>
                    <select className="rounded border border-taupe bg-paper px-1.5 py-0.5 text-ink" value={p.stage}
                            onChange={(e) => changeStage(p, e.target.value)}>
                      {Object.entries(PIPELINE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                    </select>
                    {p.lost_reason && <div className="mt-1 max-w-48 text-xs text-muted">{p.lost_reason}</div>}
                  </td>
                  <td>
                    {p.next_step || "-"}
                    {p.next_step_date && <div className="text-muted">{shortDate(p.next_step_date)}</div>}
                  </td>
                  <td>
                    {p.fee_installments === 0
                      ? (PARISHES_WITH_APP.has(p.stage) ? <Badge tone="gold">Free pilot</Badge> : "-")
                      : <>{p.fee_installments_paid} of {p.fee_installments} paid<div className="text-muted">{money(p.fee_paid)} / {money(p.fee_total)}</div></>}
                  </td>
                  <td>{p.subscription ?? "-"}</td>
                  <td>{p.legacy_members || "-"}</td>
                  <td>
                    {p.legacy_members ? <>{money(p.estimated_gifts)}<div className="text-muted">{money(p.received_gifts)} received</div></> : "-"}
                  </td>
                  <td className={p.overdue_tasks ? "font-medium text-burgundy" : ""}>{p.overdue_tasks || "-"}</td>
                  <td className="whitespace-nowrap">
                    {PARISHES_WITH_APP.has(p.stage) && (
                      <div className="flex flex-col gap-1">
                        <Link href={`/parish/${p.id}`} className="text-burgundy hover:underline">Open</Link>
                        <Link href={`/legacy/${p.slug}`} target="_blank" className="text-muted hover:text-burgundy">Legacy page</Link>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </main>
  );
}

function FilterChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick}
            className={`rounded-full border px-3 py-1 ${active ? "border-burgundy bg-burgundy text-cream" : "border-taupe bg-paper text-ink hover:border-gold"}`}>
      {children}
    </button>
  );
}
