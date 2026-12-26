import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  sortableKeyboardCoordinates,
  SortableContext,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { useRef, useState } from "react";
import { Dropzone } from "../../components/Dropzone";
import { ToolNavigation } from "../../components/ToolNavigation";
import {
  exceedsTotalSizeWarningLimit,
  validatePdfFile,
} from "../../lib/fileValidation";
import { downloadFile } from "../../lib/downloadFile";
import { getPdfPageCount } from "../../lib/pdf/getPageCount";
import { createMergePageRefs } from "../../lib/pdf/merge";
import type { PdfFileValidationError } from "../../lib/fileValidation";
import type { SourceFile } from "../../types/pdf";
import { buildPdfInWorker } from "../../workers/client";
import { SortableFileRow } from "./SortableFileRow";

const validationMessages: Record<PdfFileValidationError, string> = {
  "invalid-name": "Choose a file with a .pdf extension.",
  "unsupported-type": "The selected file is not marked as a PDF.",
  "invalid-size": "The selected file has an invalid size.",
  "empty-file": "The selected file is empty.",
};

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Unknown PDF error.";
}

export function MergePage() {
  const [files, setFiles] = useState<SourceFile[]>([]);
  const [mergedPdf, setMergedPdf] = useState<Uint8Array | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [success, setSuccess] = useState<string | null>(null);
  const [isReading, setIsReading] = useState(false);
  const [isMerging, setIsMerging] = useState(false);
  const isReadingRef = useRef(false);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  async function addFiles(incomingFiles: readonly File[]) {
    if (isReadingRef.current) {
      setErrors(["Wait for the current PDF import to finish before adding more."]);
      return;
    }

    isReadingRef.current = true;
    setIsReading(true);
    setErrors([]);
    setMergedPdf(null);
    setSuccess(null);

    const acceptedFiles: SourceFile[] = [];
    const importErrors: string[] = [];

    try {
      for (const file of incomingFiles) {
        try {
          const validation = validatePdfFile(file);
          if (!validation.valid) {
            importErrors.push(
              `${file.name}: ${validationMessages[validation.reason]}`,
            );
            continue;
          }

          const bytes = new Uint8Array(await file.arrayBuffer());
          const pageCount = await getPdfPageCount(bytes);
          if (!Number.isSafeInteger(pageCount) || pageCount < 1) {
            throw new Error("The PDF has no readable pages.");
          }

          acceptedFiles.push({
            id: crypto.randomUUID(),
            name: file.name,
            bytes,
            pageCount,
          });
        } catch (error: unknown) {
          importErrors.push(`${file.name}: ${errorMessage(error)}`);
        }
      }

      setFiles((currentFiles) => [...currentFiles, ...acceptedFiles]);
      setErrors(importErrors);
    } finally {
      isReadingRef.current = false;
      setIsReading(false);
    }
  }

  function moveFile(fileId: string, offset: -1 | 1) {
    const oldIndex = files.findIndex((file) => file.id === fileId);
    const newIndex = oldIndex + offset;
    if (oldIndex < 0 || newIndex < 0 || newIndex >= files.length) {
      return;
    }

    setFiles((currentFiles) => arrayMove(currentFiles, oldIndex, newIndex));
    setMergedPdf(null);
    setErrors([]);
    setSuccess(null);
  }

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) {
      return;
    }

    const oldIndex = files.findIndex((file) => file.id === active.id);
    const newIndex = files.findIndex((file) => file.id === over.id);
    if (oldIndex < 0 || newIndex < 0) {
      return;
    }

    setFiles((currentFiles) => arrayMove(currentFiles, oldIndex, newIndex));
    setMergedPdf(null);
    setErrors([]);
    setSuccess(null);
  }

  function removeFile(fileId: string) {
    setFiles((currentFiles) =>
      currentFiles.filter((file) => file.id !== fileId),
    );
    setMergedPdf(null);
    setErrors([]);
    setSuccess(null);
  }

  function clearFiles() {
    setFiles([]);
    setMergedPdf(null);
    setErrors([]);
    setSuccess(null);
  }

  async function mergeFiles() {
    setIsMerging(true);
    setErrors([]);
    setMergedPdf(null);
    setSuccess(null);

    try {
      const pageRefs = createMergePageRefs(files);
      const sourceBytes = new Map<string, Uint8Array>();
      for (const file of files) {
        sourceBytes.set(file.id, file.bytes);
      }
      const outputBytes = await buildPdfInWorker(sourceBytes, pageRefs);
      setMergedPdf(outputBytes);
      setSuccess(`Merged ${files.length} PDFs. Your file is ready to download.`);
    } catch (error: unknown) {
      setErrors([`Merge failed: ${errorMessage(error)}`]);
    } finally {
      setIsMerging(false);
    }
  }

  function handleDownload() {
    if (!mergedPdf) {
      return;
    }

    setErrors([]);
    setSuccess(null);
    try {
      downloadFile(mergedPdf, "merged.pdf", "application/pdf");
      setSuccess("Download started: merged.pdf.");
    } catch (error: unknown) {
      setErrors([`Download failed: ${errorMessage(error)}`]);
    }
  }

  const totalPages = files.reduce((total, file) => total + file.pageCount, 0);
  const hasSizeWarning = exceedsTotalSizeWarningLimit(
    files.map((file) => ({ size: file.bytes.byteLength })),
  );
  const isBusy = isReading || isMerging;

  return (
    <div className="mx-auto flex min-h-screen max-w-5xl flex-col px-4 py-8 sm:px-8 sm:py-12">
      <header className="mb-12">
        <div className="mb-6 text-base font-semibold text-text">PDF Toolkit</div>
        <ToolNavigation />
      </header>
      <main className="flex flex-1 flex-col">
        <section className="mb-8 max-w-2xl">
          <h1 className="mb-3 text-[28px] font-semibold tracking-tight text-text">
            Merge PDFs
          </h1>
          <p className="text-base leading-7 text-muted">
            Add at least two PDFs, arrange them in the order you want, then
            merge and download them.
          </p>
        </section>

        <Dropzone
          isDisabled={isBusy}
          isReading={isReading}
          multiple
          onFilesSelected={(selectedFiles) => void addFiles(selectedFiles)}
        />

        {errors.length > 0 && (
          <div aria-live="assertive" className="mt-4 space-y-2 text-sm text-danger">
            {errors.map((error, index) => (
              <p key={`${index}-${error}`}>{error}</p>
            ))}
          </div>
        )}

        {files.length === 0 ? (
          <p className="mt-6 text-sm text-muted">
            No PDFs added yet. Choose at least two PDFs to get started.
          </p>
        ) : (
          <section aria-label="PDFs to merge" className="mt-6">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <p aria-live="polite" className="text-sm text-muted">
                {files.length} {files.length === 1 ? "PDF" : "PDFs"} ·{" "}
                {totalPages} {totalPages === 1 ? "page" : "pages"}
              </p>
              <button
                className="min-h-11 rounded-lg border border-border px-4 text-sm text-text outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-60"
                disabled={isBusy}
                onClick={clearFiles}
                type="button"
              >
                Clear files
              </button>
            </div>

            <DndContext
              collisionDetection={closestCenter}
              onDragEnd={handleDragEnd}
              sensors={sensors}
            >
              <SortableContext
                items={files.map((file) => file.id)}
                strategy={verticalListSortingStrategy}
              >
                <ul className="space-y-3">
                  {files.map((file, index) => (
                    <SortableFileRow
                      file={file}
                      index={index}
                      isDisabled={isBusy}
                      key={file.id}
                      onMoveDown={() => moveFile(file.id, 1)}
                      onMoveUp={() => moveFile(file.id, -1)}
                      onRemove={() => removeFile(file.id)}
                      totalFiles={files.length}
                    />
                  ))}
                </ul>
              </SortableContext>
            </DndContext>

            {hasSizeWarning && (
              <p className="mt-4 text-sm text-muted">
                These files total more than 100 MB. Large files may use more
                memory.
              </p>
            )}
          </section>
        )}

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button
            className="min-h-11 rounded-lg bg-accent px-5 py-2 text-sm font-medium text-surface outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
            disabled={files.length < 2 || isBusy}
            onClick={() => void mergeFiles()}
            type="button"
          >
            {isMerging ? "Merging PDFs…" : "Create merged PDF"}
          </button>
          {mergedPdf && (
            <button
              className="min-h-11 rounded-lg border border-border px-5 py-2 text-sm font-medium text-text outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
              disabled={isBusy}
              onClick={handleDownload}
              type="button"
            >
              Download merged.pdf
            </button>
          )}
          {files.length === 1 && (
            <p className="text-sm text-muted">Add one more PDF to merge.</p>
          )}
        </div>

        {isMerging && (
          <p aria-live="polite" className="mt-4 text-sm text-muted">
            Preparing your merged PDF…
          </p>
        )}
        {success && (
          <p aria-live="polite" className="mt-4 text-sm text-text">
            {success}
          </p>
        )}
      </main>
      <footer className="pt-12 text-sm text-muted">
        Files are processed locally in your browser and are never uploaded.
      </footer>
    </div>
  );
}
