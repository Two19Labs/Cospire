"use client";

import type { PDFDocumentProxy } from "pdfjs-dist";
import { useCallback, useEffect, useRef, useState } from "react";

import { Icon } from "@/features/auth/components/icon";
import { Button } from "@/shared/ui";

import { refreshDocumentLinkAction } from "../actions/refresh-document-link";
import { createPartReader, pagesToDraw, readFileFacts } from "../viewer-logic";
import styles from "./document-viewer.module.css";

const zoomSteps = [0.5, 0.75, 1, 1.25, 1.5, 2, 2.5, 3];
// Sharpness is capped so a phone with a 3x screen, zoomed in, does not ask for a
// canvas its browser refuses.
const maxPixelRatio = 2;
const maxCanvasPixels = 8_000_000;

interface DocumentViewerProps {
  fileUrl: string;
  // An id on the viewer root, so a control outside this component (the page
  // header's Full screen) can put the same element into full screen.
  rootId?: string;
  // The viewer's own Full screen button. Off when the page header carries it.
  showToolbar?: boolean;
  watermark: string;
}

// Draws the watermark over a page that has already been rendered.
//
// One small mark, bottom left, drawn once per page (D10) -- not the rotated
// tiling this used to be. The earlier tiling argued that cropping one
// instance out of a screenshot leaves several others, which is still true: a
// single corner mark is weaker deterrence, and a crop tight enough to miss
// the bottom-left corner escapes attribution entirely. The Client asked for
// the lighter mark anyway because the tiling made the document harder to
// read, and the owner has a standing action to tell them plainly what this
// does and does not stop (see CONTEXT.md). The identity text is unchanged --
// composed server-side in `composeWatermark`, never from anything the client
// sends -- and the alpha is higher than the old tiling used, because one mark
// now carries the whole burden of being legible that many tiles used to
// share.
function drawWatermark(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  text: string,
  // Canvas pixels per pixel on screen, so the size is chosen as it will be read.
  ratio: number,
): void {
  let fontSize = Math.max(11, width / ratio / 70) * ratio;
  const padding = Math.round(fontSize * 1.1);

  context.save();
  context.globalAlpha = 0.4;
  context.fillStyle = "#0f172a";
  context.font = `${fontSize}px ui-sans-serif, system-ui, sans-serif`;
  context.textAlign = "left";
  context.textBaseline = "bottom";
  // On a narrow page the words shrink to fit; none are ever cut off.
  const room = width - padding * 2;
  const needed = context.measureText(text).width;
  if (needed > room) {
    fontSize = Math.max(8 * ratio, (fontSize * room) / needed);
    context.font = `${fontSize}px ui-sans-serif, system-ui, sans-serif`;
  }
  context.fillText(text, padding, height - padding, room);
  context.restore();
}

