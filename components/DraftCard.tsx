import type { DraftRecord } from "@/lib/approval";

export function DraftCard({
  draft,
  onChange,
  onApprove,
  onReject,
  onCopy,
  copyNote,
}: {
  draft: DraftRecord;
  onChange: (patch: Partial<Pick<DraftRecord, "subject" | "emailBody" | "smsBody">>) => void;
  onApprove: () => void;
  onReject: () => void;
  onCopy: (value: string, label: string) => void;
  copyNote: string;
}) {
  return (
    <article className="flex h-full flex-col rounded-3xl border border-line bg-card p-4 shadow-desk">
      <header className="flex items-start justify-between gap-3">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-copper">Follow-up</p>
          <h2 className="font-display text-2xl">Unsent draft</h2>
        </div>
        <StatusStamp status={draft.status} />
      </header>
      <label className="mt-4 grid gap-1 text-sm">
        <span className="text-ink/60">Subject</span>
        <input
          className="rounded-xl border border-line bg-paper/40 px-3 py-2"
          value={draft.subject}
          onChange={(event) => onChange({ subject: event.target.value })}
        />
      </label>
      <label className="mt-3 grid gap-1 text-sm">
        <span className="text-ink/60">Email</span>
        <textarea
          className="min-h-40 rounded-xl border border-line bg-paper/40 px-3 py-2"
          value={draft.emailBody}
          onChange={(event) => onChange({ emailBody: event.target.value })}
        />
      </label>
      <label className="mt-3 grid gap-1 text-sm">
        <span className="text-ink/60">SMS</span>
        <textarea
          className="min-h-20 rounded-xl border border-line bg-paper/40 px-3 py-2"
          value={draft.smsBody}
          onChange={(event) => onChange({ smsBody: event.target.value })}
        />
      </label>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" className="rounded-full border border-line px-3 py-2 text-sm hover:bg-paper" onClick={() => onCopy(`${draft.subject}\n\n${draft.emailBody}`, "Email copied.")}>
          Copy email
        </button>
        <button type="button" className="rounded-full border border-line px-3 py-2 text-sm hover:bg-paper" onClick={() => onCopy(draft.smsBody, "SMS copied.")}>
          Copy SMS
        </button>
        <button type="button" className="rounded-full bg-pine px-3 py-2 text-sm text-paper hover:bg-pine/90" onClick={onApprove}>
          Approve draft
        </button>
        <button type="button" className="rounded-full px-3 py-2 text-sm text-copper hover:bg-coppersoft" onClick={onReject}>
          Reject
        </button>
      </div>
      <p className="mt-3 text-xs leading-relaxed text-ink/60" aria-live="polite">
        {copyNote || "Copy puts the text on your clipboard. Approve only marks it on this page. AfterCall does not email or text anyone."}
      </p>
    </article>
  );
}

function StatusStamp({ status }: { status: DraftRecord["status"] }) {
  if (status === "approved") {
    return <p className="stamp rounded-md px-2 py-1 text-[11px] text-pine">Approved · not sent</p>;
  }
  if (status === "rejected") {
    return <p className="stamp rounded-md px-2 py-1 text-[11px] text-copper">Rejected · not sent</p>;
  }
  return <p className="stamp rounded-md px-2 py-1 text-[11px] text-amber">Draft · not sent</p>;
}
