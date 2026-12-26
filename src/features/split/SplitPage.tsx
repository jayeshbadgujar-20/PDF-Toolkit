import { useRef, useState } from "react";
import { Dropzone } from "../../components/Dropzone";
import { ToolLayout } from "../../components/ToolLayout";
import { useToast } from "../../components/ToastProvider";
import { downloadFile } from "../../lib/downloadFile";
import {
  exceedsTotalSizeWarningLimit,
  validatePdfFile,
} from "../../lib/fileValidation";
import { createEveryPageGroups, parsePageRangeGroups } from "../../lib/pdf/ranges";
import { getPdfPageCount } from "../../lib/pdf/getPageCount";
import { splitPdfInWorker } from "../../workers/client";
import type { PdfFileValidationError } from "../../lib/fileValidation";
import type { SourceFile } from "../../types/pdf";

type SplitMode = "ranges" | "every-page";

const validationMessages: Record<PdfFileValidationError, string> = {
  "invalid-name": "Choose a file with a .pdf extension.",
  "unsupported-type": "The selected file is not marked as a PDF.",
  "invalid-size": "The selected file has an invalid size.",
  "empty-file": "The selected file is empty.",
};

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Unknown PDF error.";
}

export function SplitPage() {
  const [sourceFile, setSourceFile] = useState<SourceFile | null>(null);
  const [rangeInput, setRangeInput] = useState("");
  const [mode, setMode] = useState<SplitMode>("ranges");
  const [zipBytes, setZipBytes] = useState<Uint8Array | null>(null);
  const [isReading, setIsReading] = useState(false);
  const [isSplitting, setIsSplitting] = useState(false);
  const readRequestId = useRef(0);
  const showToast = useToast();

  async function readFile(file: File) {
    const requestId = ++readRequestId.current;
    setSourceFile(null);
    setZipBytes(null);
    setIsReading(true);

    try {
      const validation = validatePdfFile(file);
      if (!validation.valid) {
        showToast(
          "error",
          `${file.name}: ${validationMessages[validation.reason]}`,
        );
        return;
      }

      const bytes = new Uint8Array(await file.arrayBuffer());
      const pageCount = await getPdfPageCount(bytes);
      if (!Number.isSafeInteger(pageCount) || pageCount < 1) {
        throw new Error("The PDF has no readable pages.");
      }

      if (requestId === readRequestId.current) {
        setSourceFile({
          id: crypto.randomUUID(),
          name: file.name,
          bytes,
          pageCount,
        });
      }
    } catch (error: unknown) {
      if (requestId === readRequestId.current) {
        showToast("error", `${file.name}: ${errorMessage(error)}`);
      }
    } finally {
      if (requestId === readRequestId.current) {
        setIsReading(false);
      }
    }
  }

  function handleFilesSelected(files: File[]) {
    if (files.length > 1) {
      readRequestId.current += 1;
      setSourceFile(null);
      setZipBytes(null);
      setIsReading(false);
      showToast("error", "Choose one PDF at a time to split.");
      return;
    }

    const [file] = files;
    if (file) {
      void readFile(file);
    }
  }

  async function splitFile() {
    if (!sourceFile) {
      return;
    }

    setIsSplitting(true);
    setZipBytes(null);

    try {
      const pageGroups =
        mode === "every-page"
          ? createEveryPageGroups(sourceFile.pageCount)
          : parsePageRangeGroups(rangeInput, sourceFile.pageCount);
      const archive = await splitPdfInWorker(sourceFile, pageGroups);
      setZipBytes(archive);
      showToast(
        "success",
        `Created ${pageGroups.length} PDF${pageGroups.length === 1 ? "" : "s"}. The ZIP is ready to download.`,
      );
    } catch (error: unknown) {
      showToast("error", `Split failed: ${errorMessage(error)}`);
    } finally {
      setIsSplitting(false);
    }
  }

  function handleDownload() {
    if (!zipBytes) {
      return;
    }

    try {
      downloadFile(zipBytes, "split-files.zip", "application/zip");
      showToast("success", "Download started: split-files.zip.");
    } catch (error: unknown) {
      showToast("error", `Download failed: ${errorMessage(error)}`);
    }
  }

  const isBusy = isReading || isSplitting;
  const hasSizeWarning = sourceFile
    ? exceedsTotalSizeWarningLimit([{ size: sourceFile.bytes.byteLength }])
    : false;

  return (
    <ToolLayout>
      <section className="mb-8 max-w-2xl">
        <p className="mb-2 text-sm font-medium text-accent">PDF WORKSPACE</p>
        <h1 className="mb-3 text-[28px] font-semibold tracking-tight text-text">
          Split PDF
        </h1>
        <p className="text-base leading-7 text-muted">
          Choose page ranges to create separate PDFs, or create one PDF per
          page. Results are packaged in a ZIP file.
        </p>
      </section>

      <Dropzone
        isDisabled={isBusy}
        isReading={isReading}
        multiple={false}
        onFilesSelected={handleFilesSelected}
      />

      {sourceFile ? (
        <section
          aria-label="Split settings"
          className="mt-6 max-w-2xl rounded-xl border border-border bg-surface p-5 sm:p-6"
        >
          <div className="border-b border-border pb-4">
            <p className="break-all text-sm font-semibold text-text">
              {sourceFile.name}
            </p>
            <p className="mt-1 text-sm text-muted">
              {sourceFile.pageCount}{" "}
              {sourceFile.pageCount === 1 ? "page" : "pages"}
            </p>
            {hasSizeWarning && (
              <p className="mt-2 text-sm text-muted">
                This file is over 100 MB. Large files may use more memory.
              </p>
            )}
          </div>

          <fieldset className="mt-5 space-y-3">
            <legend className="mb-2 text-sm font-medium text-text">
              Split mode
            </legend>
            <label className="flex min-h-11 items-center gap-3 text-sm text-text">
              <input
                checked={mode === "ranges"}
                disabled={isBusy}
                name="split-mode"
                onChange={() => {
                  setMode("ranges");
                  setZipBytes(null);
                }}
                type="radio"
                value="ranges"
              />
              Split by ranges
            </label>
            <label className="flex min-h-11 items-center gap-3 text-sm text-text">
              <input
                checked={mode === "every-page"}
                disabled={isBusy}
                name="split-mode"
                onChange={() => {
                  setMode("every-page");
                  setZipBytes(null);
                }}
                type="radio"
                value="every-page"
              />
              One PDF per page
            </label>
          </fieldset>

          {mode === "ranges" && (
            <label className="mt-5 block text-sm font-medium text-text">
              Page ranges
              <input
                className="mt-2 min-h-11 w-full rounded-lg border border-border bg-bg px-3 text-base text-text outline-none placeholder:text-muted focus-visible:ring-2 focus-visible:ring-accent"
                disabled={isBusy}
                onChange={(event) => {
                  setRangeInput(event.currentTarget.value);
                  setZipBytes(null);
                }}
                placeholder="For example: 1-3, 5, 8-10"
                value={rangeInput}
              />
            </label>
          )}
        </section>
      ) : (
        <p className="mt-6 rounded-xl border border-border bg-surface p-5 text-sm text-muted">
          Select one PDF to choose split options.
        </p>
      )}

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <button
          className="min-h-11 rounded-lg bg-accent px-5 py-2 text-sm font-medium text-surface outline-none transition-colors hover:bg-accent/90 focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
          disabled={!sourceFile || isBusy}
          onClick={() => void splitFile()}
          type="button"
        >
          {isSplitting ? "Splitting PDF…" : "Split PDF"}
        </button>
        {zipBytes && (
          <button
            className="min-h-11 rounded-lg border border-border bg-surface px-5 py-2 text-sm font-medium text-text outline-none transition-colors hover:bg-bg focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
            disabled={isBusy}
            onClick={handleDownload}
            type="button"
          >
            Download split-files.zip
          </button>
        )}
      </div>

      {isSplitting && (
        <p aria-live="polite" className="mt-4 text-sm text-muted">
          Creating split PDFs and ZIP…
        </p>
      )}
    </ToolLayout>
  );
}
