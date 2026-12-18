import { notFound, redirect } from "next/navigation";

import { parseCourseId } from "@/features/curriculum/list-params";

export default async function AdminArsImportPage({ params }: { params: Promise<{ id: string }> }) {
  const courseId = parseCourseId((await params).id);
  if (courseId === null) notFound();

  redirect(`/admin/ars/${courseId}?panel=import-process`);
}
