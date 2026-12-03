import { describe, expect, it, vi } from "vitest";
import { MissingKeyError, RateLimitError, TimeoutError, redactSecrets, toPublicError } from "@/lib/agents/errors";
import { backoffMs, createGeminiClient } from "@/lib/agents/gemini";
import type { GenerateRequest } from "@/lib/agents/types";

const request: GenerateRequest = {
  system: "Return JSON.",
  user: "Hello",
  schema: { type: "object", properties: { ok: { type: "boolean" } }, required: ["ok"] },
  temperature: 0,
  maxOutputTokens: 100,
};

function okResponse(text: string): Response {
  return new Response(
    JSON.stringify({
      candidates: [{ content: { parts: [{ text: "hidden reasoning", thought: true }, { text }] } }],
    }),
    { status: 200 },
  );
}

describe("Gemini client", () => {
  it("refuses to call the network when the key is missing", async () => {
    const fetchImpl = vi.fn();
    const client = createGeminiClient({ apiKey: "  ", fetchImpl: fetchImpl as typeof fetch });
    await expect(client.generate(request)).rejects.toBeInstanceOf(MissingKeyError);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("sends the key in a header, ignores thought parts, and keeps the key out of the URL", async () => {
    const fetchImpl = vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
      const headers = init?.headers as Record<string, string>;
      expect(headers["x-goog-api-key"]).toBe("test-key");
      expect(String(url)).not.toContain("test-key");
      expect(String(url)).toContain("gemini-3.5-flash-lite:generateContent");
      return okResponse('{"ok":true}');
    });
    const client = createGeminiClient({ apiKey: "test-key", fetchImpl: fetchImpl as typeof fetch });
    await expect(client.generate(request)).resolves.toBe('{"ok":true}');
  });

  it("retries a 429 using Retry-After and then returns the text", async () => {
    const sleeps: number[] = [];
    let calls = 0;
    const fetchImpl = vi.fn(async () => {
      calls += 1;
      if (calls === 1) {
        return new Response(JSON.stringify({ error: { message: "slow down" } }), {
          status: 429,
          headers: { "retry-after": "1" },
        });
      }
      return okResponse('{"ok":true}');
    });
    const notices: string[] = [];
    const client = createGeminiClient({
      apiKey: "test-key",
      fetchImpl: fetchImpl as typeof fetch,
      sleep: async (ms) => {
        sleeps.push(ms);
      },
      onRetry: (notice) => notices.push(notice.reason),
    });
    await expect(client.generate(request)).resolves.toBe('{"ok":true}');
    expect(sleeps).toEqual([1000]);
    expect(notices).toEqual(["rate limit"]);
  });

  it("stops after three rate-limit responses", async () => {
    const sleeps: number[] = [];
    const fetchImpl = vi.fn(async () => new Response("{}", { status: 429 }));
    const client = createGeminiClient({
      apiKey: "test-key",
      fetchImpl: fetchImpl as typeof fetch,
      sleep: async (ms) => {
        sleeps.push(ms);
      },
    });
    await expect(client.generate(request)).rejects.toBeInstanceOf(RateLimitError);
    expect(sleeps).toEqual([800, 1600]);
    expect(fetchImpl).toHaveBeenCalledTimes(3);
  });

  it("falls back once when the model rejects the modern generation config", async () => {
    const bodies: Array<{ generationConfig: Record<string, unknown> }> = [];
    const fetchImpl = vi.fn(async (_url: RequestInfo | URL, init?: RequestInit) => {
      bodies.push(JSON.parse(String(init?.body)) as { generationConfig: Record<string, unknown> });
      if (bodies.length === 1) {
        return new Response(JSON.stringify({ error: { message: "thinkingLevel is not supported" } }), { status: 400 });
      }
      return okResponse('{"ok":true}');
    });
    const client = createGeminiClient({ apiKey: "test-key", fetchImpl: fetchImpl as typeof fetch });
    await expect(client.generate(request)).resolves.toBe('{"ok":true}');
    expect(bodies[0]?.generationConfig.thinkingConfig).toEqual({ thinkingLevel: "MINIMAL" });
    expect(bodies[0]?.generationConfig.responseJsonSchema).toBeTruthy();
    expect(bodies[1]?.generationConfig.thinkingConfig).toBeUndefined();
    expect(bodies[1]?.generationConfig.responseSchema).toBeTruthy();
    expect(bodies[1]?.generationConfig.responseJsonSchema).toBeUndefined();
  });

  it("turns an aborted request into a timeout", async () => {
    const fetchImpl = vi.fn((_url: RequestInfo | URL, init?: RequestInit) => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    });
    const client = createGeminiClient({
      apiKey: "test-key",
      fetchImpl: fetchImpl as typeof fetch,
      timeoutMs: 20,
    });
    await expect(client.generate(request)).rejects.toBeInstanceOf(TimeoutError);
  });

  it("caps Retry-After and uses exponential backoff otherwise", () => {
    expect(backoffMs(0, "2")).toBe(2000);
    expect(backoffMs(0, "60")).toBe(800);
    expect(backoffMs(2, null)).toBe(3200);
  });
});

describe("public errors", () => {
  it("does not leak a stack or a key-shaped string", () => {
    const error = new Error("boom");
    error.stack = "Error: boom\n at secret GEMINI_API_KEY=abc123";
    const pub = toPublicError(error);
    expect(pub.message).not.toContain("secret");
    expect(pub.message).not.toContain("GEMINI_API_KEY");
    expect(redactSecrets("key AIzaSyDummyKeyValue123456", "AIzaSyDummyKeyValue123456")).not.toContain("AIza");
  });
});
