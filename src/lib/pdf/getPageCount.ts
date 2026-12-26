import { getDocument, GlobalWorkerOptions } from "pdfjs-dist";

GlobalWorkerOptions.workerSrc = new URL(
  "pdfjs-dist/build/pdf.worker.min.mjs",
  import.meta.url,
).toString();

export function createPdfLoadingTask(bytes: Uint8Array) {
  return getDocument({ data: bytes.slice() });
}

export async function getPdfPageCount(source: Blob | Uint8Array): Promise<number> {
  const bytes =
    source instanceof Blob
      ? new Uint8Array(await source.arrayBuffer())
      : source;
  const loadingTask = createPdfLoadingTask(bytes);

  try {
    const document = await loadingTask.promise;
    return document.numPages;
  } finally {
    await loadingTask.destroy();
  }
}
