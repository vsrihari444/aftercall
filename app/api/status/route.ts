import { resolveModel } from "@/lib/agents/gemini";

export const dynamic = "force-dynamic";

export function GET() {
  const configured = Boolean(process.env.GEMINI_API_KEY?.trim());
  let model = "gemini-3.5-flash-lite";
  try {
    model = resolveModel();
  } catch {
    model = "invalid-model-id";
  }
  return Response.json(
    { configured, model },
    { headers: { "cache-control": "no-store" } },
  );
}
