"use client";

// The parish's public legacy page: the step after Mass. No login.
// A parishioner can get the bequest language, name the parish as a backup beneficiary,
// choose what a gift supports, and ask to be connected with an attorney.
import { useParams } from "next/navigation";
import useSWR from "swr";
import { useState } from "react";
import { apiGet, apiSend } from "@/lib/api";
import type { LegacyPageData } from "@/lib/types";
import { Button, inputClass, textareaClass } from "@/components/ui";

export default function LegacyPage() {
  const { slug } = useParams<{ slug: string }>();
  const { data, error } = useSWR<LegacyPageData>(`/api/public/parishes/${slug}/legacy`, apiGet);
  const [fundId, setFundId] = useState<number | null>(null);

  if (error) return <main className="mx-auto max-w-3xl px-4 py-16 text-center">This parish page could not be found.</main>;
  if (!data) return <main className="mx-auto max-w-3xl px-4 py-16 text-center">Loading...</main>;
  const { parish } = data;

  return (
    // Editorial, not administrative: Lora for reading, Playfair for headings, the warmer cream palette
    <div className="min-h-screen bg-cream font-letter text-body">
      <p className="border-b border-taupe/60 bg-paper px-4 py-1.5 text-center font-sans text-[12px] text-muted">
        Illustrative demo: all St. Agnes data shown is fictional and for demonstration only.
      </p>
      <section className="bg-burgundy text-cream">
        <div className="mx-auto max-w-5xl px-4 pb-14 pt-10">
          <div className="text-[15px] italic text-gold-light">{parish.name} Parish, {parish.town}</div>
          <h1 className="mt-3 max-w-2xl font-display text-4xl font-medium leading-tight text-cream md:text-[52px]">
            Leave a legacy at {parish.name}
          </h1>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-taupe">
            We only have this parish because people before us remembered it. If you would like to do the same,
            everything you need for your attorney is here.
          </p>
          <ol className="mt-10 grid gap-3 font-sans text-sm sm:grid-cols-4">
            {["Get the bequest language", "Name the parish as a backup", "Choose what your gift supports", "Ask for an attorney"].map((t, i) => (
              <li key={t} className="flex items-center gap-2">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-gold-light font-display text-gold-light">{i + 1}</span>
                <a href={`#step-${i + 1}`} className="text-cream hover:underline">{t}</a>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <main className="mx-auto -mt-6 max-w-5xl space-y-5 px-4 pb-16">
        <Step n={1} title="Get the exact bequest language for your attorney">
          <BequestLanguage data={data} />
        </Step>

        <Step n={2} title="Name the parish as a backup beneficiary">
          <p className="text-body">
            You can name the parish on a retirement account, life insurance policy or bank account, as the
            beneficiary or as a backup if your first beneficiaries are not living. Your family stays first.
            Use these details on the form your bank or insurer gives you:
          </p>
          <dl className="mt-4 grid gap-3 rounded border border-taupe-light bg-cream/60 p-4 text-sm sm:grid-cols-3">
            <div className="sm:col-span-3"><dt className="font-sans text-[13px] text-muted">Beneficiary name</dt><dd className="mt-0.5 text-ink">{data.beneficiary_designation.name}</dd></div>
            <div><dt className="font-sans text-[13px] text-muted">Federal tax ID</dt><dd className="mt-0.5 text-ink">{data.beneficiary_designation.tax_id}</dd></div>
            <div className="sm:col-span-2"><dt className="font-sans text-[13px] text-muted">Address</dt><dd className="mt-0.5 text-ink">{data.beneficiary_designation.address}, {parish.town}, MA</dd></div>
          </dl>
          <p className="mt-3 text-sm text-muted">An IRA left to the parish passes without income tax, which can leave more for your family from the rest of your estate. Ask your advisor.</p>
        </Step>

        <Step n={3} title="Choose what your gift supports">
          <p className="mb-4 text-body">Pick the part of parish life closest to your heart. If that need ever ends, the parish uses the gift where it is needed most.</p>
          <div className="flex flex-wrap gap-2">
            {data.funds.map((f) => (
              <button key={f.id} type="button" onClick={() => setFundId(fundId === f.id ? null : f.id)}
                      className={`rounded-full border px-4 py-1.5 font-sans text-sm transition-colors ${fundId === f.id ? "border-burgundy bg-burgundy text-cream" : "border-taupe bg-paper text-ink hover:border-gold"}`}>
                {f.name}
              </button>
            ))}
          </div>
        </Step>

        <Step n={4} title="Ask to be connected with an attorney, or let the parish know">
          <ContactForm slug={slug} data={data} fundId={fundId} setFundId={setFundId} />
        </Step>

        <footer className="pt-6 text-center font-sans text-[13px] text-muted">
          <p>This page is a guide, not legal advice. Please review any language with your own attorney.</p>
          <p className="mt-3 flex items-center justify-center gap-2">
            <span>Legacy program run with</span>
            <span className="font-display text-sm tracking-[0.18em] text-burgundy"><span className="text-gold">V</span>ESTED</span>
          </p>
        </footer>
      </main>
    </div>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section id={`step-${n}`} className="rounded-panel border border-taupe/70 bg-paper p-6 md:p-10">
      <div className="mb-5 flex items-baseline gap-3">
        <span className="font-display text-3xl text-gold">{n}</span>
        <h2 className="font-display text-[26px] font-medium leading-snug text-ink">{title}</h2>
      </div>
      {children}
    </section>
  );
}

function BequestLanguage({ data }: { data: LegacyPageData }) {
  const [active, setActive] = useState(data.bequest_language[0].key);
  const [copied, setCopied] = useState(false);
  const current = data.bequest_language.find((b) => b.key === active)!;
  const full = `${current.text} ${data.flexibility_clause}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(full);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-2" role="tablist">
        {data.bequest_language.map((b) => (
          <button key={b.key} role="tab" aria-selected={active === b.key} onClick={() => setActive(b.key)}
                  className={`rounded-control border px-3 py-1.5 font-sans text-sm ${active === b.key ? "border-burgundy text-burgundy" : "border-taupe-light text-muted hover:text-ink"}`}>
            {b.label}
          </button>
        ))}
      </div>
      <blockquote className="border-l-2 border-gold bg-cream/60 px-5 py-4 text-lg leading-relaxed text-ink">
        &ldquo;{current.text}&rdquo;
        <span className="mt-3 block text-base text-body">&ldquo;{data.flexibility_clause}&rdquo;</span>
      </blockquote>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <Button variant="primary" onClick={copy}>{copied ? "Copied" : "Copy for my attorney"}</Button>
        <Button variant="secondary" onClick={() => window.print()}>Print this page</Button>
      </div>
    </div>
  );
}

function ContactForm({ slug, data, fundId, setFundId }: {
  slug: string; data: LegacyPageData; fundId: number | null; setFundId: (id: number | null) => void;
}) {
  const [form, setForm] = useState({ name: "", email: "", phone: "", wants_attorney: true, backup_beneficiary: false, already_included: false, note: "" });
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [err, setErr] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    setState("sending");
    try {
      await apiSend(`/api/public/parishes/${slug}/responses`, "POST", { ...form, fund_id: fundId });
      setState("sent");
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : "Something went wrong");
      setState("idle");
    }
  }

  if (state === "sent") {
    return (
      <div className="rounded border border-gold-light bg-gold-light/15 p-5 text-ink">
        <p className="font-display text-xl">Thank you.</p>
        <p className="mt-1">The {data.parish.name} parish office will be in touch within a week. Nothing is decided until you and your attorney decide it.</p>
      </div>
    );
  }

  const check = (key: "wants_attorney" | "backup_beneficiary" | "already_included", label: string) => (
    <label className="flex items-start gap-2 text-sm text-ink">
      <input type="checkbox" className="mt-1 accent-burgundy" checked={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.checked })} />
      {label}
    </label>
  );

  return (
    <form onSubmit={submit} className="grid gap-4 font-sans md:grid-cols-2">
      <div className="space-y-3">
        <label className="block text-sm">Your name
          <input className={inputClass} required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </label>
        <label className="block text-sm">Email
          <input className={inputClass} type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </label>
        <label className="block text-sm">Phone
          <input className={inputClass} type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
        </label>
      </div>
      <div className="space-y-3">
        <div className="space-y-2 pt-1">
          {check("wants_attorney", "Connect me with an estate attorney")}
          {check("backup_beneficiary", "I'd like help naming the parish as a backup beneficiary")}
          {check("already_included", "The parish is already in my will or plan")}
        </div>
        <label className="block text-sm">My gift supports
          <select className={inputClass} value={fundId ?? ""} onChange={(e) => setFundId(e.target.value ? Number(e.target.value) : null)}>
            <option value="">Not sure yet</option>
            {data.funds.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
          </select>
        </label>
        <label className="block text-sm">Anything else (optional)
          <textarea className={textareaClass} rows={2} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-3 md:col-span-2">
        <Button variant="primary" type="submit" disabled={state === "sending"}>Send to the parish office</Button>
        <span className="text-xs text-muted">Only the parish office and its legacy team see this.</span>
        {err && <span className="text-sm text-burgundy">{err}</span>}
      </div>
    </form>
  );
}
