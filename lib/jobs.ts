import type { DraftStatus } from "@/lib/approval";
import type { Ticket } from "@/lib/agents/types";

const KEY = "aftercall.jobs.v1";

export type Job = {
  id: string;
  acceptedAt: string;
  sourceLabel: string;
  ticket: Ticket;
  groundedSummary: string;
  draftStatus: DraftStatus;
};

function isTicket(value: unknown): value is Ticket {
  if (typeof value !== "object" || value === null) return false;
  const ticket = value as Ticket;
  return typeof ticket.issue === "string" && (ticket.urgency === "P1" || ticket.urgency === "P2" || ticket.urgency === "P3");
}

function isJob(value: unknown): value is Job {
  if (typeof value !== "object" || value === null) return false;
  const job = value as Job;
  return typeof job.id === "string" && typeof job.sourceLabel === "string" && isTicket(job.ticket);
}

export function loadJobs(): Job[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isJob).slice(0, 50);
  } catch {
    return [];
  }
}

export function saveJobs(jobs: Job[]): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(KEY, JSON.stringify(jobs.slice(0, 50)));
}

export function acceptJob(jobs: Job[], job: Job): Job[] {
  return [job, ...jobs.filter((existing) => existing.id !== job.id)].slice(0, 50);
}

export function updateJobDraftStatus(jobs: Job[], id: string, draftStatus: DraftStatus): Job[] {
  return jobs.map((job) => (job.id === id ? { ...job, draftStatus } : job));
}

export function removeJob(jobs: Job[], id: string): Job[] {
  return jobs.filter((job) => job.id !== id);
}
