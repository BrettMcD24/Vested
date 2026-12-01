"use client";

// The parish's public legacy page: the step after Mass. No login.
// Editorial and warm: a photo-led welcome, three reasons, three ways to give, then the practical help.
// A parishioner can prepare their preferences for an attorney, name the parish as a beneficiary,
// choose what a gift supports, and ask the parish office for help.
import Image from "next/image";
import { useParams } from "next/navigation";
import useSWR from "swr";
import { useState } from "react";
import { ArrowDown, ArrowRight, ArrowUpRight, Check, Church, Copy, Mail, Paintbrush, Printer, X } from "lucide-react";
import { apiGet, apiSend, isWaking } from "@/lib/api";
import type { LegacyPageData } from "@/lib/types";
import { useUser } from "@/components/user-context";
import { Button, inputClass, textareaClass } from "@/components/ui";

// Demo photos: St. Ignatius Church, Chestnut Hill, standing in for the fictional St. Agnes
const PHOTOS = {
  exterior: { src: "/legacy/exterior.jpg", alt: "The stone front of the church on a clear winter day" },
  interior: { src: "/legacy/interior.jpg", alt: "The nave, with wooden pews and lanterns leading to the altar" },
  mass: { src: "/legacy/mass.jpg", alt: "A full church at Christmas Mass" },
  advent: { src: "/legacy/advent.jpg", alt: "An angel above poinsettias and evergreens at Christmas" },
};
type PhotoKey = keyof typeof PHOTOS;

// What the (demo) customize panel can change on the page
interface PageContent {
  eyebrow: string;
  headline: string;
  intro: string;
  hero: PhotoKey;
  showReasons: boolean;
  showHelp: boolean;
}

const saintName = (name: string) => name.replace(/^St\.\s*/, "Saint ");

