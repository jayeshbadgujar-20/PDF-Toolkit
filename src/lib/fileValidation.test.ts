import { describe, expect, it } from "vitest";
import {
  exceedsTotalSizeWarningLimit,
  TOTAL_SIZE_WARNING_LIMIT_BYTES,
  validatePdfFile,
} from "./fileValidation";

function fileMetadata(
  name: string,
  type: string,
  size: number,
): Pick<File, "name" | "type" | "size"> {
  return { name, type, size };
}

describe("validatePdfFile", () => {
  it("accepts a PDF extension when the browser leaves its MIME type blank", () => {
    expect(validatePdfFile(fileMetadata("document.PDF", "", 1))).toEqual({
      valid: true,
    });
  });

  it("rejects a file whose extension and MIME type do not identify a PDF", () => {
    expect(validatePdfFile(fileMetadata("document.pdf", "text/plain", 1))).toEqual({
      valid: false,
      reason: "unsupported-type",
    });
    expect(validatePdfFile(fileMetadata("document.txt", "application/pdf", 1))).toEqual({
      valid: false,
      reason: "invalid-name",
    });
  });

  it("rejects empty and invalid file sizes", () => {
    expect(validatePdfFile(fileMetadata("empty.pdf", "application/pdf", 0))).toEqual({
      valid: false,
      reason: "empty-file",
    });
    expect(validatePdfFile(fileMetadata("invalid.pdf", "application/pdf", -1))).toEqual({
      valid: false,
      reason: "invalid-size",
    });
    expect(validatePdfFile(fileMetadata("invalid.pdf", "application/pdf", Number.NaN))).toEqual({
      valid: false,
      reason: "invalid-size",
    });
  });
});

describe("exceedsTotalSizeWarningLimit", () => {
  it("warns only when the combined size is greater than 100 MB", () => {
    expect(
      exceedsTotalSizeWarningLimit([
        { size: TOTAL_SIZE_WARNING_LIMIT_BYTES - 1 },
        { size: 1 },
      ]),
    ).toBe(false);
    expect(
      exceedsTotalSizeWarningLimit([
        { size: TOTAL_SIZE_WARNING_LIMIT_BYTES },
        { size: 1 },
      ]),
    ).toBe(true);
  });

  it("rejects invalid sizes rather than silently suppressing the warning", () => {
    expect(() => exceedsTotalSizeWarningLimit([{ size: Number.NaN }])).toThrow(
      RangeError,
    );
  });
});
