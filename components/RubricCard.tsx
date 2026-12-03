import { groundedAverage } from "@/lib/agents/scoring";
import type { QaReport } from "@/lib/agents/types";

export function RubricCard({ report }: { report: QaReport }) {
  const summary = groundedAverage(report.items);
  const dropped = report.items.length - summary.count;

  return (
    <article className="flex h-full flex-col rounded-3xl border border-line bg-card p-4 shadow-desk">
      <header>
        <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-copper">QA rubric</p>
        <h2 className="font-display text-2xl">Cited score</h2>
        <p className="mt-1 text-sm text-ink/70">
          {summary.average === null
            ? "No point was grounded in the source, so there is no overall score."
            : `${summary.average} / 5 from ${summary.count} grounded point${summary.count === 1 ? "" : "s"}.`}
        </p>
      </header>
      <p className="mt-3 text-sm text-ink/80">
        Scored party: <span className="font-medium text-ink">{report.scoredParty}</span>
      </p>
      <ol className="mt-3 space-y-3">
        {report.items.map((item) => (
          <li key={item.id} className="rounded-2xl border border-line bg-paper/50 p-3">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="font-medium">{item.label}</h3>
              <span className="font-mono text-xs">{item.verified ? `${item.score} / 5` : "Not scored"}</span>
            </div>
            <blockquote className="mt-2 border-l-2 border-pine pl-3 font-display text-base leading-snug text-ink">
              “{item.evidenceQuote}”
            </blockquote>
            <p className={`mt-2 font-mono text-[11px] uppercase tracking-[0.12em] ${item.verified ? "text-pine" : "text-copper"}`}>
              {item.verified ? "Verifier: quote is in the source" : "Verifier: citation failed"}
            </p>
            <p className="mt-1 text-sm leading-relaxed text-ink/75">{item.rationale}</p>
          </li>
        ))}
      </ol>
      {dropped > 0 ? (
        <p className="mt-3 text-sm text-copper">
          {dropped} point{dropped === 1 ? "" : "s"} dropped because the quote is not a continuous excerpt of the source.
        </p>
      ) : null}
      <p className="mt-3 text-sm leading-relaxed text-ink/80">
        <span className="font-medium text-ink">Coaching note. </span>
        {report.coachingNote}
      </p>
      <p className="mt-3 text-xs leading-relaxed text-ink/55">
        The verifier is code, not another model call. A paraphrase does not count.
      </p>
    </article>
  );
}
