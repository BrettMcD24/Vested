"use client";

import { useParams } from "next/navigation";
import useSWR from "swr";
import { swrFetcher } from "@/lib/api";
import { GIFT_STAGE_LABELS, GIFT_TYPE_LABELS, money } from "@/lib/format";
import type { DonorRow } from "@/lib/types";
import { useUser } from "@/components/user-context";
import { Card } from "@/components/ui";
import Link from "next/link";

export default function DonorsPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useUser();
  const { data, error } = useSWR<DonorRow[]>(user ? [`/api/parishes/${id}/donors`, user.id] : null, swrFetcher);

  if (error) return <p className="text-red-700">{error.message}</p>;
  if (!data) return <p>Loading...</p>;

  return (
    <Card title={`Legacy donors (${data.length})`}>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left text-gray-600">
            <tr>
              <th className="pb-2 pr-4 font-normal">Household</th>
              <th className="pb-2 pr-4 font-normal">Stage</th>
              <th className="pb-2 pr-4 font-normal">Gift</th>
              <th className="pb-2 pr-4 font-normal">Fund</th>
              <th className="pb-2 pr-4 font-normal">Contact</th>
            </tr>
          </thead>
          <tbody>
            {data.map((d) => (
              <tr key={d.id} className="border-t border-gray-200 align-top">
                <td className="py-1.5">
                  <Link href={`/parish/${id}/donors/${d.id}`} className="underline">{d.household}</Link>
                  {d.anonymous && <span className="ml-2 rounded bg-gray-200 px-1.5 text-xs">Anonymous</span>}
                </td>
                <td className="py-1.5">{d.stage ? GIFT_STAGE_LABELS[d.stage] : "-"}</td>
                <td className="py-1.5">
                  {d.gift_type ? GIFT_TYPE_LABELS[d.gift_type] : "-"}
                  {d.est_amount ? `, ${money(d.est_amount)}` : ""}
                  {d.percent ? `, ${d.percent}%` : ""}
                </td>
                <td className="py-1.5">{d.fund ?? "-"}</td>
                <td className="py-1.5">
                  Prefers {d.preferred_contact}
                  <div className="text-gray-600">{d.phone}</div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
