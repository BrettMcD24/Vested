"use client";

// The pastor's home: letters Vested drafted for him, read on letterhead, approved one at a time or all at once.
// Then a short look at the parish's legacy. No dollar figures.
import Link from "next/link";
import useSWR from "swr";
import { useState } from "react";
import { apiSend, swrFetcher } from "@/lib/api";
import { shortDate } from "@/lib/format";
import type { Letter, ParishDashboard } from "@/lib/types";
import { useUser } from "./user-context";
import { useToast } from "./toast";
import { Avatar, Button, EmptyState, ErrorState, LoadingRows, PageHeader, Panel, Pill, textareaClass } from "./ui";
import { LetterSheet, letterDate } from "./letter-sheet";
import { LegacyOverview } from "./legacy-overview";

export function PastorHome({ parishId, dashboard, onChange }: { parishId: string; dashboard?: ParishDashboard; onChange: () => void }) {
  const { user } = useUser();
  const toast = useToast();
  const { data: drafts, error, mutate } = useSWR<Letter[]>(user ? [`/api/parishes/${parishId}/letters?status=draft`, user.id] : null, swrFetcher);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [editing, setEditing] = useState(false);
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);

  const selected = drafts?.find((l) => l.id === selectedId) ?? drafts?.[0];

  function refresh() {
    mutate();
    onChange();
  }

  async function approve(ids: number[], message: string) {
    setBusy(true);
    try {
      await apiSend(`/api/parishes/${parishId}/letters/approve`, "POST", { ids });
      const remaining = drafts?.filter((l) => !ids.includes(l.id)) ?? [];
      setSelectedId(remaining[0]?.id ?? null);
      setEditing(false);
      toast.show(message, {
        undo: async () => { await apiSend(`/api/parishes/${parishId}/letters/unapprove`, "POST", { ids }); refresh(); },
      });
    } catch (e) {
      toast.show(e instanceof Error ? e.message : "Couldn't approve", { tone: "error" });
    } finally {
      setBusy(false);
      refresh();
    }
  }

  async function saveEdit() {
    if (!selected) return;
    setBusy(true);
    try {
      await apiSend(`/api/letters/${selected.id}`, "PATCH", { body });
      setEditing(false);
      toast.show("Changes saved");
      refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-[1180px] px-6 py-8">
      <PageHeader
        title="Letters to sign"
        meta={drafts ? `${drafts.length} drafted by Vested · ${dashboard?.stats.letters_to_mail ?? 0} approved and with the office` : " "}
        actions={drafts && drafts.length > 1 && (
          <Button variant="secondary" disabled={busy} onClick={() => approve(drafts.map((l) => l.id), `Approved all ${drafts.length} letters`)}>
            Approve all {drafts.length}
          </Button>
        )}
      />

      {error && <div className="mt-6"><ErrorState error={error} onRetry={() => mutate()} /></div>}
      {!drafts && !error && <Panel className="mt-6"><LoadingRows /></Panel>}
      {drafts && drafts.length === 0 && (
        <Panel className="mt-6"><EmptyState title="Nothing to sign">The Vested team drafts the next letters as birthdays, anniversaries and thank-yous come up.</EmptyState></Panel>
      )}

      {drafts && selected && (
        <div className="mt-6 grid gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
          <Panel padded={false} className="self-start">
            <ul className="divide-y divide-line" aria-label="Letters waiting">
              {drafts.map((l) => {
                const active = l.id === selected.id;
                return (
                  <li key={l.id}>
                    <button type="button" onClick={() => { setSelectedId(l.id); setEditing(false); }} aria-current={active}
                            className={`flex w-full items-center gap-3 px-4 py-3 text-left transition-colors ${active ? "bg-burgundy-tint" : "hover:bg-canvas"}`}>
                      <Avatar name={l.household} size="sm" />
                      <span className="min-w-0 flex-1">
                        <span className={`block truncate text-sm font-semibold ${active ? "text-burgundy" : "text-ink"}`}>{l.household}</span>
                        <span className="block truncate text-meta text-ink-2">
                          {l.automatic ? l.kind_label : l.batch_title ?? l.kind_label}{l.due_on ? ` · mail by ${shortDate(l.due_on)}` : ""}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </Panel>

          <div className="min-w-0">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm text-ink-2">
                <span>{selected.automatic ? "Drafted by Vested for a date coming up" : "Written by Vested"}</span>
                <Pill>{selected.delivery === "email" ? "By email" : "By mail"}</Pill>
                {selected.anonymous && <Pill>Anonymous donor</Pill>}
              </div>
              <div className="flex gap-2">
                {editing ? (
                  <>
                    <Button variant="ghost" onClick={() => setEditing(false)}>Cancel</Button>
                    <Button disabled={busy || body === selected.body} onClick={saveEdit}>Save changes</Button>
                  </>
                ) : (
                  <Button onClick={() => { setBody(selected.body); setEditing(true); }}>Edit</Button>
                )}
                <Button variant="primary" disabled={busy || editing} onClick={() => approve([selected.id], `Approved: ${selected.kind_label.toLowerCase()} to ${selected.household}`)}>
                  Approve
                </Button>
              </div>
            </div>
            {editing ? (
              <textarea className={`${textareaClass} min-h-[420px] font-letter text-[16px] leading-[1.7]`} value={body}
                        onChange={(e) => setBody(e.target.value)} aria-label="Letter text" />
            ) : (
              <LetterSheet compact parishName={selected.parish_name} parishTown={selected.parish_town} date={letterDate()}
                           recipient={selected.household} address={selected.delivery === "email" ? selected.email : selected.address} body={selected.body} />
            )}
          </div>
        </div>
      )}

      {dashboard && (
        <div className="mt-10 grid gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
          <LegacyOverview data={dashboard} parishId={parishId} />
          <section>
            <h2 className="text-section font-semibold">Legacy society</h2>
            <p className="mt-1 text-sm text-ink-2">
              Newest first.{" "}
              {dashboard.legacy_roster.some((r) => r.anonymous) && `${dashboard.legacy_roster.filter((r) => r.anonymous).length} asked to stay anonymous and are counted but not named.`}
            </p>
            <ul className="mt-3 grid gap-x-6 sm:grid-cols-2">
              {dashboard.legacy_roster.filter((r) => !r.anonymous).slice(0, 12).map((r) => (
                <li key={r.donor_id} className="flex items-baseline justify-between gap-3 border-t border-line py-2 text-sm">
                  <Link href={`/parish/${parishId}/households/${r.donor_id}`} className="truncate text-ink hover:underline">{r.household}</Link>
                  <span className="shrink-0 text-meta text-ink-2">{r.fund ?? "No fund chosen"}</span>
                </li>
              ))}
            </ul>
            <Link href={`/parish/${parishId}/households?status=members`} className="mt-2 inline-block text-sm font-semibold text-burgundy hover:underline">
              All legacy members →
            </Link>
          </section>
        </div>
      )}
    </main>
  );
}
