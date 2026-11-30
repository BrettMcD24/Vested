"use client";

// Print view: one letter per page on parish letterhead. ?id=12, ?ids=12,13,14, or ?status=approved for all.
import { useParams, useSearchParams } from "next/navigation";
import useSWR from "swr";
import { swrFetcher } from "@/lib/api";
import type { Letter } from "@/lib/types";
import { useUser } from "@/components/user-context";
import { Button, EmptyState, LoadingRows } from "@/components/ui";
import { LetterSheet, letterDate } from "@/components/letter-sheet";

export default function PrintLettersPage() {
  const { id } = useParams<{ id: string }>();
  const search = useSearchParams();
  const wanted = new Set([...(search.get("ids") ?? "").split(","), search.get("id") ?? ""].filter(Boolean));
  const status = search.get("status");
  const { user } = useUser();
  const { data } = useSWR<Letter[]>(
    user ? [`/api/parishes/${id}/letters${status ? `?status=${status}` : ""}`, user.id] : null, swrFetcher,
  );

  if (!data) return <main className="mx-auto max-w-[8.5in] px-6 py-8"><LoadingRows rows={3} /></main>;
  const letters = wanted.size ? data.filter((l) => wanted.has(String(l.id))) : data;

  return (
    <main className="mx-auto max-w-[9in] px-6 py-8 print:p-0">
      <div className="no-print mb-6 flex items-center justify-between gap-3">
        <p className="text-sm text-ink-2">{letters.length} letter{letters.length === 1 ? "" : "s"}, one per page, on parish letterhead.</p>
        <Button variant="primary" onClick={() => window.print()} disabled={!letters.length}>Print</Button>
      </div>
      {letters.length === 0 && <EmptyState title="No letters to print" />}
      <div className="space-y-8 print:space-y-0">
        {letters.map((l) => (
          <div key={l.id} className="break-after-page">
            <LetterSheet parishName={l.parish_name} parishTown={l.parish_town} date={letterDate()}
                         recipient={l.household} address={l.address} body={l.body} />
          </div>
        ))}
      </div>
    </main>
  );
}
