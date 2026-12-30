import "server-only";

import { createServerSupabaseClient } from "@/shared/db/supabase/server";

// How many questions are in the bank, counted the way the bank's list counts
// them (`listQuestions` with no filter): a set of sub-questions once, as its
// passage, and archived questions left out. RLS scopes the rows.
export async function countQuestions(): Promise<number> {
  const supabase = await createServerSupabaseClient();
  const { count } = await supabase
    .from("questions")
    .select("id", { count: "exact", head: true })
    .is("parent_id", null)
    .is("archived_at", null);
  return count ?? 0;
}
