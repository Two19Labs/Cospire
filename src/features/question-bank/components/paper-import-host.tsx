import { requireRole } from "@/features/auth/guards";
import { PanelLink } from "@/shared/ui";

import { adminMocksV2Enabled } from "../mock-import-v2-flag";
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
  moduleId,
  orgId,
  params,
}: {
  mode: "bank" | "mock" | "topic";
  moduleId?: number;
  orgId: number;
  params: Record<string, string | undefined>;
}) {
  const name = mode === "mock" ? "import-paper" : mode === "topic" ? "import-topic" : "import";
  const enabled = mode === "mock" && adminMocksV2Enabled();
  const v2 = enabled && params.panel === "import-paper-v2";
  if (!v2 && params.panel !== name) {
    return enabled && !params.panel ? (
      <PanelLink className="button button--secondary" kind="work" name="import-paper-v2" title="Import paper V2">
        Import paper V2
      </PanelLink>
    ) : null;
  }

  const batchId = parseBatchId(params.batch);
  const roundRaw = mode === "mock" && /^[1-9][0-9]{0,15}$/.test(params.round ?? "") ? Number(params.round) : null;
  const [profile, batch, batches, round] = await Promise.all([
    requireRole("admin"),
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
      moduleId={moduleId}
      orgId={orgId}
      prompt={buildQuestionImportPrompt()}
      recent={batches.filter((entry) => entry.pending > 0).slice(0, 5)}
      v2={v2}
      roundId={round?.id ?? null}
      roundName={round?.name ?? batch?.roundName ?? null}
      userId={profile.id}
    />
  );
}
