export const TOTAL_SIZE_WARNING_LIMIT_BYTES = 100 * 1_000_000;

export type PdfFileValidationError =
  | "invalid-name"
  | "unsupported-type"
  | "invalid-size"
  | "empty-file";

export type PdfFileValidationResult =
  | { valid: true }
  | { valid: false; reason: PdfFileValidationError };

type PdfFileMetadata = Pick<File, "name" | "type" | "size">;

export function validatePdfFile(
  file: PdfFileMetadata,
): PdfFileValidationResult {
  if (!file.name.trim().toLowerCase().endsWith(".pdf")) {
    return { valid: false, reason: "invalid-name" };
  }

  const mediaType = file.type.trim().toLowerCase();
  if (mediaType !== "" && mediaType !== "application/pdf") {
    return { valid: false, reason: "unsupported-type" };
  }

  if (!Number.isFinite(file.size) || file.size < 0) {
    return { valid: false, reason: "invalid-size" };
  }

  if (file.size === 0) {
    return { valid: false, reason: "empty-file" };
  }

  return { valid: true };
}

export function exceedsTotalSizeWarningLimit(
  files: readonly Pick<File, "size">[],
): boolean {
  let totalSize = 0;

  for (const file of files) {
    if (!Number.isFinite(file.size) || file.size < 0) {
      throw new RangeError("File sizes must be finite, non-negative numbers.");
    }

    totalSize += file.size;
    if (totalSize > TOTAL_SIZE_WARNING_LIMIT_BYTES) {
      return true;
    }
  }

  return false;
}
