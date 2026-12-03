export class PipelineError extends Error {
  readonly kind: string;

  constructor(message: string, kind: string) {
    super(message);
    this.name = new.target.name;
    this.kind = kind;
  }
}

export class MissingKeyError extends PipelineError {
  constructor() {
    super(
      "GEMINI_API_KEY is not set on the server. Add a free Gemini key to the host environment and redeploy. Samples stay visible, and nothing is sent.",
      "config",
    );
  }
}

export class RateLimitError extends PipelineError {
  constructor() {
    super(
      "Gemini rate-limited this run. AfterCall retried with backoff and still could not finish. Wait a minute and try again. Nothing was saved or sent.",
      "rate_limit",
    );
  }
}

export class UnavailableError extends PipelineError {
  constructor() {
    super(
      "Gemini was unavailable after retries. Wait a moment and run the sample again. Nothing was saved or sent.",
      "unavailable",
    );
  }
}

export class TimeoutError extends PipelineError {
  constructor() {
    super(
      "The model took too long to answer. Try again, or paste a shorter transcript. If you uploaded audio, paste the words instead.",
      "timeout",
    );
  }
}

export class SchemaError extends PipelineError {
  constructor() {
    super(
      "The model returned a structured response AfterCall could not use, even after one repair attempt. Run it again. Nothing was sent.",
      "schema",
    );
  }
}

export class InputError extends PipelineError {
  constructor(message: string) {
    super(message, "input");
  }
}

export class AudioError extends PipelineError {
  constructor(message: string) {
    super(message, "audio");
  }
}

export class GeminiRequestError extends PipelineError {
  constructor(message: string, kind = "gemini") {
    super(message, kind);
  }
}

export function redactSecrets(text: string, secret?: string): string {
  let out = text;
  if (secret) out = out.split(secret).join("[redacted]");
  out = out.replace(/AIza[0-9A-Za-z_-]{10,}/g, "[redacted]");
  return out;
}

export function toPublicError(error: unknown): { message: string; kind: string } {
  if (error instanceof PipelineError) {
    return { message: error.message, kind: error.kind };
  }
  return {
    kind: "error",
    message: "The desk could not finish this run. Try again, or paste the transcript as text. Nothing was sent.",
  };
}
