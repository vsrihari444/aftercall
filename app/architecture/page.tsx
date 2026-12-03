import Link from "next/link";
import { PipelineDiagram } from "@/components/PipelineDiagram";
import { SiteHeader } from "@/components/SiteHeader";

export const metadata = {
  title: "Architecture — AfterCall",
  description: "How AfterCall’s orchestrator, extraction, QA coach, citation verifier, and follow-up drafter share one run.",
};

export default function ArchitecturePage() {
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-4 py-8 md:px-8 md:py-12">
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-copper">Architecture</p>
        <h1 className="mt-2 max-w-3xl font-display text-4xl leading-tight md:text-5xl">A visible pipeline, one human gate, no send button.</h1>
        <p className="mt-4 max-w-3xl text-lg leading-relaxed text-ink/80">
          AfterCall is a post-call desk for a solo operator. A transcript, a messy email, or a short audio file goes in. A job ticket, a citation-checked QA score, and an unsent follow-up come out. The orchestrator is ordinary TypeScript in this repo. It calls Gemini, then a verifier that does not trust the model.
        </p>

        <div className="mt-8">
          <PipelineDiagram />
        </div>

        <div className="mt-10 grid gap-4 md:grid-cols-2">
          <Card title="Orchestrator" body="lib/agents/orchestrator.ts runs the agents in order, records a trace, and stops on a typed error. It does not email, text, or write to a CRM." />
          <Card title="Transcriber" body="Text and email skip the model. Audio is sent once, as inline data, for a verbatim transcript. If that fails, the desk asks for a paste." />
          <Card title="Extraction" body="Returns a ticket: customer, contact, issue, location, P1–P3 with a reason, any promised window, and a list of missing facts. Empty strings mean the source did not say." />
          <Card title="QA coach" body="Scores opening, diagnosis, next step, and tone. Each point must carry a continuous quote. The coaching note stays on the card. It is not pasted into the customer draft." />
          <Card title="Verifier" body="quoteIsGrounded checks that the quote is a continuous excerpt after normalizing whitespace and curly quotes. A paraphrase fails. One QA repair is allowed. Points that still fail are shown and left out of the average." />
          <Card title="Follow-up drafter" body="Writes a subject, an email, and an SMS from the ticket and the source. Copy and Approve live in the browser. sent is fixed false in the approval helpers. There is no mail API." />
        </div>

        <section className="mt-10 max-w-3xl">
          <h2 className="font-display text-3xl">Failure policy</h2>
          <ul className="mt-4 list-disc space-y-2 pl-5 text-ink/80">
            <li>Missing GEMINI_API_KEY: the desk shows a configuration banner and does not call Gemini.</li>
            <li>HTTP 429, 502, 503, and 504: up to three attempts. The wait is Retry-After when it is 20 seconds or less, otherwise 0.8s, 1.6s, and 3.2s. The trace shows the retry. The banner shows the failure. No stack trace.</li>
            <li>Timeouts: 40 seconds for text, 90 seconds for audio. One timeout ends the run.</li>
            <li>Invalid JSON or schema: one repair prompt, then a clear error.</li>
            <li>Citation miss: one QA repair, then the point is marked not scored.</li>
            <li>Demo limit: 8 runs per 10 minutes per network, so a public free key is harder to drain. The pause is separate from a Gemini 429.</li>
            <li>The rate-limit preview button on the desk draws the banner without sending a request.</li>
          </ul>
        </section>

        <section className="mt-10 max-w-3xl">
          <h2 className="font-display text-3xl">Model and data</h2>
          <p className="mt-4 leading-relaxed text-ink/80">
            The default model is gemini-3.5-flash-lite through the Gemini API, using a server-side GEMINI_API_KEY. Override it with GEMINI_MODEL. Structured output uses response JSON schema, with one compatibility retry if a model rejects that field or thinking config. Jobs live in localStorage. The server does not keep transcripts.
          </p>
          <p className="mt-4 leading-relaxed text-ink/80">
            Free Render services sleep after about 15 minutes without traffic. The first request after sleep can take about a minute. Health checks use /health and do not call Gemini, so a missing key does not fail the deploy.
          </p>
          <p className="mt-6">
            <Link href="/" className="rounded-full bg-pine px-4 py-2 text-sm text-paper">
              Back to the desk
            </Link>
          </p>
        </section>
      </main>
    </div>
  );
}

function Card({ title, body }: { title: string; body: string }) {
  return (
    <article className="rounded-3xl border border-line bg-card p-5 shadow-desk">
      <h2 className="font-display text-2xl">{title}</h2>
      <p className="mt-2 text-sm leading-relaxed text-ink/75">{body}</p>
    </article>
  );
}
