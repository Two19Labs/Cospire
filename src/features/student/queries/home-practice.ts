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
  };
}
