export type Channel = "transcript" | "email" | "audio";

export type Urgency = "P1" | "P2" | "P3";

export type RubricId = "opening" | "diagnosis" | "next_step" | "tone";

export type AgentId = "orchestrator" | "transcriber" | "extraction" | "qa" | "verifier" | "drafter";

export type TracePhase = "start" | "success" | "retry" | "error";

export type TraceEvent = {
  id: string;
  agent: AgentId;
  phase: TracePhase;
  title: string;
  detail: string;
  at: string;
  durationMs?: number;
};

export type AudioPayload = {
  mimeType: string;
  base64: string;
  filename: string;
};

export type RunInput = {
  channel: Channel;
  text?: string;
  audio?: AudioPayload;
  label?: string;
};

export type Ticket = {
  customerName: string;
  contact: string;
  issue: string;
  location: string;
  urgency: Urgency;
  urgencyReason: string;
  promisedWindow: string;
  missingInfo: string[];
};

export type QaDraftItem = {
  id: RubricId;
  score: number;
  evidenceQuote: string;
  rationale: string;
};

export type QaDraft = {
  scoredParty: string;
  items: QaDraftItem[];
  coachingNote: string;
};

export type RubricItem = QaDraftItem & {
  label: string;
  verified: boolean;
  verificationNote: string;
};

export type QaReport = {
  scoredParty: string;
  items: RubricItem[];
  coachingNote: string;
};

export type FollowUpDraft = {
  subject: string;
  emailBody: string;
  smsBody: string;
};

export type PipelineResult = {
  sourceText: string;
  channel: Channel;
  sourceLabel: string;
  ticket: Ticket;
  qa: QaReport;
  draft: FollowUpDraft;
  trace: TraceEvent[];
  model: string;
};

export type JsonObject = Record<string, unknown>;

export type GenerateRequest = {
  system: string;
  user: string;
  schema: JsonObject;
  temperature: number;
  maxOutputTokens: number;
  audio?: { mimeType: string; base64: string };
};

export type RetryNotice = {
  attempt: number;
  waitMs: number;
  reason: string;
};

export interface Llm {
  readonly model: string;
  generate(request: GenerateRequest): Promise<string>;
}
