const RANGE_PATTERN = /^(\d+)(?:\s*-\s*(\d+))?$/;

function validatePageCount(pageCount: number) {
  if (!Number.isSafeInteger(pageCount) || pageCount < 1) {
    throw new RangeError("Page count must be a positive safe integer.");
  }
}

function parseRangePart(part: string, pageCount: number): number[] {
  const match = RANGE_PATTERN.exec(part.trim());
  if (!match) {
    throw new RangeError(`Invalid page range: "${part.trim()}".`);
  }

  const firstPage = Number(match[1]);
  const lastPage = match[2] === undefined ? firstPage : Number(match[2]);

  if (
    !Number.isSafeInteger(firstPage) ||
    !Number.isSafeInteger(lastPage) ||
    firstPage < 1 ||
    lastPage < 1 ||
    firstPage > pageCount ||
    lastPage > pageCount
  ) {
    throw new RangeError(`Page ranges must be between 1 and ${pageCount}.`);
  }

  const pageIndices: number[] = [];
  const step = firstPage <= lastPage ? 1 : -1;
  for (let pageNumber = firstPage; ; pageNumber += step) {
    pageIndices.push(pageNumber - 1);
    if (pageNumber === lastPage) {
      break;
    }
  }

  return pageIndices;
}

export function parsePageRangeGroups(
  input: string,
  pageCount: number,
): number[][] {
  validatePageCount(pageCount);
  if (input.trim() === "") {
    throw new RangeError("Enter at least one page range.");
  }

  return input
    .split(",")
    .map((part) => parseRangePart(part, pageCount));
}

export function parsePageRanges(input: string, pageCount: number): number[] {
  return parsePageRangeGroups(input, pageCount).flat();
}

export function createEveryPageGroups(pageCount: number): number[][] {
  validatePageCount(pageCount);
  return Array.from({ length: pageCount }, (_, pageIndex) => [pageIndex]);
}
