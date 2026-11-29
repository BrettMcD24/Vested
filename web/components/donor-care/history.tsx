"use client";

// What's with the pastor, and every mailing already sent, grouped the way it went out.
import { shortDate } from "@/lib/format";
import type { Letter } from "@/lib/types";
import { Badge, Card } from "../ui";

function groupBy(letters: Letter[]) {
  const m = new Map<string, Letter[]>();
  for (const l of letters) {
    const k = l.automatic ? `${l.kind_label}s (automatic)` : l.batch_title ?? "Letters";
    m.set(k, [...(m.get(k) ?? []), l]);
  }
  return [...m.entries()];
}

export function LetterHistory({ letters }: { letters: Letter[] }) {
  const drafts = letters.filter((l) => l.status === "draft");
  const sent = letters.filter((l) => l.status === "sent");

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <Card title={`With the pastor (${drafts.length})`}>
        {drafts.length === 0 && <p className="text-sm text-muted">Nothing waiting on the pastor.</p>}
        <ul className="space-y-3 text-sm">
          {groupBy(drafts).map(([title, items]) => (
            <li key={title}>
              <div className="flex justify-between"><span className="text-ink">{title}</span><Badge tone="gold">{items.length} reviewing</Badge></div>
              <div className="text-xs text-muted">{items.slice(0, 4).map((l) => l.household).join(", ")}{items.length > 4 ? ` and ${items.length - 4} more` : ""}</div>
            </li>
          ))}
        </ul>
      </Card>

      <Card title={`Sent (${sent.length})`}>
        {sent.length === 0 && <p className="text-sm text-muted">Nothing sent yet.</p>}
        <table className="ledger w-full text-sm">
          {sent.length > 0 && <thead><tr><th>Mailing</th><th>Sent</th><th>Mail</th><th>Email</th></tr></thead>}
          <tbody>
            {groupBy(sent).map(([title, items]) => {
              const last = items.map((l) => l.sent_on ?? "").sort().at(-1);
              return (
                <tr key={title}>
                  <td className="text-ink">{title}</td>
                  <td>{shortDate(last)}</td>
                  <td>{items.filter((l) => l.delivery === "mail").length}</td>
                  <td>{items.filter((l) => l.delivery === "email").length}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
