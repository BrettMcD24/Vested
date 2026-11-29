"use client";

// Print view: one letter per page on parish letterhead. ?id=12, ?ids=12,13,14, or ?status=approved for all.
import { useParams, useSearchParams } from "next/navigation";
import useSWR from "swr";
import { swrFetcher } from "@/lib/api";
import type { Letter } from "@/lib/types";
import { useUser } from "@/components/user-context";
import { Button } from "@/components/ui";

export default function PrintLettersPage() {
  const { id } = useParams<{ id: string }>();
  const search = useSearchParams();
  const wanted = new Set([...(search.get("ids") ?? "").split(","), search.get("id") ?? ""].filter(Boolean));
  const status = search.get("status");
  const { user } = useUser();
  const { data } = useSWR<Letter[]>(
    user ? [`/api/parishes/${id}/letters${status ? `?status=${status}` : ""}`, user.id] : null, swrFetcher,
  );

  if (!data) return <main className="p-8">Loading...</main>;
  const letters = wanted.size ? data.filter((l) => wanted.has(String(l.id))) : data;
  const today = new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });

  return (
    <main className="mx-auto max-w-3xl px-4 py-8">
      <div className="no-print mb-6 flex items-center justify-between">
        <p className="text-sm text-muted">{letters.length} letter{letters.length === 1 ? "" : "s"}, one per page.</p>
        <Button variant="primary" onClick={() => window.print()}>Print</Button>
      </div>
      {letters.map((l) => (
        <article key={l.id} className="mb-8 break-after-page bg-white px-12 py-14 shadow-sm print:mb-0 print:shadow-none">
          <header className="mb-10 border-b border-taupe pb-4 text-center">
            <div className="font-display text-2xl text-burgundy">{l.parish_name} Parish</div>
            <div className="text-sm text-muted">{l.parish_town}, Massachusetts</div>
          </header>
          <p className="mb-6 text-sm text-ink">{today}</p>
          <p className="mb-8 whitespace-pre-line text-sm text-ink">{l.household}{l.address ? `\n${l.address}` : ""}</p>
          <p className="whitespace-pre-line font-body leading-relaxed text-ink">{l.body}</p>
        </article>
      ))}
    </main>
  );
}
