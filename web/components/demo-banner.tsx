import { DEMO_NOTICE } from "@/lib/format";

export function DemoBanner() {
  return (
    <div className="no-print border-b border-gold-light/60 bg-gold-light/25 px-4 py-1.5 text-center text-xs text-ink">
      {DEMO_NOTICE}
    </div>
  );
}
