"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import useSWR from "swr";
import { useState } from "react";
import { swrFetcher } from "@/lib/api";
import { GIFT_STAGE_LABELS, GIFT_TYPE_LABELS, money } from "@/lib/format";
import type { DonorRow } from "@/lib/types";
import { useUser } from "@/components/user-context";
import { Badge, Card, PageTitle } from "@/components/ui";

export default function DonorsPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useUser();
  const { data, error } = useSWR<DonorRow[]>(user ? [`/api/parishes/${id}/donors`, user.id] : null, swrFetcher);
  const [stage, setStage] = useState("all");

  if (error) return <main className="mx-auto max-w-6xl px-4 py-8 text-burgundy">{error.message}</main>;
  if (!data) return <main className="mx-auto max-w-6xl px-4 py-8">Loading...</main>;

  const isVested = user?.role === "vested_admin";
  const rows = data.filter((d) => stage === "all" || d.stage === stage);

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      <PageTitle eyebrow="Legacy list" title={`Everyone who stopped at a table (${data.length})`}
                 sub="Households from the response cards and the legacy page." />
      <div className="flex flex-wrap gap-2 text-sm">
        {[["all", "All"], ...Object.entries(GIFT_STAGE_LABELS)].map(([k, v]) => (
          <button key={k} onClick={() => setStage(k)}
                  className={`rounded-full border px-3 py-1 ${stage === k ? "border-burgundy bg-burgundy text-cream" : "border-taupe bg-paper text-ink hover:border-gold"}`}>
            {v}
          </button>
        ))}
      </div>
      <Card>
        <div className="overflow-x-auto">
          <table className="ledger w-full text-sm">
            <thead>
              <tr>
                <th>Household</th><th>Stage</th><th>Gift</th><th>Supports</th><th>Contact</th>
                {isVested && <><th>Est. (Vested)</th><th>Received (Vested)</th></>}
              </tr>
            </thead>
            <tbody>
              {rows.map((d) => (
                <tr key={d.id}>
                  <td>
                    <Link href={`/parish/${id}/donors/${d.id}`} className="text-ink hover:text-burgundy hover:underline">{d.household}</Link>
                    {d.anonymous && <span className="ml-2"><Badge>Anonymous</Badge></span>}
                  </td>
                  <td>{d.stage ? GIFT_STAGE_LABELS[d.stage] : "-"}</td>
                  <td>{d.gift_type && d.gift_type !== "undecided" ? GIFT_TYPE_LABELS[d.gift_type] : "-"}{d.percent ? `, ${d.percent}%` : ""}</td>
                  <td>{d.fund ?? "-"}</td>
                  <td>Prefers {d.preferred_contact}<div className="text-muted">{d.phone}</div></td>
                  {isVested && <><td>{d.est_amount ? money(d.est_amount) : "-"}</td><td>{d.received_amount ? money(d.received_amount) : "-"}</td></>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </main>
  );
}
