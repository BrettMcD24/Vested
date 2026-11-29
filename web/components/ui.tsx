// Shared building blocks in the Vested style. Restyle here and the whole app follows.
import Link from "next/link";

export function Card({ title, action, children, className = "" }: {
  title?: string; action?: React.ReactNode; children: React.ReactNode; className?: string;
}) {
  return (
    <section className={`rounded-md border border-taupe bg-paper p-5 ${className}`}>
      {(title || action) && (
        <div className="mb-4 flex items-baseline justify-between gap-3">
          {title && <h2 className="text-xl">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function Stat({ label, value, sub, accent = false }: { label: string; value: string; sub?: string; accent?: boolean }) {
  return (
    <div className={`rounded-md border p-4 ${accent ? "border-burgundy bg-burgundy text-cream" : "border-taupe bg-paper"}`}>
      <div className={`text-xs uppercase tracking-[0.08em] ${accent ? "text-gold-light" : "text-muted"}`}>{label}</div>
      <div className={`mt-1 font-display text-3xl ${accent ? "text-cream" : "text-burgundy"}`}>{value}</div>
      {sub && <div className={`mt-1 text-xs ${accent ? "text-taupe" : "text-muted"}`}>{sub}</div>}
    </div>
  );
}

const base = "inline-flex items-center justify-center rounded px-3 py-1.5 text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-50";
const variants = {
  primary: "bg-burgundy text-cream hover:bg-burgundy-deep",
  secondary: "border border-taupe bg-paper text-ink hover:border-gold hover:bg-cream",
  quiet: "text-muted hover:text-burgundy",
};

export function Button({ variant = "secondary", className = "", ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: keyof typeof variants;
}) {
  return <button className={`${base} ${variants[variant]} ${className}`} {...props} />;
}

export function ButtonLink({ href, variant = "secondary", children, className = "", ...props }: {
  href: string; variant?: keyof typeof variants; children: React.ReactNode; className?: string; target?: string;
}) {
  return <Link href={href} className={`${base} ${variants[variant]} ${className}`} {...props}>{children}</Link>;
}

export function Badge({ children, tone = "neutral" }: { children: React.ReactNode; tone?: "neutral" | "gold" | "burgundy" | "good" }) {
  const tones = {
    neutral: "bg-taupe-light text-body",
    gold: "bg-gold-light/30 text-ink",
    burgundy: "bg-burgundy/10 text-burgundy",
    good: "bg-good/10 text-good",
  };
  return <span className={`inline-block rounded px-1.5 py-0.5 text-xs ${tones[tone]}`}>{children}</span>;
}

export function PageTitle({ eyebrow, title, sub }: { eyebrow?: string; title: string; sub?: string }) {
  return (
    <div>
      {eyebrow && <div className="text-xs uppercase tracking-[0.12em] text-gold">{eyebrow}</div>}
      <h1 className="mt-1 text-3xl md:text-4xl">{title}</h1>
      {sub && <p className="mt-1 text-sm text-muted">{sub}</p>}
    </div>
  );
}

export const inputClass =
  "w-full rounded border border-taupe bg-paper px-2.5 py-1.5 text-sm text-ink focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold-light/40";
