"use client";

// A household's profile: who they are, how they like to hear from the parish, where their legacy stands,
// what's coming up, and the history of the relationship.
import Link from "next/link";
import { useParams } from "next/navigation";
import useSWR from "swr";
import { useRef, useState } from "react";
import { ArrowLeft, Mail, Phone, StickyNote } from "lucide-react";
import { apiSend, swrFetcher } from "@/lib/api";
import {
  CONTACT_LABELS, GIFT_STAGE_HELP, GIFT_STAGE_LABELS, GIFT_TYPE_LABELS, LEGACY_STATUS, longDate, money, shortDate, upcomingOccasion,
} from "@/lib/format";
import type { DonorDetail, Fund } from "@/lib/types";
import { useUser } from "@/components/user-context";
import { useToast } from "@/components/toast";
import { Avatar, Button, ButtonLink, ErrorState, LoadingRows, OverflowMenu, Panel, Pill, inputClass, textareaClass } from "@/components/ui";

const KIND_LABELS: Record<string, string> = { call: "Call", letter: "Letter", visit: "Visit", card: "Card", email: "Email", note: "Note" };
const LIFE_EVENT_LABELS: Record<string, string> = {
  birth: "A new child or grandchild", marriage: "A marriage in the family",
  bereavement: "A death in the family", inheritance: "Received an inheritance",
};

export default function HouseholdPage() {
  const { id, donorId } = useParams<{ id: string; donorId: string }>();
  const { user } = useUser();
  const { data, error, mutate } = useSWR<DonorDetail>(user ? [`/api/donors/${donorId}`, user.id] : null, swrFetcher);
  const { data: funds } = useSWR<Fund[]>(user ? [`/api/parishes/${id}/funds`, user.id] : null, swrFetcher);
  const { data: ws } = useSWR<{ id: number; name: string; town: string }[]>(user ? ["/api/workspaces", user.id] : null, swrFetcher);
  const noteRef = useRef<HTMLTextAreaElement>(null);

  const parish = ws?.find((w) => String(w.id) === id);
  const back = <Link href={`/parish/${id}/households`} className="inline-flex items-center gap-1 text-sm text-ink-2 hover:text-ink"><ArrowLeft size={14} /> Households</Link>;

  if (error) return <main className="mx-auto max-w-[1180px] px-6 py-8">{back}<div className="mt-4"><ErrorState error={error} onRetry={() => mutate()} /></div></main>;
  if (!data) return <main className="mx-auto max-w-[1180px] px-6 py-8">{back}<Panel className="mt-4"><LoadingRows rows={4} /></Panel></main>;

  const gift = data.intentions[0];
  const status = gift ? LEGACY_STATUS[gift.stage] : null;
  const occasion = upcomingOccasion(data.birthday, data.anniversary);
  const lastContact = data.timeline[0]?.date;

  return (
    <main className="mx-auto max-w-[1180px] px-6 py-8">
      {back}

      <header className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-4">
          <Avatar name={data.household_name} size="lg" />
          <div>
            <h1 className="font-display text-title font-medium">{data.household_name}</h1>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-ink-2">
              <span>{parish ? `${parish.name}, ${parish.town}` : ""}</span>
              {status && <Pill tone={status.tone}>{status.label}</Pill>}
              {data.anonymous && <Pill>Anonymous</Pill>}
            </div>
          </div>
        </div>
        <div className="flex gap-2">
          {user?.role !== "pastor" && (
            <ButtonLink variant="primary" href={`/parish/${id}/correspondence/new?to=${data.id}`}><Mail size={15} /> Write letter</ButtonLink>
          )}
          <Button onClick={() => noteRef.current?.focus()}><StickyNote size={15} /> Add note</Button>
        </div>
      </header>

      <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-4 border-y border-line py-4 md:grid-cols-4">
        <Fact label="Preferred contact" value={CONTACT_LABELS[data.preferred_contact] ?? data.preferred_contact} />
        <Fact label="Upcoming occasion" value={occasion ? `${occasion.label} · ${longDate(occasion.date)}` : "None on file"} />
        <Fact label="Last contacted" value={lastContact ? longDate(lastContact) : "Not yet"} />
        <Fact label="Legacy member since" value={gift?.documented_on ? longDate(gift.documented_on) : "Not yet"} />
      </dl>

      {!data.can_edit && <p className="mt-4 text-sm text-ink-2">You can add notes and log contact. The parish office edits household details.</p>}

      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        <History donor={data} noteRef={noteRef} onChange={mutate} />
        <div className="space-y-6">
          <ComingUp donor={data} parishId={id} onChange={mutate} />
          {gift && <PlannedGift key={JSON.stringify(gift)} gift={gift} funds={funds ?? []} canEdit={data.can_edit} showAmounts={data.show_amounts} onSaved={mutate} />}
          <ContactDetails key={JSON.stringify([data.address, data.phone, data.email, data.birthday, data.anniversary, data.preferred_contact, data.attorney, data.notes, data.anonymous, data.household_name, data.first_names])}
                          donor={data} onSaved={mutate} />
          <LifeEvents donor={data} onSaved={mutate} />
        </div>
      </div>
    </main>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-meta text-ink-2">{label}</dt>
      <dd className="mt-0.5 font-semibold text-ink">{value}</dd>
    </div>
  );
}

