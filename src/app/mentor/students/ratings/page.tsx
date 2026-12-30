import type { Metadata } from "next";

import { parsePage } from "@/features/ars-report/list-params";
import { requireRole } from "@/features/auth/guards";
import { ClassRatingsScreen, ratingsTitle } from "@/features/class-ratings/components/ratings-screen";
import { listClassRatings } from "@/features/class-ratings/queries/class-ratings";

export const metadata: Metadata = { title: ratingsTitle };

export default async function MentorClassRatingsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const profile = await requireRole("mentor");
  const ratings = await listClassRatings(parsePage((await searchParams).page));
  return <ClassRatingsScreen back={{ href: "/mentor/students", label: "My students" }} path="/mentor/students/ratings" profile={profile} ratings={ratings} />;
}
