"use client";

// The campaign, once: a short, secondary summary beside the work. Counts only, never dollars.
import Link from "next/link";
import { shortDate } from "@/lib/format";
import type { ParishDashboard } from "@/lib/types";

// The pitch's bars for a campaign, as a share of households reached at Mass
const BARS = { stopped: 10, took: 5, acted: 2 };

export function LegacyOverview({ data, parishId }: { data: ParishDashboard; parishId: string }) {
  const c = data.campaign;
  const pct = (n: number) => (c && c.households_reached ? (n / c.households_reached) * 100 : 0);
  const rows = c ? [
    { label: "Stopped at a table", n: c.stopped_at_table, bar: BARS.stopped },
    { label: "Took bequest language", n: c.took_language, bar: BARS.took },
    { label: "Acted on it", n: c.acted, bar: BARS.acted },
    { label: "Told the parish", n: c.told_parish, bar: null },
  ] : [];

  return (
    <section className="rounded-panel border border-line bg-surface p-5">
      <h2 className="text-section font-semibold text-ink">Parish overview</h2>
      <Link href={`/parish/${parishId}/households?status=members`}
            className="mt-3 block rounded-control bg-gold-tint px-4 py-3 transition-colors hover:bg-[#efe4cc]">
        <span className="font-display text-[26px] leading-tight text-burgundy">{data.stats.legacy_members} legacy households</span>
        <span className="mt-0.5 block text-meta text-ink-2">have included {data.parish.name} in their plans · View members →</span>
      </Link>

      {c && (
        <div className="mt-4">
          <h3 className="text-[13px] font-semibold text-ink-2">Campaign progress</h3>
          <p className="mt-1 text-meta text-ink-3">
            Legacy Sunday {shortDate(c.legacy_sunday)}{c.will_crafting_sunday ? ` and Will-Crafting Sunday ${shortDate(c.will_crafting_sunday)}` : ""} · {c.households_reached.toLocaleString()} households reached
          </p>
          <dl className="mt-2 space-y-1.5 text-sm">
            {rows.map((r) => {
              const p = pct(r.n);
              const met = r.bar !== null && p >= r.bar;
              return (
                <div key={r.label} className="flex items-baseline justify-between gap-2">
                  <dt className="text-ink-2">{r.label}</dt>
                  <dd className="tabular-nums text-ink">
                    {r.n}
                    <span className="ml-1.5 text-meta text-ink-3">{p.toFixed(1)}%</span>
                    {r.bar !== null && (
                      <span className={`ml-1.5 text-[12px] ${met ? "text-success" : "text-overdue"}`} title={`Pitch target: ${r.bar}% of households reached`}>
                        {met ? "✓" : "✗"} {r.bar}%
                      </span>
                    )}
                  </dd>
                </div>
              );
            })}
          </dl>
        </div>
      )}
    </section>
  );
}
