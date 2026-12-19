import { getImportRound } from "@/features/ars/queries/round-import";

import { buildQuestionImportPrompt } from "../import-prompt";
import { parseBatchId } from "../import-state";
import { listImportBatches } from "../queries/list-imports";
import { loadPaperBatch } from "../queries/paper-batch";
import { PaperImport } from "./paper-import";

// The import popup's server half: it loads work only while the popup is open,
// so the list behind it stays as cheap as it was. A batch in the address opens
// the import where it was left; a round in the address is the ARS round a mock
// import links itself to (D8), ignored unless this admin can read it.
export async function PaperImportHost({
  mode,
  orgId,
  params,
}: {
  mode: "bank" | "mock";
  orgId: number;
  params: Record<string, string | undefined>;
}) {
  const name = mode === "mock" ? "import-paper" : "import";
  if (params.panel !== name) return null;

  const batchId = parseBatchId(params.batch);
  const roundRaw = mode === "mock" && /^[1-9][0-9]{0,15}$/.test(params.round ?? "") ? Number(params.round) : null;
  const [batch, batches, round] = await Promise.all([
    batchId ? loadPaperBatch(batchId) : Promise.resolve(null),
    batchId ? Promise.resolve([]) : listImportBatches(),
    roundRaw === null ? Promise.resolve(null) : getImportRound(roundRaw),
  ]);

  return (
    <PaperImport
      batch={batch}
      current={params.panel}
      key={batch?.batchId ?? "new"}
      mode={mode}
      // Gemini route deactivated 2026-12-19 (billing will not clear): copy and paste only.
      // Restore with Boolean(process.env.MODEL_BASE_URL ? process.env.MODEL_API_KEY : process.env.GEMINI_API_KEY).
      modelAvailable={false}
      orgId={orgId}
      prompt={buildQuestionImportPrompt()}
      recent={batches.filter((entry) => entry.pending > 0).slice(0, 5)}
      roundId={round?.id ?? null}
      roundName={round?.name ?? batch?.roundName ?? null}
    />
  );
}
