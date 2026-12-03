import { describe, expect, it } from "vitest";
import { quoteIsGrounded } from "@/lib/agents/citations";
import { runPipeline } from "@/lib/agents/orchestrator";
import { groundedAverage } from "@/lib/agents/scoring";
import type { GenerateRequest, Llm, RubricItem } from "@/lib/agents/types";
import { samples } from "@/lib/fixtures";

const SOURCE = `Representative: Northline Heating, this is Andre. How can I help you?
Customer: Hi, this is Helen Cho. The heat is out at my mom's house.
Representative: The board says sometime between noon and six.
Representative: I'm sorry you're dealing with that, Helen.`;

class Scripted implements Llm {
  readonly model = "mock-model";
  readonly calls: GenerateRequest[] = [];

  constructor(private readonly queue: string[]) {}

  async generate(request: GenerateRequest): Promise<string> {
    this.calls.push(request);
    const next = this.queue.shift();
    if (next === undefined) throw new Error("unexpected generate call");
    return next;
  }
}

function ticketJson(): string {
  return JSON.stringify({
    customerName: "Helen Cho",
    contact: "555-014-2281",
    issue: "The heat is out and the furnace shuts off after the blower starts.",
    location: "418 West Alder Street",
    urgency: "P1",
    urgencyReason: "An older adult is in the house with only a space heater.",
    promisedWindow: "sometime between noon and six",
    missingInfo: ["Furnace brand"],
  });
}

function qaJson(quoteOverride: Partial<Record<"opening" | "diagnosis" | "next_step" | "tone", string>> = {}): string {
  const quotes = {
    opening: "Northline Heating, this is Andre. How can I help you?",
    diagnosis: "The heat is out at my mom's house.",
    next_step: "The board says sometime between noon and six.",
    tone: "I'm sorry you're dealing with that, Helen.",
    ...quoteOverride,
  };
  return JSON.stringify({
    scoredParty: "Andre at Northline Heating",
    coachingNote: "The arrival window is too wide for a house with no heat.",
    items: [
      { id: "opening", score: 5, evidenceQuote: quotes.opening, rationale: "He named the company and himself." },
      { id: "diagnosis", score: 4, evidenceQuote: quotes.diagnosis, rationale: "The outage is stated plainly." },
      { id: "next_step", score: 2, evidenceQuote: quotes.next_step, rationale: "Noon to six is not a tight window." },
      { id: "tone", score: 5, evidenceQuote: quotes.tone, rationale: "He acknowledged Helen by name." },
    ],
  });
}

function draftJson(): string {
  return JSON.stringify({
    subject: "Heat call this afternoon",
    emailBody:
      "Helen, this is Andre at Northline Heating. You are on the afternoon route, sometime between noon and six. Dispatch will text before the technician arrives. We still need the furnace brand.",
    smsBody: "Northline: afternoon route, noon to six. We will text first.",
  });
}

describe("citation verifier", () => {
  it("accepts a continuous excerpt and rejects a paraphrase", () => {
    expect(quoteIsGrounded("The board says sometime between noon and six.", SOURCE).ok).toBe(true);
    expect(quoteIsGrounded("The technician will arrive between noon and six.", SOURCE).ok).toBe(false);
  });

  it("ignores curly quotes and extra whitespace", () => {
    const check = quoteIsGrounded("I\u2019m   sorry you\u2019re dealing with that, Helen.", SOURCE);
    expect(check.ok).toBe(true);
  });

  it("rejects a quote that is too short to be evidence", () => {
    expect(quoteIsGrounded("Helen", SOURCE).ok).toBe(false);
  });

  it("averages only grounded points", () => {
    const items = [
      { verified: true, score: 4 },
      { verified: false, score: 5 },
      { verified: true, score: 2 },
    ] as RubricItem[];
    expect(groundedAverage(items)).toEqual({ count: 2, total: 3, average: 3 });
  });
});

