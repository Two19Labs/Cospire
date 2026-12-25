"use client";

import { useEffect, useMemo, useState } from "react";

import { Button } from "@/shared/ui";

import type { OriginalDocument } from "../original-document";
import { keepOriginal, originalFor } from "../original-store";
import { locateItems, paperLines } from "../paper-check";
import type { PaperData, PaperItem } from "../paper-import";
import { locatePaper, type LocatedPaper, type Span, withPictureAbove } from "../paper-locate";
import { regionsOf, type Region } from "../printed-lines";
import styles from "./original-view.module.css";

// This question and its solution as the paper prints them, and nothing else of
// the paper. Cut from the PDF when this browser has it, else from the text kept
// with the import. Where the question is not found, whole pages instead.

type Opened = { batchId: string; document: OriginalDocument | null; failed?: boolean };

function useOriginal(batchId: string, turn: number): Opened | null {
  const [opened, setOpened] = useState<Opened | null>(null);
  useEffect(() => {
    let live = true;
    originalFor(batchId).then(
      (document) => live && setOpened({ batchId, document }),
      () => live && setOpened({ batchId, document: null, failed: true }),
    );
    return () => {
      live = false;
    };
  }, [batchId, turn]);
  return opened?.batchId === batchId ? opened : null;
}

function Piece({ alt, document, region }: { alt: string; document: OriginalDocument; region: Region }) {
  const [url, setUrl] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    let live = true;
    document.crop(region).then(
      (next) => live && setUrl(next),
      () => live && setUrl(null),
    );
    return () => {
      live = false;
    };
  }, [document, region]);
  if (url === undefined) return <p aria-busy="true" className={styles.waiting}>Opening the page…</p>;
  // eslint-disable-next-line @next/next/no-img-element -- a blob made in this browser
  return url ? <img alt={alt} className={styles.piece} src={url} /> : null;
}

function Pieces({ alt, document, spans }: { alt: string; document: OriginalDocument; spans: Span[] }) {
  const regions = useMemo(() => spans.flatMap((span) => regionsOf(document.lines, span)), [document, spans]);
  return regions.map((region) => <Piece alt={alt} document={document} key={`${region.page}:${region.top}:${region.bottom}`} region={region} />);
}

function TextPieces({ data, lines, spans }: { data: PaperData; lines: string[]; spans: Span[] }) {
  return spans.map((span) => (
    <div className={styles.text} key={span.from}>
      {lines.slice(span.from, span.to).map((line, index) => {
        const n = /^\[\[figure:(\d+)\]\]$/.exec(line)?.[1];
        const url = n ? data.imageUrls[data.figures?.paths[Number(n)] ?? ""] : undefined;
        // eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL, not optimisable
        if (url) return <img alt={`Figure ${n}`} className={styles.piece} key={index} src={url} />;
        return <p key={index}>{n ? `(Figure ${n})` : line}</p>;
      })}
    </div>
  ));
}

function PagePicker({ document, start }: { document: OriginalDocument; start: number }) {
  const [page, setPage] = useState(start);
  const region = useMemo(() => ({ bottom: null, page, top: null }), [page]);
  return (
    <>
      <div className={styles.bar}>
        <Button disabled={page <= 1} onClick={() => setPage(page - 1)} variant="ghost">Previous page</Button>
        <span>Page {page} of {document.pages}</span>
        <Button disabled={page >= document.pages} onClick={() => setPage(page + 1)} variant="ghost">Next page</Button>
      </div>
      <Piece alt={`Page ${page} of the paper`} document={document} region={region} />
    </>
  );
}

// The page of the nearest question before this one that was found.
function nearestPage(document: OriginalDocument, located: LocatedPaper, item: PaperItem): number {
  let page = 1;
  for (const [position, spot] of located.spots) {
    if (position <= item.position && spot.question) page = document.lines[spot.question.from]?.page ?? page;
  }
  return page;
}

function ChooseFile({ data, onOpened }: { data: PaperData; onOpened: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function open(file: File) {
    setBusy(true);
    setError(null);
    try {
      const { openOriginal } = await import("../original-document");
      const document = await openOriginal(file);
      const { spots } = locatePaper(document.lines.map((line) => line.text), locateItems(data.items));
      const found = [...spots.values()].filter((spot) => spot.questionByWording).length;
      document.close();
      if (found * 2 < spots.size) {
        setError("That does not look like the paper this import came from.");
        return;
      }
      await keepOriginal(data.batchId, file);
      onOpened();
    } catch {
      setError("That file could not be opened as a PDF.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className={styles.choose}>
      <label className="button button--secondary button--compact">
        {busy ? "Opening…" : "Choose the PDF"}
        <input
          accept=".pdf,application/pdf"
          className="visually-hidden"
          disabled={busy}
          onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = "";
            if (file) void open(file);
          }}
          type="file"
        />
      </label>
      <span className="muted">to see it as printed. It stays on this computer.</span>
      {error ? <p className="field__error" role="alert">{error}</p> : null}
    </div>
  );
}

export function OriginalView({ data, item }: { data: PaperData; item: PaperItem }) {
  const [turn, setTurn] = useState(0);
  const [whole, setWhole] = useState<number | null>(null);
  const opened = useOriginal(data.batchId, turn);
  const document = opened?.document ?? null;
  const lines = useMemo(
    () => (document ? document.lines.map((line) => line.text) : paperLines(data.sourceText ?? "")),
    [data.sourceText, document],
  );
  const located = useMemo(() => locatePaper(lines, locateItems(data.items)), [data.items, lines]);

  const spot = located.spots.get(item.position);
  const parent = item.parsed?.parentPosition;
  const passage = parent == null ? null : located.spots.get(parent)?.question ?? null;
  const set = item.parsed?.type === "di_stimulus";
  const parts = useMemo(
    () => [
      { label: "Shared by the set", spans: passage ? [withPictureAbove(lines, passage)] : [] },
      { label: set ? "Shared by the set" : "Question", spans: spot?.question ? [set ? withPictureAbove(lines, spot.question) : spot.question] : [] },
      { label: "Solution", spans: spot?.solution ?? [] },
    ],
    [lines, passage, set, spot],
  );
  const showPages = document !== null && (whole === item.position || !spot?.question);

  return (
    <aside aria-label="Original paper" className={styles.original}>
      <div className={styles.bar}>
        <p className={styles.label}>Original paper</p>
        {document && spot?.question ? (
          <Button onClick={() => setWhole(showPages ? null : item.position)} variant="ghost">
            {showPages ? "Only this question" : "Whole page"}
          </Button>
        ) : null}
      </div>
      {!opened ? <p aria-busy="true" className={styles.waiting}>Opening the paper…</p> : null}
      {opened && !document ? <ChooseFile data={data} onOpened={() => setTurn(turn + 1)} /> : null}
      {opened && lines.length > 0 && !spot?.question ? (
        <p className={styles.missing}>This question was not found in the paper{document ? ", so here are its pages." : "."}</p>
      ) : null}
      {document && showPages ? (
        <PagePicker document={document} key={item.position} start={nearestPage(document, located, item)} />
      ) : opened ? (
        parts.map(({ label, spans }) => {
          if (spans.length === 0) {
            return label === "Solution" && !set && spot?.question ? <p className="muted" key={label}>No solution was found for it in the paper.</p> : null;
          }
          return (
            <section key={label}>
              <p className={styles.part}>{label}</p>
              {document ? <Pieces alt={`${label}, as printed`} document={document} spans={spans} /> : <TextPieces data={data} lines={lines} spans={spans} />}
            </section>
          );
        })
      ) : null}
    </aside>
  );
}
