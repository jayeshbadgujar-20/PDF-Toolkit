import type { PageRef, PageRotation } from "../../types/pdf";

const NEXT_ROTATION: Record<PageRotation, PageRotation> = {
  0: 90,
  90: 180,
  180: 270,
  270: 0,
};

export function createPageRefs(fileId: string, pageCount: number): PageRef[] {
  if (fileId.trim() === "") {
    throw new Error("A source file ID is required.");
  }
  if (!Number.isSafeInteger(pageCount) || pageCount < 1) {
    throw new RangeError("Page count must be a positive safe integer.");
  }

  return Array.from({ length: pageCount }, (_, pageIndex) => ({
    id: `${fileId}:${pageIndex}`,
    fileId,
    pageIndex,
    rotation: 0,
  }));
}

export function movePage(
  pages: PageRef[],
  activeId: string,
  overId: string,
): PageRef[] {
  const fromIndex = pages.findIndex((page) => page.id === activeId);
  const toIndex = pages.findIndex((page) => page.id === overId);
  if (fromIndex < 0 || toIndex < 0 || fromIndex === toIndex) {
    return pages;
  }

  const reordered = [...pages];
  const [page] = reordered.splice(fromIndex, 1);
  if (!page) {
    return pages;
  }
  reordered.splice(toIndex, 0, page);
  return reordered;
}

export function movePageBy(
  pages: PageRef[],
  pageId: string,
  offset: -1 | 1,
): PageRef[] {
  const fromIndex = pages.findIndex((page) => page.id === pageId);
  const toIndex = fromIndex + offset;
  if (fromIndex < 0 || toIndex < 0 || toIndex >= pages.length) {
    return pages;
  }

  return movePage(pages, pageId, pages[toIndex]?.id ?? "");
}

export function rotatePage(
  pages: PageRef[],
  pageId: string,
): PageRef[] {
  if (!pages.some((page) => page.id === pageId)) {
    return pages;
  }

  return pages.map((page) =>
    page.id === pageId
      ? { ...page, rotation: NEXT_ROTATION[page.rotation] }
      : page,
  );
}

export function removePage(
  pages: PageRef[],
  pageId: string,
): PageRef[] {
  if (!pages.some((page) => page.id === pageId)) {
    return pages;
  }

  return pages.filter((page) => page.id !== pageId);
}