describe("orchestrator with a mocked model", () => {
  it("passes text through and runs extraction, QA, verifier, and drafter", async () => {
    const llm = new Scripted([ticketJson(), qaJson(), draftJson()]);
    const result = await runPipeline({ channel: "transcript", text: SOURCE, label: "Northline Heating (fictional)" }, { llm, now: () => 1_700_000_000_000 });

    expect(llm.calls).toHaveLength(3);
    expect(llm.calls[0]?.system).toContain("job ticket");
    expect(llm.calls[1]?.system).toContain("verbatim quote");
    expect(llm.calls[2]?.system).toContain("do not send");
    expect(llm.calls.every((call) => !call.audio)).toBe(true);
    expect(result.ticket.customerName).toBe("Helen Cho");
    expect(result.ticket.urgency).toBe("P1");
    expect(result.qa.items).toHaveLength(4);
    expect(result.qa.items.every((item) => item.verified)).toBe(true);
    expect(result.draft.emailBody).toContain("noon and six");
    expect(result.model).toBe("mock-model");

    const titles = result.trace.filter((event) => event.phase === "success").map((event) => event.agent);
    expect(titles).toEqual(["transcriber", "extraction", "qa", "verifier", "drafter", "orchestrator"]);
    expect(result.trace.find((event) => event.agent === "transcriber" && event.phase === "success")?.detail).toContain("Pass-through");
    expect(result.trace.find((event) => event.agent === "drafter" && event.phase === "success")?.detail).toContain("Nothing has been sent");
  });

  it("does not call the model for text that is too short", async () => {
    const llm = new Scripted([]);
    await expect(runPipeline({ channel: "transcript", text: "too short" }, { llm })).rejects.toMatchObject({ kind: "input" });
    expect(llm.calls).toHaveLength(0);
  });

  it("repairs invalid extraction JSON once", async () => {
    const llm = new Scripted(["not json", ticketJson(), qaJson(), draftJson()]);
    const result = await runPipeline({ channel: "email", text: SOURCE, label: "email" }, { llm });
    expect(result.ticket.issue).toContain("heat");
    expect(llm.calls).toHaveLength(4);
    expect(result.trace.some((event) => event.agent === "extraction" && event.phase === "retry")).toBe(true);
  });

  it("stops after a second invalid extraction and does not draft", async () => {
    const llm = new Scripted(["nope", "still nope", draftJson()]);
    await expect(runPipeline({ channel: "transcript", text: SOURCE }, { llm })).rejects.toMatchObject({ kind: "schema" });
    expect(llm.calls).toHaveLength(2);
  });

  it("asks QA to recopy a quote that is not in the source", async () => {
    const hallucinated = qaJson({ tone: "This sentence was never spoken by anyone." });
    const llm = new Scripted([ticketJson(), hallucinated, qaJson(), draftJson()]);
    const result = await runPipeline({ channel: "transcript", text: SOURCE }, { llm });
    expect(result.qa.items.find((item) => item.id === "tone")?.verified).toBe(true);
    expect(llm.calls).toHaveLength(4);
    expect(result.trace.some((event) => event.agent === "verifier" && event.phase === "retry")).toBe(true);
    expect(llm.calls[2]?.user).toContain("not a continuous excerpt");
  });

  it("keeps an ungrounded point out of the score when the repair still misses", async () => {
    const hallucinated = qaJson({ tone: "This sentence was never spoken by anyone." });
    const llm = new Scripted([ticketJson(), hallucinated, hallucinated, draftJson()]);
    const result = await runPipeline({ channel: "transcript", text: SOURCE }, { llm });
    const tone = result.qa.items.find((item) => item.id === "tone");
    expect(tone?.verified).toBe(false);
    expect(tone?.verificationNote).toContain("does not appear");
    expect(result.qa.items.filter((item) => item.verified)).toHaveLength(3);
    expect(result.draft.subject).toBe("Heat call this afternoon");
  });

  it("keeps the first rubric when the citation repair is not valid JSON", async () => {
    const hallucinated = qaJson({ diagnosis: "The furnace brand is definitely Carrier." });
    const llm = new Scripted([ticketJson(), hallucinated, "nope", "still nope", draftJson()]);
    const result = await runPipeline({ channel: "transcript", text: SOURCE }, { llm });
    expect(result.qa.items.find((item) => item.id === "diagnosis")?.verified).toBe(false);
    expect(result.trace.some((event) => event.agent === "qa" && event.phase === "error")).toBe(true);
    expect(llm.calls).toHaveLength(5);
  });

  it("transcribes audio before the later agents quote that transcript", async () => {
    const llm = new Scripted([JSON.stringify({ transcript: SOURCE, notes: "clear" }), ticketJson(), qaJson(), draftJson()]);
    const result = await runPipeline(
      {
        channel: "audio",
        label: "voicemail",
        audio: { mimeType: "audio/wav", base64: "A".repeat(40), filename: "note.wav" },
      },
      { llm },
    );
    expect(llm.calls[0]?.audio?.mimeType).toBe("audio/wav");
    expect(llm.calls[1]?.user).toContain("Helen Cho");
    expect(result.sourceText).toContain("noon and six");
    expect(result.qa.items.every((item) => item.verified)).toBe(true);
  });
});

describe("fictional samples", () => {
  it("ships three labeled samples", () => {
    expect(samples).toHaveLength(3);
    for (const sample of samples) {
      expect(sample.text.startsWith("FICTIONAL SAMPLE")).toBe(true);
      expect(sample.text.length).toBeGreaterThan(200);
    }
    expect(samples.map((sample) => sample.channel).sort()).toEqual(["email", "transcript", "transcript"]);
  });
});
