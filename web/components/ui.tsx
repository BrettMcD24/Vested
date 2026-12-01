"use client";

// Shared interface pieces. Everything visual comes from the tokens in globals.css.
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { MoreHorizontal } from "lucide-react";

/* ---------- Buttons ---------- */

const btnBase =
  "inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-control font-sans font-semibold transition-colors " +
  "disabled:cursor-not-allowed disabled:opacity-45";
const btnSize = { sm: "h-8 px-2.5 text-[13px]", md: "h-9 px-3.5 text-sm" };
const btnVariant = {
  primary: "bg-burgundy text-white hover:bg-burgundy-hover",
  secondary: "border border-line-strong bg-surface text-ink hover:bg-hover",
  ghost: "text-ink-2 hover:bg-hover hover:text-ink",
  // kept for older call sites
  quiet: "text-ink-2 hover:bg-hover hover:text-ink",
};
type Variant = keyof typeof btnVariant;

export function Button({ variant = "secondary", size = "md", className = "", ...props }:
  React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: keyof typeof btnSize }) {
  return <button type="button" className={`${btnBase} ${btnSize[size]} ${btnVariant[variant]} ${className}`} {...props} />;
}

export function ButtonLink({ href, variant = "secondary", size = "md", children, className = "", target }: {
  href: string; variant?: Variant; size?: keyof typeof btnSize; children: React.ReactNode; className?: string; target?: string;
}) {
  return (
    <Link href={href} target={target} className={`${btnBase} ${btnSize[size]} ${btnVariant[variant]} ${className}`}>
      {children}
    </Link>
  );
}

/* ---------- Status ---------- */

const pillTones = {
  neutral: "bg-hover text-ink-2",
  waiting: "bg-gold-tint text-[#7a5d1f]",
  ready: "bg-success-tint text-success",
  overdue: "bg-overdue-tint text-overdue",
  brand: "bg-burgundy-tint text-burgundy",
};
export type PillTone = keyof typeof pillTones;

export function Pill({ tone = "neutral", children }: { tone?: PillTone; children: React.ReactNode }) {
  return <span className={`inline-flex items-center rounded px-1.5 py-px text-[12px] font-semibold ${pillTones[tone]}`}>{children}</span>;
}

// Older call sites
export function Badge({ children, tone = "neutral" }: { children: React.ReactNode; tone?: "neutral" | "gold" | "burgundy" | "good" }) {
  const map: Record<string, PillTone> = { neutral: "neutral", gold: "waiting", burgundy: "brand", good: "ready" };
  return <Pill tone={map[tone]}>{children}</Pill>;
}

// Understated status: a small dot and plain text, for lists where a filled badge on every row would shout
const dotTones = { neutral: "bg-ink-3", waiting: "bg-gold", ready: "bg-success", overdue: "bg-overdue", brand: "bg-burgundy" };
export function StatusDot({ tone = "neutral", children }: { tone?: PillTone; children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-meta text-ink-2">
      <span aria-hidden className={`h-1.5 w-1.5 shrink-0 rounded-full ${dotTones[tone]}`} />
      {children}
    </span>
  );
}

/* ---------- People ---------- */

export function initials(name: string): string {
  const words = name.replace(/\band\b/gi, " ").split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  const first = words[0][0];
  const last = words.length > 1 ? words[words.length - 1][0] : "";
  return (first + last).toUpperCase();
}

export function Avatar({ name, size = "md" }: { name: string; size?: "sm" | "md" | "lg" }) {
  const sizes = { sm: "h-7 w-7 text-[11px]", md: "h-8 w-8 text-[12px]", lg: "h-12 w-12 text-base" };
  return (
    <span aria-hidden className={`inline-flex shrink-0 items-center justify-center rounded-full bg-sidebar font-semibold text-ink-2 ${sizes[size]}`}>
      {initials(name)}
    </span>
  );
}

/* ---------- Layout ---------- */

export function PageHeader({ title, meta, actions }: { title: string; meta?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div>
        <h1 className="font-display text-title font-medium">{title}</h1>
        {meta && <div className="mt-1 text-sm text-ink-2">{meta}</div>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

export function SectionTitle({ children, aside }: { children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <div className="mb-3 flex items-baseline justify-between gap-3">
      <h2 className="text-section font-semibold">{children}</h2>
      {aside}
    </div>
  );
}

// A white panel with a hairline border. Used sparingly: one per region, never nested.
export function Panel({ children, className = "", padded = true }: { children: React.ReactNode; className?: string; padded?: boolean }) {
  return <section className={`rounded-panel border border-line bg-surface ${padded ? "p-5" : ""} ${className}`}>{children}</section>;
}

// Older call sites
export function Card({ title, action, children, className = "" }: {
  title?: string; action?: React.ReactNode; children: React.ReactNode; className?: string;
}) {
  return (
    <Panel className={className}>
      {(title || action) && <SectionTitle aside={action}>{title}</SectionTitle>}
      {children}
    </Panel>
  );
}

export function PageTitle({ eyebrow, title, sub }: { eyebrow?: string; title: string; sub?: string }) {
  return <PageHeader title={title} meta={[eyebrow, sub].filter(Boolean).join(" · ")} />;
}

export function Stat({ label, value, sub }: { label: string; value: string; sub?: string; accent?: boolean }) {
  return (
    <div>
      <div className="text-meta text-ink-2">{label}</div>
      <div className="font-display text-2xl text-ink">{value}</div>
      {sub && <div className="text-meta text-ink-2">{sub}</div>}
    </div>
  );
}

/* ---------- States ---------- */

export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`skeleton ${className}`} aria-hidden />;
}

export function LoadingRows({ rows = 5 }: { rows?: number }) {
  return (
    <div className="space-y-3" role="status" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3">
          <Skeleton className="h-8 w-8 rounded-full" />
          <div className="flex-1 space-y-1.5"><Skeleton className="h-3.5 w-1/3" /><Skeleton className="h-3 w-1/2" /></div>
        </div>
      ))}
    </div>
  );
}

