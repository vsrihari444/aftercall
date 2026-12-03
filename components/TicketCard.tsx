import type { Ticket, Urgency } from "@/lib/agents/types";

const urgencyCopy: Record<Urgency, string> = {
  P1: "P1 · same day",
  P2: "P2 · time-bound",
  P3: "P3 · routine",
};

export function TicketCard({
  ticket,
  onChange,
  onAccept,
  accepted,
}: {
  ticket: Ticket;
  onChange: (ticket: Ticket) => void;
  onAccept: () => void;
  accepted: boolean;
}) {
  const set = (patch: Partial<Ticket>) => onChange({ ...ticket, ...patch });

  return (
    <article className="flex h-full flex-col rounded-3xl border border-line bg-card p-4 shadow-desk">
      <header className="flex items-start justify-between gap-3">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-copper">Job ticket</p>
          <h2 className="font-display text-2xl">Extraction</h2>
        </div>
        <span className={`rounded-full px-2.5 py-1 font-mono text-[11px] ${tone(ticket.urgency)}`}>{urgencyCopy[ticket.urgency]}</span>
      </header>
      <div className="mt-4 grid gap-3 text-sm">
        <Field label="Customer" value={ticket.customerName} placeholder="Not stated" onChange={(customerName) => set({ customerName })} />
        <Field label="Contact" value={ticket.contact} placeholder="Not stated" onChange={(contact) => set({ contact })} />
        <Field label="Location" value={ticket.location} placeholder="Not stated" onChange={(location) => set({ location })} />
        <label className="grid gap-1">
          <span className="text-ink/60">Issue</span>
          <textarea
            className="min-h-20 rounded-xl border border-line bg-paper/40 px-3 py-2"
            value={ticket.issue}
            onChange={(event) => set({ issue: event.target.value })}
          />
        </label>
        <label className="grid gap-1">
          <span className="text-ink/60">Urgency</span>
          <select
            className="rounded-xl border border-line bg-paper/40 px-3 py-2"
            value={ticket.urgency}
            onChange={(event) => set({ urgency: event.target.value as Urgency })}
          >
            <option value="P1">P1 — safety or same-day failure</option>
            <option value="P2">P2 — time-bound</option>
            <option value="P3">P3 — routine</option>
          </select>
        </label>
        <Field label="Why this priority" value={ticket.urgencyReason} placeholder="Reason" onChange={(urgencyReason) => set({ urgencyReason })} />
        <Field label="Promised window" value={ticket.promisedWindow} placeholder="None promised" onChange={(promisedWindow) => set({ promisedWindow })} />
        <label className="grid gap-1">
          <span className="text-ink/60">Missing info, one item per line</span>
          <textarea
            className="min-h-20 rounded-xl border border-line bg-paper/40 px-3 py-2"
            value={ticket.missingInfo.join("\n")}
            onChange={(event) => set({ missingInfo: event.target.value.split("\n").slice(0, 8) })}
          />
        </label>
      </div>
      <button
        type="button"
        onClick={onAccept}
        className="mt-4 rounded-full bg-pine px-4 py-2 text-sm text-paper hover:bg-pine/90 disabled:opacity-60"
        disabled={accepted || !ticket.issue.trim()}
      >
        {accepted ? "On this browser’s board" : "Accept ticket onto the board"}
      </button>
      <p className="mt-2 text-xs leading-relaxed text-ink/60">Stored in this browser only. Accepting does not notify the customer.</p>
    </article>
  );
}

function Field({
  label,
  value,
  placeholder,
  onChange,
}: {
  label: string;
  value: string;
  placeholder: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="grid gap-1">
      <span className="text-ink/60">{label}</span>
      <input
        className="rounded-xl border border-line bg-paper/40 px-3 py-2"
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

function tone(urgency: Urgency): string {
  if (urgency === "P1") return "bg-coppersoft text-copper";
  if (urgency === "P2") return "bg-ambersoft text-amber";
  return "bg-pinesoft text-pine";
}
