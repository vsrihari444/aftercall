import type { FollowUpDraft, QaDraft, QaDraftItem, RubricId, Ticket, Urgency } from "@/lib/agents/types";

const URGENCIES: Urgency[] = ["P1", "P2", "P3"];
const RUBRIC_IDS: RubricId[] = ["opening", "diagnosis", "next_step", "tone"];

export type Validation<T> = { ok: true; value: T } | { ok: false; errors: string[] };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asString(value: unknown): string | null {
  return typeof value === "string" ? value.trim() : null;
}

export function validateTicket(value: unknown): Validation<Ticket> {
  if (!isRecord(value)) return { ok: false, errors: ["Ticket must be an object."] };
  const errors: string[] = [];
  const customerName = asString(value.customerName);
  const contact = asString(value.contact);
  const issue = asString(value.issue);
  const location = asString(value.location);
  const urgencyReason = asString(value.urgencyReason);
  const promisedWindow = asString(value.promisedWindow);
  const urgency = value.urgency;

  if (customerName === null) errors.push("customerName must be a string.");
  if (contact === null) errors.push("contact must be a string.");
  if (!issue) errors.push("issue must be a non-empty string.");
  if (location === null) errors.push("location must be a string.");
  if (typeof urgency !== "string" || !URGENCIES.includes(urgency as Urgency)) {
    errors.push("urgency must be P1, P2, or P3.");
  }
  if (!urgencyReason || urgencyReason.length < 8) errors.push("urgencyReason must explain the priority in at least 8 characters.");
  if (promisedWindow === null) errors.push("promisedWindow must be a string.");

  let missingInfo: string[] = [];
  if (!Array.isArray(value.missingInfo)) {
    errors.push("missingInfo must be an array of strings.");
  } else {
    missingInfo = value.missingInfo
      .filter((item): item is string => typeof item === "string")
      .map((item) => item.trim())
      .filter(Boolean)
      .slice(0, 6);
    if (missingInfo.length !== value.missingInfo.length && value.missingInfo.some((item) => typeof item !== "string")) {
      errors.push("missingInfo must contain only strings.");
    }
  }

  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    value: {
      customerName: customerName ?? "",
      contact: contact ?? "",
      issue: issue ?? "",
      location: location ?? "",
      urgency: urgency as Urgency,
      urgencyReason: urgencyReason ?? "",
      promisedWindow: promisedWindow ?? "",
      missingInfo,
    },
  };
}

function validateItem(value: unknown, index: number): { errors: string[]; item?: QaDraftItem } {
  if (!isRecord(value)) return { errors: [`items[${index}] must be an object.`] };
  const errors: string[] = [];
  const id = value.id;
  const quote = asString(value.evidenceQuote);
  const rationale = asString(value.rationale);
  const score = value.score;

  if (typeof id !== "string" || !RUBRIC_IDS.includes(id as RubricId)) {
    errors.push(`items[${index}].id must be opening, diagnosis, next_step, or tone.`);
  }
  if (typeof score !== "number" || !Number.isInteger(score) || score < 1 || score > 5) {
    errors.push(`items[${index}].score must be an integer from 1 to 5.`);
  }
  if (!quote || quote.length < 12) errors.push(`items[${index}].evidenceQuote must be a verbatim excerpt of at least 12 characters.`);
  if (!rationale) errors.push(`items[${index}].rationale must be a string.`);

  if (errors.length || typeof id !== "string" || typeof score !== "number" || !quote || !rationale) {
    return { errors };
  }
  return {
    errors,
    item: { id: id as RubricId, score, evidenceQuote: quote, rationale },
  };
}

export function validateQaDraft(value: unknown): Validation<QaDraft> {
  if (!isRecord(value)) return { ok: false, errors: ["QA report must be an object."] };
  const errors: string[] = [];
  const scoredParty = asString(value.scoredParty);
  const coachingNote = asString(value.coachingNote);
  if (!scoredParty) errors.push("scoredParty must name who was scored.");
  if (!coachingNote || coachingNote.length < 12) errors.push("coachingNote must be at least 12 characters.");
  if (!Array.isArray(value.items)) {
    errors.push("items must be an array of four rubric points.");
    return { ok: false, errors };
  }

  const items: QaDraftItem[] = [];
  value.items.forEach((item, index) => {
    const parsed = validateItem(item, index);
    errors.push(...parsed.errors);
    if (parsed.item) items.push(parsed.item);
  });

  if (value.items.length !== 4) errors.push("items must contain exactly four rubric points.");
  const ids = items.map((item) => item.id);
  for (const id of RUBRIC_IDS) {
    if (ids.filter((candidate) => candidate === id).length !== 1) {
      errors.push(`items must include exactly one ${id} point.`);
    }
  }

  if (errors.length || !scoredParty || !coachingNote) return { ok: false, errors };
  const ordered = RUBRIC_IDS.map((id) => items.find((item) => item.id === id)).filter((item): item is QaDraftItem => Boolean(item));
  return { ok: true, value: { scoredParty, items: ordered, coachingNote } };
}

export function validateDraft(value: unknown): Validation<FollowUpDraft> {
  if (!isRecord(value)) return { ok: false, errors: ["Follow-up must be an object."] };
  const errors: string[] = [];
  const subject = asString(value.subject);
  const emailBody = asString(value.emailBody);
  const smsBody = asString(value.smsBody);
  if (!subject) errors.push("subject must be a non-empty string.");
  if (!emailBody || emailBody.length < 40) errors.push("emailBody must be at least 40 characters.");
  if (emailBody && emailBody.length > 4000) errors.push("emailBody is too long.");
  if (!smsBody || smsBody.length < 12) errors.push("smsBody must be at least 12 characters.");
  if (smsBody && smsBody.length > 600) errors.push("smsBody must stay under 600 characters.");
  if (errors.length || !subject || !emailBody || !smsBody) return { ok: false, errors };
  return { ok: true, value: { subject, emailBody, smsBody } };
}

export function validateTranscript(value: unknown): Validation<{ transcript: string; notes: string }> {
  if (!isRecord(value)) return { ok: false, errors: ["Transcript must be an object."] };
  const transcript = asString(value.transcript);
  const notes = asString(value.notes);
  const errors: string[] = [];
  if (!transcript || transcript.length < 40) errors.push("transcript must be the words spoken, at least 40 characters.");
  if (notes === null) errors.push("notes must be a string.");
  if (errors.length || !transcript || notes === null) return { ok: false, errors };
  return { ok: true, value: { transcript, notes } };
}
