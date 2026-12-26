import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import type { SourceFile } from "../../types/pdf";
import { buildPdf } from "./build";
import { createMergePageRefs } from "./merge";

function sourceFile(
  id: string,
  name: string,
  pageCount: number,
): SourceFile {
  return { id, name, bytes: new Uint8Array([1]), pageCount };
}

describe("createMergePageRefs", () => {
  it("creates page references in source-file and page order", () => {
    expect(
      createMergePageRefs([
        sourceFile("first", "first.pdf", 2),
        sourceFile("second", "second.pdf", 1),
      ]),
    ).toEqual([
      { id: "first:0", fileId: "first", pageIndex: 0, rotation: 0 },
      { id: "first:1", fileId: "first", pageIndex: 1, rotation: 0 },
      { id: "second:0", fileId: "second", pageIndex: 0, rotation: 0 },
    ]);
  });

  it("merges three source PDFs in the selected file order", async () => {
    const files: SourceFile[] = [];
    const fileDefinitions: Array<[string, string, number]> = [
      ["second", "second.pdf", 200],
      ["first", "first.pdf", 100],
      ["third", "third.pdf", 300],
    ];
    for (const [id, name, width] of fileDefinitions) {
      const document = await PDFDocument.create();
      document.addPage([width, width + 100]);
      files.push({
        id,
        name,
        bytes: await document.save(),
        pageCount: 1,
      });
    }

    const sources = new Map<string, Uint8Array>();
    for (const file of files) {
      sources.set(file.id, file.bytes);
    }

    const mergedBytes = await buildPdf(sources, createMergePageRefs(files));
    const mergedPdf = await PDFDocument.load(mergedBytes);

    expect(mergedPdf.getPageCount()).toBe(3);
    expect(mergedPdf.getPages().map((page) => page.getSize().width)).toEqual([
      200, 100, 300,
    ]);
  });

  it("requires at least two PDFs", () => {
    expect(() => createMergePageRefs([])).toThrow(RangeError);
    expect(() =>
      createMergePageRefs([sourceFile("only", "only.pdf", 1)]),
    ).toThrow(RangeError);
  });

  it("rejects invalid page counts and duplicate source IDs", () => {
    expect(() =>
      createMergePageRefs([
        sourceFile("first", "first.pdf", 1),
        sourceFile("second", "second.pdf", 0),
      ]),
    ).toThrow(RangeError);
    expect(() =>
      createMergePageRefs([
        sourceFile("same", "first.pdf", 1),
        sourceFile("same", "second.pdf", 1),
      ]),
    ).toThrow(/unique/);
  });
});
