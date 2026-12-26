import { describe, expect, it, vi } from "vitest";
import type { PageRef } from "../types/pdf";
import type { PdfWorkerRequest, PdfWorkerResponse } from "./protocol";
import {
  buildPdfInWorker,
  createPdfWorkerClient,
  type PdfWorkerPort,
} from "./client";

class FakeWorkerErrorEvent extends Event implements ErrorEvent {
  readonly colno = 0;
  readonly error = null;
  readonly filename = "";
  readonly lineno = 0;

  constructor(message: string) {
    super("error");
    this.message = message;
  }

  message: string;
}

class FakePdfWorker implements PdfWorkerPort {
  onmessage: PdfWorkerPort["onmessage"] = null;
  onerror: PdfWorkerPort["onerror"] = null;
  readonly requests: PdfWorkerRequest[] = [];
  readonly transfers: Transferable[][] = [];

  postMessage(message: PdfWorkerRequest, transfer: Transferable[]) {
    this.requests.push(message);
    this.transfers.push(transfer);
  }

  respond(response: PdfWorkerResponse) {
    this.onmessage?.(
      new MessageEvent<unknown>("message", { data: response }),
    );
  }

  fail(message: string) {
    this.onerror?.(new FakeWorkerErrorEvent(message));
  }
}

const pages: PageRef[] = [
  { id: "page-1", fileId: "file-1", pageIndex: 0, rotation: 0 },
];

describe("createPdfWorkerClient", () => {
  it("sends copied file buffers and resolves the matching response", async () => {
    const worker = new FakePdfWorker();
    const client = createPdfWorkerClient(worker);
    const sourceBytes = new Uint8Array([1, 2, 3]);
    const result = client.buildPdf(new Map([["file-1", sourceBytes]]), pages);

    sourceBytes[0] = 9;
    const request = worker.requests[0];
    if (!request || request.type !== "build") {
      throw new Error("The build request was not sent.");
    }
    expect(request.requestId).toBe(1);
    expect(request.files[0]?.bytes).toBeInstanceOf(ArrayBuffer);
    expect(new Uint8Array(request.files[0]?.bytes ?? new ArrayBuffer(0))).toEqual(
      new Uint8Array([1, 2, 3]),
    );
    expect(worker.transfers[0]).toEqual([request.files[0]?.bytes]);

    const output = new Uint8Array([7, 8]).buffer;
    worker.respond({
      type: "success",
      requestId: 1,
      outputType: "pdf",
      bytes: output,
    });

    await expect(result).resolves.toEqual(new Uint8Array([7, 8]));
  });

  it("sends split requests with copied bytes and resolves ZIP output", async () => {
    const worker = new FakePdfWorker();
    const client = createPdfWorkerClient(worker);
    const sourceBytes = new Uint8Array([1, 2, 3]);
    const result = client.splitPdf(
      { id: "source", name: "report.pdf", bytes: sourceBytes },
      [[0, 1], [3]],
    );
    sourceBytes[0] = 9;

    const request = worker.requests[0];
    if (!request || request.type !== "split") {
      throw new Error("The split request was not sent.");
    }
    expect(request.fileId).toBe("source");
    expect(request.fileName).toBe("report.pdf");
    expect(new Uint8Array(request.bytes)).toEqual(new Uint8Array([1, 2, 3]));
    expect(request.pageGroups).toEqual([[0, 1], [3]]);

    const output = new Uint8Array([7, 8]).buffer;
    worker.respond({
      type: "success",
      requestId: request.requestId,
      outputType: "zip",
      bytes: output,
    });
    await expect(result).resolves.toEqual(new Uint8Array([7, 8]));
  });

  it("rejects PDF errors and fails all pending requests on worker errors", async () => {
    const worker = new FakePdfWorker();
    const client = createPdfWorkerClient(worker);
    const files = new Map<string, Uint8Array>();
    const rejected = client.buildPdf(files, pages);
    worker.respond({
      type: "error",
      requestId: 1,
      message: "Encrypted PDFs are not supported.",
    });
    await expect(rejected).rejects.toThrow("Encrypted PDFs are not supported.");

    const firstPending = client.buildPdf(files, pages);
    const secondPending = client.buildPdf(files, pages);
    worker.fail("Worker crashed.");

    await expect(firstPending).rejects.toThrow("Worker crashed.");
    await expect(secondPending).rejects.toThrow("Worker crashed.");
    await expect(client.buildPdf(files, pages)).rejects.toThrow(
      "Worker crashed.",
    );
  });

  it("creates the browser worker lazily for the public build function", async () => {
    const createdWorkers: FakePdfWorker[] = [];
    const workerArguments: Array<{
      scriptUrl: string | URL;
      options: WorkerOptions | undefined;
    }> = [];
    vi.stubGlobal(
      "Worker",
      class extends FakePdfWorker {
        constructor(scriptUrl: string | URL, options?: WorkerOptions) {
          super();
          createdWorkers.push(this);
          workerArguments.push({ scriptUrl, options });
        }
      },
    );

    try {
      const result = buildPdfInWorker(new Map(), pages);
      const worker = createdWorkers[0];
      const argumentsUsed = workerArguments[0];
      if (!worker || !argumentsUsed) {
        throw new Error("The PDF worker was not created.");
      }
      expect(argumentsUsed.scriptUrl).toBeInstanceOf(URL);
      expect(argumentsUsed.options).toEqual({ type: "module" });
      worker.respond({
        type: "success",
        requestId: 1,
        outputType: "pdf",
        bytes: new ArrayBuffer(0),
      });
      await expect(result).resolves.toEqual(new Uint8Array());
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
