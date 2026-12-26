import type { PageRef, SourceFile } from "../../types/pdf";

export function createMergePageRefs(
  files: readonly SourceFile[],
): PageRef[] {
  if (files.length < 2) {
    throw new RangeError("Add at least two PDFs to merge.");
  }

  const fileIds = new Set<string>();
  for (const file of files) {
    if (file.id.trim() === "" || fileIds.has(file.id)) {
      throw new Error("Each source PDF must have a unique, non-empty ID.");
    }
    if (!Number.isSafeInteger(file.pageCount) || file.pageCount < 1) {
      throw new RangeError(`Source PDF "${file.name}" has an invalid page count.`);
    }
    fileIds.add(file.id);
  }

  return files.flatMap((file) =>
    Array.from({ length: file.pageCount }, (_, pageIndex) => ({
      id: `${file.id}:${pageIndex}`,
      fileId: file.id,
      pageIndex,
      rotation: 0 as const,
    })),
  );
}
