import { buildPdf } from "../lib/pdf/build";
import { splitPdfToZip } from "../lib/pdf/split";
import type {
  PdfWorkerRequest,
  PdfWorkerResponse,
} from "./protocol";

self.addEventListener(
  "message",
  (event: MessageEvent<PdfWorkerRequest>) => {
    void handleRequest(event.data);
  },
);

async function handleRequest(request: PdfWorkerRequest): Promise<void> {
  try {
    let outputBytes: Uint8Array;
    if (request.type === "build") {
      const sourceFiles = new Map<string, Uint8Array>();
      for (const file of request.files) {
        sourceFiles.set(file.fileId, new Uint8Array(file.bytes));
      }
      outputBytes = await buildPdf(sourceFiles, request.pages);
    } else {
      outputBytes = await splitPdfToZip(
        new Map([[request.fileId, new Uint8Array(request.bytes)]]),
        request.fileId,
        request.fileName,
        request.pageGroups,
      );
    }
    const outputBuffer = new ArrayBuffer(outputBytes.byteLength);
    new Uint8Array(outputBuffer).set(outputBytes);
    const response: PdfWorkerResponse = {
      type: "success",
      requestId: request.requestId,
      outputType: request.type === "build" ? "pdf" : "zip",
      bytes: outputBuffer,
    };
    self.postMessage(response, [outputBuffer]);
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "PDF processing failed.";
    self.postMessage({
      type: "error",
      requestId: request.requestId,
      message,
    });
  }
}
