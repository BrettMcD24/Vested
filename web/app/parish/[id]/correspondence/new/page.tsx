"use client";

// The correspondence editor: write once on the left, see it on parish letterhead on the right,
// exactly as each household will receive it.
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import useSWR from "swr";
import { useMemo, useState } from "react";
import { ArrowLeft, Search, X } from "lucide-react";
import { apiGet, apiSend, swrFetcher } from "@/lib/api";
import type { DonorRow, LetterTemplate } from "@/lib/types";
import { useUser } from "@/components/user-context";
import { useToast } from "@/components/toast";
import { Avatar, Button, ErrorState, inputClass, textareaClass } from "@/components/ui";
import { LetterSheet, letterDate } from "@/components/letter-sheet";

type Workspace = { id: number; name: string; town: string; slug: string };

export default function NewLetterPage() {
  const { id } = useParams<{ id: string }>();
  const search = useSearchParams();
  const router = useRouter();
  const toast = useToast();
  const { user } = useUser();
  const { data: donors, error } = useSWR<DonorRow[]>(user ? [`/api/parishes/${id}/donors`, user.id] : null, swrFetcher);
  const { data: templates } = useSWR<LetterTemplate[]>("/api/letter-templates", apiGet);
  const { data: ws } = useSWR<Workspace[]>(user ? ["/api/workspaces", user.id] : null, swrFetcher);
  const parish = ws?.find((w) => String(w.id) === id);

  const [to, setTo] = useState<Set<number>>(() => new Set((search.get("to") ?? "").split(",").filter(Boolean).map(Number)));
  const [templateKey, setTemplateKey] = useState("");
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [delivery, setDelivery] = useState("auto");
  const [previewId, setPreviewId] = useState<number | null>(null);
  const [find, setFind] = useState("");
  const [busy, setBusy] = useState(false);

  // Start from the template named in the link (e.g. a will review from This week), once templates load
  const wanted = search.get("template");
  if (templates && wanted && !templateKey) {
    const t = templates.find((x) => x.key === wanted);
    if (t) { setTemplateKey(t.key); setSubject(t.subject); setBody(t.body); setTitle(t.label); }
  }

  const recipients = useMemo(() => (donors ?? []).filter((d) => to.has(d.id)), [donors, to]);
  const matches = useMemo(() => {
    if (!donors || !find.trim()) return [];
    return donors.filter((d) => !to.has(d.id) && d.household.toLowerCase().includes(find.toLowerCase())).slice(0, 6);
  }, [donors, find, to]);
  const preview = recipients.find((d) => d.id === previewId) ?? recipients[0];
  const isPastor = user?.role === "pastor";

  function pickTemplate(key: string) {
    const t = templates?.find((x) => x.key === key);
    setTemplateKey(key);
    if (t) { setSubject(t.subject); setBody(t.body); setTitle(t.key === "blank" ? "" : t.label); }
  }

  function fill(text: string, d?: DonorRow) {
    return text
      .replaceAll("{first_names}", d ? d.first_names || d.household : "{first_names}")
      .replaceAll("{household}", d?.household ?? "{household}")
      .replaceAll("{parish}", parish?.name ?? "the parish")
      .replaceAll("{town}", parish?.town ?? "")
      .replaceAll("{pastor}", "Demo Pastor");
  }

  async function submit() {
    setBusy(true);
    try {
      const res = await apiSend<{ created: number; mailed_instead_no_email: number; status: string }>(`/api/parishes/${id}/letters`, "POST", {
        donor_ids: [...to], template_key: templateKey, subject, body, title, delivery,
      });
      const extra = res.mailed_instead_no_email ? ` ${res.mailed_instead_no_email} without email will be mailed.` : "";
      toast.show(res.status === "approved"
        ? `${res.created} letter${res.created === 1 ? "" : "s"} approved and ready to send.${extra}`
        : `${res.created} letter${res.created === 1 ? "" : "s"} sent to the pastor for review.${extra}`);
      router.push(`/parish/${id}/correspondence?tab=${res.status === "approved" ? "ready" : "pastor"}`);
    } catch (e) {
      toast.show(e instanceof Error ? e.message : "Couldn't create the letters", { tone: "error" });
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-[1320px] px-6 py-8">
      <Link href={`/parish/${id}/correspondence`} className="inline-flex items-center gap-1 text-sm text-ink-2 hover:text-ink"><ArrowLeft size={14} /> Correspondence</Link>
      <h1 className="mt-3 font-display text-title font-medium">New correspondence</h1>
      {error && <div className="mt-4"><ErrorState error={error} /></div>}

      <div className="mt-6 grid gap-8 lg:grid-cols-[420px_minmax(0,1fr)]">
        {/* Left: the letter */}
        <div className="space-y-5">
          <section>
            <label className="text-sm font-semibold text-ink" htmlFor="find">Recipients</label>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {recipients.map((d) => (
                <span key={d.id} className="inline-flex items-center gap-1 rounded-control border border-line bg-surface py-0.5 pl-2 pr-1 text-sm">
                  {d.household}
                  <button type="button" aria-label={`Remove ${d.household}`} onClick={() => { const n = new Set(to); n.delete(d.id); setTo(n); }}
                          className="rounded p-0.5 text-ink-3 hover:bg-hover hover:text-ink"><X size={13} /></button>
                </span>
              ))}
            </div>
            <div className="relative mt-2">
              <Search size={15} className="pointer-events-none absolute left-2.5 top-2.5 text-ink-3" />
              <input id="find" className={`${inputClass} pl-8`} placeholder="Add a household…" value={find} onChange={(e) => setFind(e.target.value)} autoComplete="off" />
              {matches.length > 0 && (
                <ul className="absolute z-20 mt-1 w-full rounded-panel border border-line bg-surface py-1 shadow-[0_4px_16px_rgba(41,39,36,0.08)]">
                  {matches.map((d) => (
                    <li key={d.id}>
                      <button type="button" className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-sm hover:bg-hover focus:bg-hover focus:outline-none"
                              onClick={() => { setTo(new Set([...to, d.id])); setFind(""); }}>
                        <Avatar name={d.household} size="sm" /> {d.household}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <p className="mt-1.5 text-meta text-ink-2">
              {recipients.length ? `${recipients.length} household${recipients.length === 1 ? "" : "s"}. Each gets a personal copy.` : "Add households here, or pick several from the Households page."}
            </p>
          </section>

          <label className="block text-sm font-semibold text-ink">Template
            <select className={`${inputClass} mt-1.5 font-normal`} value={templateKey} onChange={(e) => pickTemplate(e.target.value)}>
              <option value="" disabled>Choose a starting point</option>
              {templates?.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
            </select>
          </label>

          <label className="block text-sm font-semibold text-ink">Subject <span className="font-normal text-ink-2">(used for email)</span>
            <input className={`${inputClass} mt-1.5 font-normal`} value={subject} onChange={(e) => setSubject(e.target.value)} />
          </label>

          <label className="block text-sm font-semibold text-ink">Letter
            <textarea className={`${textareaClass} mt-1.5 min-h-[260px] font-letter text-[15px] font-normal leading-relaxed`} value={body}
                      onChange={(e) => setBody(e.target.value)} placeholder="Choose a template, or start writing." />
          </label>
          <p className="-mt-3 text-meta text-ink-2">
            Personalized for each household: <code className="rounded bg-hover px-1">{"{first_names}"}</code> <code className="rounded bg-hover px-1">{"{parish}"}</code> <code className="rounded bg-hover px-1">{"{pastor}"}</code>
          </p>

          <fieldset>
            <legend className="text-sm font-semibold text-ink">Delivery</legend>
            <div className="mt-1.5 space-y-1.5 text-sm">
              {[
                ["auto", "Each household's preference", "Email if they asked for it and gave an address, otherwise postal mail"],
                ["mail", "Postal mail for everyone", "Printed on letterhead and mailed by the office"],
                ["email", "Email where possible", `${recipients.filter((d) => d.email).length} of ${recipients.length} have an email on file`],
              ].map(([v, label, help]) => (
                <label key={v} className="flex items-start gap-2">
                  <input type="radio" name="delivery" className="mt-1 accent-burgundy" checked={delivery === v} onChange={() => setDelivery(v)} />
                  <span><span className="text-ink">{label}</span><span className="block text-meta text-ink-2">{help}</span></span>
                </label>
              ))}
            </div>
          </fieldset>

          <label className="block text-sm font-semibold text-ink">Name this mailing <span className="font-normal text-ink-2">(only staff see it)</span>
            <input className={`${inputClass} mt-1.5 font-normal`} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Advent note to legacy members" />
          </label>

          <div className="border-t border-line pt-4">
            <Button variant="primary" className="w-full" disabled={!recipients.length || !templateKey || !body.trim() || busy} onClick={submit}>
              {isPastor ? `Approve ${recipients.length || ""} letter${recipients.length === 1 ? "" : "s"}` : "Send for pastor review"}
            </Button>
            <p className="mt-2 text-meta text-ink-2">
              {isPastor ? "You're the signer, so these go straight to the office to send." : "Nothing is sent until the pastor approves it."}
            </p>
          </div>
        </div>

        {/* Right: the letterhead preview */}
        <div className="min-w-0 lg:sticky lg:top-6 lg:self-start">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm text-ink-2">Print preview · US Letter</span>
            {recipients.length > 1 && (
              <label className="flex items-center gap-2 text-sm text-ink-2">Showing
                <select className={`${inputClass} h-8 !w-auto`} value={preview?.id ?? ""} onChange={(e) => setPreviewId(Number(e.target.value))}>
                  {recipients.map((d) => <option key={d.id} value={d.id}>{d.household}</option>)}
                </select>
              </label>
            )}
          </div>
          <div className="rounded-panel bg-hover p-6">
            <LetterSheet parishName={parish?.name ?? "Parish"} parishTown={parish?.town ?? ""} date={letterDate()}
                         recipient={preview?.household ?? "Recipient"} address={preview?.address}
                         body={fill(body, preview) || "Your letter will appear here, on parish letterhead."} />
          </div>
        </div>
      </div>
    </main>
  );
}
