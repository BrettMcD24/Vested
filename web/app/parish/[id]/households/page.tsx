"use client";

// Households: everyone on the parish's legacy list. Searchable, sortable, and the place to pick
// people for a letter.
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import useSWR from "swr";
import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Search } from "lucide-react";
import { swrFetcher } from "@/lib/api";
import { CONTACT_LABELS, LEGACY_STATUS, monthDay, shortDate, upcomingOccasion } from "@/lib/format";
import type { DonorRow } from "@/lib/types";
import { useUser } from "@/components/user-context";
import { Avatar, Button, EmptyState, ErrorState, FilterTabs, LoadingRows, PageHeader, Panel, Pill, inputClass } from "@/components/ui";

type Status = "all" | "members" | "acted" | "took_language" | "stopped_at_table";
type SortKey = "name" | "status" | "occasion" | "last_contact";
const STAGE_RANK: Record<string, number> = { stopped_at_table: 0, took_language: 1, acted: 2, told_parish: 3, received: 4 };

export default function HouseholdsPage() {
  const { id } = useParams<{ id: string }>();
  const search = useSearchParams();
  const router = useRouter();
  const { user } = useUser();
  const { data, error, mutate } = useSWR<DonorRow[]>(user ? [`/api/parishes/${id}/donors`, user.id] : null, swrFetcher);

  const [q, setQ] = useState("");
  const [status, setStatus] = useState<Status>((search.get("status") as Status) || "all");
  const [prefers, setPrefers] = useState("all");
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: "name", dir: 1 });
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const canWrite = user?.role !== "pastor";

  const rows = useMemo(() => {
    if (!data) return [];
    const matches = data.filter((d) =>
      (!q || d.household.toLowerCase().includes(q.toLowerCase()) || d.address.toLowerCase().includes(q.toLowerCase())) &&
      (status === "all" || (status === "members" ? d.stage === "told_parish" || d.stage === "received" : d.stage === status)) &&
      (prefers === "all" || d.preferred_contact === prefers),
    );
    const occasion = (d: DonorRow) => upcomingOccasion(d.birthday, d.anniversary)?.date ?? "9999";
    const key = (d: DonorRow): string | number =>
      sort.key === "name" ? d.household : sort.key === "status" ? STAGE_RANK[d.stage ?? ""] ?? -1
        : sort.key === "occasion" ? occasion(d) : d.last_contact ?? "";
    return [...matches].sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0) * sort.dir);
  }, [data, q, status, prefers, sort]);

  const counts = useMemo(() => {
    const c = { all: 0, members: 0, acted: 0, took_language: 0, stopped_at_table: 0 };
    for (const d of data ?? []) {
      c.all++;
      if (d.stage === "told_parish" || d.stage === "received") c.members++;
      else if (d.stage && d.stage in c) c[d.stage as keyof typeof c]++;
    }
    return c;
  }, [data]);

  const allShown = rows.length > 0 && rows.every((d) => selected.has(d.id));
  function toggle(ids: number[], on: boolean) {
    const next = new Set(selected);
    ids.forEach((i) => (on ? next.add(i) : next.delete(i)));
    setSelected(next);
  }

  return (
    <main className="mx-auto max-w-[1180px] px-6 py-8">
      <PageHeader title="Households" meta={data ? `${data.length} households from Legacy Sunday response cards and the legacy page` : " "} />

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <FilterTabs<Status> value={status} onChange={setStatus} options={[
          { value: "all", label: "Everyone", count: counts.all },
          { value: "members", label: "Legacy members", count: counts.members },
          { value: "acted", label: "Acted", count: counts.acted },
          { value: "took_language", label: "Took language", count: counts.took_language },
          { value: "stopped_at_table", label: "Stopped at a table", count: counts.stopped_at_table },
        ]} />
        <div className="flex gap-2">
          <label className="relative">
            <span className="sr-only">Search households</span>
            <Search size={15} className="pointer-events-none absolute left-2.5 top-2.5 text-ink-3" />
            <input className={`${inputClass} !w-60 pl-8`} placeholder="Search name or street" value={q} onChange={(e) => setQ(e.target.value)} />
          </label>
          <select className={`${inputClass} !w-40`} value={prefers} onChange={(e) => setPrefers(e.target.value)} aria-label="Contact preference">
            <option value="all">Any contact</option>
            <option value="mail">Prefers mail</option>
            <option value="email">Prefers email</option>
            <option value="phone">Prefers phone</option>
          </select>
        </div>
      </div>

      {canWrite && selected.size > 0 && (
        <div className="sticky top-0 z-10 mt-3 flex flex-wrap items-center gap-3 rounded-panel border border-line bg-surface px-4 py-2 shadow-[0_2px_8px_rgba(41,39,36,0.06)]">
          <span className="text-sm font-semibold">{selected.size} selected</span>
          <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>Clear</Button>
          <Button size="sm" variant="primary" className="ml-auto"
                  onClick={() => router.push(`/parish/${id}/correspondence/new?to=${[...selected].join(",")}`)}>
            Write a letter to {selected.size}
          </Button>
        </div>
      )}

      <Panel padded={false} className="mt-3 overflow-x-auto">
        {error && <div className="p-4"><ErrorState error={error} onRetry={() => mutate()} /></div>}
        {!data && !error && <div className="p-4"><LoadingRows rows={8} /></div>}
        {data && rows.length === 0 && <EmptyState title="No households match">Try a different search or filter.</EmptyState>}
        {rows.length > 0 && (
          <table className="table-quiet w-full text-sm [&_td:first-child]:pl-4 [&_th:first-child]:pl-4 [&_th]:pt-3">
            <thead>
              <tr>
                {canWrite && <th className="w-8"><input type="checkbox" className="accent-burgundy" checked={allShown} onChange={(e) => toggle(rows.map((d) => d.id), e.target.checked)} aria-label="Select all shown" /></th>}
                <SortHeader sort={sort} setSort={setSort} k="name">Household</SortHeader>
                <SortHeader sort={sort} setSort={setSort} k="status">Legacy status</SortHeader>
                <th>Supports</th>
                <th>Prefers</th>
                <SortHeader sort={sort} setSort={setSort} k="occasion">Upcoming</SortHeader>
                <SortHeader sort={sort} setSort={setSort} k="last_contact">Last contact</SortHeader>
              </tr>
            </thead>
            <tbody>
              {rows.map((d) => {
                const st = LEGACY_STATUS[d.stage ?? ""];
                const occ = upcomingOccasion(d.birthday, d.anniversary);
                return (
                  <tr key={d.id} className={`transition-colors hover:bg-canvas ${selected.has(d.id) ? "bg-burgundy-tint/40" : ""}`}>
                    {canWrite && <td className="pt-3.5"><input type="checkbox" className="accent-burgundy" checked={selected.has(d.id)} onChange={(e) => toggle([d.id], e.target.checked)} aria-label={`Select ${d.household}`} /></td>}
                    <td>
                      <Link href={`/parish/${id}/households/${d.id}`} className="flex items-center gap-3">
                        <Avatar name={d.household} size="sm" />
                        <span className="min-w-0">
                          <span className="block font-semibold text-ink hover:underline">{d.household}</span>
                          <span className="block text-meta text-ink-2">{d.address}</span>
                        </span>
                      </Link>
                    </td>
                    <td className="pt-3.5">{st && <Pill tone={st.tone}>{st.label}</Pill>}{d.anonymous && <span className="ml-1.5"><Pill>Anonymous</Pill></span>}</td>
                    <td className="pt-3.5 text-ink-2">{d.fund ?? "—"}</td>
                    <td className="pt-3.5 text-ink-2">{CONTACT_LABELS[d.preferred_contact] ?? d.preferred_contact}</td>
                    <td className="pt-3.5 text-ink-2">{occ ? `${occ.label} · ${monthDay(occ.date)}` : "—"}</td>
                    <td className="pt-3.5 text-ink-2 tabular-nums">{d.last_contact ? shortDate(d.last_contact) : "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </Panel>
    </main>
  );
}

function SortHeader({ k, sort, setSort, children }: {
  k: SortKey; sort: { key: SortKey; dir: 1 | -1 }; setSort: (s: { key: SortKey; dir: 1 | -1 }) => void; children: React.ReactNode;
}) {
  const active = sort.key === k;
  return (
    <th aria-sort={active ? (sort.dir === 1 ? "ascending" : "descending") : "none"}>
      <button type="button" onClick={() => setSort({ key: k, dir: active ? (sort.dir === 1 ? -1 : 1) : 1 })}
              className={`inline-flex items-center gap-1 hover:text-ink ${active ? "text-ink" : ""}`}>
        {children}
        {active && (sort.dir === 1 ? <ArrowUp size={12} /> : <ArrowDown size={12} />)}
      </button>
    </th>
  );
}
