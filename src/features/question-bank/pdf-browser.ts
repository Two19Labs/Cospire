// PDF.js, loaded only when a PDF is chosen and only in the browser: it reaches
// for browser globals as it initialises, as the document viewer notes.
export async function loadPdfJs() {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
  return pdfjs;
}
