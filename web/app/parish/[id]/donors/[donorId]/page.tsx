"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import useSWR from "swr";
import { useState } from "react";
import { apiSend, swrFetcher } from "@/lib/api";
import { GIFT_STAGE_LABELS, GIFT_TYPE_LABELS, money, shortDate } from "@/lib/format";
import type { DonorDetail, Fund } from "@/lib/types";
import { useUser } from "@/components/user-context";
import { Card } from "@/components/ui";

const input = "w-full rounded border border-gray-300 px-2 py-1";
const button = "rounded border border-gray-400 px-3 py-1 hover:bg-gray-100 disabled:opacity-50";

const KIND_LABELS: Record<string, string> = {
  call: "Call", letter: "Letter", visit: "Visit", card: "Card", email: "Email", note: "Note",
};
const LIFE_EVENT_LABELS: Record<string, string> = {
  birth: "Birth (child or grandchild)", marriage: "Marriage in the family",
  bereavement: "Death in the family", inheritance: "Received an inheritance",
};

export default function DonorDetailPage() {
  const { id, donorId } = useParams<{ id: string; donorId: string }>();
  const { user } = useUser();
  const { data, error, mutate } = useSWR<DonorDetail>(user ? [`/api/donors/${donorId}`, user.id] : null, swrFetcher);
  const { data: funds } = useSWR<Fund[]>(user ? [`/api/parishes/${id}/funds`, user.id] : null, swrFetcher);

  if (error) return <p className="text-red-700">{error.message}</p>;
  if (!data) return <p>Loading...</p>;

  return (
    <div className="space-y-6">
      <div>
        <Link href={`/parish/${id}/donors`} className="text-sm underline">Back to legacy donors</Link>
        <h1 className="mt-1 text-2xl font-semibold">
          {data.household_name}
          {data.anonymous && <span className="ml-2 align-middle rounded bg-gray-200 px-1.5 text-xs font-normal">Anonymous</span>}
        </h1>
        {!data.can_edit && <p className="text-sm text-gray-600">You can log contacts and notes. The parish office edits donor details.</p>}
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        <div className="space-y-6 md:col-span-2">
          {data.intentions.map((g) => (
            <GiftCard key={JSON.stringify(g)} gift={g} funds={funds ?? []} canEdit={data.can_edit} onSaved={mutate} />
          ))}
          <OpenTasks tasks={data.open_tasks} onChange={mutate} />
          <LogContact donorId={data.id} onSaved={mutate} />
          <Card title="Timeline">
            {data.timeline.length === 0 && <p className="text-sm text-gray-600">No contact logged yet.</p>}
            <ul className="space-y-1.5 text-sm">
              {data.timeline.map((t) => (
                <li key={t.id}>
                  <span className="text-gray-600">{shortDate(t.date)}</span> · <b className="font-medium">{KIND_LABELS[t.kind]}</b>: {t.note}
                  {t.by && <span className="text-gray-600"> ({t.by})</span>}
                </li>
              ))}
            </ul>
          </Card>
        </div>

        <div className="space-y-6">
          <ContactCard key={JSON.stringify(data)} donor={data} onSaved={mutate} />
          <LifeEvents donor={data} onSaved={mutate} />
        </div>
      </div>
    </div>
  );
}

