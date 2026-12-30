import { requireRole } from "@/features/auth/guards";

import { getImportRound } from "@/features/ars/queries/round-import";

import { buildQuestionImportPrompt } from "../import-prompt";
import { parseBatchId } from "../import-state";
import { listImportBatches } from "../queries/list-imports";
import { listBankTopics, listSections } from "../queries/list-sections";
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
  // Old "Import paper V2" links open the one importer.
  if (params.panel !== name && !(mode === "mock" && params.panel === "import-paper-v2")) return null;

  const batchId = parseBatchId(params.batch);
  const roundRaw = mode === "mock" && /^[1-9][0-9]{0,15}$/.test(params.round ?? "") ? Number(params.round) : null;
  const [profile, batch, batches, round, sections, topics] = await Promise.all([
    requireRole("admin"),
    batchId ? loadPaperBatch(batchId) : Promise.resolve(null),
    batchId ? Promise.resolve([]) : listImportBatches(),
    roundRaw === null ? Promise.resolve(null) : getImportRound(roundRaw),
    listSections(),
    listBankTopics(),
  ]);

  const bank = sections.map(({ id, name }) => ({
    section: name,
    topics: topics.filter((entry) => entry.sectionId === id).sort((a, b) => b.questions - a.questions).map((entry) => entry.topic),
  }));

  return (
    <PaperImport
      batch={batch}
      current={name}
      key={batch?.batchId ?? "new"}
      mode={mode}
      moduleId={moduleId}
      orgId={orgId}
      prompt={buildQuestionImportPrompt(bank)}
      recent={batches.filter((entry) => entry.pending > 0).slice(0, 5)}
      roundId={round?.id ?? null}
      roundName={round?.name ?? batch?.roundName ?? null}
      userId={profile.id}
    />
  );
}
