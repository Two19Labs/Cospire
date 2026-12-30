export type ImportResult<T> = { ok: true; value: T } | { ok: false; error: string };

export type ImportPart<Part> = {
  id: string;
  label: string;
  input: Part;
  // Optional line under the label in a manual paste step, e.g. "12 questions".
  detail?: string;
  // Text the part's Copy button puts on the clipboard.
  copy?: string;
};

export type PartState<Part, Value> = ImportPart<Part> & (
  | { status: "waiting" | "reading" | "pasting" }
  | { status: "failed"; error: string }
  | { status: "done"; value: Value }
);

export type ImportStep = "choose" | "read" | "fix" | "review" | "settings" | "approve" | "preview";

type StepOptions = {
  flagged: boolean;
  settings: boolean;
  preview: boolean;
};

export function importSteps({ flagged, settings, preview }: StepOptions): ImportStep[] {
  return [
    "choose",
    "read",
    ...(flagged ? ["fix" as const] : []),
    "review",
    ...(settings ? ["settings" as const] : []),
    "approve",
    ...(preview ? ["preview" as const] : []),
  ];
}

export function nextReviewStep(step: ImportStep, options: StepOptions): ImportStep {
  if (step === "read" || step === "fix") {
    return options.flagged ? "fix" : "review";
  }
  if ((step === "review" || step === "settings") && options.flagged) return "fix";
  const steps = importSteps(options);
  return steps[steps.indexOf(step) + 1] ?? step;
}

export function previousImportStep(step: ImportStep, options: StepOptions): ImportStep | undefined {
  if (step === "preview") return undefined;
  const steps = importSteps(options);
  return steps[steps.indexOf(step) - 1];
}

// The paper import's three steps, always the same three: the bar never changes.
export const paperStages = ["Add paper", "Check", "Publish"];
export const paperStageByStep: Record<ImportStep, number> = {
  choose: 0, read: 0, fix: 1, review: 1, settings: 2, approve: 2, preview: 2,
};

// Where saved work reopens. It may name a step that no longer exists ("details",
// "fix"): anything that is not Publish opens on Check, as does a paper that
// still has something to look at.
export function resumeStep(saved: string | undefined, blocked: boolean): ImportStep {
  return !blocked && (saved === "settings" || saved === "approve" || saved === "preview") ? "settings" : "review";
}

export function prepareParts<Part, Value>(parts: readonly ImportPart<Part>[]): ImportResult<PartState<Part, Value>[]> {
  if (parts.length === 0) return { ok: false, error: "There is nothing to read in this source." };
  if (new Set(parts.map(({ id }) => id)).size !== parts.length) {
    return { ok: false, error: "The source could not be split into distinct parts." };
  }
  return { ok: true, value: parts.map((part) => ({ ...part, status: "waiting" })) };
}

export function canReadPart(status: PartState<unknown, unknown>["status"], method: "read" | "paste"): boolean {
  return status === "failed" || (status === "waiting" && method === "read");
}

function barePart<Part>(part: ImportPart<Part>): ImportPart<Part> {
  const bare: ImportPart<Part> = { id: part.id, label: part.label, input: part.input };
  if (part.detail !== undefined) bare.detail = part.detail;
  if (part.copy !== undefined) bare.copy = part.copy;
  return bare;
}

export function waitingPart<Part>(part: ImportPart<Part>): ImportPart<Part> & { status: "waiting" } {
  return { ...barePart(part), status: "waiting" };
}

export function finishPart<Part, Value>(
  part: ImportPart<Part>,
  result: ImportResult<Value>,
): PartState<Part, Value> {
  const bare = barePart(part);
  return result.ok
    ? { ...bare, status: "done", value: result.value }
    : { ...bare, status: "failed", error: result.error };
}

export function readValues<Part, Value>(parts: readonly PartState<Part, Value>[]): Value[] | undefined {
  const values = parts.flatMap((part) => part.status === "done" ? [part.value] : []);
  return parts.length > 0 && values.length === parts.length ? values : undefined;
}

export async function runImportTask<T>(
  task: () => ImportResult<T> | Promise<ImportResult<T>>,
  fallback: string,
): Promise<ImportResult<T>> {
  try {
    return await task();
  } catch {
    return { ok: false, error: fallback };
  }
}
