// Success and refusal wording shared by the import review screen, its missing
// sections panel and the import list's discard toast.

export const importDiscardedToast = "The questions that were not approved were discarded.";

export const importReviewToasts: Record<string, string> = {
  approved: "Approved into the bank.",
  bulk: "Every question that needed no decision is approved. What is left needs you.",
  "bulk-none": "Nothing could be approved without a decision. Each question left needs you.",
  corrected: "Saved as a corrected version of the existing question. Past attempts that answered it are rescored if the key changed.",
  linked: "Linked to the existing question. Nothing was copied.",
  "section-created": "Section created. Questions naming it can now be approved.",
  rejected: "Rejected. It will not enter the bank.",
  discarded: importDiscardedToast,
};

export const importFailedNotice = "That change was refused. Nothing changed.";

export const importReviewErrors: Record<string, string> = {
  failed: importFailedNotice,
};
