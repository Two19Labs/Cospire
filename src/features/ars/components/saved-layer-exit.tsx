"use client";

import { useEffect, useRef, useState } from "react";

import { ActionToast } from "@/shared/ui/action-toast";

const panelOnly = ["panel"];

export function SavedLayerExit({ complete, focusId, message, clear = panelOnly }: {
  complete: boolean;
  focusId: string;
  message: string;
  clear?: string[];
}) {
  const [show, setShow] = useState(complete);
  const handled = useRef(false);

  useEffect(() => {
    if (!complete) {
      handled.current = false;
      return;
    }
    if (handled.current) return;
    handled.current = true;
    const url = new URL(window.location.href);
    for (const param of clear) url.searchParams.delete(param);
    window.history.replaceState(null, "", url);
    requestAnimationFrame(() => document.getElementById(focusId)?.focus());
  }, [clear, complete, focusId]);

  if (complete && !show) setShow(true);
  return <ActionToast message={show ? message : null} />;
}
