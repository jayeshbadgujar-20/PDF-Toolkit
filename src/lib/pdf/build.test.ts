import {
  degrees,
  EncryptedPDFError,
  PDFDocument,
} from "pdf-lib";
import { describe, expect, it, vi } from "vitest";
import type { PageRef, PageRotation } from "../../types/pdf";
import { buildPdf, buildPdfGroups } from "./build";

interface TestPage {
  width: number;
  height: number;
  rotation: PageRotation;
}

async function createPdf(pages: readonly TestPage[]): Promise<Uint8Array> {
  const document = await PDFDocument.create();
  for (const page of pages) {
    const addedPage = document.addPage([page.width, page.height]);
    addedPage.setRotation(degrees(page.rotation));
  }
  return document.save();
}

function pageRef(
  id: string,
  fileId: string,
  pageIndex: number,
  rotation: PageRotation,
): PageRef {
  return { id, fileId, pageIndex, rotation };
}

describe("buildPdf", () => {
  it("preserves requested order and adds rotations to existing rotations", async () => {
    const firstSource = await createPdf([
      { width: 100, height: 200, rotation: 0 },
      { width: 110, height: 210, rotation: 270 },
    ]);
    const secondSource = await createPdf([
      { width: 300, height: 400, rotation: 180 },
    ]);

    const result = await buildPdf(
      new Map([
        ["first", firstSource],
        ["second", secondSource],
      ]),
      [
        pageRef("page-a", "first", 1, 90),
        pageRef("page-b", "second", 0, 270),
        pageRef("page-c", "first", 0, 270),
      ],
    );
    const output = await PDFDocument.load(result);

    expect(output.getPageCount()).toBe(3);
    expect(output.getPages().map((page) => page.getSize())).toEqual([
      { width: 110, height: 210 },
      { width: 300, height: 400 },
      { width: 100, height: 200 },
    ]);
    expect(output.getPages().map((page) => page.getRotation().angle)).toEqual([
      0,
      90,
      270,
    ]);
  });

  it("rejects empty page lists and missing source files", async () => {
    await expect(buildPdf(new Map(), [])).rejects.toThrow(RangeError);
    await expect(buildPdfGroups(new Map(), [])).rejects.toThrow(RangeError);
    await expect(
      buildPdfGroups(new Map(), [[]]),
    ).rejects.toThrow(RangeError);
    await expect(
      buildPdf(new Map(), [pageRef("page-a", "missing", 0, 0)]),
    ).rejects.toThrow('Source PDF "missing" was not provided.');
  });

  it("builds multiple outputs while reusing source documents", async () => {
    const source = await createPdf([
      { width: 100, height: 200, rotation: 0 },
      { width: 300, height: 400, rotation: 90 },
    ]);
    const outputs = await buildPdfGroups(new Map([["source", source]]), [
      [pageRef("first", "source", 0, 0)],
      [pageRef("second", "source", 1, 270)],
    ]);

    const firstOutput = await PDFDocument.load(outputs[0] ?? new Uint8Array());
    const secondOutput = await PDFDocument.load(outputs[1] ?? new Uint8Array());
    expect(firstOutput.getPageCount()).toBe(1);
    expect(firstOutput.getPages()[0]?.getSize()).toEqual({
      width: 100,
      height: 200,
    });
    expect(secondOutput.getPages()[0]?.getRotation().angle).toBe(0);
  });

  it("rejects negative and out-of-range page indices", async () => {
    const source = await createPdf([
      { width: 100, height: 200, rotation: 0 },
    ]);
    const files = new Map([["source", source]]);

    await expect(
      buildPdf(files, [pageRef("page-a", "source", -1, 0)]),
    ).rejects.toThrow(RangeError);
    await expect(
      buildPdf(files, [pageRef("page-a", "source", 1, 0)]),
    ).rejects.toThrow(RangeError);
  });

  it("rejects invalid rotations and corrupt PDFs", async () => {
    const source = await createPdf([
      { width: 100, height: 200, rotation: 0 },
    ]);
    const invalidRotation = pageRef("page-a", "source", 0, 0);
    invalidRotation.rotation = 45 as PageRotation;

    await expect(
      buildPdf(new Map([["source", source]]), [invalidRotation]),
    ).rejects.toThrow(RangeError);
    await expect(
      buildPdf(new Map([["source", new Uint8Array([1, 2, 3])]]), [
        pageRef("page-a", "source", 0, 0),
      ]),
    ).rejects.toThrow(/Could not read source PDF/);
  });

  it("rejects encrypted PDFs with a clear error", async () => {
    const loadSpy = vi
      .spyOn(PDFDocument, "load")
      .mockRejectedValue(new EncryptedPDFError());

    try {
      await expect(
        buildPdf(new Map([["secret", new Uint8Array([1])]]), [
          pageRef("page-a", "secret", 0, 0),
        ]),
      ).rejects.toThrow(/is encrypted/i);
    } finally {
      loadSpy.mockRestore();
    }
  });
});
