import type { PageRef } from "../types/pdf";

export interface BuildPdfFile {
  fileId: string;
  bytes: ArrayBuffer;
}

export interface BuildPdfRequest {
  type: "build";
  requestId: number;
  files: BuildPdfFile[];
  pages: PageRef[];
}

export interface SplitPdfRequest {
  type: "split";
  requestId: number;
  fileId: string;
  fileName: string;
  bytes: ArrayBuffer;
  pageGroups: number[][];
}

export type PdfWorkerRequest = BuildPdfRequest | SplitPdfRequest;

export type PdfWorkerResponse =
  | {
      type: "success";
      requestId: number;
      outputType: "pdf" | "zip";
      bytes: ArrayBuffer;
    }
  | { type: "error"; requestId: number; message: string };
