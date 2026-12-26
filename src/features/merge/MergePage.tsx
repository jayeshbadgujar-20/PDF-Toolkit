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
import { ToolLayout } from "../../components/ToolLayout";
import { useToast } from "../../components/ToastProvider";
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
  const [isReading, setIsReading] = useState(false);
  const [isMerging, setIsMerging] = useState(false);
  const isReadingRef = useRef(false);
  const showToast = useToast();

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  async function addFiles(incomingFiles: readonly File[]) {
    if (isReadingRef.current) {
      showToast(
        "error",
        "Wait for the current PDF import to finish before adding more.",
      );
      return;
    }

    isReadingRef.current = true;
    setIsReading(true);
    setMergedPdf(null);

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
      if (importErrors.length > 0) {
        showToast("error", importErrors.join("\n"));
      }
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
  }

  function removeFile(fileId: string) {
    setFiles((currentFiles) =>
      currentFiles.filter((file) => file.id !== fileId),
    );
    setMergedPdf(null);
  }

  function clearFiles() {
    setFiles([]);
    setMergedPdf(null);
  }

  async function mergeFiles() {
    setIsMerging(true);
    setMergedPdf(null);

    try {
      const pageRefs = createMergePageRefs(files);
      const sourceBytes = new Map<string, Uint8Array>();
      for (const file of files) {
        sourceBytes.set(file.id, file.bytes);
      }
      const outputBytes = await buildPdfInWorker(sourceBytes, pageRefs);
      setMergedPdf(outputBytes);
      showToast(
        "success",
        `Merged ${files.length} PDFs. Your file is ready to download.`,
      );
    } catch (error: unknown) {
      showToast("error", `Merge failed: ${errorMessage(error)}`);
    } finally {
      setIsMerging(false);
    }
  }

  function handleDownload() {
    if (!mergedPdf) {
      return;
    }

    try {
      downloadFile(mergedPdf, "merged.pdf", "application/pdf");
      showToast("success", "Download started: merged.pdf.");
    } catch (error: unknown) {
      showToast("error", `Download failed: ${errorMessage(error)}`);
    }
  }

  const totalPages = files.reduce((total, file) => total + file.pageCount, 0);
  const hasSizeWarning = exceedsTotalSizeWarningLimit(
    files.map((file) => ({ size: file.bytes.byteLength })),
  );
  const isBusy = isReading || isMerging;

  return (
    <ToolLayout>
      <section className="mb-8 max-w-2xl">
        <p className="mb-2 text-sm font-medium text-accent">PDF WORKSPACE</p>
        <h1 className="mb-3 text-[28px] font-semibold tracking-tight text-text">
          Merge PDFs
        </h1>
        <p className="text-base leading-7 text-muted">
          Add at least two PDFs, arrange them in the order you want, then merge
          and download them.
        </p>
      </section>

      <Dropzone
        isDisabled={isBusy}
        isReading={isReading}
        multiple
        onFilesSelected={(selectedFiles) => void addFiles(selectedFiles)}
      />

      {files.length === 0 ? (
        <p className="mt-6 rounded-xl border border-border bg-surface p-5 text-sm text-muted">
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
              className="min-h-11 rounded-lg border border-border bg-surface px-4 text-sm text-text outline-none transition-colors hover:bg-bg focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-60"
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
          className="min-h-11 rounded-lg bg-accent px-5 py-2 text-sm font-medium text-surface outline-none transition-colors hover:bg-accent/90 focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
          disabled={files.length < 2 || isBusy}
          onClick={() => void mergeFiles()}
          type="button"
        >
          {isMerging ? "Merging PDFs…" : "Create merged PDF"}
        </button>
        {mergedPdf && (
          <button
            className="min-h-11 rounded-lg border border-border bg-surface px-5 py-2 text-sm font-medium text-text outline-none transition-colors hover:bg-bg focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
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
    </ToolLayout>
  );
}
