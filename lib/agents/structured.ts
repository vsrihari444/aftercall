import { parseModelJson } from "@/lib/agents/json";
import { SchemaError } from "@/lib/agents/errors";
import type { GenerateRequest, Llm } from "@/lib/agents/types";
import type { Validation } from "@/lib/agents/validate";

export async function generateObject<T>(
  llm: Llm,
  request: GenerateRequest,
  validate: (value: unknown) => Validation<T>,
  onRepair: (errors: string) => void,
): Promise<T> {
  const first = await llm.generate(request);
  const firstResult = interpret(first, validate);
  if (firstResult.ok) return firstResult.value;

  onRepair(firstResult.errors.join("; "));
  const second = await llm.generate({
    ...request,
    temperature: 0,
    user: `${request.user}\n\nYour previous response failed validation: ${firstResult.errors.join("; ")}.\nPrevious response:\n${first}\nReturn one JSON object that matches the schema. Do not add commentary.`,
  });
  const secondResult = interpret(second, validate);
  if (secondResult.ok) return secondResult.value;
  throw new SchemaError();
}

function interpret<T>(raw: string, validate: (value: unknown) => Validation<T>): Validation<T> {
  const parsed = parseModelJson(raw);
  if (!parsed.ok) return { ok: false, errors: [parsed.error] };
  return validate(parsed.value);
}
