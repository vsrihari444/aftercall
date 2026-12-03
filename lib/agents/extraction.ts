import { EXTRACTION_SYSTEM, sourceBlock } from "@/lib/agents/prompts";
import { ticketSchema } from "@/lib/agents/schemas";
import { generateObject } from "@/lib/agents/structured";
import { validateTicket } from "@/lib/agents/validate";
import type { Llm, Ticket } from "@/lib/agents/types";

export async function extractTicket(source: string, channel: string, llm: Llm, onRepair: (errors: string) => void): Promise<Ticket> {
  return generateObject(
    llm,
    {
      system: EXTRACTION_SYSTEM,
      user: sourceBlock(channel, source),
      schema: ticketSchema,
      temperature: 0.2,
      maxOutputTokens: 2048,
    },
    validateTicket,
    onRepair,
  );
}
