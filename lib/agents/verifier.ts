import { quoteIsGrounded } from "@/lib/agents/citations";
import type { QaDraft, QaReport, RubricId } from "@/lib/agents/types";

export const RUBRIC_LABELS: Record<RubricId, string> = {
  opening: "Opening",
  diagnosis: "Diagnosis",
  next_step: "Next step",
  tone: "Tone",
};

export function verifyReport(draft: QaDraft, source: string): QaReport {
  return {
    scoredParty: draft.scoredParty,
    coachingNote: draft.coachingNote,
    items: draft.items.map((item) => {
      const check = quoteIsGrounded(item.evidenceQuote, source);
      return {
        ...item,
        label: RUBRIC_LABELS[item.id],
        verified: check.ok,
        verificationNote: check.note,
      };
    }),
  };
}
