import { NextResponse, type NextRequest } from "next/server";

import { requireProfile } from "@/features/auth/guards";
import { parsePositiveId } from "@/features/curriculum/curriculum";
import { getSchedule } from "@/features/schedules/queries/schedules";
import { scheduleBucket } from "@/features/schedules/schedule";
import { createServerSupabaseClient } from "@/shared/db/supabase/server";

// Opens a course's schedule file: a link good for ten minutes, made when it is
// pressed, so a page left open never holds a dead one. Signed as the reader, so
// the table's and the bucket's policies decide.
export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  await requireProfile();
  const courseId = parsePositiveId((await params).id);
  const schedule = courseId === null ? null : await getSchedule(courseId);
  if (!schedule?.filePath) return new NextResponse("This schedule is not available.", { status: 404 });
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.storage.from(scheduleBucket).createSignedUrl(schedule.filePath, 600);
  if (error) return new NextResponse("This schedule is not available.", { status: 404 });
  return NextResponse.redirect(data.signedUrl, { headers: { "Cache-Control": "no-store" } });
}
