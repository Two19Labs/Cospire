export const mockErrors: Record<string, string> = {
  duration: "Section durations must add up to the full mock duration.",
  marks: "Marks must be above 0 and at most 100, or left blank.",
  failed: "The mock could not be saved.",
  invalid: "Check the mock settings.",
  archived: "A selected question has been archived. Untick it, then save again.",
  questions: "One or more selected questions are unavailable.",
  "section-missing": "Every selected question needs an existing section.",
  sections: "Every named section needs a valid duration.",
  structure: "The database refused that mock structure.",
  attempted: "Students have started taking this mock. Its paper is fixed.",
  "unpublish-attempted": "Students have started taking this mock. Returning it to draft would hide their results.",
  "status-failed": "The mock's status could not be changed.",
  "paper-changed": "The mock changed while this was open. Close and reopen this form before saving.",
  "access-failed": "Access could not be changed. Check the selected student and try again.",
};

export const mockNotices: Record<string, string> = {
  saved: "Mock saved.",
  "topic-created": "Topic test created and added to the module. Add questions from the bank, or write new ones in the question bank.",
  published: "Published. Students with access can now see this mock.",
  drafted: "Returned to draft.",
  built: "Mock built from the paper. Check the settings, then publish.",
  "built-linked": "Mock built from the paper and linked to its ARS round.",
  granted: "Student access granted.",
  revoked: "Student access removed.",
  "question-saved": "Question saved.",
};
