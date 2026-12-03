import type { Job } from "@/lib/jobs";

export function JobBoard({ jobs, onRemove, onClear }: { jobs: Job[]; onRemove: (id: string) => void; onClear: () => void }) {
  return (
    <section aria-labelledby="board-heading" className="rounded-3xl border border-line bg-card p-4 shadow-desk md:p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-copper">This browser</p>
          <h2 id="board-heading" className="font-display text-3xl">
            Job board
          </h2>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-ink/70">
            Accepted tickets stay in local storage on this computer. There is no account and no server copy. A refresh keeps them. Another browser does not.
          </p>
        </div>
        {jobs.length > 0 ? (
          <button type="button" className="text-sm text-copper hover:underline" onClick={onClear}>
            Clear board
          </button>
        ) : null}
      </div>
      {jobs.length === 0 ? (
        <p className="mt-4 rounded-2xl border border-dashed border-line px-4 py-6 text-sm text-ink/65">
          No accepted tickets yet. Run a sample, edit the ticket if you need to, then accept it.
        </p>
      ) : (
        <ul className="mt-4 divide-y divide-line">
          {jobs.map((job) => (
            <li key={job.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
              <div>
                <p className="font-medium">
                  {job.ticket.customerName || "Unnamed customer"}{" "}
                  <span className="font-mono text-xs text-copper">{job.ticket.urgency}</span>
                </p>
                <p className="mt-1 max-w-3xl text-sm leading-relaxed text-ink/75">{job.ticket.issue}</p>
                <p className="mt-1 font-mono text-[11px] uppercase tracking-[0.12em] text-ink/50">
                  {job.sourceLabel} · {job.groundedSummary} · draft {job.draftStatus} · {new Date(job.acceptedAt).toLocaleString()}
                </p>
              </div>
              <button type="button" className="text-sm text-ink/60 hover:text-copper" onClick={() => onRemove(job.id)}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
