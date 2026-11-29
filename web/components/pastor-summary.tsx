"use client";

// The pastor's view: where the parish's legacy stands, without the office to-do list.
import Link from "next/link";
import { GIFT_STAGE_LABELS, money, shortDate } from "@/lib/format";
import type { ParishDashboard } from "@/lib/types";
import { Card, Stat } from "./ui";

export function PastorSummary({ data }: { data: ParishDashboard }) {
  const { parish, stats } = data;
  const named = data.legacy_roster.filter((r) => !r.anonymous);
  const anonymousCount = data.legacy_roster.length - named.length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">{parish.name}, {parish.town}</h1>
        <p className="text-sm text-gray-600">Legacy giving summary for {parish.pastor_name}</p>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Legacy members" value={String(stats.legacy_members)} sub="households with a documented gift" />
        <Stat label="Estimated future gifts" value={money(stats.estimated_future_gifts)}
              sub={stats.unestimated_gifts ? `plus ${stats.unestimated_gifts} % or residual gifts` : ""} />
        <Stat label="Still deciding" value={String(data.stages.filter((s) => ["interested", "card_returned", "met"].includes(s.stage)).reduce((a, s) => a + s.count, 0))}
              sub="interested, card returned or met" />
        <Stat label="Office this week" value={String(data.this_week_count)}
              sub={data.overdue_count ? `${data.overdue_count} overdue` : "On track"} />
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        <div className="md:col-span-2">
          <Card title={`Legacy society (${data.legacy_roster.length})`}>
            <p className="mb-2 text-sm text-gray-600">Newest first. {anonymousCount ? `${anonymousCount} asked to stay anonymous and are counted but not named.` : ""}</p>
            <table className="w-full text-sm">
              <thead className="text-left text-gray-600">
                <tr>
                  <th className="pb-1 pr-4 font-normal">Household</th>
                  <th className="pb-1 pr-4 font-normal">Supports</th>
                  <th className="pb-1 pr-4 font-normal">Stage</th>
                  <th className="pb-1 font-normal">Documented</th>
                </tr>
              </thead>
              <tbody>
                {named.map((r) => (
                  <tr key={r.donor_id} className="border-t border-gray-200">
                    <td className="py-1 pr-4">
                      <Link href={`/parish/${parish.id}/donors/${r.donor_id}`} className="hover:underline">{r.household}</Link>
                    </td>
                    <td className="py-1 pr-4">{r.fund ?? "Not designated"}</td>
                    <td className="py-1 pr-4">{GIFT_STAGE_LABELS[r.stage]}</td>
                    <td className="py-1">{shortDate(r.documented_on)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </div>

        <div className="space-y-6">
          <Card title="Gifts by what they support">
            <ul className="space-y-1 text-sm">
              {data.funds.map((f) => (
                <li key={f.fund} className="flex justify-between">
                  <span>{f.fund}</span>
                  <span>{f.gifts}{f.estimated ? ` · ${money(f.estimated)}` : ""}</span>
                </li>
              ))}
            </ul>
          </Card>

          {data.campaign && (
            <Card title="Last Legacy Sunday">
              <p className="text-sm">
                {shortDate(data.campaign.first_weekend)}: {data.campaign.households_reached.toLocaleString()} households reached,{" "}
                {data.campaign.cards} cards, {data.campaign.meetings} meetings, {data.campaign.documented_gifts} gifts documented.
              </p>
            </Card>
          )}

          <Card title="Finance council report">
            <p className="text-sm text-gray-600">A one-page printable summary for the council is coming next.</p>
          </Card>
        </div>
      </div>
    </div>
  );
}
