"use client";

// Correspondence: letters approved and ready to go, letters with the pastor, and everything sent.
// Writing a new letter happens in the editor (correspondence/new).
import { useParams, useSearchParams } from "next/navigation";
import useSWR from "swr";
import { useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { apiSend, swrFetcher } from "@/lib/api";
import { shortDate } from "@/lib/format";
import type { Letter } from "@/lib/types";
import { useUser } from "@/components/user-context";
import { useToast } from "@/components/toast";
import { Avatar, Button, ButtonLink, EmptyState, ErrorState, FilterTabs, LoadingRows, PageHeader, Panel, Pill } from "@/components/ui";

type Tab = "ready" | "pastor" | "sent";

function mailingName(l: Letter) {
  return l.automatic ? `${l.kind_label}s` : l.batch_title ?? "Letters";
}
function groupByMailing(letters: Letter[]) {
  const m = new Map<string, Letter[]>();
  for (const l of letters) m.set(mailingName(l), [...(m.get(mailingName(l)) ?? []), l]);
  return [...m.entries()];
}

export default function CorrespondencePage() {
  const { id } = useParams<{ id: string }>();
  const search = useSearchParams();
  const { user } = useUser();
  const { data, error, mutate } = useSWR<Letter[]>(user ? [`/api/parishes/${id}/letters`, user.id] : null, swrFetcher);
  const [tab, setTab] = useState<Tab>((search.get("tab") as Tab) || "ready");

  const ready = data?.filter((l) => l.status === "approved") ?? [];
  const pastor = data?.filter((l) => l.status === "draft") ?? [];
  const sent = data?.filter((l) => l.status === "sent") ?? [];

  return (
    <main className="mx-auto max-w-[1180px] px-6 py-8">
      <PageHeader
        title="Correspondence"
        meta="Vested drafts, the pastor approves, the parish office sends."
        actions={user?.role !== "pastor" && <ButtonLink variant="primary" href={`/parish/${id}/correspondence/new`}><Plus size={15} /> New letter</ButtonLink>}
      />
      <div className="mt-6">
        <FilterTabs<Tab> value={tab} onChange={setTab} options={[
          { value: "ready", label: "Ready to send", count: ready.length },
          { value: "pastor", label: "With the pastor", count: pastor.length },
          { value: "sent", label: "Sent", count: sent.length },
        ]} />
      </div>
      <div className="mt-3">
        {error && <ErrorState error={error} onRetry={() => mutate()} />}
        {!data && !error && <Panel><LoadingRows /></Panel>}
        {data && tab === "ready" && <ReadyToSend parishId={id} letters={ready} canSend={user?.role !== "pastor"} onChange={() => mutate()} />}
        {data && tab === "pastor" && <WithPastor letters={pastor} parishId={id} />}
        {data && tab === "sent" && <Sent letters={sent} />}
      </div>
    </main>
  );
}

function ReadyToSend({ parishId, letters, canSend, onChange }: { parishId: string; letters: Letter[]; canSend: boolean; onChange: () => void }) {
  const toast = useToast();
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [busy, setBusy] = useState(false);
  const groups = useMemo(() => groupByMailing(letters), [letters]);

  if (letters.length === 0) {
    return <Panel><EmptyState title="Nothing waiting to go out">Letters show up here once the pastor approves them.</EmptyState></Panel>;
  }

  const chosen = letters.filter((l) => selected.has(l.id));
  const mail = chosen.filter((l) => l.delivery === "mail");
  const email = chosen.filter((l) => l.delivery === "email");

  function toggle(ids: number[], on: boolean) {
    const next = new Set(selected);
    ids.forEach((i) => (on ? next.add(i) : next.delete(i)));
    setSelected(next);
  }

  async function setDelivery(l: Letter, delivery: "mail" | "email") {
    try {
      await apiSend(`/api/letters/${l.id}`, "PATCH", { delivery });
      onChange();
    } catch (e) {
      toast.show(e instanceof Error ? e.message : "Couldn't change", { tone: "error" });
    }
  }

  async function send() {
    setBusy(true);
    const ids = chosen.map((l) => l.id);
    try {
      const res = await apiSend<{ mailed: number; emailed: number; interaction_ids: number[] }>(`/api/parishes/${parishId}/letters/send`, "POST", { ids });
      setSelected(new Set());
      const parts = [res.mailed && `${res.mailed} marked mailed`, res.emailed && `${res.emailed} emailed (simulated)`].filter(Boolean).join(", ");
      toast.show(`Sent: ${parts}`, {
        undo: async () => { await apiSend(`/api/parishes/${parishId}/letters/unsend`, "POST", { ids, interaction_ids: res.interaction_ids }); onChange(); },
      });
    } catch (e) {
      toast.show(e instanceof Error ? e.message : "Couldn't send", { tone: "error" });
    } finally {
      setBusy(false);
      onChange();
    }
  }

  return (
    <div className="space-y-3">
      <div className="sticky top-0 z-10 flex flex-wrap items-center gap-3 rounded-panel border border-line bg-surface px-4 py-2">
        <span className="text-sm font-semibold">{chosen.length ? `${chosen.length} selected` : "Select letters to print or send"}</span>
        {chosen.length > 0 && <span className="text-meta text-ink-2">{mail.length} by mail · {email.length} by email</span>}
        <div className="ml-auto flex gap-2">
          <ButtonLink size="sm" target="_blank" href={`/parish/${parishId}/letters/print?ids=${mail.map((l) => l.id).join(",")}`}
                      className={mail.length ? "" : "pointer-events-none opacity-45"}>
            Print {mail.length || ""} for mail
          </ButtonLink>
          {canSend && <Button size="sm" variant="primary" disabled={!chosen.length || busy} onClick={send}>Mark mailed and send emails</Button>}
        </div>
      </div>
      <p className="text-meta text-ink-3">Email is simulated in the demo: it&apos;s recorded as sent, but no real email goes out yet.</p>

      {groups.map(([title, items]) => {
        const all = items.every((l) => selected.has(l.id));
        return (
          <Panel key={title} padded={false}>
            <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
              <h2 className="font-semibold">{title} <span className="font-normal text-ink-3">· {items.length}</span></h2>
              <Button size="sm" variant="ghost" onClick={() => toggle(items.map((l) => l.id), !all)}>{all ? "Unselect all" : "Select all"}</Button>
            </div>
            <ul className="divide-y divide-line">
              {items.map((l) => (
                <li key={l.id} className="flex items-center gap-3 px-4 py-2.5 hover:bg-canvas">
                  <input type="checkbox" className="accent-burgundy" checked={selected.has(l.id)} onChange={(e) => toggle([l.id], e.target.checked)} aria-label={`Select letter to ${l.household}`} />
                  <Avatar name={l.household} size="sm" />
                  <div className="min-w-0 flex-1">
                    <span className="font-semibold text-ink">{l.household}</span>
                    <div className="truncate text-meta text-ink-2">{l.delivery === "email" ? l.email : l.address}</div>
                  </div>
                  {l.due_on && <span className="hidden text-meta text-ink-2 sm:inline">Mail by {shortDate(l.due_on)}</span>}
                  <select className="h-8 w-24 rounded-control border border-line-strong bg-surface px-2 text-[13px]" value={l.delivery}
                          onChange={(e) => setDelivery(l, e.target.value as "mail" | "email")} aria-label={`How to send to ${l.household}`}>
                    <option value="mail">Mail</option>
                    <option value="email" disabled={!l.email}>{l.email ? "Email" : "No email"}</option>
                  </select>
                  <ButtonLink size="sm" variant="ghost" target="_blank" href={`/parish/${parishId}/letters/print?id=${l.id}`}>View</ButtonLink>
                </li>
              ))}
            </ul>
          </Panel>
        );
      })}
    </div>
  );
}

function WithPastor({ letters, parishId }: { letters: Letter[]; parishId: string }) {
  if (letters.length === 0) return <Panel><EmptyState title="Nothing waiting on the pastor" /></Panel>;
  return (
    <Panel padded={false}>
      <ul className="divide-y divide-line">
        {groupByMailing(letters).map(([title, items]) => (
          <li key={title} className="flex items-center gap-3 px-4 py-3">
            <div className="min-w-0 flex-1">
              <div className="font-semibold text-ink">{title}</div>
              <div className="truncate text-meta text-ink-2">{items.slice(0, 4).map((l) => l.household).join(", ")}{items.length > 4 ? ` and ${items.length - 4} more` : ""}</div>
            </div>
            <Pill tone="waiting">{items.length} with the pastor</Pill>
            <ButtonLink size="sm" variant="ghost" target="_blank" href={`/parish/${parishId}/letters/print?ids=${items.map((l) => l.id).join(",")}`}>Preview</ButtonLink>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

function Sent({ letters }: { letters: Letter[] }) {
  if (letters.length === 0) return <Panel><EmptyState title="Nothing sent yet" /></Panel>;
  return (
    <Panel padded={false} className="overflow-x-auto">
      <table className="table-quiet w-full text-sm [&_td:first-child]:pl-4 [&_th:first-child]:pl-4 [&_th]:pt-3">
        <thead><tr><th>Mailing</th><th>Last sent</th><th>By mail</th><th>By email</th></tr></thead>
        <tbody>
          {groupByMailing(letters).map(([title, items]) => (
            <tr key={title}>
              <td className="font-semibold text-ink">{title}</td>
              <td className="text-ink-2">{shortDate(items.map((l) => l.sent_on ?? "").sort().at(-1))}</td>
              <td className="tabular-nums">{items.filter((l) => l.delivery === "mail").length}</td>
              <td className="tabular-nums">{items.filter((l) => l.delivery === "email").length}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Panel>
  );
}
