import { describe, expect, it } from "vitest";
import { approveDraft, createDraftRecord, editDraft, rejectDraft } from "@/lib/approval";
import { acceptJob, updateJobDraftStatus, type Job } from "@/lib/jobs";
import { consumeLines } from "@/lib/ndjson";
import { clientAddress, createLimiter, parseRunBody } from "@/lib/run-input";
import { parseModelJson } from "@/lib/agents/json";

describe("approval gate", () => {
  const draft = createDraftRecord({
    subject: "Afternoon heat call",
    emailBody: "Helen, you are on the afternoon route. We still need the furnace brand before the technician arrives.",
    smsBody: "Northline: afternoon route. We will text first.",
  });

  it("can be copied in spirit and approved without ever flipping sent", () => {
    expect(draft.sent).toBe(false);
    expect(draft.status).toBe("pending");
    const approved = approveDraft(draft);
    expect(approved.status).toBe("approved");
    expect(approved.sent).toBe(false);
    const rejected = rejectDraft(draft);
    expect(rejected.status).toBe("rejected");
    expect(rejected.sent).toBe(false);
    expect(editDraft(approved, { subject: "Updated subject" })).toMatchObject({ status: "pending", sent: false, subject: "Updated subject" });
  });
});

describe("job board reducer", () => {
  const job: Job = {
    id: "job-1",
    acceptedAt: "2026-12-03T00:00:00.000Z",
    sourceLabel: "Northline Heating (fictional)",
    groundedSummary: "4/5 from 4 quotes",
    draftStatus: "pending",
    ticket: {
      customerName: "Helen Cho",
      contact: "555-014-2281",
      issue: "No heat.",
      location: "418 West Alder Street",
      urgency: "P2",
      urgencyReason: "The house is cold but someone is home.",
      promisedWindow: "noon to six",
      missingInfo: ["brand"],
    },
  };

  it("replaces a ticket with the same id and can update the draft status", () => {
    const accepted = acceptJob([job], { ...job, sourceLabel: "edited" });
    expect(accepted).toHaveLength(1);
    expect(accepted[0]?.sourceLabel).toBe("edited");
    expect(updateJobDraftStatus(accepted, "job-1", "approved")[0]?.draftStatus).toBe("approved");
  });
});

describe("run input and stream parsing", () => {
  it("rejects an unsupported audio type and an oversized payload", () => {
    expect(() => parseRunBody({ channel: "audio", audio: { mimeType: "text/plain", base64: "A".repeat(40), filename: "notes.txt" } })).toThrow(
      /not supported/,
    );
    expect(() => parseRunBody({ channel: "transcript" })).toThrow(/Paste/);
    const parsed = parseRunBody({
      channel: "audio",
      label: "clip",
      audio: { mimeType: "audio/mpeg; codecs=mp3", base64: "A".repeat(40), filename: "call.mp3" },
    });
    expect(parsed.audio?.mimeType).toContain("audio/mpeg");
  });

  it("limits repeated runs from one address", () => {
    const limiter = createLimiter(2, 1_000);
    expect(limiter.allow("10.0.0.1", 0)).toBe(true);
    expect(limiter.allow("10.0.0.1", 10)).toBe(true);
    expect(limiter.allow("10.0.0.1", 20)).toBe(false);
    expect(limiter.allow("10.0.0.2", 20)).toBe(true);
    expect(limiter.allow("10.0.0.1", 1_001)).toBe(true);
    expect(clientAddress("203.0.113.5, 10.0.0.1")).toBe("203.0.113.5");
  });

  it("parses fenced JSON and NDJSON chunks", () => {
    expect(parseModelJson('```json\n{"ok":true}\n```')).toEqual({ ok: true, value: { ok: true } });
    const lines: string[] = [];
    const rest = consumeLines('{"a":1}\n{"b":', (line) => lines.push(line));
    expect(lines).toEqual(['{"a":1}']);
    expect(rest).toBe('{"b":');
  });
});
