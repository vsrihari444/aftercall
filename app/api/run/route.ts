import { createGeminiClient } from "@/lib/agents/gemini";
import { runPipeline } from "@/lib/agents/orchestrator";
import { MissingKeyError, toPublicError } from "@/lib/agents/errors";
import { clientAddress, createLimiter, parseRunBody } from "@/lib/run-input";
import type { TraceEvent } from "@/lib/agents/types";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const limiter = createLimiter(8, 10 * 60 * 1000);

export async function POST(request: Request) {
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (value: unknown) => {
        controller.enqueue(encoder.encode(`${JSON.stringify(value)}\n`));
      };
      const emit = (event: TraceEvent) => send({ type: "trace", event });
      try {
        if (!process.env.GEMINI_API_KEY?.trim()) {
          const missing = new MissingKeyError();
          send({ type: "error", kind: missing.kind, message: missing.message });
          return;
        }

        const body = await request.json().catch(() => null);
        const input = parseRunBody(body);
        const address = clientAddress(request.headers.get("x-forwarded-for"));
        if (!limiter.allow(address, Date.now())) {
          send({
            type: "error",
            kind: "rate_limit",
            message:
              "This demo is pausing new runs from your network for a few minutes so the free Gemini tier stays available. Wait and try again. Nothing was sent.",
          });
          return;
        }
        let retryCount = 0;
        const llm = createGeminiClient({
          onRetry: (notice) => {
            retryCount += 1;
            emit({
              id: `retry-${retryCount}`,
              agent: "orchestrator",
              phase: "retry",
              title: "Gemini retry",
              detail: `Gemini hit a ${notice.reason}. Waiting ${Math.round(notice.waitMs / 100) / 10}s before the next attempt.`,
              at: new Date().toISOString(),
            });
          },
        });
        const result = await runPipeline(input, { llm, onEvent: emit });
        send({ type: "result", result });
      } catch (error) {
        const publicError = toPublicError(error);
        send({ type: "error", message: publicError.message, kind: publicError.kind });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "content-type": "application/x-ndjson; charset=utf-8",
      "cache-control": "no-store",
      "x-accel-buffering": "no",
    },
  });
}
