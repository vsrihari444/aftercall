"use client";

import { useEffect, useState } from "react";
import { approveDraft, createDraftRecord, editDraft, rejectDraft, type DraftRecord } from "@/lib/approval";
import { samples } from "@/lib/fixtures";
import { acceptJob, loadJobs, removeJob, saveJobs, updateJobDraftStatus, type Job } from "@/lib/jobs";
import { consumeLines } from "@/lib/ndjson";
import { groundedAverage } from "@/lib/agents/scoring";
import type { PipelineResult, Ticket, TraceEvent } from "@/lib/agents/types";
import { Banner } from "@/components/Banner";
import { DraftCard } from "@/components/DraftCard";
import { JobBoard } from "@/components/JobBoard";
import { PipelineDiagram } from "@/components/PipelineDiagram";
import { RubricCard } from "@/components/RubricCard";
import { SiteHeader } from "@/components/SiteHeader";
import { TicketCard } from "@/components/TicketCard";
import { TraceLog } from "@/components/TraceLog";

type ServerStatus = { configured: boolean; model: string };

const MAX_AUDIO_BYTES = 7 * 1024 * 1024;

export function Desk() {
  const [status, setStatus] = useState<ServerStatus | null>(null);
  const [text, setText] = useState("");
  const [label, setLabel] = useState("");
  const [channel, setChannel] = useState<"transcript" | "email" | "audio">("transcript");
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [audioNote, setAudioNote] = useState("");
  const [running, setRunning] = useState(false);
  const [events, setEvents] = useState<TraceEvent[]>([]);
  const [result, setResult] = useState<PipelineResult | null>(null);
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [draft, setDraft] = useState<DraftRecord | null>(null);
  const [runId, setRunId] = useState<string | null>(null);
  const [accepted, setAccepted] = useState(false);
  const [banner, setBanner] = useState<{ kind: string; message: string } | null>(null);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [copyNote, setCopyNote] = useState("");

  useEffect(() => {
    setJobs(loadJobs());
    const controller = new AbortController();
    fetch("/api/status", { signal: controller.signal })
      .then((response) => response.json())
      .then((body: ServerStatus) => {
        setStatus(body);
        if (!body.configured) {
          setBanner({
            kind: "config",
            message:
              "GEMINI_API_KEY is not set on the server. You can read the fictional samples, but a run needs a free Gemini key in the host environment. Nothing is sent either way.",
          });
        }
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setStatus({ configured: false, model: "unavailable" });
        setBanner({
          kind: "config",
          message: "AfterCall could not read its server status. Refresh the page. If this is a fresh deploy, the free instance may still be waking up.",
        });
      });
    return () => controller.abort();
  }, []);

  function loadSample(id: string) {
    const sample = samples.find((item) => item.id === id);
    if (!sample) return;
    setText(sample.text);
    setLabel(sample.title);
    setChannel(sample.channel);
    setAudioFile(null);
    setAudioNote("");
  }

  async function runSample(id: string) {
    const sample = samples.find((item) => item.id === id);
    if (!sample) return;
    setText(sample.text);
    setLabel(sample.title);
    setChannel(sample.channel);
    setAudioFile(null);
    await run({ channel: sample.channel, text: sample.text, label: `${sample.title} (fictional)` });
  }

  async function runCurrent() {
    if (channel === "audio") {
      if (!audioFile) {
        setBanner({ kind: "audio", message: "Choose an audio file first, or paste a transcript." });
        return;
      }
      if (audioFile.size > MAX_AUDIO_BYTES) {
        setBanner({ kind: "audio", message: "That file is over 7 MB. Use a shorter clip, or paste the transcript." });
        return;
      }
      try {
        const base64 = await fileToBase64(audioFile);
        await run({
          channel: "audio",
          label: label || audioFile.name,
          audio: { mimeType: audioFile.type || "application/octet-stream", base64, filename: audioFile.name },
        });
      } catch {
        setBanner({ kind: "audio", message: "That audio file could not be read. Paste the transcript instead. Nothing was sent." });
      }
      return;
    }
    await run({ channel, text, label: label || "Pasted source" });
  }

  async function run(body: unknown) {
    if (status && !status.configured) {
      setBanner({
        kind: "config",
            message:
              "GEMINI_API_KEY is not set on the server. For a local run, add it to .env.local and restart. On Render, add it to the service environment and redeploy. Nothing is sent.",
      });
      return;
    }
    setRunning(true);
    setEvents([]);
    setResult(null);
    setTicket(null);
    setDraft(null);
    setRunId(null);
    setAccepted(false);
    setBanner(null);
    setCopyNote("");
    try {
      const response = await fetch("/api/run", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!response.ok || !response.body) {
        setBanner({ kind: "error", message: "The desk could not start this run. Try again. Nothing was sent." });
        return;
      }
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      while (true) {
        const chunk = await reader.read();
        if (chunk.done) break;
        buffer += decoder.decode(chunk.value, { stream: true });
        buffer = consumeLines(buffer, (line) => applyLine(line));
      }
      if (buffer.trim()) applyLine(buffer);
    } catch {
      setBanner({
        kind: "error",
        message: "The connection dropped before the desk finished. Try the sample again. Nothing was sent.",
      });
    } finally {
      setRunning(false);
    }
  }

  function applyLine(line: string) {
    let payload: { type?: string; event?: TraceEvent; result?: PipelineResult; message?: string; kind?: string };
    try {
      payload = JSON.parse(line) as typeof payload;
    } catch {
      return;
    }
    if (payload.type === "trace" && payload.event) {
      setEvents((current) => [...current, payload.event as TraceEvent]);
      return;
    }
    if (payload.type === "result" && payload.result) {
      const next = payload.result;
      setResult(next);
      setTicket(next.ticket);
      setDraft(createDraftRecord(next.draft));
      setRunId(crypto.randomUUID());
      return;
    }
    if (payload.type === "error") {
      setBanner({
        kind: payload.kind || "error",
        message: payload.message || "The desk could not finish this run. Nothing was sent.",
      });
    }
  }

  function persist(next: Job[]) {
    setJobs(next);
    saveJobs(next);
  }

  function changeTicket(next: Ticket) {
    setTicket(next);
    if (!accepted || !runId) return;
    const cleaned = {
      ...next,
      missingInfo: next.missingInfo.map((item) => item.trim()).filter(Boolean).slice(0, 6),
    };
    persist(jobs.map((job) => (job.id === runId ? { ...job, ticket: cleaned } : job)));
  }

  function accept() {
    if (!ticket || !result || !draft || !runId) return;
    const summary = groundedAverage(result.qa.items);
    const groundedSummary = summary.average === null ? "no grounded score" : `${summary.average}/5 from ${summary.count} quotes`;
    persist(
      acceptJob(jobs, {
        id: runId,
        acceptedAt: new Date().toISOString(),
        sourceLabel: result.sourceLabel,
        ticket: { ...ticket, missingInfo: ticket.missingInfo.map((item) => item.trim()).filter(Boolean).slice(0, 6) },
        groundedSummary,
        draftStatus: draft.status,
      }),
    );
    setAccepted(true);
  }

  function updateDraft(patch: Partial<Pick<DraftRecord, "subject" | "emailBody" | "smsBody">>) {
    if (!draft) return;
    const next = editDraft(draft, patch);
    setDraft(next);
    if (runId) persist(updateJobDraftStatus(jobs, runId, "pending"));
  }

  function mark(status: "approved" | "rejected") {
    if (!draft) return;
    const next = status === "approved" ? approveDraft(draft) : rejectDraft(draft);
    setDraft(next);
    if (runId) persist(updateJobDraftStatus(jobs, runId, next.status));
  }

  async function copy(value: string, note: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopyNote(note);
    } catch {
      setCopyNote("Clipboard permission was blocked. Select the draft and copy it yourself. Nothing was sent.");
    }
  }

  const keyLabel = !status ? "Checking key" : status.configured ? "Key is set" : "Key missing";

  return (
    <div className="min-h-screen">
      <SiteHeader
        status={
          <span className={`rounded-full px-3 py-1 font-mono text-[11px] uppercase tracking-[0.14em] ${status?.configured ? "bg-pinesoft text-pine" : "bg-coppersoft text-copper"}`}>
            {keyLabel}
          </span>
        }
      />
      <main className="mx-auto max-w-6xl px-4 py-8 md:px-8 md:py-10">
        <section className="max-w-3xl">
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-copper">For the minutes after the conversation</p>
          <h1 className="mt-2 font-display text-4xl leading-tight text-ink md:text-6xl">The desk is still open after the call.</h1>
          <p className="mt-4 text-lg leading-relaxed text-ink/80">
            AfterCall runs a visible pipeline on a transcript, a messy email, or a short audio file. You get a job ticket, a QA score that keeps a point only when its quote is in the source, and a follow-up you can copy or approve. Approval never sends it.
          </p>
        </section>

        <div className="mt-8">
          <PipelineDiagram />
        </div>

        {banner ? (
          <div className="mt-6">
            <Banner kind={banner.kind} message={banner.message} />
          </div>
        ) : null}

        <div className="mt-8 grid items-start gap-6 lg:grid-cols-[340px_minmax(0,1fr)]">
          <section aria-labelledby="intake-heading" className="rounded-3xl border border-line bg-card p-4 shadow-desk">
            <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-copper">Intake</p>
            <h2 id="intake-heading" className="font-display text-3xl">
              Three fictional samples
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-ink/70">
              Names, numbers, and businesses below are invented. Judges can run them without typing.
            </p>
            <ul className="mt-4 space-y-3">
              {samples.map((sample) => (
                <li key={sample.id} className="rounded-2xl border border-line bg-paper/50 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-medium">{sample.title}</p>
                    <span className="rounded-full bg-coppersoft px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.14em] text-copper">
                      Fictional
                    </span>
                  </div>
                  <p className="mt-1 font-mono text-[11px] uppercase tracking-[0.12em] text-ink/50">{sample.trade}</p>
                  <p className="mt-1 text-sm leading-relaxed text-ink/75">{sample.premise}</p>
                  <div className="mt-3 flex gap-2">
                    <button type="button" className="rounded-full bg-pine px-3 py-1.5 text-sm text-paper disabled:opacity-50" disabled={running} onClick={() => runSample(sample.id)}>
                      Run sample
                    </button>
                    <button type="button" className="rounded-full border border-line px-3 py-1.5 text-sm" onClick={() => loadSample(sample.id)}>
                      Read source
                    </button>
                  </div>
                </li>
              ))}
            </ul>

            <div className="mt-5 border-t border-line pt-4">
              <div className="flex gap-2" role="tablist" aria-label="Input type">
                {(
                  [
                    ["transcript", "Transcript"],
                    ["email", "Email"],
                    ["audio", "Audio"],
                  ] as const
                ).map(([value, name]) => (
                  <button
                    key={value}
                    type="button"
                    role="tab"
                    aria-selected={channel === value}
                    className={`rounded-full px-3 py-1.5 text-sm ${channel === value ? "bg-ink text-paper" : "border border-line"}`}
                    onClick={() => setChannel(value)}
                  >
                    {name}
                  </button>
                ))}
              </div>
              {channel === "audio" ? (
                <label className="mt-3 grid gap-2 text-sm">
                  <span className="text-ink/70">WAV, MP3, M4A, WebM, or Ogg. Under 7 MB. If transcription fails, paste the words.</span>
                  <input
                    type="file"
                    accept="audio/*,video/webm"
                    className="text-sm"
                    onChange={(event) => {
                      const file = event.target.files?.[0] ?? null;
                      setAudioFile(file);
                      setAudioNote(file ? `${file.name} · ${Math.ceil(file.size / 1024)} KB` : "");
                    }}
                  />
                  {audioNote ? <span className="font-mono text-xs text-ink/60">{audioNote}</span> : null}
                </label>
              ) : (
                <label className="mt-3 grid gap-2 text-sm">
                  <span className="text-ink/70">{channel === "email" ? "Paste the email thread." : "Paste the call transcript."}</span>
                  <textarea
                    className="min-h-48 rounded-2xl border border-line bg-paper/40 px-3 py-2"
                    value={text}
                    onChange={(event) => {
                      setText(event.target.value);
                      if (!label) setLabel("Pasted source");
                    }}
                  />
                  <span className="font-mono text-[11px] text-ink/45">{text.trim().length} characters</span>
                </label>
              )}
              <button
                type="button"
                className="mt-3 w-full rounded-full bg-copper px-4 py-2 text-sm text-paper disabled:opacity-50"
                disabled={running}
                onClick={() => void runCurrent()}
              >
                {running ? "Running the desk…" : "Run this source"}
              </button>
              <button
                type="button"
                className="mt-3 text-left text-xs text-ink/55 underline decoration-line underline-offset-2"
                onClick={() =>
                  setBanner({
                    kind: "rate_limit",
                    message:
                      "Preview of the rate-limit banner. No request was sent. A real Gemini 429 uses this same banner after the server retries with backoff.",
                  })
                }
              >
                Preview the rate-limit banner
              </button>
            </div>
          </section>

          <div className="grid gap-4">
            <TraceLog events={events} running={running} />
            {result && ticket && draft ? (
              <div className="grid items-start gap-4 xl:grid-cols-3">
                <TicketCard ticket={ticket} onChange={changeTicket} onAccept={accept} accepted={accepted} />
                <RubricCard report={result.qa} />
                <DraftCard draft={draft} onChange={updateDraft} onApprove={() => mark("approved")} onReject={() => mark("rejected")} onCopy={(value, note) => void copy(value, note)} copyNote={copyNote} />
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-3">
                <Placeholder title="Job ticket" text="Customer, urgency, promised window, and the facts that are still missing." />
                <Placeholder title="QA score" text="Opening, diagnosis, next step, and tone. Each point shows the quote the verifier checked." />
                <Placeholder title="Follow-up" text="An email and an SMS with Copy and Approve. There is no send control." />
              </div>
            )}
            {result ? (
              <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink/45">
                Model {result.model} · {result.sourceLabel} · source stays in this run only
              </p>
            ) : null}
          </div>
        </div>

        <div className="mt-8">
          <JobBoard
            jobs={jobs}
            onRemove={(id) => persist(removeJob(jobs, id))}
            onClear={() => {
              persist([]);
              setAccepted(false);
            }}
          />
        </div>
      </main>
      <footer className="mx-auto max-w-6xl px-4 py-8 text-sm leading-relaxed text-ink/60 md:px-8">
        Built for the Zyrelyx Global AI Hackathon. Samples are fictional. The model is Gemini on the free tier, called only from the server.{" "}
        <a className="underline" href="https://aistudio.google.com/apikey" rel="noreferrer">
          Get a free Gemini key
        </a>
        .
      </footer>
    </div>
  );
}

function Placeholder({ title, text }: { title: string; text: string }) {
  return (
    <article className="rounded-3xl border border-dashed border-line bg-card/70 p-4">
      <h2 className="font-display text-2xl">{title}</h2>
      <p className="mt-2 text-sm leading-relaxed text-ink/65">{text}</p>
    </article>
  );
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const value = String(reader.result ?? "");
      const comma = value.indexOf(",");
      resolve(comma >= 0 ? value.slice(comma + 1) : value);
    };
    reader.onerror = () => reject(new Error("read failed"));
    reader.readAsDataURL(file);
  });
}
