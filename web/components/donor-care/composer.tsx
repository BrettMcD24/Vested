"use client";

// Write one letter; the app makes a personal copy for each household picked.
import useSWR from "swr";
import { useState } from "react";
import { apiGet, apiSend } from "@/lib/api";
import type { DonorRow, LetterTemplate, ParishDashboard, Role } from "@/lib/types";
import { Button, Card, inputClass } from "../ui";

const FIELDS = ["{first_names}", "{household}", "{parish}", "{town}", "{pastor}"];

export function Composer({ parishId, role, parish, donors, onRemove, onPick, onCreated }: {
  parishId: string; role: Role; parish?: ParishDashboard["parish"]; donors: DonorRow[];
  onRemove: (id: number) => void; onPick: () => void; onCreated: (message: string, approved: boolean) => void;
}) {
  const { data: templates } = useSWR<LetterTemplate[]>("/api/letter-templates", apiGet);
  const [key, setKey] = useState("");
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [delivery, setDelivery] = useState("auto");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  if (donors.length === 0) {
    return (
      <Card>
        <p className="text-sm text-body">Pick the households to write to first.</p>
        <Button variant="primary" className="mt-3" onClick={onPick}>Go to the donor database</Button>
      </Card>
    );
  }

  function pickTemplate(k: string) {
    const t = templates?.find((x) => x.key === k);
    setKey(k);
    if (t) {
      setSubject(t.subject);
      setBody(t.body);
      setTitle(t.key === "blank" ? "" : t.label);
    }
  }

  const sample = donors[0];
  const preview = (text: string) =>
    text.replaceAll("{first_names}", sample.first_names || sample.household)
      .replaceAll("{household}", sample.household)
      .replaceAll("{parish}", parish?.name ?? "the parish")
      .replaceAll("{town}", parish?.town ?? "")
      .replaceAll("{pastor}", parish?.pastor_name ?? "The Pastor");

  const emailable = donors.filter((d) => d.email).length;
  const isPastor = role === "pastor";

  async function create() {
    setErr("");
    setBusy(true);
    try {
      const res = await apiSend<{ created: number; mailed_instead_no_email: number; status: string }>(
        `/api/parishes/${parishId}/letters`, "POST",
        { donor_ids: donors.map((d) => d.id), template_key: key, subject, body, title, delivery },
      );
      const approved = res.status === "approved";
      const fallback = res.mailed_instead_no_email ? ` ${res.mailed_instead_no_email} have no email on file and will be mailed.` : "";
      onCreated(approved
        ? `${res.created} letters approved and ready to send.${fallback}`
        : `${res.created} letters drafted and sent to the pastor to approve.${fallback}`, approved);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-6 md:grid-cols-3">
      <div className="space-y-4 md:col-span-2">
        <Card title="The letter">
          <div className="grid gap-3 text-sm sm:grid-cols-2">
            <label>Start from
              <select className={inputClass} value={key} onChange={(e) => pickTemplate(e.target.value)}>
                <option value="" disabled>Pick a template</option>
                {templates?.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
              </select>
            </label>
            <label>Name for this mailing (only you see it)
              <input className={inputClass} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Easter note to legacy members" />
            </label>
            <label className="sm:col-span-2">Subject (used for email)
              <input className={inputClass} value={subject} onChange={(e) => setSubject(e.target.value)} />
            </label>
            <label className="sm:col-span-2">Letter
              <textarea className={`${inputClass} min-h-72 font-body leading-relaxed`} value={body} onChange={(e) => setBody(e.target.value)}
                        placeholder="Pick a template above, or start writing." />
            </label>
          </div>
          <p className="mt-2 text-xs text-muted">
            Fill-ins, replaced for each household: {FIELDS.map((f) => <code key={f} className="mx-0.5 rounded bg-taupe-light px-1">{f}</code>)}
          </p>
        </Card>

        <Card title={`Preview for ${sample.household}`}>
          <p className="whitespace-pre-line font-body leading-relaxed text-ink">{preview(body) || "Nothing written yet."}</p>
        </Card>
      </div>

      <div className="space-y-4">
        <Card title={`To ${donors.length} household${donors.length === 1 ? "" : "s"}`}>
          <ul className="max-h-64 space-y-1 overflow-y-auto text-sm">
            {donors.map((d) => (
              <li key={d.id} className="flex items-center justify-between gap-2">
                <span className="truncate">{d.household}</span>
                <button className="text-xs text-muted hover:text-burgundy" onClick={() => onRemove(d.id)}>Remove</button>
              </li>
            ))}
          </ul>
          <Button variant="quiet" className="mt-2 px-0" onClick={onPick}>Add more households</Button>
        </Card>

        <Card title="How to send">
          <div className="space-y-2 text-sm">
            {[
              ["auto", "Each household's preference", "Email if they prefer it and gave an address; otherwise mail"],
              ["mail", "Mail everyone", "Printed and mailed by the office"],
              ["email", "Email where possible", `${emailable} of ${donors.length} have an email; the rest are mailed`],
            ].map(([v, label, help]) => (
              <label key={v} className="flex items-start gap-2">
                <input type="radio" name="delivery" className="mt-1 accent-burgundy" checked={delivery === v} onChange={() => setDelivery(v)} />
                <span><span className="text-ink">{label}</span><span className="block text-xs text-muted">{help}</span></span>
              </label>
            ))}
          </div>
        </Card>

        <Button variant="primary" className="w-full py-2.5" disabled={!key || !body.trim() || busy} onClick={create}>
          {isPastor ? `Approve and queue ${donors.length} letters` : `Send ${donors.length} drafts to the pastor`}
        </Button>
        <p className="text-xs text-muted">
          {isPastor ? "You're the signer, so these go straight to the office to send." : "Nothing goes out until the pastor approves it."}
        </p>
        {err && <p className="text-sm text-burgundy">{err}</p>}
      </div>
    </div>
  );
}
