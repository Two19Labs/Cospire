import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { requireRole } from "@/features/auth/guards";
import { StudentReadingScreen } from "@/features/curriculum/components/student-programme";
import { parsePositiveId } from "@/features/curriculum/curriculum";
import { getStudentModule, getStudentProgramme } from "@/features/curriculum/queries/student-programmes";
import { StudentDocumentItemScreen } from "@/features/documents/components/student-document-screen";
import { getDocumentView } from "@/features/documents/queries/get-document-view";
import type { OutlineItem } from "@/features/student/components/item-outline";
import { StudentVideoScreen } from "@/features/video/components/student-video-screen";
import { getResumePosition, getVideoPlayback } from "@/features/video/queries/get-video-playback";
import { firstParam } from "@/shared/ui";

export const metadata: Metadata = { title: "Programme item" };

// A text, video or document item. Tests open in the mock screen, so only these
// three have a page of their own.
export default async function StudentProgrammeItemPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; itemId: string }>;
  searchParams: Promise<{ module?: string; panel?: string | string[] }>;
}) {
  const profile = await requireRole("student");
  const { id, itemId } = await params;
  const courseId = parsePositiveId(id);
  const parsedItemId = parsePositiveId(itemId);
  if (courseId === null || parsedItemId === null) notFound();
  const query = await searchParams;
  // Set when the item was opened from a module page; only a positive integer counts.
  const moduleId = parsePositiveId(query.module);

  const view = await getStudentProgramme(courseId, profile.id);
  // A subject's own item, or an item inside a module attached to one of its subjects.
  const item = [...(view?.sections.flatMap((section) => section.items) ?? []), ...(view ? [...view.modules.values()].flat().flatMap((m) => m.items) : [])]
    .find((entry) => entry.id === parsedItemId && (entry.type === "text" || entry.type === "video" || entry.type === "document"));
  if (!view || !item) notFound();
  const fromModule = moduleId === null ? undefined : [...view.modules.values()].flat().find((m) => m.id === moduleId);
  const returnId = fromModule ? moduleId : null;

  // The list the item sits in, titled and in order, for the outline and the
  // "Next" button: its module when it was opened from one, else its subject.
  const moduleView = returnId === null ? null : await getStudentModule(courseId, returnId, profile.id);
  const outline: OutlineItem[] = moduleView
    ? moduleView.items
    : (view.sections.find((section) => section.items.some((entry) => entry.id === parsedItemId))?.items ?? []);
  const complete = moduleView?.complete ?? view.complete;
  const moduleTitle = fromModule?.title ?? null;

  if (item.type === "video") {
    // The OTP is minted only if `videos_select_authorized` returns the row.
    const [playback, resumeAt] = await Promise.all([
      item.refId === null ? null : getVideoPlayback({ videoId: item.refId, viewer: profile }),
      getResumePosition(courseId, item.id),
    ]);
    if (!playback) notFound();
    return (
      <StudentVideoScreen
        complete={complete}
        courseId={courseId}
        moduleId={returnId}
        moduleTitle={moduleTitle}
        outline={outline}
        profile={profile}
        programmeTitle={view.programme.title}
        progress={{ courseId, itemId: item.id, resumeAt }}
        view={playback}
      />
    );
  }

  if (item.type === "document") {
    // The same access-gated query the document library uses: `getDocument`
    // reads through RLS, and only then is a signed URL minted.
    const documentView = item.refId === null ? null : await getDocumentView({ documentId: item.refId, viewer: profile });
    if (!documentView) notFound();
    return (
      <StudentDocumentItemScreen
        complete={complete}
        courseId={courseId}
        done={complete.has(item.id)}
        itemId={item.id}
        moduleId={returnId}
        moduleTitle={moduleTitle}
        outline={outline}
        profile={profile}
        programmeTitle={view.programme.title}
        view={documentView}
      />
    );
  }

  return (
    <StudentReadingScreen
      complete={complete}
      courseId={courseId}
      done={complete.has(item.id)}
      item={item}
      moduleId={returnId}
      moduleTitle={moduleTitle}
      outline={outline}
      panel={firstParam(query.panel)}
      profile={profile}
      programmeTitle={view.programme.title}
    />
  );
}