export function EmptyState({ title, children, action }: { title: string; children?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="px-4 py-10 text-center">
      <p className="font-semibold text-ink">{title}</p>
      {children && <p className="mx-auto mt-1 max-w-md text-sm text-ink-2">{children}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error: Error; onRetry?: () => void }) {
  // The hosted demo server is starting up: the notice at the top explains, and the data retries on its own
  if (error?.name === "ServerWakingError") {
    return (
      <div role="status" className="rounded-panel border border-line bg-surface px-4 py-3 text-sm text-ink-2">
        Loading as soon as the demo server is awake…
      </div>
    );
  }
  return (
    <div role="alert" className="rounded-panel border border-overdue/30 bg-overdue-tint px-4 py-3 text-sm text-overdue">
      <p className="font-semibold">Something went wrong</p>
      <p className="mt-0.5">{error.message}</p>
      {onRetry && <Button size="sm" className="mt-2" onClick={onRetry}>Try again</Button>}
    </div>
  );
}

/* ---------- Overflow menu ---------- */

export type MenuItem = { label: string; onSelect: () => void; disabled?: boolean };

export function OverflowMenu({ items, label = "More actions" }: { items: MenuItem[]; label?: string }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", close);
    list.current?.querySelector<HTMLButtonElement>("button:not([disabled])")?.focus();
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  function onKey(e: React.KeyboardEvent) {
    const buttons = [...(list.current?.querySelectorAll<HTMLButtonElement>("button:not([disabled])") ?? [])];
    const i = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (e.key === "Escape") { setOpen(false); (root.current?.querySelector("button") as HTMLButtonElement)?.focus(); }
    if (e.key === "ArrowDown") { e.preventDefault(); buttons.at((i + 1) % buttons.length)?.focus(); }
    if (e.key === "ArrowUp") { e.preventDefault(); buttons.at(i - 1)?.focus(); }
  }

  return (
    <div className="relative" ref={root} onKeyDown={onKey}>
      <button type="button" aria-label={label} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}
              className="inline-flex h-8 w-8 items-center justify-center rounded-control text-ink-2 hover:bg-hover hover:text-ink">
        <MoreHorizontal size={16} />
      </button>
      {open && (
        <div ref={list} role="menu" className="absolute right-0 z-30 mt-1 min-w-48 rounded-panel border border-line bg-surface py-1 shadow-[0_4px_16px_rgba(41,39,36,0.08)]">
          {items.map((it) => (
            <button key={it.label} role="menuitem" type="button" disabled={it.disabled}
                    onClick={() => { setOpen(false); it.onSelect(); }}
                    className="block w-full px-3 py-1.5 text-left text-sm text-ink hover:bg-hover focus:bg-hover focus:outline-none disabled:text-ink-3">
              {it.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* ---------- Filters ---------- */

// Quiet text tabs with an underline, for filters inside a panel
export function TextTabs<T extends string>({ value, onChange, options, label }: {
  value: T; onChange: (v: T) => void; options: { value: T; label: string; count?: number }[]; label?: string;
}) {
  return (
    <div role="tablist" aria-label={label} className="flex flex-wrap gap-x-5 gap-y-1">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button key={o.value} role="tab" type="button" aria-selected={active} onClick={() => onChange(o.value)}
                  className={`-mb-px border-b-2 pb-2 text-[13px] font-semibold transition-colors ${active ? "border-burgundy text-ink" : "border-transparent text-ink-2 hover:text-ink"}`}>
            {o.label}
            {o.count !== undefined && <span className={`ml-1.5 font-normal tabular-nums ${active ? "text-burgundy" : "text-ink-3"}`}>{o.count}</span>}
          </button>
        );
      })}
    </div>
  );
}

export function FilterTabs<T extends string>({ value, onChange, options }: {
  value: T; onChange: (v: T) => void; options: { value: T; label: string; count?: number }[];
}) {
  return (
    <div role="tablist" className="inline-flex flex-wrap gap-1">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button key={o.value} role="tab" type="button" aria-selected={active} onClick={() => onChange(o.value)}
                  className={`h-8 rounded-control px-2.5 text-[13px] font-semibold transition-colors ${active ? "bg-ink text-white" : "text-ink-2 hover:bg-hover hover:text-ink"}`}>
            {o.label}
            {o.count !== undefined && <span className={`ml-1.5 tabular-nums ${active ? "text-white/70" : "text-ink-3"}`}>{o.count}</span>}
          </button>
        );
      })}
    </div>
  );
}

export const inputClass =
  "h-9 w-full rounded-control border border-line-strong bg-surface px-2.5 text-sm text-ink placeholder:text-ink-3 " +
  "focus:border-burgundy focus:outline-none focus:ring-2 focus:ring-burgundy/15 disabled:bg-hover";

export const textareaClass =
  "w-full rounded-control border border-line-strong bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-3 " +
  "focus:border-burgundy focus:outline-none focus:ring-2 focus:ring-burgundy/15";
