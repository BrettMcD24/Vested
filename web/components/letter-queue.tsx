"use client";

// Vested drafts; the pastor reads, edits if he wants, and approves. The office prints and mails.
import { useState } from "react";
import { apiSend } from "@/lib/api";
import { shortDate } from "@/lib/format";
import type { Letter } from "@/lib/types";
import { Badge, Button, inputClass } from "./ui";

export function LetterQueue({ parishId, letters, onChange }: { parishId: number; letters: Letter[]; onChange: () => void }) {
  const [approvingAll, setApprovingAll] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const FIRST = 3;
  if (letters.length === 0) {
    return <p className="text-sm text-muted">Nothing to sign. The Vested team will draft the next letters as dates come up.</p>;
  }

  async function approveAll() {
    setApprovingAll(true);
    try {
      await apiSend(`/api/parishes/${parishId}/letters/approve`, "POST", { ids: letters.map((l) => l.id) });
      onChange();
    } finally {
      setApprovingAll(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button variant="secondary" onClick={approveAll} disabled={approvingAll}>Approve all {letters.length}</Button>
      </div>
      {(showAll ? letters : letters.slice(0, FIRST)).map((l) => (
        <LetterDraft key={`${l.id}-${l.body.length}`} letter={l} onChange={onChange} />
      ))}
      {letters.length > FIRST && (
        <div className="text-center">
          <Button variant="secondary" onClick={() => setShowAll(!showAll)}>
            {showAll ? "Show fewer" : `Show all ${letters.length} letters`}
          </Button>
        </div>
      )}
    </div>
  );
}

function LetterDraft({ letter: l, onChange }: { letter: Letter; onChange: () => void }) {
  const [editing, setEditing] = useState(false);
  const [body, setBody] = useState(l.body);
  const [busy, setBusy] = useState(false);

  async function run(fn: () => Promise<unknown>) {
    setBusy(true);
    try {
      await fn();
      onChange();
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="rounded-md border border-taupe bg-paper">
      <div className="flex flex-wrap items-center gap-2 border-b border-taupe-light px-4 py-2 text-sm">
        <span className="font-medium text-ink">{l.automatic ? l.kind_label : l.batch_title ?? l.kind_label}</span>
        <span className="text-muted">to {l.household}</span>
        <Badge>{l.delivery === "email" ? "By email" : "By mail"}</Badge>
        {l.anonymous && <Badge>Anonymous</Badge>}
        {l.due_on && <span className="ml-auto text-muted">Mail by {shortDate(l.due_on)}</span>}
      </div>
      <div className="px-6 py-5">
        {editing ? (
          <textarea className={`${inputClass} min-h-56 font-body leading-relaxed`} value={body} onChange={(e) => setBody(e.target.value)} />
        ) : (
          <p className="whitespace-pre-line font-body leading-relaxed text-ink">{l.body}</p>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2 border-t border-taupe-light px-4 py-2.5">
        <span className="text-xs text-muted">{l.automatic ? "Drafted by Vested for a date coming up" : "Written by Vested"}</span>
        <div className="ml-auto flex gap-2">
          {editing ? (
            <>
              <Button variant="quiet" onClick={() => { setBody(l.body); setEditing(false); }}>Cancel</Button>
              <Button disabled={busy || body === l.body}
                      onClick={() => run(async () => { await apiSend(`/api/letters/${l.id}`, "PATCH", { body }); setEditing(false); })}>
                Save changes
              </Button>
            </>
          ) : (
            <Button variant="secondary" onClick={() => setEditing(true)}>Edit</Button>
          )}
          <Button variant="primary" disabled={busy || editing} onClick={() => run(() => apiSend(`/api/letters/${l.id}/approve`, "POST"))}>
            Approve
          </Button>
        </div>
      </div>
    </article>
  );
}
