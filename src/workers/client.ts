import type { PageRef, SourceFile } from "../types/pdf";
import type {
  BuildPdfFile,
  PdfWorkerRequest,
  PdfWorkerResponse,
} from "./protocol";

export interface PdfWorkerPort {
  onmessage: ((event: MessageEvent<unknown>) => void) | null;
  onerror: ((event: ErrorEvent) => void) | null;
  postMessage(message: PdfWorkerRequest, transfer: Transferable[]): void;
}

export interface PdfWorkerClient {
  buildPdf(
    files: ReadonlyMap<string, Uint8Array>,
    pages: readonly PageRef[],
  ): Promise<Uint8Array>;
  splitPdf(
    file: Pick<SourceFile, "id" | "name" | "bytes">,
    pageGroups: readonly (readonly number[])[],
  ): Promise<Uint8Array>;
}

interface PendingRequest {
  outputType: "pdf" | "zip";
  resolve: (bytes: Uint8Array) => void;
  reject: (error: Error) => void;
}

export function createPdfWorkerClient(worker: PdfWorkerPort): PdfWorkerClient {
  let nextRequestId = 1;
  let workerError: Error | null = null;
  const pendingRequests = new Map<number, PendingRequest>();

  function failWorker(error: Error) {
    workerError = error;
    for (const pending of pendingRequests.values()) {
      pending.reject(error);
    }
    pendingRequests.clear();
  }

  worker.onmessage = (event) => {
    if (!isPdfWorkerResponse(event.data)) {
      failWorker(new Error("The PDF worker returned an invalid response."));
      return;
    }

    const pending = pendingRequests.get(event.data.requestId);
    if (!pending) {
      return;
    }
    pendingRequests.delete(event.data.requestId);

    if (event.data.type === "error") {
      pending.reject(new Error(event.data.message));
    } else if (event.data.outputType !== pending.outputType) {
      pending.reject(new Error("The PDF worker returned the wrong output type."));
    } else {
      pending.resolve(new Uint8Array(event.data.bytes));
    }
  };

  worker.onerror = (event) => {
    failWorker(
      new Error(event.message || "The PDF worker stopped unexpectedly."),
    );
  };

  function sendRequest(
    request: PdfWorkerRequest,
    transfer: Transferable[],
    outputType: PendingRequest["outputType"],
  ): Promise<Uint8Array> {
    if (workerError) {
      return Promise.reject(workerError);
    }

    return new Promise<Uint8Array>((resolve, reject) => {
      pendingRequests.set(request.requestId, {
        outputType,
        resolve,
        reject,
      });
      try {
        worker.postMessage(request, transfer);
      } catch (error: unknown) {
        pendingRequests.delete(request.requestId);
        reject(
          error instanceof Error
            ? error
            : new Error("Could not send the PDF request to the worker."),
        );
      }
    });
  }

  function buildPdf(
    files: ReadonlyMap<string, Uint8Array>,
    pages: readonly PageRef[],
  ): Promise<Uint8Array> {
    const transfer: Transferable[] = [];
    const workerFiles: BuildPdfFile[] = [];

    for (const [fileId, bytes] of files) {
      const copy = copyToArrayBuffer(bytes);
      workerFiles.push({ fileId, bytes: copy });
      transfer.push(copy);
    }

    return sendRequest(
      {
        type: "build",
        requestId: nextRequestId++,
        files: workerFiles,
        pages: pages.map((page) => ({ ...page })),
      },
      transfer,
      "pdf",
    );
  }

  function splitPdf(
    file: Pick<SourceFile, "id" | "name" | "bytes">,
    pageGroups: readonly (readonly number[])[],
  ): Promise<Uint8Array> {
    const copy = copyToArrayBuffer(file.bytes);

    return sendRequest(
      {
        type: "split",
        requestId: nextRequestId++,
        fileId: file.id,
        fileName: file.name,
        bytes: copy,
        pageGroups: pageGroups.map((group) => [...group]),
      },
      [copy],
      "zip",
    );
  }

  return { buildPdf, splitPdf };
}

function copyToArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(copy).set(bytes);
  return copy;
}

function isPdfWorkerResponse(value: unknown): value is PdfWorkerResponse {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  if (!("type" in value) || !("requestId" in value)) {
    return false;
  }
  if (
    typeof value.requestId !== "number" ||
    !Number.isSafeInteger(value.requestId)
  ) {
    return false;
  }
  if (value.type === "success") {
    return (
      "outputType" in value &&
      (value.outputType === "pdf" || value.outputType === "zip") &&
      "bytes" in value &&
      value.bytes instanceof ArrayBuffer
    );
  }
  return (
    value.type === "error" &&
    "message" in value &&
    typeof value.message === "string"
  );
}

let defaultClient: PdfWorkerClient | null = null;

function getDefaultClient(): PdfWorkerClient {
  if (!defaultClient) {
    const worker = new Worker(
      new URL("./pdf.worker.ts", import.meta.url),
      { type: "module" },
    );
    defaultClient = createPdfWorkerClient(worker);
  }

  return defaultClient;
}

export function buildPdfInWorker(
  files: ReadonlyMap<string, Uint8Array>,
  pages: readonly PageRef[],
): Promise<Uint8Array> {
  return getDefaultClient().buildPdf(files, pages);
}

export function splitPdfInWorker(
  file: Pick<SourceFile, "id" | "name" | "bytes">,
  pageGroups: readonly (readonly number[])[],
): Promise<Uint8Array> {
  return getDefaultClient().splitPdf(file, pageGroups);
}
