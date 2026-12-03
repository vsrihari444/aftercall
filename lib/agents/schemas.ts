import type { JsonObject } from "@/lib/agents/types";

const string = { type: "string" };

export const ticketSchema: JsonObject = {
  type: "object",
  properties: {
    customerName: string,
    contact: string,
    issue: string,
    location: string,
    urgency: { type: "string", enum: ["P1", "P2", "P3"] },
    urgencyReason: string,
    promisedWindow: string,
    missingInfo: { type: "array", items: string },
  },
  required: ["customerName", "contact", "issue", "location", "urgency", "urgencyReason", "promisedWindow", "missingInfo"],
};

export const qaSchema: JsonObject = {
  type: "object",
  properties: {
    scoredParty: string,
    coachingNote: string,
    items: {
      type: "array",
      items: {
        type: "object",
        properties: {
          id: { type: "string", enum: ["opening", "diagnosis", "next_step", "tone"] },
          score: { type: "integer" },
          evidenceQuote: string,
          rationale: string,
        },
        required: ["id", "score", "evidenceQuote", "rationale"],
      },
    },
  },
  required: ["scoredParty", "items", "coachingNote"],
};

export const draftSchema: JsonObject = {
  type: "object",
  properties: {
    subject: string,
    emailBody: string,
    smsBody: string,
  },
  required: ["subject", "emailBody", "smsBody"],
};

export const transcriptSchema: JsonObject = {
  type: "object",
  properties: {
    transcript: string,
    notes: string,
  },
  required: ["transcript", "notes"],
};
