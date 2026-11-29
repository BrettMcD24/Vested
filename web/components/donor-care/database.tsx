"use client";

// The legacy list as a database: search, filter, pick households to write to.
import Link from "next/link";
import { useMemo, useState } from "react";
import { GIFT_STAGE_LABELS, shortDate } from "@/lib/format";
import type { DonorRow } from "@/lib/types";
import { Badge, Button, Card, inputClass } from "../ui";

const MEMBER = new Set(["told_parish", "received"]);

export function DonorDatabase({ parishId, donors, selected, setSelected, onWrite }: {
  parishId: string; donors: DonorRow[]; selected: Set<number>; setSelected: (s: Set<number>) => void; onWrite: () => void;
}) {
  const [q, setQ] = useState("");
  const [stage, setStage] = useState("all");
  const [fund, setFund] = useState("all");
  const [prefers, setPrefers] = useState("all");

  const funds = useMemo(() => [...new Set(donors.map((d) => d.fund).filter(Boolean))].sort() as string[], [donors]);
  const rows = donors.filter((d) =>
    (!q || d.household.toLowerCase().includes(q.toLowerCase())) &&
    (stage === "all" || (stage === "members" ? MEMBER.has(d.stage ?? "") : d.stage === stage)) &&
    (fund === "all" || (fund === "none" ? !d.fund : d.fund === fund)) &&
    (prefers === "all" || d.preferred_contact === prefers),
  );
  const allShown = rows.length > 0 && rows.every((d) => selected.has(d.id));

  function toggle(id: number) {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id); else next.add(id);
    setSelected(next);
  }
  function toggleShown() {
    const next = new Set(selected);
    rows.forEach((d) => (allShown ? next.delete(d.id) : next.add(d.id)));
    setSelected(next);
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 md:grid-cols-4">
        <input className={inputClass} placeholder="Search households" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className={inputClass} value={stage} onChange={(e) => setStage(e.target.value)} aria-label="Stage">
          <option value="all">Every stage</option>
          <option value="members">Legacy members only</option>
          {Object.entries(GIFT_STAGE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <select className={inputClass} value={fund} onChange={(e) => setFund(e.target.value)} aria-label="What their gift supports">
          <option value="all">Any fund</option>
          {funds.map((f) => <option key={f} value={f}>{f}</option>)}
          <option value="none">Not chosen yet</option>
        </select>
        <select className={inputClass} value={prefers} onChange={(e) => setPrefers(e.target.value)} aria-label="Prefers">
          <option value="all">Any contact preference</option>
          <option value="mail">Prefers mail</option>
          <option value="email">Prefers email</option>
          <option value="phone">Prefers phone</option>
        </select>
      </div>

      <div className="sticky top-0 z-10 flex flex-wrap items-center gap-3 rounded border border-taupe bg-cream/95 px-4 py-2 text-sm backdrop-blur">
        <span className="text-ink">{selected.size} selected</span>
        <span className="text-muted">· {rows.length} shown</span>
        {selected.size > 0 && <Button variant="quiet" onClick={() => setSelected(new Set())}>Clear</Button>}
        <Button variant="primary" className="ml-auto" disabled={selected.size === 0} onClick={onWrite}>
          Write a letter to {selected.size || "…"} household{selected.size === 1 ? "" : "s"}
        </Button>
      </div>

      <Card>
        <div className="overflow-x-auto">
          <table className="ledger w-full text-sm">
            <thead>
              <tr>
                <th><input type="checkbox" className="accent-burgundy" checked={allShown} onChange={toggleShown} aria-label="Select all shown" /></th>
                <th>Household</th><th>Stage</th><th>Supports</th><th>Prefers</th><th>Last contact</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((d) => (
                <tr key={d.id} className={selected.has(d.id) ? "bg-gold-light/10" : ""}>
                  <td><input type="checkbox" className="accent-burgundy" checked={selected.has(d.id)} onChange={() => toggle(d.id)} aria-label={`Select ${d.household}`} /></td>
                  <td>
                    <Link href={`/parish/${parishId}/donors/${d.id}`} className="text-ink hover:text-burgundy hover:underline">{d.household}</Link>
                    {d.anonymous && <span className="ml-2"><Badge>Anonymous</Badge></span>}
                    <div className="text-xs text-muted">{d.address}</div>
                  </td>
                  <td>{d.stage ? GIFT_STAGE_LABELS[d.stage] : "-"}</td>
                  <td>{d.fund ?? "Not chosen yet"}</td>
                  <td>{d.preferred_contact}{d.preferred_contact === "email" && !d.email ? <div className="text-xs text-burgundy">no email on file</div> : null}</td>
                  <td className="text-muted">{d.last_contact ? shortDate(d.last_contact) : "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length === 0 && <p className="py-4 text-sm text-muted">No households match those filters.</p>}
        </div>
      </Card>
    </div>
  );
}
