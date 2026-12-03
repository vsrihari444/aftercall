import { InputError } from "@/lib/agents/errors";
import type { AudioPayload, Channel, RunInput } from "@/lib/agents/types";

const AUDIO_TYPES = new Set([
  "audio/mpeg",
  "audio/mp3",
  "audio/wav",
  "audio/x-wav",
  "audio/wave",
  "audio/webm",
  "audio/mp4",
  "audio/m4a",
  "audio/x-m4a",
  "audio/ogg",
  "audio/flac",
  "video/webm",
]);

const MAX_AUDIO_CHARS = 10_000_000;

export function normalizeMime(mimeType: string): string {
  return mimeType.split(";")[0]?.trim().toLowerCase() ?? "";
}

export function assertAudio(audio: AudioPayload): void {
  const mime = normalizeMime(audio.mimeType);
  if (!AUDIO_TYPES.has(mime)) {
    throw new InputError("That file type is not supported. Upload WAV, MP3, M4A, WebM, or Ogg audio, or paste a transcript.");
  }
  if (!audio.base64 || audio.base64.length < 32) {
    throw new InputError("The audio file was empty. Choose another file, or paste a transcript.");
  }
  if (audio.base64.length > MAX_AUDIO_CHARS) {
    throw new InputError("That audio file is too large. Keep it under 7 MB, or paste a transcript.");
  }
}

export function parseRunBody(value: unknown): RunInput {
  if (typeof value !== "object" || value === null) {
    throw new InputError("The run request was empty.");
  }
  const body = value as { channel?: unknown; text?: unknown; label?: unknown; audio?: unknown };
  const channel = body.channel;
  if (channel !== "transcript" && channel !== "email" && channel !== "audio") {
    throw new InputError("Choose a transcript, an email, or an audio file.");
  }
  const label = typeof body.label === "string" ? body.label.slice(0, 120) : undefined;
  if (channel === "audio") {
    if (typeof body.audio !== "object" || body.audio === null) {
      throw new InputError("Attach an audio file, or switch to pasted text.");
    }
    const audio = body.audio as { mimeType?: unknown; base64?: unknown; filename?: unknown };
    const payload: AudioPayload = {
      mimeType: typeof audio.mimeType === "string" ? audio.mimeType : "",
      base64: typeof audio.base64 === "string" ? audio.base64 : "",
      filename: typeof audio.filename === "string" ? audio.filename.slice(0, 180) : "audio",
    };
    assertAudio(payload);
    return { channel: channel satisfies Channel, audio: payload, label };
  }
  if (typeof body.text !== "string") {
    throw new InputError("Paste a transcript or email first.");
  }
  return { channel, text: body.text, label };
}

export type RateLimiter = {
  allow(key: string, now: number): boolean;
};

export function createLimiter(limit: number, windowMs: number): RateLimiter {
  const hits = new Map<string, number[]>();
  return {
    allow(key: string, now: number) {
      const recent = (hits.get(key) ?? []).filter((stamp) => now - stamp < windowMs);
      if (recent.length >= limit) {
        hits.set(key, recent);
        return false;
      }
      recent.push(now);
      hits.set(key, recent);
      return true;
    },
  };
}

export function clientAddress(header: string | null): string {
  const first = header?.split(",")[0]?.trim();
  return first || "local";
}
