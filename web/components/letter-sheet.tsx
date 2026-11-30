// A letter on parish letterhead, exactly as it prints: US Letter proportions, Lora 16px for the text.
// Used for printing, the editor's live preview and the pastor's review.

export function LetterSheet({ parishName, parishTown, date, recipient, address, body, compact = false }: {
  parishName: string; parishTown: string; date: string; recipient: string; address?: string; body: string; compact?: boolean;
}) {
  return (
    <article
      className={`mx-auto w-full bg-white text-ink ${compact ? "max-w-[640px] px-10 py-10" : "max-w-[8.5in] px-[0.9in] py-[0.8in]"} border border-line shadow-[0_1px_3px_rgba(41,39,36,0.06)] print:border-0 print:shadow-none`}
      style={{ aspectRatio: compact ? undefined : "8.5 / 11" }}
    >
      <header className="mb-10 text-center">
        <div className="font-display text-[26px] leading-tight text-burgundy">{parishName} Parish</div>
        <div className="mt-1 font-letter text-[13px] italic text-ink-2">{parishTown}, Massachusetts</div>
        <div className="mx-auto mt-4 h-px w-16 bg-gold" />
      </header>
      <div className="font-letter text-[16px] leading-[1.7]">
        <p className="mb-6 text-[14px]">{date}</p>
        <p className="mb-8 whitespace-pre-line text-[14px]">{recipient}{address ? `\n${address}` : ""}</p>
        <p className="whitespace-pre-line">{body || " "}</p>
      </div>
    </article>
  );
}

export function letterDate(d = new Date()): string {
  return d.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
}
