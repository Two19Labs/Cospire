import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

import { requirePublicSupabaseConfig } from "./config";

// A list page past the end ("?page=9999", or a list that shrank when its last
// row was deleted) is an error to PostgREST: 416, with the total in
// `content-range`. It is answered with the last page there is instead.
export const lastPageFetch: typeof fetch = async (input, init) => {
  const response = await fetch(input, init);
  if (response.status !== 416 || typeof input !== "string") return response;
  const url = new URL(input);
  const limit = Number(url.searchParams.get("limit"));
  const total = Number(response.headers.get("content-range")?.split("/")[1]);
  if (!(limit > 0 && total > 0)) return Response.json([]);
  url.searchParams.set("offset", String(Math.floor((total - 1) / limit) * limit));
  return fetch(url.toString(), init);
};

export async function createServerSupabaseClient() {
  const cookieStore = await cookies();
  const { publishableKey, url } = requirePublicSupabaseConfig();

  return createServerClient(url, publishableKey, {
    global: { fetch: lastPageFetch },
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, options, value }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Server Components cannot always write cookies. Middleware refreshes
          // the session before protected pages are rendered.
        }
      },
    },
  });
}
