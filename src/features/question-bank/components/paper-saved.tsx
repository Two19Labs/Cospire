"use client";

import { createContext, useCallback, useEffect, useRef, useState } from "react";

import type { ImportStep } from "@/features/import-flow/flow-state";
import { createBrowserSupabaseClient } from "@/shared/db/supabase/browser";

import {
  clearDraft,
  dropPictures,
  makeDraft,
  mergeDraft,
  picturePaths,
  pruneDrafts,
  readDraft,
  writeDraft,
  type DraftStorage,
  type PaperMode,
} from "../paper-draft";
import type { PaperData } from "../paper-import";
import { questionImagesBucket, questionImageUrlTtlSeconds } from "../storage";
import styles from "./paper-import.module.css";

// The browser half of `paper-draft.ts`: brings an import's saved work back,
// saves it as the admin goes, and says so.

// The note a step's own footer shows beside its count.
export const PaperSavedNoteContext = createContext<React.ReactNode>(null);

// Even reading `window.localStorage` throws when the browser blocks it.
export function browserStorage(): DraftStorage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

interface Opened {
  data?: PaperData;
  step?: ImportStep;
  // Saved pictures the server no longer has, and links that could not be made.
  gone: number;
  unsigned: boolean;
  // Bumped by "Start again", to remount the flow.
  generation: number;
}

async function withFreshPictures(data: PaperData): Promise<{ data: PaperData; gone: number; unsigned: boolean }> {
  const paths = picturePaths(data).filter((path) => !data.imageUrls[path]);
  if (paths.length === 0) return { data, gone: 0, unsigned: false };
  try {
    const { data: signed, error } = await createBrowserSupabaseClient()
      .storage.from(questionImagesBucket)
      .createSignedUrls(paths, questionImageUrlTtlSeconds);
    if (error) return { data, gone: 0, unsigned: true };
    const urls = { ...data.imageUrls };
    const gone = new Set<string>();
    for (const entry of signed) {
      if (!entry.path) continue;
      if (entry.signedUrl) urls[entry.path] = entry.signedUrl;
      else gone.add(entry.path);
    }
    return { data: dropPictures({ ...data, imageUrls: urls }, gone), gone: gone.size, unsigned: false };
  } catch {
    return { data, gone: 0, unsigned: true };
  }
}

export function usePaperProgress({ mode, server, userId }: { mode: PaperMode; server: PaperData | undefined; userId: string }) {
  // Undefined until the browser's saved work has been looked for.
  const [opened, setOpened] = useState<Opened | undefined>(() => (server ? undefined : { gone: 0, unsigned: false, generation: 0 }));
  const [status, setStatus] = useState<"failed" | "saved">();
  const serverData = useRef(server);
  const first = useRef<PaperData>(undefined);
  const latest = useRef<PaperData>(undefined);
  const step = useRef<ImportStep>(undefined);
  const question = useRef<number>(undefined);
  const finished = useRef(false);
  const unsaved = useRef(false);

  useEffect(() => {
    const storage = browserStorage();
    pruneDrafts(storage, Date.now());
    const paper = serverData.current;
    if (!paper) return;
    let gone = false;
    const draft = readDraft(storage, userId, paper.batchId, Date.now());
    const merged = draft && mergeDraft(paper, draft, mode);
    if (draft && !merged) clearDraft(storage, userId, paper.batchId);
    question.current = merged ? draft.question : undefined;
    void (merged ? withFreshPictures(merged.data) : Promise.resolve({ data: paper, gone: 0, unsigned: false })).then((result) => {
      if (gone) return;
      const at = merged?.step as ImportStep | undefined;
      // Fix flagged opens on the question in focus; Review is told apart, as a
      // focus there would count an already-fixed question as flagged again.
      setOpened({ ...result, data: { ...result.data, focus: at === "fix" ? question.current : undefined }, step: at, generation: 0 });
    });
    return () => {
      gone = true;
    };
  }, [mode, userId]);

  // After a partly finished approval the server's paper has moved on, and
  // "Start again" must not bring back what it has already taken.
  useEffect(() => {
    if (server && server.batchId === serverData.current?.batchId) serverData.current = server;
  }, [server]);

  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (unsaved.current) event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);

  const save = useCallback(() => {
    const data = latest.current;
    if (!data || !step.current || finished.current) return;
    const draft = makeDraft(data, { userId, mode, step: step.current, question: question.current }, Date.now());
    const ok = writeDraft(browserStorage(), draft);
    unsaved.current = !ok && data !== first.current;
    setStatus(ok ? "saved" : "failed");
  }, [mode, userId]);

  const onProgress = useCallback((at: ImportStep, data: PaperData) => {
    // A paper staged just now has no server copy yet: this is it.
    if (serverData.current?.batchId !== data.batchId) {
      serverData.current = data;
      first.current = undefined;
    }
    first.current ??= data;
    latest.current = data;
    step.current = at;
    if (at === "fix") question.current = data.focus;
    save();
  }, [save]);

  const onQuestion = useCallback((position: number) => {
    question.current = position;
    save();
  }, [save]);

  // The paper was approved: nothing left to keep.
  const finish = useCallback((batchId: string) => {
    finished.current = true;
    unsaved.current = false;
    clearDraft(browserStorage(), userId, batchId);
    setStatus(undefined);
  }, [userId]);

  const startAgain = useCallback(() => {
    const paper = serverData.current;
    const current = latest.current;
    if (!paper) return;
    clearDraft(browserStorage(), userId, paper.batchId);
    // The paper's pictures are part of the read, not of the admin's work.
    const figures = current?.figures ? { ...current.figures, dismissed: [] } : paper.figures;
    const data = { ...paper, figures, focus: undefined, imageUrls: { ...paper.imageUrls, ...current?.imageUrls } };
    first.current = undefined;
    latest.current = undefined;
    step.current = undefined;
    question.current = undefined;
    unsaved.current = false;
    setStatus(undefined);
    setOpened((now) => ({ data, gone: 0, unsigned: false, generation: (now?.generation ?? 0) + 1 }));
  }, [userId]);

  return { finish, onProgress, onQuestion, opened, question, startAgain, status };
}

export function PaperSavedNote({ gone, onStartAgain, status, unsigned }: {
  gone: number;
  onStartAgain: () => void;
  status: "failed" | "saved" | undefined;
  unsigned: boolean;
}) {
  const [asking, setAsking] = useState(false);
  if (!status) return null;
  return (
    <span className={styles.saved}>
      <span role="status">
        {status === "saved" ? "Saved in this browser" : <strong>Not saved in this browser: storage is full or blocked. Keep this page open.</strong>}
        {gone > 0 ? ` · ${gone === 1 ? "1 picture is" : `${gone} pictures are`} no longer stored. Add ${gone === 1 ? "it" : "them"} again.` : ""}
        {unsigned ? " · Some pictures could not be loaded. Reload to try again." : ""}
      </span>
      {asking ? (
        <span aria-label="Forget your saved work on this paper?" className={styles.asking} role="group">
          Forget your saved work on this paper?
          <button className={styles.link} onClick={() => { setAsking(false); onStartAgain(); }} type="button">Yes, start again</button>
          <button autoFocus className={styles.link} onClick={() => setAsking(false)} type="button">No</button>
        </span>
      ) : (
        <button className={styles.link} onClick={() => setAsking(true)} type="button">Start again</button>
      )}
    </span>
  );
}
