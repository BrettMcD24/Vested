"use client";

// Approved letters, ready to go: print the mail ones, then send. Email is simulated in the demo.
import { useMemo, useState } from "react";
import { apiSend } from "@/lib/api";
import { shortDate } from "@/lib/format";
import type { Letter, Role } from "@/lib/types";
import { Badge, Button, ButtonLink, Card } from "../ui";

export function SendQueue({ parishId, role, letters, onChange }: {
  parishId: string; role: Role; letters: Letter[]; onChange: (message?: string) => void;
}) {
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [busy, setBusy] = useState(false);
  const canSend = role !== "pastor";

  const groups = useMemo(() => {
    const m = new Map<string, Letter[]>();
    for (const l of letters) {
      const k = l.automatic ? `${l.kind_label}s (automatic)` : l.batch_title ?? "Letters";
      m.set(k, [...(m.get(k) ?? []), l]);
    }
    return [...m.entries()];
  }, [letters]);

  if (letters.length === 0) return <Card><p className="text-sm text-muted">Nothing approved and waiting. Letters show up here once the pastor approves them.</p></Card>;

  const chosen = letters.filter((l) => selected.has(l.id));
  const chosenMail = chosen.filter((l) => l.delivery === "mail");
  const chosenEmail = chosen.filter((l) => l.delivery === "email");

  function toggle(ids: number[], on: boolean) {
    const next = new Set(selected);
    ids.forEach((id) => (on ? next.add(id) : next.delete(id)));
    setSelected(next);
  }

  async function setDelivery(l: Letter, delivery: "mail" | "email") {
    try {
      await apiSend(`/api/letters/${l.id}`, "PATCH", { delivery });
      onChange();
    } catch (e) {
      onChange(e instanceof Error ? e.message : "Couldn't change delivery");
    }
  }

  async function send() {
    setBusy(true);
    try {
      const res = await apiSend<{ mailed: number; emailed: number }>(`/api/parishes/${parishId}/letters/send`, "POST", { ids: chosen.map((l) => l.id) });
      setSelected(new Set());
      onChange(`Sent: ${res.mailed} marked mailed, ${res.emailed} emailed (email is simulated in this demo). Each one is logged on the household's timeline.`);
    } catch (e) {
      onChange(e instanceof Error ? e.message : "Couldn't send");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="sticky top-0 z-10 flex flex-wrap items-center gap-3 rounded border border-taupe bg-cream/95 px-4 py-2 text-sm backdrop-blur">
        <span className="text-ink">{chosen.length} selected</span>
        {chosen.length > 0 && <span className="text-muted">· {chosenMail.length} by mail, {chosenEmail.length} by email</span>}
        <div className="ml-auto flex flex-wrap gap-2">
          <ButtonLink href={`/parish/${parishId}/letters/print?ids=${chosenMail.map((l) => l.id).join(",")}`} target="_blank"
                      className={chosenMail.length === 0 ? "pointer-events-none opacity-50" : ""}>
            Print {chosenMail.length || ""} mail letter{chosenMail.length === 1 ? "" : "s"}
          </ButtonLink>
          {canSend && (
            <Button variant="primary" disabled={chosen.length === 0 || busy} onClick={send}>
              Mark mailed &amp; send emails
            </Button>
          )}
        </div>
      </div>
      {!canSend && <p className="text-sm text-muted">The parish office sends these once they&apos;re printed.</p>}
      <p className="text-xs text-muted">Demo: &ldquo;send emails&rdquo; records each email as sent; no real email goes out yet.</p>

      {groups.map(([title, items]) => {
        const all = items.every((l) => selected.has(l.id));
        return (
          <Card key={title} title={`${title} (${items.length})`}
                action={<Button variant="quiet" onClick={() => toggle(items.map((l) => l.id), !all)}>{all ? "Unselect all" : "Select all"}</Button>}>
            <ul className="divide-y divide-taupe-light text-sm">
              {items.map((l) => (
                <li key={l.id} className="flex flex-wrap items-center gap-3 py-2">
                  <input type="checkbox" className="accent-burgundy" checked={selected.has(l.id)} onChange={(e) => toggle([l.id], e.target.checked)}
                         aria-label={`Select letter to ${l.household}`} />
                  <div className="min-w-0 flex-1">
                    <span className="text-ink">{l.household}</span>
                    {l.anonymous && <span className="ml-2"><Badge>Anonymous</Badge></span>}
                    <div className="truncate text-xs text-muted">{l.delivery === "email" ? l.email : l.address}</div>
                  </div>
                  {l.due_on && <span className="text-xs text-muted">by {shortDate(l.due_on)}</span>}
                  <select className="w-24 rounded border border-taupe bg-paper px-1.5 py-0.5 text-xs text-ink" value={l.delivery}
                          onChange={(e) => setDelivery(l, e.target.value as "mail" | "email")} aria-label="Delivery">
                    <option value="mail">Mail</option>
                    <option value="email" disabled={!l.email}>{l.email ? "Email" : "No email"}</option>
                  </select>
                  <ButtonLink href={`/parish/${parishId}/letters/print?id=${l.id}`} target="_blank" variant="quiet">View</ButtonLink>
                </li>
              ))}
            </ul>
          </Card>
        );
      })}
    </div>
  );
}
