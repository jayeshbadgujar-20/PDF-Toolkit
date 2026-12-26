import { beforeEach, describe, expect, it, vi } from "vitest";

const pdfjs = vi.hoisted(() => ({
  destroy: vi.fn<() => Promise<void>>(),
  getDocument: vi.fn(),
}));

vi.mock("pdfjs-dist", () => ({
  getDocument: pdfjs.getDocument,
  GlobalWorkerOptions: { workerSrc: "" },
}));

import { createPdfLoadingTask, getPdfPageCount } from "./getPageCount";

describe("getPdfPageCount", () => {
  beforeEach(() => {
    pdfjs.destroy.mockReset().mockResolvedValue(undefined);
    pdfjs.getDocument.mockReset();
  });

  it("creates PDF loading tasks from a copy of the source bytes", () => {
    const sourceBytes = new Uint8Array([1, 2, 3]);
    const loadingTask = {
      promise: Promise.resolve({ numPages: 1 }),
      destroy: pdfjs.destroy,
    };
    pdfjs.getDocument.mockReturnValue(loadingTask);

    expect(createPdfLoadingTask(sourceBytes)).toBe(loadingTask);
    expect(pdfjs.getDocument).toHaveBeenCalledWith({
      data: new Uint8Array([1, 2, 3]),
    });
    expect(sourceBytes).toEqual(new Uint8Array([1, 2, 3]));
  });

  it("returns the page count and releases the PDF loading task", async () => {
    pdfjs.getDocument.mockReturnValue({
      promise: Promise.resolve({ numPages: 3 }),
      destroy: pdfjs.destroy,
    });

    await expect(getPdfPageCount(new Blob(["pdf bytes"]))).resolves.toBe(3);
    expect(pdfjs.getDocument).toHaveBeenCalledWith({
      data: new Uint8Array([112, 100, 102, 32, 98, 121, 116, 101, 115]),
    });
    expect(pdfjs.destroy).toHaveBeenCalledOnce();
  });

  it("parses a byte buffer without allowing PDF.js to mutate the source bytes", async () => {
    pdfjs.getDocument.mockReturnValue({
      promise: Promise.resolve({ numPages: 2 }),
      destroy: pdfjs.destroy,
    });
    const sourceBytes = new Uint8Array([1, 2, 3]);

    await expect(getPdfPageCount(sourceBytes)).resolves.toBe(2);
    expect(pdfjs.getDocument).toHaveBeenCalledWith({
      data: new Uint8Array([1, 2, 3]),
    });
    expect(sourceBytes).toEqual(new Uint8Array([1, 2, 3]));
  });

  it("rethrows a PDF parsing failure and still releases the loading task", async () => {
    const parseError = new Error("Invalid PDF");
    pdfjs.getDocument.mockReturnValue({
      promise: Promise.reject(parseError),
      destroy: pdfjs.destroy,
    });

    await expect(getPdfPageCount(new Blob(["invalid"]))).rejects.toBe(parseError);
    expect(pdfjs.destroy).toHaveBeenCalledOnce();
  });
});
