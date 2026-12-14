import type { Metadata } from "next";

import { getStudentOverview } from "@/features/analytics/queries/views";
import { requireRole } from "@/features/auth/guards";
import { StudentAnalyticsScreen } from "@/features/student/components/analytics-screen";

export const metadata: Metadata = { title: "Analytics" };

export default async function StudentAnalyticsPage() {
  const profile = await requireRole("student");
  return <StudentAnalyticsScreen overview={await getStudentOverview()} profile={profile} />;
}
