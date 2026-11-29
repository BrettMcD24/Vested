// The two weekends and how far people got: counts only.
import { shortDate } from "@/lib/format";
import type { ParishDashboard } from "@/lib/types";
import { Card } from "./ui";

export function CampaignCard({ campaign: c }: { campaign: NonNullable<ParishDashboard["campaign"]> }) {
  const rows = [
    { label: "Stopped at a table", value: c.stopped_at_table },
    { label: "Took bequest language home", value: c.took_language },
    { label: "Acted (attorney, beneficiary form or will)", value: c.acted },
    { label: "Told the parish", value: c.told_parish },
  ];
  return (
    <Card title="The campaign">
      <div className="mb-3 grid grid-cols-2 gap-3 text-sm">
        <div>
          <div className="text-xs uppercase tracking-[0.08em] text-gold">Weekend 1</div>
          <div className="text-ink">Legacy Sunday</div>
          <div className="text-muted">{shortDate(c.legacy_sunday)}</div>
        </div>
        {c.will_crafting_sunday && (
          <div>
            <div className="text-xs uppercase tracking-[0.08em] text-gold">Weekend 2</div>
            <div className="text-ink">Will-Crafting Sunday</div>
            <div className="text-muted">{shortDate(c.will_crafting_sunday)}</div>
          </div>
        )}
      </div>
      <p className="mb-2 text-sm text-muted">{c.households_reached.toLocaleString()} households reached at Mass</p>
      <dl className="space-y-1 text-sm">
        {rows.map((r) => (
          <div key={r.label} className="flex justify-between border-t border-taupe-light pt-1">
            <dt>{r.label}</dt>
            <dd className="font-medium text-ink">{r.value}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}