// PDF.js onto a canvas, per technical brief §8.
//
// The page becomes a drawing rather than a file, so there is no built-in
// download or print control and a right-click saves an image of one page at
// best. That is friction plus traceability, not prevention: if a browser can
// render a PDF then the bytes were delivered, and a determined reader can
// photograph the screen. The watermark is what makes that traceable, and it is
// the honest defence. Clause 15.3 records that the Client accepts the same
// trade for video.
//
// No context-menu blocking. It stops nobody, breaks accessibility tooling, and
// trades real usability for the appearance of security.
export function DocumentViewer({ fileUrl, rootId, showToolbar = true, watermark }: DocumentViewerProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const viewerRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<"error" | "loading" | "ready">("loading");
  const [message, setMessage] = useState("Loading the document...");
  const [isFullscreen, setIsFullscreen] = useState(false);
  // Most of the gate, not all of it. `document.fullscreenEnabled` is false on
  // iOS Safari, which has no Fullscreen API at all -- the button is hidden
  // there rather than shown and left to fail silently on tap.
  const [fullscreenSupported, setFullscreenSupported] = useState(false);
  const [pageCount, setPageCount] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [zoom, setZoom] = useState(1);
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;
  const relayoutRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    setFullscreenSupported(
      typeof document !== "undefined" && document.fullscreenEnabled === true,
    );
  }, []);

  useEffect(() => {
    function handleFullscreenChange(): void {
      setIsFullscreen(document.fullscreenElement === viewerRef.current);
    }

    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () => {
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
    };
  }, []);

  const toggleFullscreen = useCallback(() => {
    const element = viewerRef.current;
    if (!element) return;

    if (document.fullscreenElement === element) {
      void document.exitFullscreen();
    } else {
      // The whole viewer goes fullscreen, not just the canvas host, so the
      // exit control and any loading/error message stay visible too. The
      // watermark needs no separate handling here: it is already painted
      // into the canvas pixels, so it is on screen in fullscreen exactly
      // because the canvas is.
      void element.requestFullscreen().catch(() => {});
    }
  }, []);

  // A page re-render (after granting access, say) brings a new signature for the
  // same file. Only a different file starts the viewer again.
  const fileKey = fileUrl.split("?")[0];
  const latest = useRef({ fileUrl, watermark });
  latest.current = { fileUrl, watermark };

  useEffect(() => {
    relayoutRef.current?.();
  }, [zoom]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let cancelled = false;
    let drawing = false;
    // Held so the cleanup below can terminate it. PDF.js runs the parse on a
    // Web Worker, and neither the worker nor the document's buffers are
    // released when the component unmounts -- they are owned by the loading
    // task, not by React. Without this, every navigation between documents
    // leaves another worker alive holding a whole PDF in memory. Found with
    // five of them running in devtools.
    let loadingTask: { destroy: () => Promise<void> } | null = null;
    let pdf: PDFDocumentProxy | null = null;
    let boxes: HTMLDivElement[] = [];
    // Width over height for each page, taken from page 1 until a page is read.
    let shapes: number[] = [];
    let sizedFor = 0;

    setStatus("loading");
    setMessage("Loading the document...");
    setPageCount(0);
    setCurrentPage(1);
    host.replaceChildren();

    function fail(cause: unknown): void {
      if (cancelled) return;
      cancelled = true;
      // Nothing half-loaded stays on screen, least of all after access is taken away.
      boxes.forEach(drop);
      host?.replaceChildren();
      setPageCount(0);
      setStatus("error");
      // PDF.js names its own errors; "Invalid PDF structure." means nothing to a student.
      const damaged = cause instanceof Error && (cause.name === "InvalidPDFException" || cause.name === "FormatError");
      setMessage(
        damaged
          ? "This file is damaged and can't be opened. Tell your admin so they can upload it again."
          : cause instanceof Error
            ? cause.message
            : "The document could not be displayed.",
      );
      void loadingTask?.destroy().catch(() => {});
    }

    function drop(box: HTMLDivElement): void {
      const canvas = box.firstElementChild;
      if (canvas instanceof HTMLCanvasElement) {
        // Zeroing the size is what gives the memory back on iOS.
        canvas.width = 0;
        canvas.height = 0;
      }
      box.replaceChildren();
      delete box.dataset.drawn;
    }

    function sizeBox(index: number): void {
      const box = boxes[index];
      const style = getComputedStyle(host!);
      const room = host!.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      if (room <= 0) return;
      box.style.width = `${Math.floor(room * zoomRef.current)}px`;
      box.style.aspectRatio = String(shapes[index]);
    }

    function sizeAll(): void {
      sizedFor = host!.clientWidth;
      boxes.forEach((_, index) => sizeBox(index));
    }

    async function drawPage(index: number): Promise<void> {
      const page = await pdf!.getPage(index + 1);
      if (cancelled) return;
      const box = boxes[index];
      const natural = page.getViewport({ scale: 1 });
      shapes[index] = natural.width / natural.height;
      sizeBox(index);

      const width = box.clientWidth;
      // Not on screen. The resize that shows it draws it.
      if (width === 0) {
        box.dataset.drawn = `${box.style.width}@${window.devicePixelRatio}`;
        return;
      }
      const ratio = Math.min(
        window.devicePixelRatio || 1,
        maxPixelRatio,
        Math.sqrt(maxCanvasPixels / (width * (width / shapes[index]))),
      );
      const key = `${box.style.width}@${window.devicePixelRatio}`;
      const viewport = page.getViewport({ scale: (width * ratio) / natural.width });

      const canvas = document.createElement("canvas");
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      const context = canvas.getContext("2d");
      if (!context) throw new Error("This browser cannot render a canvas.");

      // pdfjs-dist 6 requires the canvas itself, not only its 2D context.
      await page.render({ canvas, canvasContext: context, viewport }).promise;
      page.cleanup();
      if (cancelled) return;

      // After the page, never before: drawing first would put the document's
      // own content on top of the watermark and hide it. And only then is the
      // canvas put on screen, so no page is ever seen without its mark.
      drawWatermark(context, canvas.width, canvas.height, latest.current.watermark, ratio);
      drop(box);
      box.append(canvas);
      box.dataset.drawn = key;
      setStatus("ready");
    }

    function view() {
      return pagesToDraw(
        boxes.map((box) => ({ height: box.offsetHeight, top: box.offsetTop })),
        host!.scrollTop,
        host!.clientHeight,
      );
    }

    // One page at a time, always the nearest one that is missing or out of date.
    async function pump(): Promise<void> {
      if (drawing || cancelled || boxes.length === 0) return;
      drawing = true;
      try {
        while (!cancelled) {
          const { draw, keep } = view();
          boxes.forEach((box, index) => {
            if (!keep.has(index) && box.dataset.drawn) drop(box);
          });
          const next = draw.find(
            (index) => boxes[index].dataset.drawn !== `${boxes[index].style.width}@${window.devicePixelRatio}`,
          );
          if (next === undefined) break;
          await drawPage(next);
        }
      } finally {
        drawing = false;
      }
    }

    function onScroll(): void {
      const line = host!.scrollTop + host!.clientHeight / 3;
      const index = boxes.findIndex((box) => box.offsetTop + box.offsetHeight > line);
      if (index >= 0) setCurrentPage(index + 1);
      pump().catch(fail);
    }

    // After zoom, full screen, rotation or a window resize: same place, new size.
    function relayout(): void {
      if (boxes.length === 0 || cancelled) return;
      const place = host!.scrollTop / Math.max(1, host!.scrollHeight);
      sizeAll();
      host!.scrollTop = place * host!.scrollHeight;
      onScroll();
    }

    async function open(host: HTMLDivElement): Promise<void> {
      // Imported inside the effect rather than at module scope. A Client
      // Component is still rendered on the server for the initial HTML, and
      // pdfjs-dist reaches for browser globals as it initialises; a top-level
      // import would run that on the server and fail the build.
      const pdfjs = await import("pdfjs-dist");
      if (cancelled) return;

      pdfjs.GlobalWorkerOptions.workerSrc = new URL(
        "pdfjs-dist/build/pdf.worker.min.mjs",
        import.meta.url,
      ).toString();

      // Fetched in parts, as pages are needed. Our own reader rather than
      // PDF.js's: storage hides `Content-Range` from the browser, and the link
      // runs out after ten minutes.
      const { id, size, url } = readFileFacts(latest.current.fileUrl);
      const read = createPartReader(url, async () => {
        const next = await refreshDocumentLinkAction(id);
        return next === null ? null : readFileFacts(next).url;
      });
      const range = new pdfjs.PDFDataRangeTransport(size, null);
      range.requestDataRange = (begin: number, end: number) => {
        read(begin, end).then((chunk) => {
          if (!cancelled) range.onDataRange(begin, chunk);
        }, fail);
      };

      const task = pdfjs.getDocument({
        disableAutoFetch: true,
        disableStream: true,
        range,
        // Small, because PDF.js walks the page list to the end as it opens: each
        // page it passes costs one part of this size.
        rangeChunkSize: 65_536,
      });
      loadingTask = task;
      pdf = await task.promise;
      const first = await pdf.getPage(1);
      if (cancelled) return;

      const { height, width } = first.getViewport({ scale: 1 });
      shapes = Array.from({ length: pdf.numPages }, () => width / height);
      boxes = shapes.map((_, index) => {
        const box = document.createElement("div");
        box.className = styles.page;
        box.setAttribute("aria-label", `Page ${index + 1}`);
        box.setAttribute("role", "img");
        return box;
      });
      host.replaceChildren(...boxes);
      sizeAll();
      setPageCount(pdf.numPages);
      await pump();
    }

    // Against the width the pages were sized for, not the last one seen: a
    // screen still settling as it opens can change twice between two notices.
    const observer = new ResizeObserver(() => {
      if (host.clientWidth !== sizedFor) relayout();
    });
    observer.observe(host);
    // Height alone changes what is in view; pixel ratio alone changes sharpness.
    window.addEventListener("resize", onScroll);
    host.addEventListener("scroll", onScroll, { passive: true });
    relayoutRef.current = relayout;

    open(host).catch(fail);

    return () => {
      cancelled = true;
      relayoutRef.current = null;
      observer.disconnect();
      window.removeEventListener("resize", onScroll);
      host.removeEventListener("scroll", onScroll);
      boxes.forEach(drop);
      // Terminates the worker and frees the document's buffers. It rejects if
      // the task was already destroyed or never finished starting, which is not
      // worth surfacing to a reader who has already navigated away.
      void loadingTask?.destroy().catch(() => {});
    };
  }, [fileKey]);

  function stepZoom(direction: -1 | 1): void {
    setZoom((current) => {
      const next = zoomSteps[zoomSteps.indexOf(current) + direction];
      return next ?? current;
    });
  }

  function onKeyDown(event: React.KeyboardEvent): void {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === "+" || event.key === "=") stepZoom(1);
    else if (event.key === "-") stepZoom(-1);
    else if (event.key === "0") setZoom(1);
    else return;
    event.preventDefault();
  }

  return (
    <div className="document-viewer" id={rootId} ref={viewerRef}>
      <div className={styles.toolbar} onKeyDown={onKeyDown}>
        <span aria-live="polite" className="muted">
          {pageCount > 0 ? `Page ${currentPage} of ${pageCount}` : ""}
        </span>
        <div className={styles.controls}>
          <Button aria-label="Zoom out" className="button--compact" disabled={zoom === zoomSteps[0]} onClick={() => stepZoom(-1)} variant="secondary">
            −
          </Button>
          <Button aria-label="Zoom in" className="button--compact" disabled={zoom === zoomSteps.at(-1)} onClick={() => stepZoom(1)} variant="secondary">
            +
          </Button>
          <Button className="button--compact" onClick={() => setZoom(1)} variant="secondary">
            Fit width
          </Button>
          {/* The page header has its own button, but full screen hides the header. */}
          {(showToolbar || isFullscreen) && fullscreenSupported ? (
            <Button className="button--compact" onClick={toggleFullscreen} variant="secondary">
              <Icon name="expand" />
              {isFullscreen ? "Exit full screen" : "Full screen"}
            </Button>
          ) : null}
        </div>
      </div>
      {status === "ready" ? null : (
        <p
          aria-live="polite"
          className={status === "error" ? "form-error" : "muted"}
          role={status === "error" ? "alert" : undefined}
        >
          {message}
        </p>
      )}
      {/* Focusable so the arrow keys scroll it and +, - and 0 zoom it. */}
      <div
        aria-label="Document pages"
        className={`document-pages ${styles.pages}`}
        onKeyDown={onKeyDown}
        ref={hostRef}
        role="region"
        tabIndex={0}
      />
    </div>
  );
}

// The page header's Full screen control for a viewer rendered elsewhere on the
// page (v9's "Full screen" button beside the item title). It targets the viewer
// root by id and keeps its label in step with the browser's full-screen state.
export function DocumentFullscreenButton({
  className,
  targetId,
}: {
  className?: string;
  targetId: string;
}) {
  const [supported, setSupported] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    setSupported(typeof document !== "undefined" && document.fullscreenEnabled === true);
    const update = () => {
      setIsFullscreen(document.fullscreenElement?.id === targetId);
    };
    document.addEventListener("fullscreenchange", update);
    return () => document.removeEventListener("fullscreenchange", update);
  }, [targetId]);

  if (!supported) return null;

  return (
    <Button
      className={className}
      onClick={() => {
        const element = document.getElementById(targetId);
        if (!element) return;
        if (document.fullscreenElement === element) {
          void document.exitFullscreen();
        } else {
          void element.requestFullscreen().catch(() => {});
        }
      }}
      variant="secondary"
    >
      <Icon name="expand" />
      {isFullscreen ? "Exit full screen" : "Full screen"}
    </Button>
  );
}