function GiftCard({ gift, funds, canEdit, onSaved }: {
  gift: DonorDetail["intentions"][number]; funds: Fund[]; canEdit: boolean; onSaved: () => void;
}) {
  const [form, setForm] = useState(gift);
  const [saving, setSaving] = useState(false);
  const dirty = JSON.stringify(form) !== JSON.stringify(gift);

  async function save() {
    setSaving(true);
    try {
      await apiSend(`/api/intentions/${gift.id}`, "PATCH", {
        stage: form.stage, type: form.type, fund_id: form.fund_id,
        est_amount: form.est_amount, percent: form.percent,
      });
      onSaved();
    } finally {
      setSaving(false);
    }
  }

  if (!canEdit) {
    return (
      <Card title="Planned gift">
        <dl className="grid grid-cols-2 gap-y-1 text-sm">
          <dt>Stage</dt><dd>{GIFT_STAGE_LABELS[gift.stage]}</dd>
          <dt>Type</dt><dd>{GIFT_TYPE_LABELS[gift.type]}</dd>
          <dt>Amount</dt><dd>{gift.est_amount ? money(gift.est_amount) : gift.percent ? `${gift.percent}%` : "-"}</dd>
          <dt>Fund</dt><dd>{gift.fund ?? "Not designated"}</dd>
          <dt>Documented</dt><dd>{gift.documented_on ? shortDate(gift.documented_on) : "-"}</dd>
        </dl>
      </Card>
    );
  }

  return (
    <Card title="Planned gift">
      <div className="grid gap-3 text-sm sm:grid-cols-2">
        <label>Stage
          <select className={input} value={form.stage} onChange={(e) => setForm({ ...form, stage: e.target.value })}>
            {Object.entries(GIFT_STAGE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <label>Type
          <select className={input} value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
            {Object.entries(GIFT_TYPE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <label>Estimated amount ($)
          <input className={input} type="number" min={0} step={1000} value={form.est_amount ?? ""}
                 onChange={(e) => setForm({ ...form, est_amount: e.target.value ? Number(e.target.value) : null })} />
        </label>
        <label>Percent of estate
          <input className={input} type="number" min={0} max={100} value={form.percent ?? ""}
                 onChange={(e) => setForm({ ...form, percent: e.target.value ? Number(e.target.value) : null })} />
        </label>
        <label className="sm:col-span-2">Supports
          <select className={input} value={form.fund_id ?? ""}
                  onChange={(e) => setForm({ ...form, fund_id: e.target.value ? Number(e.target.value) : null })}>
            <option value="">Not designated</option>
            {funds.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
          </select>
        </label>
      </div>
      <div className="mt-3 flex items-center gap-3 text-sm">
        <button className={button} disabled={!dirty || saving} onClick={save}>Save gift</button>
        {gift.documented_on && <span className="text-gray-600">Documented {shortDate(gift.documented_on)}</span>}
      </div>
    </Card>
  );
}

function OpenTasks({ tasks, onChange }: { tasks: DonorDetail["open_tasks"]; onChange: () => void }) {
  async function act(taskId: number, action: "complete" | "snooze") {
    await apiSend(`/api/tasks/${taskId}/${action}`, "POST");
    onChange();
  }
  return (
    <Card title="Coming up">
      {tasks.length === 0 && <p className="text-sm text-gray-600">Nothing scheduled.</p>}
      <ul className="divide-y divide-gray-200 text-sm">
        {tasks.map((t) => (
          <li key={t.id} className="flex flex-wrap items-center gap-3 py-2">
            <span className="flex-1">{t.reason}</span>
            <span className={t.overdue ? "text-red-700" : "text-gray-600"}>{t.overdue ? "Overdue, " : "Due "}{shortDate(t.due_on)}</span>
            <button className={button} onClick={() => act(t.id, "complete")}>Done</button>
            <button className={button} onClick={() => act(t.id, "snooze")}>Snooze 1 week</button>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function LogContact({ donorId, onSaved }: { donorId: number; onSaved: () => void }) {
  const [kind, setKind] = useState("call");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    try {
      await apiSend(`/api/donors/${donorId}/interactions`, "POST", { kind, note });
      setNote("");
      onSaved();
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card title="Log a contact">
      <div className="flex flex-wrap gap-2 text-sm">
        <select className="rounded border border-gray-300 px-2 py-1" value={kind} onChange={(e) => setKind(e.target.value)}>
          {Object.entries(KIND_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <input className="min-w-0 flex-1 rounded border border-gray-300 px-2 py-1" placeholder="What happened?"
               value={note} onChange={(e) => setNote(e.target.value)} />
        <button className={button} disabled={!note.trim() || saving} onClick={save}>Log</button>
      </div>
    </Card>
  );
}

function ContactCard({ donor, onSaved }: { donor: DonorDetail; onSaved: () => void }) {
  const fields = {
    household_name: donor.household_name, first_names: donor.first_names, address: donor.address,
    phone: donor.phone, email: donor.email, birthday: donor.birthday ?? "", anniversary: donor.anniversary ?? "",
    preferred_contact: donor.preferred_contact, attorney: donor.attorney, notes: donor.notes, anonymous: donor.anonymous,
  };
  const [form, setForm] = useState(fields);
  const [saving, setSaving] = useState(false);
  const dirty = JSON.stringify(form) !== JSON.stringify(fields);

  if (!donor.can_edit) {
    return (
      <Card title="Contact">
        <dl className="space-y-1 text-sm">
          <div>{donor.address}</div>
          <div>{donor.phone}</div>
          <div>{donor.email}</div>
          <div>Prefers {donor.preferred_contact}</div>
          {donor.birthday && <div>Birthday {shortDate(donor.birthday)}</div>}
          {donor.anniversary && <div>Anniversary {shortDate(donor.anniversary)}</div>}
          {donor.attorney && <div>Attorney: {donor.attorney}</div>}
          {donor.notes && <div className="pt-2 text-gray-700">{donor.notes}</div>}
        </dl>
      </Card>
    );
  }

  async function save() {
    setSaving(true);
    try {
      await apiSend(`/api/donors/${donor.id}`, "PATCH", {
        ...form, birthday: form.birthday || null, anniversary: form.anniversary || null,
      });
      onSaved();
    } finally {
      setSaving(false);
    }
  }

  const text = (key: keyof typeof form, label: string, type = "text") => (
    <label className="block">{label}
      <input className={input} type={type} value={String(form[key] ?? "")}
             onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
    </label>
  );

  return (
    <Card title="Contact">
      <div className="space-y-2 text-sm">
        {text("household_name", "Household")}
        {text("first_names", "First names (for letters)")}
        {text("address", "Address")}
        {text("phone", "Phone")}
        {text("email", "Email", "email")}
        {text("birthday", "Birthday", "date")}
        {text("anniversary", "Wedding anniversary", "date")}
        <label className="block">Prefers
          <select className={input} value={form.preferred_contact}
                  onChange={(e) => setForm({ ...form, preferred_contact: e.target.value })}>
            <option value="mail">Mail</option>
            <option value="phone">Phone</option>
            <option value="email">Email</option>
          </select>
        </label>
        {text("attorney", "Their attorney or advisor")}
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={form.anonymous} onChange={(e) => setForm({ ...form, anonymous: e.target.checked })} />
          Keep anonymous (hidden from legacy society lists)
        </label>
        <label className="block">Notes
          <textarea className={input} rows={3} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
        </label>
        <button className={button} disabled={!dirty || saving} onClick={save}>Save contact</button>
      </div>
    </Card>
  );
}

function LifeEvents({ donor, onSaved }: { donor: DonorDetail; onSaved: () => void }) {
  const [kind, setKind] = useState("birth");
  const [date, setDate] = useState("");
  const [note, setNote] = useState("");

  async function save() {
    await apiSend(`/api/donors/${donor.id}/life-events`, "POST", { kind, date, note });
    setDate("");
    setNote("");
    onSaved();
  }

  return (
    <Card title="Life events">
      <ul className="mb-3 space-y-1 text-sm">
        {donor.life_events.length === 0 && <li className="text-gray-600">None logged.</li>}
        {donor.life_events.map((e) => (
          <li key={e.id}>{shortDate(e.date)} · {LIFE_EVENT_LABELS[e.kind]}{e.note ? `: ${e.note}` : ""}</li>
        ))}
      </ul>
      <div className="space-y-2 text-sm">
        <select className={input} value={kind} onChange={(e) => setKind(e.target.value)}>
          {Object.entries(LIFE_EVENT_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <input className={input} type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        <input className={input} placeholder="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
        <button className={button} disabled={!date} onClick={save}>Add event</button>
        <p className="text-xs text-gray-600">Adds a follow-up two weeks after the event.</p>
      </div>
    </Card>
  );
}
