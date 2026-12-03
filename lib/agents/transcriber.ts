import { AudioError, InputError } from "@/lib/agents/errors";
import { transcriptSchema } from "@/lib/agents/schemas";
import { TRANSCRIBER_SYSTEM } from "@/lib/agents/prompts";
import { generateObject } from "@/lib/agents/structured";
import { validateTranscript } from "@/lib/agents/validate";
import type { Llm, RunInput } from "@/lib/agents/types";

const MIN_TEXT = 40;

export async function transcribe(input: RunInput, llm: Llm, onRepair: (errors: string) => void): Promise<string> {
  if (input.channel !== "audio") {
    const text = input.text?.trim() ?? "";
    if (text.length < MIN_TEXT) {
      throw new InputError("Paste a transcript or email of at least a few sentences, or run one of the fictional samples.");
    }
    if (text.length > 20_000) {
      throw new InputError("That text is too long for this demo. Paste the relevant part, under 20,000 characters.");
    }
    return text;
  }

  if (!input.audio?.base64) {
    throw new AudioError("No audio was attached. Upload a short file, or paste the transcript.");
  }

  const result = await generateObject(
    llm,
    {
      system: TRANSCRIBER_SYSTEM,
      user: "Transcribe the attached audio.",
      schema: transcriptSchema,
      temperature: 0.1,
      maxOutputTokens: 8192,
      audio: { mimeType: input.audio.mimeType, base64: input.audio.base64 },
    },
    validateTranscript,
    onRepair,
  );

  if (result.transcript.trim().length < MIN_TEXT) {
    throw new AudioError("The audio did not produce a usable transcript. Paste the text instead.");
  }
  return result.transcript.trim();
}
