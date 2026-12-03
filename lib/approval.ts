export type DraftStatus = "pending" | "approved" | "rejected";

export type DraftRecord = {
  subject: string;
  emailBody: string;
  smsBody: string;
  status: DraftStatus;
  sent: false;
};

export function createDraftRecord(draft: { subject: string; emailBody: string; smsBody: string }): DraftRecord {
  return { ...draft, status: "pending", sent: false };
}

export function editDraft(
  draft: DraftRecord,
  patch: Partial<Pick<DraftRecord, "subject" | "emailBody" | "smsBody">>,
): DraftRecord {
  return { ...draft, ...patch, status: "pending", sent: false };
}

export function approveDraft(draft: DraftRecord): DraftRecord {
  return { ...draft, status: "approved", sent: false };
}

export function rejectDraft(draft: DraftRecord): DraftRecord {
  return { ...draft, status: "rejected", sent: false };
}
