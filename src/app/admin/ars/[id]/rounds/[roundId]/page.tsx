import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { RoundBuilder } from "@/features/ars/components/round-builder";
import { RoundPreview } from "@/features/ars/components/round-preview";
import { emptyForm } from "@/features/ars/form-builder";
import { toFormSpec, type RoundMode } from "@/features/ars/form-schema";
import { parseRoundId } from "@/features/ars/list-params";
import { countProcessStudentsWithoutMock, listMockOptions } from "@/features/ars/queries/round-mock";
import { readRoundMockId } from "@/features/ars/round-mock";
import { RoleShell } from "@/features/auth/components/role-shell";
import { requireRole } from "@/features/auth/guards";
import { parseCourseId } from "@/features/curriculum/list-params";
import { createServerSupabaseClient } from "@/shared/db/supabase/server";
import { firstParam } from "@/shared/ui";

export const metadata: Metadata = { title: "Build ARS round" };
export default async function AdminArsRoundPage({ params, searchParams }: { params: Promise<{ id: string; roundId: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const profile = await requireRole("admin");
  const values = await params;
  const courseId = parseCourseId(values.id); const roundId = parseRoundId(values.roundId);
  if (courseId === null || roundId === null) notFound();
  const supabase = await createServerSupabaseClient();
  const [roundResult, courseResult, orderResult] = await Promise.all([
    supabase.from("ars_rounds").select("id, name, submission_mode, config, opens_at, due_at, requires_review").eq("id", roundId).eq("course_id", courseId).maybeSingle(),
    supabase.from("courses").select("title").eq("id", courseId).maybeSingle(),
    // The round's place in its process, in the order students see them.
    supabase.from("ars_rounds").select("id").eq("course_id", courseId).order("sort_order", { ascending: true }).order("id", { ascending: true }),
  ]);
  if (roundResult.error) throw new Error(`Unable to load the round: ${roundResult.error.message}`);
  if (!roundResult.data) notFound();
  const mode = roundResult.data.submission_mode as RoundMode;
  const query = await searchParams;
  const spec = toFormSpec(roundResult.data.config, mode) ?? emptyForm;
  if (query.preview === "student" && mode !== "offline") {
    return (
      <RoleShell
        back={{ href: `/admin/ars/${courseId}/rounds/${roundId}`, label: "Round builder" }}
        profile={profile}
        title={roundResult.data.name}
      >
        <RoundPreview dueAt={roundResult.data.due_at} name={roundResult.data.name} spec={spec} />
      </RoleShell>
    );
  }

  const error = query.error;
  const place = (orderResult.data ?? []).findIndex((row) => row.id === roundId) + 1;

  // An off-platform round may be linked to a mock test. The options and the
  // access gap are read through the admin's own session.
  const linkedMockId = mode === "offline" ? readRoundMockId(roundResult.data.config) : null;
  const [mockOptions, accessGap] =
    mode === "offline"
      ? await Promise.all([
          listMockOptions(linkedMockId),
          linkedMockId === null ? Promise.resolve(null) : countProcessStudentsWithoutMock(courseId, linkedMockId),
        ])
      : [[], null];

  return (
    <RoundBuilder
      courseId={courseId}
      courseTitle={courseResult.data?.title ?? "Course"}
      dueAt={roundResult.data.due_at}
      error={typeof error === "string" && error.length < 200 ? error : null}
      field={firstParam(query.field)}
      mockLink={
        mode === "offline"
          ? {
              accessGap,
              linkedMockId,
              options: mockOptions,
              pendingTest: (roundResult.data.config as Record<string, unknown> | null)?.pendingFeature === "test-engine",
            }
          : null
      }
      mode={mode}
      opensAt={roundResult.data.opens_at}
      panel={firstParam(query.panel)}
      position={place > 0 ? place : null}
      profile={profile}
      requiresReview={roundResult.data.requires_review}
      roundId={roundId}
      roundName={roundResult.data.name}
      section={firstParam(query.section)}
      spec={spec}
      step={firstParam(query.step)}
    />
  );
}