export default function LegacyPage() {
  const { slug } = useParams<{ slug: string }>();
  const { user } = useUser();
  const { data, error } = useSWR<LegacyPageData>(`/api/public/parishes/${slug}/legacy`, apiGet);
  const [fundId, setFundId] = useState<number | null>(null);
  const [editing, setEditing] = useState(false);
  const [content, setContent] = useState<PageContent>({
    eyebrow: "A legacy of faith",
    headline: "Your faith.\nYour parish.\nYour legacy.",
    intro: "",
    hero: "exterior",
    showReasons: true,
    showHelp: true,
  });

  if (error && !isWaking(error)) return <main className="mx-auto max-w-3xl px-4 py-16 text-center">This parish page could not be found.</main>;
  if (!data) return <main className="min-h-screen bg-paper" aria-busy="true" />;
  const { parish } = data;
  const full = saintName(parish.name);
  const intro = content.intro || `Help ensure that ${full} remains a place of faith, community and belonging for generations to come.`;
  const isStaff = !!user;

  return (
    <div className="min-h-screen bg-paper font-sans text-ink">
      <p className="no-print border-b border-taupe-light bg-cream px-4 py-1.5 text-center text-[12px] text-muted">
        Illustrative demo: all St. Agnes data shown is fictional and for demonstration only.
      </p>

      <header className="border-b border-taupe-light bg-paper">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-control bg-burgundy text-gold-light"><Church size={18} /></span>
            <div className="leading-tight">
              <div className="font-semibold text-ink">{full} Parish</div>
              <div className="text-[13px] text-muted">{parish.town}, Massachusetts</div>
            </div>
          </div>
          <a href="#" className="inline-flex items-center gap-1 text-sm text-burgundy hover:underline">Parish website <ArrowUpRight size={14} /></a>
        </div>
      </header>

      {/* Welcome: words on burgundy, the church beside them */}
      <section className="grid bg-burgundy text-cream md:grid-cols-2">
        <div className="flex flex-col justify-center px-6 py-14 md:px-12 lg:px-16 lg:py-20">
          <p className="font-letter text-[15px] italic text-gold-light">{content.eyebrow}</p>
          <h1 className="mt-4 whitespace-pre-line font-display text-[44px] leading-[1.08] text-cream lg:text-[60px]">{content.headline}</h1>
          <p className="mt-6 max-w-md text-[17px] leading-relaxed text-cream/85">{intro}</p>
          <div className="mt-8 flex flex-col items-start gap-4">
            <a href="#ways" className="inline-flex h-11 items-center gap-2 rounded-control bg-cream px-5 font-semibold text-burgundy transition-colors hover:bg-white">
              Explore ways to leave a gift <ArrowDown size={16} />
            </a>
            <a href="#help" className="inline-flex items-center gap-1 text-[15px] text-cream/90 hover:text-cream hover:underline">
              Speak with our parish office <ArrowRight size={15} />
            </a>
          </div>
        </div>
        <div className="relative min-h-[320px] md:min-h-[560px]">
          <Image src={PHOTOS[content.hero].src} alt={PHOTOS[content.hero].alt} fill priority sizes="(min-width: 768px) 50vw, 100vw" className="object-cover" />
        </div>
      </section>

      {content.showReasons && (
        <section className="mx-auto max-w-6xl px-5 py-20">
          <div className="mx-auto max-w-2xl text-center">
            <p className="font-letter text-[15px] italic text-gold">Looking toward the future</p>
            <h2 className="mt-3 font-display text-[36px] leading-tight text-ink md:text-[46px]">What we have received, we pass on to others.</h2>
            <p className="mt-5 text-[17px] leading-relaxed text-body">
              A gift in your will is one way to keep supporting the parish community that has been part of your life.
            </p>
          </div>
          <div className="mt-12 grid gap-8 sm:grid-cols-3">
            {([
              ["interior", "Preserve our parish", "Care for the church and the sacred spaces generations have prayed in."],
              ["mass", "Serve our community", "Support the ministries that feed, teach and welcome our neighbors."],
              ["advent", "Nurture future generations", "Pass on a tradition of faith to the children of the parish."],
            ] as [PhotoKey, string, string][]).map(([k, title, text]) => (
              <figure key={k}>
                <div className="relative aspect-[4/3] overflow-hidden rounded-panel bg-taupe-light">
                  <Image src={PHOTOS[k].src} alt={PHOTOS[k].alt} fill sizes="(min-width: 640px) 33vw, 100vw" className="object-cover" />
                </div>
                <figcaption className="mt-4">
                  <div className="font-display text-[21px] text-ink">{title}</div>
                  <p className="mt-1 text-[15px] leading-relaxed text-body">{text}</p>
                </figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}

      {/* Three ways in, each jumping to the help below */}
      <section id="ways" className="scroll-mt-4 bg-cream">
        <div className="mx-auto max-w-6xl px-5 py-16">
          <h2 className="font-display text-[32px] text-burgundy">Ways to leave a legacy</h2>
          <ol className="mt-6 border-t border-taupe">
            {[
              ["#prepare", `Include ${full} in your will`, "Prepare your preferences and suggested language to share with your attorney."],
              ["#beneficiary", `Name ${full} as a beneficiary`, "Give through a retirement account, life insurance policy or bank account."],
              ["#support", "Choose what your gift supports", "Pick the part of parish life closest to your heart."],
            ].map(([href, title, text], i) => (
              <li key={href} className="border-b border-taupe">
                <a href={href} className="group grid grid-cols-[40px_minmax(0,1fr)_24px] items-center gap-3 py-6">
                  <span className="font-display text-[18px] text-gold">0{i + 1}</span>
                  <span>
                    <span className="block text-[19px] font-semibold text-ink group-hover:text-burgundy">{title}</span>
                    <span className="mt-1 block text-[15px] text-body">{text}</span>
                  </span>
                  <ArrowRight size={18} className="text-burgundy transition-transform group-hover:translate-x-1" />
                </a>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <main className="mx-auto max-w-4xl space-y-6 px-5 py-16">
        <Panel id="prepare" title="Prepare language for your attorney">
          <PrepareLanguage data={data} fundId={fundId} setFundId={setFundId} />
        </Panel>

        <Panel id="beneficiary" title={`Name ${full} as a beneficiary`}>
          <p className="text-[16px] leading-relaxed text-body">
            You can name the parish on a retirement account, life insurance policy or bank account, as the
            beneficiary or as a backup if your first beneficiaries are not living. Your family stays first.
            Use these details on the form your bank or insurer gives you:
          </p>
          <dl className="mt-5 grid gap-4 rounded-control border border-taupe-light bg-cream/60 p-5 text-[15px] sm:grid-cols-3">
            <div className="sm:col-span-3"><dt className="text-[13px] text-muted">Beneficiary name</dt><dd className="mt-0.5 text-ink">{data.beneficiary_designation.name}</dd></div>
            <div><dt className="text-[13px] text-muted">Federal tax ID</dt><dd className="mt-0.5 text-ink">{data.beneficiary_designation.tax_id}</dd></div>
            <div className="sm:col-span-2"><dt className="text-[13px] text-muted">Address</dt><dd className="mt-0.5 text-ink">{data.beneficiary_designation.address}, {parish.town}, MA</dd></div>
          </dl>
          <p className="mt-3 text-sm text-muted">An IRA left to the parish passes without income tax, which can leave more for your family from the rest of your estate. Ask your advisor.</p>
        </Panel>

        <Panel id="support" title="Choose what your gift supports">
          <p className="mb-5 text-[16px] leading-relaxed text-body">
            Pick the part of parish life closest to your heart. If that need ever ends, the parish uses the gift where it is needed most.
          </p>
          <div className="flex flex-wrap gap-2">
            {data.funds.map((f) => (
              <button key={f.id} type="button" aria-pressed={fundId === f.id} onClick={() => setFundId(fundId === f.id ? null : f.id)}
                      className={`inline-flex h-10 items-center gap-1.5 rounded-control border px-4 text-[15px] transition-colors ${fundId === f.id ? "border-burgundy bg-burgundy text-cream" : "border-taupe bg-paper text-ink hover:border-burgundy"}`}>
                {fundId === f.id && <Check size={15} />}{f.name}
              </button>
            ))}
          </div>
        </Panel>
      </main>

      {content.showHelp && (
        <section id="help" className="scroll-mt-4 border-t border-taupe-light bg-paper">
          <div className="mx-auto grid max-w-6xl gap-10 px-5 py-16 md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
            <div>
              <h2 className="font-display text-[32px] leading-tight text-ink">We&apos;re here to help.</h2>
              <p className="mt-4 text-[16px] leading-relaxed text-body">
                Have questions about remembering {full} in your estate plans? Our parish office would be happy to speak with you,
                and can connect you with an estate attorney.
              </p>
              <p className="mt-4 inline-flex items-center gap-2 text-burgundy"><Mail size={16} /> Contact the parish office</p>
            </div>
            <ContactForm slug={slug} data={data} fundId={fundId} setFundId={setFundId} />
          </div>
        </section>
      )}

      <footer className="bg-burgundy text-cream/85">
        <div className="mx-auto flex max-w-6xl flex-wrap items-end justify-between gap-6 px-5 py-10 text-[14px]">
          <div>
            <div className="font-display text-[20px] text-cream">{full} Parish</div>
            <div className="mt-2 flex flex-wrap gap-x-2">
              <a href="#ways" className="hover:underline">Legacy giving</a><span aria-hidden>·</span>
              <a href="#" className="hover:underline">Privacy</a><span aria-hidden>·</span>
              <a href="#" className="hover:underline">Parish website</a>
            </div>
            <p className="mt-3 text-[13px] text-cream/60">This page is a guide, not legal advice. Please review any language with your own attorney.</p>
          </div>
          <div className="text-right text-[13px] text-cream/60">
            <div>Powered by <span className="font-display tracking-[0.14em] text-cream"><span className="text-gold-light">V</span>ESTED</span></div>
            <div className="mt-1">Demo photos: St. Ignatius Church, Chestnut Hill</div>
          </div>
        </div>
      </footer>

      {isStaff && !editing && (
        <button type="button" onClick={() => setEditing(true)}
                className="no-print fixed bottom-5 right-5 z-30 inline-flex h-11 items-center gap-2 rounded-control bg-ink px-4 text-sm font-semibold text-white shadow-[0_4px_16px_rgba(41,39,36,0.25)] transition-colors hover:bg-black">
          <Paintbrush size={16} /> Customize this page
        </button>
      )}
      {isStaff && editing && <CustomizePanel content={content} setContent={setContent} parishName={full} onClose={() => setEditing(false)} />}
    </div>
  );
}

function Panel({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-6 rounded-panel border border-taupe-light bg-white p-6 md:p-10">
      <h2 className="mb-5 font-display text-[28px] leading-snug text-ink">{title}</h2>
      {children}
    </section>
  );
}

// The parishioner picks how they'd like to give; we show a plain summary and sample wording to take to an attorney.
function PrepareLanguage({ data, fundId, setFundId }: { data: LegacyPageData; fundId: number | null; setFundId: (id: number | null) => void }) {
  const full = saintName(data.parish.name);
  const [kind, setKind] = useState<"residue" | "specific" | "contingent">("residue");
  const [percent, setPercent] = useState("5");
  const [amount, setAmount] = useState("10,000");
  const [copied, setCopied] = useState(false);
  const fund = data.funds.find((f) => f.id === fundId)?.name ?? "General parish needs";

  const summary =
    kind === "residue" ? `${percent || "__"}% of your remaining estate to support ${full} Parish.`
    : kind === "specific" ? `$${amount || "______"} to support ${full} Parish.`
    : `Your remaining estate to ${full} Parish if your primary beneficiaries cannot receive it.`;
  const sample = data.bequest_language.find((b) => b.key === kind)!.text
    .replace("____%", `${percent || "____"}%`).replace("$______", `$${amount || "______"}`);

  async function copy() {
    const text = [
      `My gift preferences for ${full} Parish`,
      summary.replace(/^Your /, "My ").replace(/your /g, "my "),
      `Designation: ${fund}`,
      "",
      "Sample wording to review with my attorney:",
      `"${sample}"`,
      `"${data.flexibility_clause}"`,
    ].join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  const option = (value: typeof kind, label: string) => (
    <label className="flex cursor-pointer items-center gap-3 py-1.5 text-[16px] text-ink">
      <input type="radio" name="gift-kind" value={value} checked={kind === value} onChange={() => setKind(value)}
             className="h-[18px] w-[18px] accent-burgundy" />
      {label}
    </label>
  );

  return (
    <div>
      <p className="-mt-3 mb-5 text-[13px] text-muted">Interactive design concept · Not approved legal language</p>
      <fieldset>
        <legend className="mb-2 text-[16px] text-body">Choose how you would like to remember {full} in your estate plans.</legend>
        {option("residue", "A percentage of my remaining estate")}
        {option("specific", "A specific dollar amount")}
        {option("contingent", "A gift if my primary beneficiaries cannot receive it")}
      </fieldset>

      <div className="mt-6 grid gap-5 sm:grid-cols-2">
        {kind === "residue" && (
          <label className="block text-[15px] text-body">Percentage of estate
            <div className="relative mt-1.5">
              <input className={`${inputClass} h-11 pr-8 text-[16px]`} inputMode="decimal" value={percent}
                     onChange={(e) => setPercent(e.target.value.replace(/[^\d.]/g, "").slice(0, 5))} />
              <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted">%</span>
            </div>
          </label>
        )}
        {kind === "specific" && (
          <label className="block text-[15px] text-body">Dollar amount
            <div className="relative mt-1.5">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted">$</span>
              <input className={`${inputClass} h-11 pl-7 text-[16px]`} inputMode="numeric" value={amount}
                     onChange={(e) => setAmount(e.target.value.replace(/[^\d,]/g, "").slice(0, 12))} />
            </div>
          </label>
        )}
        <label className={`block text-[15px] text-body ${kind === "contingent" ? "sm:col-span-2" : ""}`}>What would you like your gift to support?
          <select className={`${inputClass} mt-1.5 h-11 text-[16px]`} value={fundId ?? ""} onChange={(e) => setFundId(e.target.value ? Number(e.target.value) : null)}>
            <option value="">General parish needs</option>
            {data.funds.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
          </select>
        </label>
      </div>

      <div className="mt-7 border-t border-taupe-light pt-6">
        <div className="rounded-control bg-cream p-5" aria-live="polite">
          <p className="text-[13px] font-semibold text-muted">Your gift preferences</p>
          <p className="mt-2 font-letter text-[19px] leading-snug text-ink">{summary}</p>
          <p className="mt-2 text-[14px] text-body">Designation: {fund}</p>
          <details className="mt-4 text-[14px] text-body">
            <summary className="cursor-pointer text-burgundy">See sample wording</summary>
            <blockquote className="mt-3 border-l-2 border-gold pl-4 font-letter leading-relaxed text-ink">
              &ldquo;{sample}&rdquo;
              <span className="mt-2 block text-body">&ldquo;{data.flexibility_clause}&rdquo;</span>
            </blockquote>
          </details>
        </div>
        <div className="mt-4 flex flex-wrap gap-3">
          <Button variant="primary" className="h-11 px-5" onClick={copy}>
            {copied ? <><Check size={16} /> Copied</> : <><Copy size={16} /> Copy preferences for my attorney</>}
          </Button>
          <Button className="h-11 px-5" onClick={() => window.print()}><Printer size={16} /> Print</Button>
        </div>
        <p className="mt-4 text-[13px] leading-relaxed text-muted">
          In the production application, any generated legal wording should use templates approved by the archdiocese and
          reviewed with the donor&apos;s attorney.
        </p>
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
      <div className="rounded-panel border border-taupe-light bg-cream p-6 text-ink">
        <p className="font-display text-2xl">Thank you.</p>
        <p className="mt-2 text-body">The {saintName(data.parish.name)} parish office will be in touch within a week. Nothing is decided until you and your attorney decide it.</p>
      </div>
    );
  }

  const check = (key: "wants_attorney" | "backup_beneficiary" | "already_included", label: string) => (
    <label className="flex items-start gap-2 text-[15px] text-ink">
      <input type="checkbox" className="mt-1 accent-burgundy" checked={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.checked })} />
      {label}
    </label>
  );

  return (
    <form onSubmit={submit} className="grid gap-4 rounded-panel border border-taupe-light bg-white p-6 sm:grid-cols-2">
      <label className="block text-sm text-body sm:col-span-2">Your name
        <input className={`${inputClass} mt-1`} required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
      </label>
      <label className="block text-sm text-body">Email
        <input className={`${inputClass} mt-1`} type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
      </label>
      <label className="block text-sm text-body">Phone
        <input className={`${inputClass} mt-1`} type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
      </label>
      <div className="space-y-2 sm:col-span-2">
        {check("wants_attorney", "Connect me with an estate attorney")}
        {check("backup_beneficiary", "I'd like help naming the parish as a beneficiary")}
        {check("already_included", "The parish is already in my will or plan")}
      </div>
      <label className="block text-sm text-body">My gift supports
        <select className={`${inputClass} mt-1`} value={fundId ?? ""} onChange={(e) => setFundId(e.target.value ? Number(e.target.value) : null)}>
          <option value="">Not sure yet</option>
          {data.funds.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
        </select>
      </label>
      <label className="block text-sm text-body">Anything else (optional)
        <textarea className={`${textareaClass} mt-1`} rows={1} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
      </label>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <Button variant="primary" type="submit" className="h-10" disabled={state === "sending"}>Send to the parish office</Button>
        <span className="text-xs text-muted">Only the parish office and its legacy team see this.</span>
        {err && <span className="text-sm text-burgundy">{err}</span>}
      </div>
    </form>
  );
}

// A preview of page customization for parish staff. Changes show on the page right away but aren't saved in the demo.
function CustomizePanel({ content, setContent, parishName, onClose }: {
  content: PageContent; setContent: (c: PageContent) => void; parishName: string; onClose: () => void;
}) {
  const set = <K extends keyof PageContent>(k: K, v: PageContent[K]) => setContent({ ...content, [k]: v });
  return (
    <aside role="dialog" aria-label="Customize this page"
           className="no-print fixed inset-y-0 right-0 z-40 flex w-full max-w-[380px] flex-col border-l border-line bg-surface font-sans shadow-[-8px_0_24px_rgba(41,39,36,0.12)]">
      <div className="flex items-center justify-between border-b border-line px-5 py-3">
        <div>
          <div className="font-semibold text-ink">Customize this page</div>
          <div className="text-meta text-ink-3">{parishName} legacy page</div>
        </div>
        <button type="button" onClick={onClose} aria-label="Close" className="flex h-8 w-8 items-center justify-center rounded-control text-ink-2 hover:bg-hover"><X size={18} /></button>
      </div>
      <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5 text-sm">
        <p className="rounded-control bg-gold-tint px-3 py-2 text-meta text-[#7a5d1f]">Design preview. Changes appear on the page but aren&apos;t saved in the demo.</p>

        <section className="space-y-3">
          <h3 className="text-[13px] font-semibold text-ink-2">Welcome</h3>
          <label className="block text-meta text-ink-2">Small heading
            <input className={`${inputClass} mt-1`} value={content.eyebrow} onChange={(e) => set("eyebrow", e.target.value)} />
          </label>
          <label className="block text-meta text-ink-2">Headline
            <textarea className={`${textareaClass} mt-1`} rows={3} value={content.headline} onChange={(e) => set("headline", e.target.value)} />
          </label>
          <label className="block text-meta text-ink-2">Introduction
            <textarea className={`${textareaClass} mt-1`} rows={3} placeholder="A sentence or two about your parish" value={content.intro} onChange={(e) => set("intro", e.target.value)} />
          </label>
        </section>

        <section>
          <h3 className="text-[13px] font-semibold text-ink-2">Main photo</h3>
          <div className="mt-2 grid grid-cols-4 gap-2">
            {(Object.keys(PHOTOS) as PhotoKey[]).map((k) => (
              <button key={k} type="button" onClick={() => set("hero", k)} aria-pressed={content.hero === k} aria-label={PHOTOS[k].alt}
                      className={`relative aspect-square overflow-hidden rounded-control border-2 ${content.hero === k ? "border-burgundy" : "border-transparent hover:border-line-strong"}`}>
                <Image src={PHOTOS[k].src} alt="" fill sizes="80px" className="object-cover" />
              </button>
            ))}
          </div>
          <button type="button" disabled className="mt-2 text-meta text-ink-3">Upload your own photo (coming soon)</button>
        </section>

        <section className="space-y-2">
          <h3 className="text-[13px] font-semibold text-ink-2">Sections</h3>
          {([["showReasons", "Why give (three photos)"], ["showHelp", "We're here to help"]] as [keyof PageContent, string][]).map(([k, label]) => (
            <label key={k} className="flex items-center justify-between gap-3 py-1 text-ink">
              {label}
              <input type="checkbox" className="h-4 w-4 accent-burgundy" checked={content[k] as boolean} onChange={(e) => set(k, e.target.checked as never)} />
            </label>
          ))}
          <p className="text-meta text-ink-3">Ways to leave a legacy and the attorney tools always show.</p>
        </section>

        <section>
          <h3 className="text-[13px] font-semibold text-ink-2">Parish colors</h3>
          <div className="mt-2 flex gap-2">
            {["#5b1a24", "#1f3a5f", "#2f4f3a", "#4a3b2a"].map((c, i) => (
              <span key={c} title={i === 0 ? "Current" : "Coming soon"}
                    className={`h-8 w-8 rounded-full border-2 ${i === 0 ? "border-ink" : "border-transparent opacity-60"}`} style={{ background: c }} />
            ))}
          </div>
        </section>
      </div>
      <div className="flex gap-2 border-t border-line px-5 py-3">
        <Button variant="primary" disabled title="Publishing isn't part of the demo">Publish changes</Button>
        <Button onClick={onClose}>Done</Button>
      </div>
    </aside>
  );
}
