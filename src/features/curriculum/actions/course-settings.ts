"use server";

import { revalidatePath } from "next/cache";

import { requireRole } from "@/features/auth/guards";
import type { ActionState } from "@/shared/ui/action-state";
import { createServerSupabaseClient } from "@/shared/db/supabase/server";

import { checkLogo, courseLogoBucket, courseLogoTypes, imageType } from "../course-logo";
import { validateNewCourse } from "../course-input";
import { parsePositiveId } from "../curriculum";

// A course's name and logo. The signed-in admin's own client throughout, so
// `courses_update_admin` and the bucket's policies decide who may write.

function revalidateCourse(courseId: number) {
  revalidatePath("/admin/courses");
  revalidatePath(`/admin/courses/${courseId}`);
}

export async function renameCourseAction(_state: ActionState | null, formData: FormData): Promise<ActionState> {
  await requireRole("admin");
  const courseId = parsePositiveId(formData.get("courseId"));
  if (courseId === null) return { error: "invalid-request" };
  const { errors, value } = validateNewCourse({ sortOrder: null, title: formData.get("title") });
  if (!value) return { error: errors.title?.includes("at most") ? "title-too-long" : "title-missing" };

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase
    .from("courses")
    .update({ title: value.title })
    .eq("id", courseId)
    .eq("kind", "programme")
    .select("id");
  if (error?.code === "23505") return { error: "duplicate-title" };
  if (error || (data ?? []).length !== 1) return { error: "rename-failed" };
  revalidateCourse(courseId);
  return { notice: "renamed" };
}

// A file uploads a new logo; the "automatic" button clears it. The old file is
// deleted only after the new path is saved, and a new file that could not be
// saved is deleted again.
export async function saveCourseLogoAction(_state: ActionState | null, formData: FormData): Promise<ActionState> {
  const admin = await requireRole("admin");
  const courseId = parsePositiveId(formData.get("courseId"));
  if (courseId === null) return { error: "logo-failed" };

  const automatic = formData.get("automatic") === "yes";
  const file = formData.get("logo");
  let type: string | null = null;
  if (!automatic) {
    if (!(file instanceof File)) return { error: "logo-missing" };
    const problem = checkLogo(file);
    if (problem) return { error: problem };
    type = imageType(new Uint8Array(await file.slice(0, 12).arrayBuffer()));
    if (type === null) return { error: "logo-wrong-kind" };
  }

  const supabase = await createServerSupabaseClient();
  const course = await supabase.from("courses").select("logo_path").eq("id", courseId).eq("kind", "programme").maybeSingle();
  if (course.error || !course.data) return { error: "logo-failed" };
  const previous = course.data.logo_path as string | null;
  const bucket = supabase.storage.from(courseLogoBucket);

  let path: string | null = null;
  if (type !== null) {
    path = `org/${admin.orgId}/${crypto.randomUUID()}.${courseLogoTypes[type]}`;
    const { error } = await bucket.upload(path, file as File, { contentType: type });
    if (error) return { error: "logo-failed" };
  }

  const { data, error } = await supabase.from("courses").update({ logo_path: path }).eq("id", courseId).select("id");
  if (error || (data ?? []).length !== 1) {
    if (path) await bucket.remove([path]);
    return { error: "logo-failed" };
  }
  // ponytail: a failed removal leaves an unused file in a public logo bucket.
  if (previous) await bucket.remove([previous]);
  revalidateCourse(courseId);
  return { notice: automatic ? "logo-cleared" : "logo-saved" };
}
