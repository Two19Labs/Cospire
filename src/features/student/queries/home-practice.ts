import "server-only";

import { getStudentOverview } from "@/features/analytics/queries/views";
import { listDocuments } from "@/features/documents/queries/list-documents";

// The numbers behind Home's "Practice and resources" block. Each is a read the
// student's own session already makes elsewhere (analytics, the documents
// library), and each degrades to null rather than taking Home down with it: a
// summary tile is not worth a failed page.
export interface HomePractice {
  accuracy: number | null;
  documents: { latest: string | null; total: number } | null;
  lastMock: { maxMarks: number; score: number; title: string } | null;
  // Accuracy per mock section, for the section rings v9 draws. Capped at three
  // so the tile keeps its three-up shape however many sections the papers carry.
  sections: { accuracy: number; label: string }[];
}

export async function getHomePractice(): Promise<HomePractice> {
  const [overview, documents] = await Promise.all([
    getStudentOverview().catch(() => null),
    listDocuments({ folder: "", page: 1, search: "" }).catch(() => null),
  ]);

  let lastMock: HomePractice["lastMock"] = null;
  let lastAt = "";
  for (const trend of overview?.trends ?? []) {
    for (const attempt of trend.attempts) {
      if (attempt.score !== null && attempt.submittedAt > lastAt) {
        lastAt = attempt.submittedAt;
        lastMock = { maxMarks: trend.maxMarks, score: attempt.score, title: trend.title };
      }
    }
  }

  return {
    accuracy: overview && overview.scored > 0 ? overview.total.accuracy : null,
    documents: documents ? { latest: documents.rows[0]?.title ?? null, total: documents.total } : null,
    lastMock,
    sections: (overview?.bySection ?? [])
      .filter((row): row is typeof row & { accuracy: number } => row.accuracy !== null)
      .slice(0, 3)
      .map((row) => ({ accuracy: row.accuracy, label: row.label })),
  };
}
