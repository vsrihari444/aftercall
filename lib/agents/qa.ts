import { QA_SYSTEM, qaRepairNote, sourceBlock } from "@/lib/agents/prompts";
import { qaSchema } from "@/lib/agents/schemas";
import { generateObject } from "@/lib/agents/structured";
import { validateQaDraft } from "@/lib/agents/validate";
import type { Llm, QaDraft, QaDraftItem } from "@/lib/agents/types";

export async function scoreInteraction(
  source: string,
  channel: string,
  llm: Llm,
  onRepair: (errors: string) => void,
  rejected?: QaDraftItem[],
): Promise<QaDraft> {
  const repair = rejected && rejected.length > 0 ? `\n\n${qaRepairNote(rejected)}` : "";
  return generateObject(
    llm,
    {
      system: QA_SYSTEM,
      user: `${sourceBlock(channel, source)}${repair}`,
      schema: qaSchema,
      temperature: rejected ? 0 : 0.2,
      maxOutputTokens: 3072,
    },
    validateQaDraft,
    onRepair,
  );
}