/* ---------- Relationship history ---------- */

function History({ donor, noteRef, onChange }: { donor: DonorDetail; noteRef: React.RefObject<HTMLTextAreaElement | null>; onChange: () => void }) {
  const toast = useToast();
  const [kind, setKind] = useState("note");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    try {
      await apiSend(`/api/donors/${donor.id}/interactions`, "POST", { kind, note });
      setNote("");
      toast.show(kind === "note" ? "Note added" : `${KIND_LABELS[kind]} logged`);
      onChange();
    } catch (e) {
      toast.show(e instanceof Error ? e.message : "Couldn't save", { tone: "error" });
    } finally {
      setSaving(false);
    }
  }

  return (
    <section>
      <h2 className="text-section font-semibold">Relationship history</h2>
      <div className="mt-3 rounded-panel border border-line bg-surface p-3">
        <textarea ref={noteRef} className={`${textareaClass} min-h-[72px] border-0 px-1 focus:ring-0`} placeholder="Add a note, or log a call or visit…"
                  value={note} onChange={(e) => setNote(e.target.value)} aria-label="Note" />
        <div className="mt-2 flex items-center justify-between gap-2 border-t border-line pt-2">
          <select className={`${inputClass} h-8 !w-auto text-[13px]`} value={kind} onChange={(e) => setKind(e.target.value)} aria-label="Kind of contact">
            {Object.entries(KIND_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <Button size="sm" variant="primary" disabled={!note.trim() || saving} onClick={save}>{kind === "note" ? "Add note" : `Log ${KIND_LABELS[kind].toLowerCase()}`}</Button>
        </div>
      </div>

      {donor.timeline.length === 0 ? (
        <p className="mt-6 text-sm text-ink-2">Nothing yet. Contact the parish has with this household will build up here.</p>
      ) : (
        <ol className="mt-5 border-l border-line pl-5">
          {donor.timeline.map((t) => (
            <li key={t.id} className="relative pb-5 last:pb-0">
              <span className="absolute -left-[25px] top-1.5 h-2 w-2 rounded-full border border-line-strong bg-surface" aria-hidden />
              <p className="text-ink">{t.note}</p>
              <p className="mt-0.5 text-meta text-ink-2">
                {KIND_LABELS[t.kind] ?? t.kind} · {longDate(t.date)}{t.by ? ` · ${t.by}` : ""}
              </p>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

/* ---------- Coming up ---------- */

function ComingUp({ donor, parishId, onChange }: { donor: DonorDetail; parishId: string; onChange: () => void }) {
  const toast = useToast();
  async function done(taskId: number) {
    const res = await apiSend<{ interaction_id: number }>(`/api/tasks/${taskId}/complete`, "POST");
    toast.show("Marked done", { undo: async () => { await apiSend(`/api/tasks/${taskId}/reopen`, "POST", { interaction_id: res.interaction_id }); onChange(); } });
    onChange();
  }
  async function snooze(taskId: number) {
    await apiSend(`/api/tasks/${taskId}/snooze`, "POST");
    toast.show("Moved a week later", { undo: async () => { await apiSend(`/api/tasks/${taskId}/reopen`, "POST"); onChange(); } });
    onChange();
  }
  return (
    <Panel>
      <h2 className="text-[15px] font-semibold">Coming up</h2>
      {donor.open_tasks.length === 0 ? (
        <p className="mt-2 text-sm text-ink-2">Nothing scheduled.</p>
      ) : (
        <ul className="mt-2 divide-y divide-line">
          {donor.open_tasks.map((t) => (
            <li key={t.id} className="flex items-start gap-2 py-2.5 text-sm">
              <div className="min-w-0 flex-1">
                <p className="text-ink">{t.reason.split(":")[0]}</p>
                <p className={`text-meta ${t.overdue ? "font-semibold text-overdue" : "text-ink-2"}`}>{t.overdue ? "Overdue · " : "Due "}{shortDate(t.due_on)}</p>
              </div>
              <OverflowMenu label="Task actions" items={[
                { label: "Mark done", onSelect: () => done(t.id) },
                { label: "Snooze a week", onSelect: () => snooze(t.id) },
              ]} />
            </li>
          ))}
        </ul>
      )}
      <Link href={`/parish/${parishId}`} className="mt-2 inline-block text-sm font-semibold text-burgundy hover:underline">This week →</Link>
    </Panel>
  );
}

/* ---------- Planned gift ---------- */

function PlannedGift({ gift, funds, canEdit, showAmounts, onSaved }: {
  gift: DonorDetail["intentions"][number]; funds: Fund[]; canEdit: boolean; showAmounts: boolean; onSaved: () => void;
}) {
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(gift);
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    try {
      await apiSend(`/api/intentions/${gift.id}`, "PATCH", {
        stage: form.stage, type: form.type, fund_id: form.fund_id, percent: form.percent,
        ...(showAmounts ? { est_amount: form.est_amount, received_amount: form.received_amount, received_on: form.received_on || null } : {}),
      });
      setEditing(false);
      toast.show("Legacy plans updated");
      onSaved();
    } catch (e) {
      toast.show(e instanceof Error ? e.message : "Couldn't save", { tone: "error" });
    } finally {
      setSaving(false);
    }
  }

  return (
    <Panel>
      <div className="flex items-center justify-between">
        <h2 className="text-[15px] font-semibold">Legacy plans</h2>
        {canEdit && !editing && <Button size="sm" variant="ghost" onClick={() => setEditing(true)}>Edit</Button>}
      </div>
      {!editing ? (
        <dl className="mt-2 space-y-2 text-sm">
          <Row label="Where they are" value={GIFT_STAGE_LABELS[gift.stage]} help={GIFT_STAGE_HELP[gift.stage]} />
          <Row label="Kind of gift" value={gift.type === "undecided" ? "Not decided yet" : `${GIFT_TYPE_LABELS[gift.type]}${gift.percent ? `, ${gift.percent}%` : ""}`} />
          <Row label="Supports" value={gift.fund ?? "Not chosen yet"} />
          {showAmounts && (
            <div className="rounded-control bg-gold-tint px-2.5 py-2 text-meta">
              <span className="font-semibold text-ink">Vested only</span>
              <span className="text-ink-2"> · estimate {gift.est_amount ? money(gift.est_amount) : "none"} · received {gift.received_amount ? money(gift.received_amount) : "none"}</span>
            </div>
          )}
        </dl>
      ) : (
        <div className="mt-3 space-y-3 text-sm">
          <label className="block">Where they are
            <select className={inputClass} value={form.stage} onChange={(e) => setForm({ ...form, stage: e.target.value })}>
              {Object.entries(GIFT_STAGE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
          <label className="block">Kind of gift
            <select className={inputClass} value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
              {Object.entries(GIFT_TYPE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
          <label className="block">Percent of estate
            <input className={inputClass} type="number" min={0} max={100} value={form.percent ?? ""}
                   onChange={(e) => setForm({ ...form, percent: e.target.value ? Number(e.target.value) : null })} />
          </label>
          <label className="block">Supports
            <select className={inputClass} value={form.fund_id ?? ""} onChange={(e) => setForm({ ...form, fund_id: e.target.value ? Number(e.target.value) : null })}>
              <option value="">Not chosen yet</option>
              {funds.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
            </select>
          </label>
          {showAmounts && (
            <fieldset className="rounded-control border border-line p-2.5">
              <legend className="px-1 text-meta font-semibold text-ink">Vested only: never shown to the parish</legend>
              <div className="grid grid-cols-2 gap-2">
                <label className="block">Estimate ($)
                  <input className={inputClass} type="number" min={0} step={1000} value={form.est_amount ?? ""}
                         onChange={(e) => setForm({ ...form, est_amount: e.target.value ? Number(e.target.value) : null })} />
                </label>
                <label className="block">Received ($)
                  <input className={inputClass} type="number" min={0} step={1000} value={form.received_amount ?? ""}
                         onChange={(e) => setForm({ ...form, received_amount: e.target.value ? Number(e.target.value) : null })} />
                </label>
                <label className="col-span-2 block">Received on
                  <input className={inputClass} type="date" value={form.received_on ?? ""} onChange={(e) => setForm({ ...form, received_on: e.target.value || null })} />
                </label>
              </div>
            </fieldset>
          )}
          <div className="flex gap-2">
            <Button variant="primary" size="sm" disabled={saving || JSON.stringify(form) === JSON.stringify(gift)} onClick={save}>Save</Button>
            <Button size="sm" variant="ghost" onClick={() => { setForm(gift); setEditing(false); }}>Cancel</Button>
          </div>
        </div>
      )}
    </Panel>
  );
}

function Row({ label, value, help }: { label: string; value: string; help?: string }) {
  return (
    <div>
      <dt className="text-meta text-ink-2">{label}</dt>
      <dd className="text-ink" title={help}>{value}</dd>
    </div>
  );
}

/* ---------- Contact details ---------- */

function ContactDetails({ donor, onSaved }: { donor: DonorDetail; onSaved: () => void }) {
  const toast = useToast();
  const fields = {
    household_name: donor.household_name, first_names: donor.first_names, address: donor.address,
    phone: donor.phone, email: donor.email, birthday: donor.birthday ?? "", anniversary: donor.anniversary ?? "",
    preferred_contact: donor.preferred_contact, attorney: donor.attorney, notes: donor.notes, anonymous: donor.anonymous,
  };
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(fields);
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    try {
      await apiSend(`/api/donors/${donor.id}`, "PATCH", { ...form, birthday: form.birthday || null, anniversary: form.anniversary || null });
      setEditing(false);
      toast.show("Contact details saved");
      onSaved();
    } catch (e) {
      toast.show(e instanceof Error ? e.message : "Couldn't save", { tone: "error" });
    } finally {
      setSaving(false);
    }
  }

  const text = (key: keyof typeof form, label: string, type = "text") => (
    <label className="block">{label}
      <input className={inputClass} type={type} value={String(form[key] ?? "")} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
    </label>
  );

  return (
    <Panel>
      <div className="flex items-center justify-between">
        <h2 className="text-[15px] font-semibold">Contact</h2>
        {donor.can_edit && !editing && <Button size="sm" variant="ghost" onClick={() => setEditing(true)}>Edit</Button>}
      </div>
      {!editing ? (
        <dl className="mt-2 space-y-2 text-sm">
          <Row label="Address" value={donor.address || "—"} />
          <div className="flex gap-6">
            <div><dt className="text-meta text-ink-2">Phone</dt><dd className="flex items-center gap-1 text-ink"><Phone size={13} className="text-ink-3" />{donor.phone || "—"}</dd></div>
            <div className="min-w-0"><dt className="text-meta text-ink-2">Email</dt><dd className="truncate text-ink">{donor.email || "—"}</dd></div>
          </div>
          <div className="flex gap-6">
            <Row label="Birthday" value={donor.birthday ? longDate(donor.birthday) : "—"} />
            <Row label="Anniversary" value={donor.anniversary ? longDate(donor.anniversary) : "—"} />
          </div>
          {donor.attorney && <Row label="Their attorney" value={donor.attorney} />}
          {donor.notes && <Row label="Notes" value={donor.notes} />}
        </dl>
      ) : (
        <div className="mt-3 space-y-2.5 text-sm">
          {text("household_name", "Household")}
          {text("first_names", "First names, for letters")}
          {text("address", "Address")}
          {text("phone", "Phone")}
          {text("email", "Email", "email")}
          <div className="grid grid-cols-2 gap-2">{text("birthday", "Birthday", "date")}{text("anniversary", "Anniversary", "date")}</div>
          <label className="block">Prefers
            <select className={inputClass} value={form.preferred_contact} onChange={(e) => setForm({ ...form, preferred_contact: e.target.value })}>
              <option value="mail">Postal mail</option>
              <option value="phone">Phone</option>
              <option value="email">Email</option>
            </select>
          </label>
          {text("attorney", "Their attorney or advisor")}
          <label className="flex items-start gap-2">
            <input type="checkbox" className="mt-1 accent-burgundy" checked={form.anonymous} onChange={(e) => setForm({ ...form, anonymous: e.target.checked })} />
            Keep anonymous (left off legacy society lists)
          </label>
          <label className="block">Notes
            <textarea className={textareaClass} rows={3} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </label>
          <div className="flex gap-2">
            <Button variant="primary" size="sm" disabled={saving || JSON.stringify(form) === JSON.stringify(fields)} onClick={save}>Save</Button>
            <Button size="sm" variant="ghost" onClick={() => { setForm(fields); setEditing(false); }}>Cancel</Button>
          </div>
        </div>
      )}
    </Panel>
  );
}

/* ---------- Life events ---------- */

function LifeEvents({ donor, onSaved }: { donor: DonorDetail; onSaved: () => void }) {
  const toast = useToast();
  const [adding, setAdding] = useState(false);
  const [kind, setKind] = useState("birth");
  const [date, setDate] = useState("");
  const [note, setNote] = useState("");

  async function save() {
    try {
      await apiSend(`/api/donors/${donor.id}/life-events`, "POST", { kind, date, note });
      setDate("");
      setNote("");
      setAdding(false);
      toast.show("Life event added. A follow-up is on the list for two weeks later.");
      onSaved();
    } catch (e) {
      toast.show(e instanceof Error ? e.message : "Couldn't save", { tone: "error" });
    }
  }

  return (
    <Panel>
      <div className="flex items-center justify-between">
        <h2 className="text-[15px] font-semibold">Life events</h2>
        {!adding && <Button size="sm" variant="ghost" onClick={() => setAdding(true)}>Add</Button>}
      </div>
      {donor.life_events.length === 0 && !adding && <p className="mt-2 text-sm text-ink-2">None noted. Births, marriages and losses are good moments to reach out.</p>}
      <ul className="mt-2 space-y-1.5 text-sm">
        {donor.life_events.map((e) => (
          <li key={e.id}><span className="text-ink">{LIFE_EVENT_LABELS[e.kind]}</span><span className="text-ink-2"> · {longDate(e.date)}{e.note ? ` · ${e.note}` : ""}</span></li>
        ))}
      </ul>
      {adding && (
        <div className="mt-3 space-y-2 text-sm">
          <select className={inputClass} value={kind} onChange={(e) => setKind(e.target.value)} aria-label="What happened">
            {Object.entries(LIFE_EVENT_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <input className={inputClass} type="date" value={date} onChange={(e) => setDate(e.target.value)} aria-label="Date" />
          <input className={inputClass} placeholder="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
          <div className="flex gap-2">
            <Button size="sm" variant="primary" disabled={!date} onClick={save}>Add event</Button>
            <Button size="sm" variant="ghost" onClick={() => setAdding(false)}>Cancel</Button>
          </div>
        </div>
      )}
    </Panel>
  );
}
