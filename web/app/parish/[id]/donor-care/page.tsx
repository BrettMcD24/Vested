"use client";

// Donor care: the parish's legacy database, writing letters to one household or many,
// and sending approved letters by mail or email. Vested drafts, the pastor approves, the office sends.
import { useParams } from "next/navigation";
import useSWR from "swr";
import { useState } from "react";
import { swrFetcher } from "@/lib/api";
import type { DonorRow, Letter, ParishDashboard } from "@/lib/types";
import { useUser } from "@/components/user-context";
import { PageTitle } from "@/components/ui";
import { DonorDatabase } from "@/components/donor-care/database";
import { Composer } from "@/components/donor-care/composer";
import { SendQueue } from "@/components/donor-care/send-queue";
import { LetterHistory } from "@/components/donor-care/history";

type Tab = "database" | "write" | "send" | "history";

export default function DonorCarePage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useUser();
  const donors = useSWR<DonorRow[]>(user ? [`/api/parishes/${id}/donors`, user.id] : null, swrFetcher);
  const letters = useSWR<Letter[]>(user ? [`/api/parishes/${id}/letters`, user.id] : null, swrFetcher);
  const dash = useSWR<ParishDashboard>(user ? [`/api/parishes/${id}/dashboard`, user.id] : null, swrFetcher);
  const [tab, setTab] = useState<Tab>("database");
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [notice, setNotice] = useState("");

  if (donors.error) return <Main><p className="text-burgundy">{donors.error.message}</p></Main>;
  if (!donors.data || !letters.data || !user) return <Main><p>Loading...</p></Main>;

  const all = letters.data;
  const withPastor = all.filter((l) => l.status === "draft").length;
  const ready = all.filter((l) => l.status === "approved").length;
  const tabs: { key: Tab; label: string; count?: number }[] = [
    { key: "database", label: "Donor database", count: donors.data.length },
    { key: "write", label: "Write a letter", count: selected.size || undefined },
    { key: "send", label: "Ready to send", count: ready },
    { key: "history", label: "With the pastor & sent", count: withPastor || undefined },
  ];

  return (
    <Main>
      <PageTitle eyebrow="Donor care" title="Letters and the legacy list"
                 sub="Pick households, write one letter, and the app makes a personal copy for each. The pastor approves; the office mails or emails them." />

      {notice && (
        <div className="mt-4 flex items-start justify-between gap-3 rounded border border-good/40 bg-good/10 px-4 py-2 text-sm text-ink">
          <span>{notice}</span>
          <button className="text-muted hover:text-ink" onClick={() => setNotice("")} aria-label="Dismiss">×</button>
        </div>
      )}

      <nav className="mt-6 flex flex-wrap gap-1 border-b border-taupe" role="tablist">
        {tabs.map((t) => (
          <button key={t.key} role="tab" aria-selected={tab === t.key} onClick={() => setTab(t.key)}
                  className={`-mb-px border-b-2 px-4 py-2 text-sm ${tab === t.key ? "border-burgundy text-burgundy" : "border-transparent text-muted hover:text-ink"}`}>
            {t.label}
            {t.count !== undefined && <span className="ml-1.5 rounded-full bg-taupe-light px-1.5 text-xs text-body">{t.count}</span>}
          </button>
        ))}
      </nav>

      <div className="mt-6">
        {tab === "database" && (
          <DonorDatabase parishId={id} donors={donors.data} selected={selected} setSelected={setSelected}
                         onWrite={() => setTab("write")} />
        )}
        {tab === "write" && (
          <Composer parishId={id} role={user.role} parish={dash.data?.parish} donors={donors.data.filter((d) => selected.has(d.id))}
                    onRemove={(donorId) => { const next = new Set(selected); next.delete(donorId); setSelected(next); }}
                    onPick={() => setTab("database")}
                    onCreated={(msg, approved) => {
                      setNotice(msg);
                      setSelected(new Set());
                      letters.mutate();
                      dash.mutate();
                      setTab(approved ? "send" : "history");
                    }} />
        )}
        {tab === "send" && (
          <SendQueue parishId={id} role={user.role} letters={all.filter((l) => l.status === "approved")}
                     onChange={(msg) => { if (msg) setNotice(msg); letters.mutate(); donors.mutate(); }} />
        )}
        {tab === "history" && <LetterHistory letters={all} />}
      </div>
    </Main>
  );
}

function Main({ children }: { children: React.ReactNode }) {
  return <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>;
}
