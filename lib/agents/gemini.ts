import { GeminiRequestError, MissingKeyError, RateLimitError, TimeoutError, UnavailableError, redactSecrets } from "@/lib/agents/errors";
import type { GenerateRequest, Llm, RetryNotice } from "@/lib/agents/types";

const DEFAULT_MODEL = "gemini-3.5-flash-lite";
const RETRYABLE = new Set([429, 502, 503, 504]);
const MAX_ATTEMPTS = 3;

export type GeminiClientOptions = {
  apiKey?: string;
  model?: string;
  fetchImpl?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
  timeoutMs?: number;
  onRetry?: (notice: RetryNotice) => void;
};

type PayloadMode = {
  thinking: boolean;
  jsonSchema: boolean;
};

export function resolveModel(explicit?: string): string {
  const model = (explicit ?? process.env.GEMINI_MODEL ?? DEFAULT_MODEL).trim() || DEFAULT_MODEL;
  if (!/^[a-zA-Z0-9._-]+$/.test(model)) {
    throw new GeminiRequestError("GEMINI_MODEL is not a valid model id. Use gemini-3.5-flash-lite or another published Gemini model id.");
  }
  return model;
}

export function backoffMs(attempt: number, retryAfterHeader: string | null): number {
  if (retryAfterHeader) {
    const seconds = Number(retryAfterHeader);
    if (Number.isFinite(seconds) && seconds >= 0 && seconds <= 20) return Math.round(seconds * 1000);
  }
  return 800 * 2 ** attempt;
}

export function createGeminiClient(options: GeminiClientOptions = {}): Llm {
  const apiKey = (options.apiKey ?? process.env.GEMINI_API_KEY ?? "").trim();
  const model = resolveModel(options.model);
  const fetchImpl = options.fetchImpl ?? fetch;
  const sleep = options.sleep ?? ((ms: number) => new Promise((resolve) => setTimeout(resolve, ms)));
  const timeoutMs = options.timeoutMs ?? 40_000;

  return {
    model,
    async generate(request: GenerateRequest): Promise<string> {
      if (!apiKey) throw new MissingKeyError();
      let mode: PayloadMode = { thinking: true, jsonSchema: true };
      let compatibilityUsed = false;

      for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
        let response: Response;
        try {
          response = await postGenerate(fetchImpl, apiKey, model, request, mode, request.audio ? Math.max(timeoutMs, 90_000) : timeoutMs);
        } catch (error) {
          if (error instanceof TimeoutError) throw error;
          throw new GeminiRequestError("The network request to Gemini failed before a response arrived. Try again.");
        }

        if (response.status === 400 && !compatibilityUsed) {
          await safeBody(response, apiKey);
          mode = { thinking: false, jsonSchema: false };
          compatibilityUsed = true;
          attempt -= 1;
          continue;
        }

        if (response.ok) {
          try {
            return extractText(await response.json(), apiKey);
          } catch (error) {
            if (error instanceof GeminiRequestError || error instanceof MissingKeyError) throw error;
            throw new GeminiRequestError("Gemini returned a response AfterCall could not read. Try again.");
          }
        }

        const detail = await safeBody(response, apiKey);
        if (response.status === 401 || response.status === 403) {
          throw new GeminiRequestError("Gemini refused the API key. Check GEMINI_API_KEY on the server. The key was not shown here.");
        }
        if (response.status === 404) {
          throw new GeminiRequestError(`Gemini could not find the model "${model}". Set GEMINI_MODEL to a current free-tier model such as gemini-3.5-flash-lite.`);
        }
        if (RETRYABLE.has(response.status) && attempt < MAX_ATTEMPTS - 1) {
          const waitMs = backoffMs(attempt, response.headers.get("retry-after"));
          options.onRetry?.({
            attempt: attempt + 1,
            waitMs,
            reason: response.status === 429 ? "rate limit" : "temporary Gemini error",
          });
          await sleep(waitMs);
          continue;
        }
        if (response.status === 429) throw new RateLimitError();
        if (RETRYABLE.has(response.status)) throw new UnavailableError();
        throw new GeminiRequestError(`Gemini returned status ${response.status}. ${clip(detail)}`);
      }

      throw new UnavailableError();
    },
  };
}

async function postGenerate(
  fetchImpl: typeof fetch,
  apiKey: string,
  model: string,
  request: GenerateRequest,
  mode: PayloadMode,
  timeoutMs: number,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const parts: Array<Record<string, unknown>> = [];
  if (request.audio) {
    parts.push({ inlineData: { mimeType: request.audio.mimeType, data: request.audio.base64 } });
  }
  parts.push({ text: request.user });

  const generationConfig: Record<string, unknown> = {
    temperature: request.temperature,
    maxOutputTokens: request.maxOutputTokens,
    responseMimeType: "application/json",
  };
  if (mode.jsonSchema) generationConfig.responseJsonSchema = request.schema;
  else generationConfig.responseSchema = request.schema;
  if (mode.thinking) generationConfig.thinkingConfig = { thinkingLevel: "MINIMAL" };

  try {
    return await fetchImpl(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: request.system }] },
        contents: [{ role: "user", parts }],
        generationConfig,
      }),
      signal: controller.signal,
    });
  } catch (error) {
    if (controller.signal.aborted) throw new TimeoutError();
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

async function safeBody(response: Response, apiKey: string): Promise<string> {
  try {
    const text = await response.text();
    const parsed = JSON.parse(text) as { error?: { message?: string } };
    const message = parsed.error?.message || text;
    return redactSecrets(message, apiKey);
  } catch {
    return "";
  }
}

function clip(detail: string): string {
  const clean = detail.replace(/\s+/g, " ").trim();
  if (!clean) return "No further detail was returned.";
  return clean.slice(0, 180);
}

function extractText(payload: unknown, apiKey: string): string {
  const candidates = (payload as { candidates?: Array<{ content?: { parts?: Array<{ text?: string; thought?: boolean }> } }> }).candidates;
  const parts = candidates?.[0]?.content?.parts ?? [];
  const text = parts
    .filter((part) => part.text && part.thought !== true)
    .map((part) => part.text)
    .join("")
    .trim();
  if (!text) {
    throw new GeminiRequestError("Gemini returned no text. Try the run again.");
  }
  return redactSecrets(text, apiKey);
}
