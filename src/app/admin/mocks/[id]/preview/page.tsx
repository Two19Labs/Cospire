import { notFound } from "next/navigation";

import { MockPreviewRoute } from "@/features/question-bank/components/mock-routes";
import { parseId } from "@/features/question-bank/list-params";

export default async function Page({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const mockId = parseId((await params).id);
  if (mockId === null) notFound();
  return <MockPreviewRoute mockId={mockId} searchParams={searchParams} />;
}
