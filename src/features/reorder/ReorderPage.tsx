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
  rectSortingStrategy,
  sortableKeyboardCoordinates,
  SortableContext,
} from "@dnd-kit/sortable";
import { useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { Dropzone } from "../../components/Dropzone";
import { ToolNavigation } from "../../components/ToolNavigation";
import {
  exceedsTotalSizeWarningLimit,
  validatePdfFile,
} from "../../lib/fileValidation";
import { downloadFile } from "../../lib/downloadFile";
import {
  createPdfLoadingTask,
} from "../../lib/pdf/getPageCount";
import {
  createPageRefs,
  movePage,
  movePageBy,
  removePage,
  rotatePage,
} from "../../lib/pdf/pageRefs";
import type { PageRef, SourceFile } from "../../types/pdf";
import { buildPdfInWorker } from "../../workers/client";
import { SortablePageCard } from "./SortablePageCard";

const validationMessages = {
  "invalid-name": "Choose a file with a .pdf extension.",
  "unsupported-type": "The selected file is not marked as a PDF.",
  "invalid-size": "The selected file has an invalid size.",
  "empty-file": "The selected file is empty.",
} as const;

const actionClass =
  "min-h-11 rounded-lg border border-border px-4 text-sm text-text outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-60";

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Unknown PDF error.";
}

function reportCleanupError(error: unknown) {
  console.error("Could not release the PDF preview document.", error);
}

