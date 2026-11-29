"use client";

// The office's letter tray: approved letters to print and mail, and what is still with the pastor.
import { useParams } from "next/navigation";
import useSWR from "swr";
import { apiSend, swrFetcher } from "@/lib/api";
import { shortDate } from "@/lib/format";
import type { Letter } from "@/lib/types";
import { useUser } from "@/components/user-context";
import { Badge, Button, ButtonLink, Card, PageTitle } from "@/components/ui";

export default function LettersPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useUser();
  const { data, error, mutate } = useSWR<Letter[]>(user ? [`/api/parishes/${id}/letters`, user.id] : null, swrFetcher);

  if (error) return <main className="mx-auto max-w-6xl px-4 py-8 text-burgundy">{error.message}</main>;
  if (!data) return <main className="mx-auto max-w-6xl px-4 py-8">Loading...</main>;

  const ready = data.filter((l) => l.status === "approved");
  const waiting = data.filter((l) => l.status === "draft");
  const mailed = data.filter((l) => l.status === "mailed");

  async function markMailed(letterId: number) {
    await apiSend(`/api/letters/${letterId}/mailed`, "POST");
    mutate();
  }

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      <PageTitle eyebrow="Letters" title="Ready to print and mail"
                 sub="Vested drafts every letter and the pastor approves it. Print, sign if he likes, and mail." />

      <Card title={`Approved by the pastor (${ready.length})`}
            action={ready.length > 0 && <ButtonLink variant="primary" href={`/parish/${id}/letters/print?status=approved`} target="_blank">Print all {ready.length}</ButtonLink>}>
        {ready.length === 0 && <p className="text-sm text-muted">Nothing approved yet.</p>}
        <ul className="divide-y divide-taupe-light">
          {ready.map((l) => (
            <li key={l.id} className="flex flex-wrap items-center gap-3 py-2.5 text-sm">
              <div className="flex-1">
                <span className="font-medium text-ink">{l.kind_label}</span> to {l.household}
                <div className="text-muted">{l.address}</div>
              </div>
              {l.due_on && <span className="text-muted">Mail by {shortDate(l.due_on)}</span>}
              <ButtonLink href={`/parish/${id}/letters/print?id=${l.id}`} target="_blank">Print</ButtonLink>
              <Button variant="primary" onClick={() => markMailed(l.id)}>Mark mailed</Button>
            </li>
          ))}
        </ul>
      </Card>

      <div className="grid gap-6 md:grid-cols-2">
        <Card title={`With the pastor (${waiting.length})`}>
          <ul className="space-y-1.5 text-sm">
            {waiting.map((l) => (
              <li key={l.id} className="flex justify-between gap-2">
                <span>{l.kind_label} to {l.household}</span>
                <Badge tone="gold">Reviewing</Badge>
              </li>
            ))}
          </ul>
        </Card>
        <Card title={`Mailed (${mailed.length})`}>
          {mailed.length === 0 && <p className="text-sm text-muted">None yet.</p>}
          <ul className="space-y-1.5 text-sm">
            {mailed.map((l) => <li key={l.id}>{l.kind_label} to {l.household}</li>)}
          </ul>
        </Card>
      </div>
    </main>
  );
}
