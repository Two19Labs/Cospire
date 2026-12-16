import type { Metadata } from "next";

import { listMocksForAnalytics, listStudentsForAnalytics } from "@/features/analytics/queries/views";
import { AdminAnalyticsScreen } from "@/features/admin/components/analytics-screen";
import { requireRole } from "@/features/auth/guards";
import { parsePageNumber } from "@/features/question-bank/list-params";
import { firstParam } from "@/shared/ui";

export const metadata: Metadata = { title: "Analytics" };

export default async function AdminAnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const profile = await requireRole("admin");
  const query = await searchParams;
  const mockPage = parsePageNumber(firstParam(query.mocks));
  const studentPage = parsePageNumber(firstParam(query.students));
  const [mocks, students] = await Promise.all([listMocksForAnalytics(mockPage), listStudentsForAnalytics(studentPage)]);
  return (
    <AdminAnalyticsScreen
      mocks={mocks}
      mockPage={mockPage}
      profile={profile}
      studentPage={studentPage}
      students={students}
      tab={firstParam(query.tab)}
    />
  );
}
