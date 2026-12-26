import {
  degrees,
  PDFDocument,
} from "pdf-lib";
import type { PageRef } from "../../types/pdf";

const VALID_ROTATIONS: ReadonlySet<number> = new Set([0, 90, 180, 270]);

export async function buildPdf(
  files: ReadonlyMap<string, Uint8Array>,
  pages: readonly PageRef[],
): Promise<Uint8Array> {
  const [output] = await buildPdfGroups(files, [pages]);
  if (!output) {
    throw new Error("The PDF output was not created.");
  }
  return output;
}

export async function buildPdfGroups(
  files: ReadonlyMap<string, Uint8Array>,
  pageGroups: readonly (readonly PageRef[])[],
): Promise<Uint8Array[]> {
  if (pageGroups.length === 0) {
    throw new RangeError("At least one page group is required to build PDFs.");
  }

  for (const pages of pageGroups) {
    if (pages.length === 0) {
      throw new RangeError("Each PDF output must contain at least one page.");
    }
    for (const page of pages) {
      if (!Number.isSafeInteger(page.pageIndex) || page.pageIndex < 0) {
        throw new RangeError("Page indices must be non-negative safe integers.");
      }
      if (!VALID_ROTATIONS.has(page.rotation)) {
        throw new RangeError("Page rotation must be 0, 90, 180, or 270 degrees.");
      }
      if (!files.has(page.fileId)) {
        throw new Error(`Source PDF "${page.fileId}" was not provided.`);
      }
    }
  }

  const sourceDocuments = new Map<string, PDFDocument>();
  const outputs: Uint8Array[] = [];

  for (const pages of pageGroups) {
    const output = await PDFDocument.create();
    for (const pageRef of pages) {
      let sourceDocument = sourceDocuments.get(pageRef.fileId);
      if (!sourceDocument) {
        const sourceBytes = files.get(pageRef.fileId);
        if (!sourceBytes) {
          throw new Error(`Source PDF "${pageRef.fileId}" was not provided.`);
        }
        sourceDocument = await loadSourcePdf(sourceBytes, pageRef.fileId);
        sourceDocuments.set(pageRef.fileId, sourceDocument);
      }

      if (pageRef.pageIndex >= sourceDocument.getPageCount()) {
        throw new RangeError(
          `Page index ${pageRef.pageIndex} is outside source PDF "${pageRef.fileId}".`,
        );
      }

      const [page] = await output.copyPages(sourceDocument, [
        pageRef.pageIndex,
      ]);
      if (!page) {
        throw new Error(
          `Could not copy page ${pageRef.pageIndex} from the source PDF.`,
        );
      }

      const rotation =
        ((page.getRotation().angle + pageRef.rotation) % 360 + 360) % 360;
      page.setRotation(degrees(rotation));
      output.addPage(page);
    }
    outputs.push(await output.save());
  }

  return outputs;
}

async function loadSourcePdf(
  bytes: Uint8Array,
  fileId: string,
): Promise<PDFDocument> {
  try {
    return await PDFDocument.load(bytes.slice(), { ignoreEncryption: false });
  } catch (error: unknown) {
    if (error instanceof Error) {
      throw new Error(`Could not read source PDF "${fileId}": ${error.message}`, {
        cause: error,
      });
    }
    throw new Error(`Could not read source PDF "${fileId}".`, { cause: error });
  }
}
