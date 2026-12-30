import type { Metadata } from "next";

import { requireRole } from "@/features/auth/guards";
import { MentorSchedulesScreen, schedulesTitle } from "@/features/schedules/components/mentor-schedules-screen";
import { listMentorSchedules } from "@/features/schedules/queries/schedules";

export const metadata: Metadata = { title: schedulesTitle };

export default async function MentorSchedulesPage() {
  const profile = await requireRole("mentor");
  return <MentorSchedulesScreen courses={await listMentorSchedules()} profile={profile} />;
}