export function ReorderPage() {
  const [sourceFile, setSourceFile] = useState<SourceFile | null>(null);
  const [pdfDocument, setPdfDocument] = useState<PDFDocumentProxy | null>(null);
  const [pages, setPages] = useState<PageRef[]>([]);
  const [undoSnapshot, setUndoSnapshot] = useState<PageRef[] | null>(null);
  const [outputPdf, setOutputPdf] = useState<Uint8Array | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [isReading, setIsReading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const loadingTaskRef = useRef<ReturnType<typeof createPdfLoadingTask> | null>(
    null,
  );
  const importIdRef = useRef(0);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  useEffect(
    () => () => {
      importIdRef.current += 1;
      const loadingTask = loadingTaskRef.current;
      loadingTaskRef.current = null;
      if (loadingTask) {
        void loadingTask.destroy().catch(reportCleanupError);
      }
    },
    [],
  );

  async function importFile(selectedFiles: readonly File[]) {
    if (selectedFiles.length !== 1) {
      setError("Choose one PDF at a time to reorder pages.");
      setSuccess(null);
      return;
    }

    const file = selectedFiles[0];
    if (!file) {
      setError("No PDF was selected.");
      return;
    }
    const validation = validatePdfFile(file);
    if (!validation.valid) {
      setError(`${file.name}: ${validationMessages[validation.reason]}`);
      setSuccess(null);
      return;
    }

    const importId = importIdRef.current + 1;
    importIdRef.current = importId;
    setIsReading(true);
    setError(null);
    setSuccess(null);
    setSourceFile(null);
    setPdfDocument(null);
    setPages([]);
    setUndoSnapshot(null);
    setOutputPdf(null);

    const previousTask = loadingTaskRef.current;
    loadingTaskRef.current = null;
    let nextTask: ReturnType<typeof createPdfLoadingTask> | null = null;

    try {
      if (previousTask) {
        await previousTask.destroy();
      }

      const bytes = new Uint8Array(await file.arrayBuffer());
      nextTask = createPdfLoadingTask(bytes);
      loadingTaskRef.current = nextTask;
      const document = await nextTask.promise;
      if (importId !== importIdRef.current) {
        await nextTask.destroy();
        return;
      }

      const importedFile: SourceFile = {
        id: crypto.randomUUID(),
        name: file.name,
        bytes,
        pageCount: document.numPages,
      };
      setSourceFile(importedFile);
      setPdfDocument(document);
      setPages(createPageRefs(importedFile.id, document.numPages));
    } catch (importError: unknown) {
      if (nextTask) {
        try {
          await nextTask.destroy();
        } catch (cleanupError: unknown) {
          reportCleanupError(cleanupError);
        }
        if (loadingTaskRef.current === nextTask) {
          loadingTaskRef.current = null;
        }
      }
      if (importId === importIdRef.current) {
        setError(`Could not read PDF: ${errorMessage(importError)}`);
      }
    } finally {
      if (importId === importIdRef.current) {
        setIsReading(false);
      }
    }
  }

  function commitPages(nextPages: PageRef[]) {
    setUndoSnapshot(pages);
    setPages(nextPages);
    setOutputPdf(null);
    setError(null);
    setSuccess(null);
  }

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) {
      return;
    }

    const nextPages = movePage(pages, String(active.id), String(over.id));
    if (nextPages !== pages) {
      commitPages(nextPages);
    }
  }

  function handleUndo() {
    if (!undoSnapshot) {
      return;
    }
    setPages(undoSnapshot);
    setUndoSnapshot(null);
    setOutputPdf(null);
    setError(null);
    setSuccess("Undid the last page change.");
  }

  async function createOutputPdf() {
    if (!sourceFile || pages.length === 0) {
      setError("Keep at least one page to create a PDF.");
      return;
    }

    setIsSaving(true);
    setError(null);
    setSuccess(null);
    setOutputPdf(null);
    try {
      const sourceBytes = new Map([[sourceFile.id, sourceFile.bytes]]);
      const outputBytes = await buildPdfInWorker(sourceBytes, pages);
      setOutputPdf(outputBytes);
      setSuccess("Your reordered PDF is ready to download.");
    } catch (buildError: unknown) {
      setError(`Could not create the reordered PDF: ${errorMessage(buildError)}`);
    } finally {
      setIsSaving(false);
    }
  }

  function handleDownload() {
    if (!outputPdf) {
      return;
    }
    setError(null);
    setSuccess(null);
    try {
      downloadFile(outputPdf, "reordered.pdf", "application/pdf");
      setSuccess("Download started: reordered.pdf.");
    } catch (downloadError: unknown) {
      setError(`Download failed: ${errorMessage(downloadError)}`);
    }
  }

  const isBusy = isReading || isSaving;
  const hasSizeWarning =
    sourceFile !== null &&
    exceedsTotalSizeWarningLimit([{ size: sourceFile.bytes.byteLength }]);

  return (
    <div className="mx-auto flex min-h-screen max-w-5xl flex-col px-4 py-8 sm:px-8 sm:py-12">
      <header className="mb-12">
        <div className="mb-6 text-base font-semibold text-text">PDF Toolkit</div>
        <ToolNavigation />
      </header>
      <main className="flex flex-1 flex-col">
        <section className="mb-8 max-w-2xl">
          <h1 className="mb-3 text-[28px] font-semibold tracking-tight text-text">
            Reorder PDF pages
          </h1>
          <p className="text-base leading-7 text-muted">
            Choose one PDF to preview its pages. Reorder, rotate, or remove
            pages, then create a new PDF. Processing stays on this device.
          </p>
        </section>

        <Dropzone
          isDisabled={isBusy}
          isReading={isReading}
          multiple={false}
          onFilesSelected={(selectedFiles) => void importFile(selectedFiles)}
        />

        {error && (
          <p aria-live="assertive" className="mt-4 text-sm text-danger">
            {error}
          </p>
        )}
        {success && (
          <p aria-live="polite" className="mt-4 text-sm text-muted">
            {success}
          </p>
        )}
        {hasSizeWarning && (
          <p className="mt-4 text-sm text-muted">
            This large PDF may take longer to process and use more device memory.
          </p>
        )}

        {!sourceFile && !isReading && (
          <p className="mt-6 text-sm text-muted">
            No PDF selected. Choose a PDF to see and edit its pages.
          </p>
        )}

        {sourceFile && pdfDocument && (
          <section aria-label="PDF pages" className="mt-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="break-all text-sm font-medium text-text">
                  {sourceFile.name}
                </p>
                <p aria-live="polite" className="mt-1 text-sm text-muted">
                  {pages.length} of {sourceFile.pageCount}{" "}
                  {sourceFile.pageCount === 1 ? "page" : "pages"} kept
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  className={actionClass}
                  disabled={isBusy || !undoSnapshot}
                  onClick={handleUndo}
                  type="button"
                >
                  Undo last change
                </button>
                <button
                  className="min-h-11 rounded-lg bg-accent px-4 text-sm font-medium text-surface outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-60"
                  disabled={isBusy || pages.length === 0}
                  onClick={() => void createOutputPdf()}
                  type="button"
                >
                  {isSaving ? "Creating PDF…" : "Create reordered PDF"}
                </button>
                {outputPdf && (
                  <button
                    className={actionClass}
                    disabled={isBusy}
                    onClick={handleDownload}
                    type="button"
                  >
                    Download PDF
                  </button>
                )}
              </div>
            </div>

            {pages.length === 0 ? (
              <p className="rounded-lg border border-border bg-surface p-4 text-sm text-muted">
                All pages have been removed. Undo the last change to restore a
                page before creating a PDF.
              </p>
            ) : (
              <DndContext
                collisionDetection={closestCenter}
                onDragEnd={handleDragEnd}
                sensors={sensors}
              >
                <SortableContext
                  items={pages.map((page) => page.id)}
                  strategy={rectSortingStrategy}
                >
                  <ol className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {pages.map((page, index) => (
                      <SortablePageCard
                        key={page.id}
                        document={pdfDocument}
                        index={index}
                        isDisabled={isBusy}
                        onMoveLeft={() =>
                          commitPages(movePageBy(pages, page.id, -1))
                        }
                        onMoveRight={() =>
                          commitPages(movePageBy(pages, page.id, 1))
                        }
                        onRemove={() =>
                          commitPages(removePage(pages, page.id))
                        }
                        onRotate={() =>
                          commitPages(rotatePage(pages, page.id))
                        }
                        page={page}
                        totalPages={pages.length}
                      />
                    ))}
                  </ol>
                </SortableContext>
              </DndContext>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
