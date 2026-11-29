"use client";

// The pastor's view: letters to sign first, then where the parish's legacy stands. No dollar figures.
import Link from "next/link";
import useSWR from "swr";
import { GIFT_STAGE_LABELS, shortDate } from "@/lib/format";
import { swrFetcher } from "@/lib/api";
import type { Letter, ParishDashboard } from "@/lib/types";
import { useUser } from "./user-context";
import { Card, PageTitle, Stat } from "./ui";
import { LetterQueue } from "./letter-queue";
import { MemberChart } from "./member-chart";
import { CampaignCard } from "./campaign-card";

export function PastorSummary({ data, onChange }: { data: ParishDashboard; onChange: () => void }) {
  const { user } = useUser();
  const { parish, stats } = data;
  const { data: drafts, mutate } = useSWR<Letter[]>(
    user ? [`/api/parishes/${parish.id}/letters?status=draft`, user.id] : null, swrFetcher,
  );
  const named = data.legacy_roster.filter((r) => !r.anonymous);
  const anonymousCount = data.legacy_roster.length - named.length;

  function refresh() {
    mutate();
    onChange();
  }

  return (
    <div className="space-y-8">
      <PageTitle eyebrow={`${parish.name}, ${parish.town}`} title="Letters to sign"
                 sub="The Vested team drafted these for you. Read them, change anything you like, and approve. The parish office prints and mails them." />

      <div className="grid gap-6 md:grid-cols-3">
        <div className="md:col-span-2">
          {drafts ? <LetterQueue parishId={parish.id} letters={drafts} onChange={refresh} /> : <p>Loading...</p>}
        </div>
        <div className="space-y-4">
          <Stat accent label="Waiting for you" value={String(drafts?.length ?? stats.letters_to_sign)} sub="letters drafted by Vested" />
          <Stat label="Approved, with the office" value={String(stats.letters_to_mail)} sub="to mail or email" />
          <Stat label="Office follow-ups this week" value={String(data.this_week_count)}
                sub={data.overdue_count ? `${data.overdue_count} overdue` : "On track"} />
        </div>
      </div>

      <div>
        <h2 className="text-2xl">Your parish&apos;s legacy</h2>
        <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
          <Stat label="Legacy members" value={String(stats.legacy_members)} sub="told the parish their gift is in their plan" />
          <Stat label="Took bequest language" value={String(stats.took_language)} sub="since Legacy Sunday" />
          <Stat label="Acted on it" value={String(stats.acted)} sub="attorney, beneficiary form or will" />
          <Stat label="Gifts received" value={String(stats.received_gifts)} sub="bequests often arrive years later" />
        </div>
      </div>

      <Card title="Legacy members since Legacy Sunday">
        <MemberChart points={data.member_timeline} start={data.campaign?.legacy_sunday ?? data.member_timeline[0]?.date ?? data.today}
                     today={data.today} />
      </Card>

      <div className="grid gap-6 md:grid-cols-3">
        <div className="md:col-span-2">
          <Card title={`Legacy society (${data.legacy_roster.length})`}>
            <p className="mb-3 text-sm text-muted">
              Newest first.{anonymousCount ? ` ${anonymousCount} asked to stay anonymous and are counted but not named.` : ""}
            </p>
            <table className="ledger w-full text-sm">
              <thead><tr><th>Household</th><th>Supports</th><th>Stage</th><th>Told the parish</th></tr></thead>
              <tbody>
                {named.map((r) => (
                  <tr key={r.donor_id}>
                    <td><Link href={`/parish/${parish.id}/donors/${r.donor_id}`} className="text-ink hover:text-burgundy hover:underline">{r.household}</Link></td>
                    <td>{r.fund ?? "Not chosen yet"}</td>
                    <td>{GIFT_STAGE_LABELS[r.stage]}</td>
                    <td>{shortDate(r.documented_on)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </div>
        <div className="space-y-6">
          <Card title="What gifts support">
            <ul className="space-y-1.5 text-sm">
              {data.funds.map((f) => (
                <li key={f.fund} className="flex justify-between border-t border-taupe-light pt-1.5 first:border-0 first:pt-0">
                  <span>{f.fund}</span><span className="font-medium text-ink">{f.gifts}</span>
                </li>
              ))}
            </ul>
          </Card>
          {data.campaign && <CampaignCard campaign={data.campaign} />}
        </div>
      </div>
    </div>
  );
}
