import type { TraceEvent } from "@/lib/agents/types";

const phaseLabel: Record<TraceEvent["phase"], string> = {
  start: "Running",
  success: "Done",
  retry: "Retry",
  error: "Flagged",
};

export function TraceLog({ events, running }: { events: TraceEvent[]; running: boolean }) {
  return (
    <section aria-labelledby="trace-heading" className="rounded-3xl border border-line bg-ink text-paper shadow-desk">
      <div className="flex items-baseline justify-between gap-3 border-b border-white/10 px-4 py-3">
        <h2 id="trace-heading" className="font-display text-2xl text-paper">
          Run trace
        </h2>
        <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-paper/60">
          {running ? "In progress" : events.length ? "This run" : "Waiting"}
        </p>
      </div>
      {events.length === 0 ? (
        <p className="px-4 py-6 text-sm leading-relaxed text-paper/75">
          Run a fictional sample. Each agent reports here as it finishes: transcriber, extraction, QA coach, the citation
          verifier, and the follow-up drafter.
        </p>
      ) : (
        <ol aria-live="polite" className="divide-y divide-white/10">
          {events.map((event) => (
            <li key={event.id} className="grid grid-cols-[88px_1fr] gap-3 px-4 py-3">
              <span className={`font-mono text-[11px] uppercase tracking-[0.14em] ${event.phase === "error" || event.phase === "retry" ? "text-amber-200" : "text-emerald-200/90"}`}>
                {phaseLabel[event.phase]}
              </span>
              <div>
                <p className="text-sm text-paper">
                  <span className="font-medium">{event.title}</span>
                  {typeof event.durationMs === "number" ? (
                    <span className="ml-2 font-mono text-[11px] text-paper/50">{event.durationMs} ms</span>
                  ) : null}
                </p>
                <p className="mt-0.5 text-sm leading-relaxed text-paper/75">{event.detail}</p>
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
