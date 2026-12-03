import { DRAFTER_SYSTEM, sourceBlock, ticketForDrafter } from "@/lib/agents/prompts";
import { draftSchema } from "@/lib/agents/schemas";
import { generateObject } from "@/lib/agents/structured";
import { validateDraft } from "@/lib/agents/validate";
import type { FollowUpDraft, Llm, Ticket } from "@/lib/agents/types";

export async function draftFollowUp(
  source: string,
  channel: string,
  ticket: Ticket,
  llm: Llm,
  onRepair: (errors: string) => void,
): Promise<FollowUpDraft> {
  return generateObject(
    llm,
    {
      system: DRAFTER_SYSTEM,
      user: `${sourceBlock(channel, source)}\n\nTicket JSON:\n${ticketForDrafter(ticket)}\n\nWrite the unsent draft.`,
      schema: draftSchema,
      temperature: 0.4,
      maxOutputTokens: 2048,
    },
    validateDraft,
    onRepair,
  );
}
