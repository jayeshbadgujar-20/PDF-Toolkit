import { unzipSync } from "fflate";
import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { createEveryPageGroups, parsePageRangeGroups } from "./ranges";
import { splitPdfToZip } from "./split";

async function createSourcePdf(): Promise<Uint8Array> {
  const document = await PDFDocument.create();
  for (const width of [100, 200, 300, 400, 500]) {
    document.addPage([width, width + 100]);
  }
  return document.save();
}

describe("splitPdfToZip", () => {
  it("creates one PDF per requested range and preserves each range's pages", async () => {
    const source = await createSourcePdf();
    const archive = await splitPdfToZip(
      new Map([["source", source]]),
      "source",
      "report.pdf",
      parsePageRangeGroups("1-3, 5", 5),
    );
    const outputs = unzipSync(archive);

    expect(Object.keys(outputs).sort()).toEqual([
      "report-part-1.pdf",
      "report-part-2.pdf",
    ]);

    const firstPdf = await PDFDocument.load(outputs["report-part-1.pdf"] ?? []);
    const secondPdf = await PDFDocument.load(outputs["report-part-2.pdf"] ?? []);
    expect(firstPdf.getPageCount()).toBe(3);
    expect(firstPdf.getPages().map((page) => page.getSize().width)).toEqual([
      100, 200, 300,
    ]);
    expect(secondPdf.getPageCount()).toBe(1);
    expect(secondPdf.getPages()[0]?.getSize().width).toBe(500);
  });

  it("creates one one-page PDF for every page in every-page mode", async () => {
    const source = await createSourcePdf();
    const archive = await splitPdfToZip(
      new Map([["source", source]]),
      "source",
      "report.pdf",
      createEveryPageGroups(5),
    );
    const outputs = unzipSync(archive);

    expect(Object.keys(outputs)).toHaveLength(5);
    for (const outputBytes of Object.values(outputs)) {
      const output = await PDFDocument.load(outputBytes);
      expect(output.getPageCount()).toBe(1);
    }
  });

  it("sanitizes output names and uses a fallback for an empty base name", async () => {
    const source = await createSourcePdf();
    const archive = await splitPdfToZip(
      new Map([["source", source]]),
      "source",
      "..pdf",
      [[0]],
    );

    expect(Object.keys(unzipSync(archive))).toEqual(["split-part-1.pdf"]);
  });

  it("rejects empty groups, missing sources, and out-of-range pages", async () => {
    const source = await createSourcePdf();
    const files = new Map([["source", source]]);

    await expect(
      splitPdfToZip(files, "source", "report.pdf", []),
    ).rejects.toThrow(RangeError);
    await expect(
      splitPdfToZip(files, "source", "report.pdf", [[]]),
    ).rejects.toThrow(RangeError);
    await expect(
      splitPdfToZip(files, "missing", "report.pdf", [[0]]),
    ).rejects.toThrow(/was not provided/);
    await expect(
      splitPdfToZip(files, "source", "report.pdf", [[5]]),
    ).rejects.toThrow(RangeError);
  });
});
