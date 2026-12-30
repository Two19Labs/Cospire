"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

import { refreshVideoAction } from "../actions/videos";

// Matches the brief: ask while at least one video on screen is processing.
export const autoRefreshMs = 20_000;

// While the page shows a processing video, ask the same server action behind
// "Refresh status" every 20 seconds, all on-screen processing rows in one ask.
// It stops when none is processing, pauses while the tab is hidden, and never
// overlaps two asks.
export function VideosAutoRefresh({ videoIds }: { videoIds: number[] }) {
  const router = useRouter();
  const idsKey = videoIds.join(",");
  const inFlight = useRef(false);

  useEffect(() => {
    const ids = idsKey ? idsKey.split(",").map(Number) : [];
    if (ids.length === 0) return;

    let cancelled = false;
    let timer: number | undefined;

    const clear = () => {
      if (timer !== undefined) {
        window.clearTimeout(timer);
        timer = undefined;
      }
    };

    const schedule = () => {
      clear();
      if (cancelled || document.hidden) return;
      timer = window.setTimeout(() => {
        void tick();
      }, autoRefreshMs);
    };

    const tick = async () => {
      clear();
      if (cancelled || document.hidden) return;
      // An older ask is still out: try again later, or the timer would stop here.
      if (inFlight.current) return schedule();
      inFlight.current = true;
      try {
        const data = new FormData();
        for (const id of ids) data.append("videoId", String(id));
        await refreshVideoAction(null, data);
        if (!cancelled) router.refresh();
      } catch {
        // A failed check is retried on the next tick; it is not a page error.
      } finally {
        inFlight.current = false;
        schedule();
      }
    };

    const onVisibility = () => {
      if (document.hidden) clear();
      else schedule();
    };

    document.addEventListener("visibilitychange", onVisibility);
    schedule();

    return () => {
      cancelled = true;
      clear();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [idsKey, router]);

  return null;
}
