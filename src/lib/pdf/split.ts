import { zipSync, type Zippable } from "fflate";
import type { PageRef } from "../../types/pdf";
import { buildPdfGroups } from "./build";

export async function splitPdfToZip(
  files: ReadonlyMap<string, Uint8Array>,
  fileId: string,
  fileName: string,
  pageGroups: readonly (readonly number[])[],
): Promise<Uint8Array> {
  if (pageGroups.length === 0) {
    throw new RangeError("Select at least one page range to split.");
  }

  const groupedPageRefs: PageRef[][] = pageGroups.map(
    (pageIndices, groupIndex) => {
      if (pageIndices.length === 0) {
        throw new RangeError("Each split output must contain at least one page.");
      }

      return pageIndices.map((pageIndex) => ({
        id: `${fileId}:${groupIndex}:${pageIndex}`,
        fileId,
        pageIndex,
        rotation: 0,
      }));
    },
  );
  const pdfOutputs = await buildPdfGroups(files, groupedPageRefs);
  const zipContents: Zippable = {};

  pdfOutputs.forEach((bytes, index) => {
    zipContents[splitOutputName(fileName, index)] = bytes;
  });

  return zipSync(zipContents);
}

function splitOutputName(fileName: string, index: number): string {
  const baseName = Array.from(fileName.trim().replace(/\.pdf$/i, ""))
    .map((character) =>
      /[<>:"/\\|?*]/.test(character) || character.charCodeAt(0) < 32
        ? "_"
        : character,
    )
    .join("")
    .replace(/[. ]+$/g, "");

  return `${baseName || "split"}-part-${index + 1}.pdf`;
}
