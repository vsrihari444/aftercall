/**
 * AfterCall pipeline.
 * Transcriber → Extraction → QA coach → Verifier → Follow-up drafter.
 * The verifier is code: a score counts only when its quote is in the source.
 * This file never sends email or SMS. Approval happens later, in the browser.
 */
import { draftFollowUp } from "@/lib/agents/drafter";
import { extractTicket } from "@/lib/agents/extraction";
import { scoreInteraction } from "@/lib/agents/qa";
import { transcribe } from "@/lib/agents/transcriber";
import { verifyReport } from "@/lib/agents/verifier";
import { SchemaError } from "@/lib/agents/errors";
import type { Llm, PipelineResult, QaReport, RunInput, TraceEvent } from "@/lib/agents/types";

export type OrchestratorOptions = {
  llm: Llm;
  now?: () => number;
  onEvent?: (event: TraceEvent) => void;
};

export async function runPipeline(input: RunInput, options: OrchestratorOptions): Promise<PipelineResult> {
  const now = options.now ?? Date.now;
  const events: TraceEvent[] = [];
  let sequence = 0;

  const emit = (event: Omit<TraceEvent, "id" | "at">): TraceEvent => {
    const full: TraceEvent = { ...event, id: `t${sequence++}`, at: new Date(now()).toISOString() };
    events.push(full);
    options.onEvent?.(full);
    return full;
  };

  const repair = (agent: TraceEvent["agent"], title: string) => (errors: string) => {
    emit({
      agent,
      phase: "retry",
      title,
      detail: `Structured output needed one repair. ${errors}`.slice(0, 280),
    });
  };

  emit({
    agent: "orchestrator",
    phase: "start",
    title: "Orchestrator",
    detail: "Running the desk in order. The follow-up stays a draft.",
  });

  const transcribeStarted = now();
  emit({
    agent: "transcriber",
    phase: "start",
    title: "Transcriber",
    detail: input.channel === "audio" ? "Sending audio to Gemini for a verbatim transcript." : "Input is already text. Passing it through without a model call.",
  });
  const sourceText = await transcribe(input, options.llm, repair("transcriber", "Transcriber"));
  emit({
    agent: "transcriber",
    phase: "success",
    title: "Transcriber",
    detail: input.channel === "audio" ? `Transcript ready, ${sourceText.length} characters.` : `Pass-through, ${sourceText.length} characters. No model call.`,
    durationMs: now() - transcribeStarted,
  });

  const extractStarted = now();
  emit({
    agent: "extraction",
    phase: "start",
    title: "Extraction",
    detail: "Reading the source for a structured job ticket.",
  });
  const ticket = await extractTicket(sourceText, input.channel, options.llm, repair("extraction", "Extraction"));
  const who = ticket.customerName || "Unnamed customer";
  emit({
    agent: "extraction",
    phase: "success",
    title: "Extraction",
    detail: `${who} · ${ticket.urgency} · ${ticket.missingInfo.length} missing item${ticket.missingInfo.length === 1 ? "" : "s"}.`,
    durationMs: now() - extractStarted,
  });

  const qaStarted = now();
  emit({
    agent: "qa",
    phase: "start",
    title: "QA coach",
    detail: "Scoring opening, diagnosis, next step, and tone. Each point needs a quote.",
  });
  let qaDraft = await scoreInteraction(sourceText, input.channel, options.llm, repair("qa", "QA coach"));
  emit({
    agent: "qa",
    phase: "success",
    title: "QA coach",
    detail: `Rubric returned for ${qaDraft.scoredParty}. Quotes go to the verifier next.`,
    durationMs: now() - qaStarted,
  });

  let qa: QaReport = verifyReport(qaDraft, sourceText);
  const missed = () => qa.items.filter((item) => !item.verified);
  const verifyStarted = now();
  emit({
    agent: "verifier",
    phase: "start",
    title: "Verifier",
    detail: "Checking that every quote is a continuous excerpt of the source. This step does not call the model.",
  });

  if (missed().length > 0) {
    const failed = missed();
    emit({
      agent: "verifier",
      phase: "retry",
      title: "Verifier",
      detail: `${failed.length} quote${failed.length === 1 ? "" : "s"} failed the citation check. Asking QA to recopy from the source.`,
    });
    try {
      qaDraft = await scoreInteraction(sourceText, input.channel, options.llm, repair("qa", "QA coach"), failed);
      qa = verifyReport(qaDraft, sourceText);
    } catch (error) {
      if (!(error instanceof SchemaError)) throw error;
      emit({
        agent: "qa",
        phase: "error",
        title: "QA coach",
        detail: "The citation repair was not usable. Keeping the first rubric and flagging bad quotes.",
      });
    }
  }

  const grounded = qa.items.filter((item) => item.verified).length;
  emit({
    agent: "verifier",
    phase: "success",
    title: "Verifier",
    detail: `${grounded} of ${qa.items.length} quotes are in the source. Ungrounded points are not scored.`,
    durationMs: now() - verifyStarted,
  });

  const draftStarted = now();
  emit({
    agent: "drafter",
    phase: "start",
    title: "Follow-up drafter",
    detail: "Writing an email and an SMS. Neither will be sent.",
  });
  const draft = await draftFollowUp(sourceText, input.channel, ticket, options.llm, repair("drafter", "Follow-up drafter"));
  emit({
    agent: "drafter",
    phase: "success",
    title: "Follow-up drafter",
    detail: "Draft is ready to copy or approve. Nothing has been sent.",
    durationMs: now() - draftStarted,
  });

  emit({
    agent: "orchestrator",
    phase: "success",
    title: "Orchestrator",
    detail: `Finished with ${options.llm.model}. A person still has to accept the ticket and approve the draft.`,
  });

  return {
    sourceText,
    channel: input.channel,
    sourceLabel: input.label?.trim() || "Pasted source",
    ticket,
    qa,
    draft,
    trace: events,
    model: options.llm.model,
  };
}
