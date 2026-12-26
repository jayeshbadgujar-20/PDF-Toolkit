import { useRef, useState, type ChangeEvent, type DragEvent } from "react";

interface DropzoneProps {
  onFilesSelected: (files: File[]) => void;
  isReading: boolean;
  isDisabled: boolean;
  multiple: boolean;
}

export function Dropzone({
  onFilesSelected,
  isReading,
  isDisabled,
  multiple,
}: DropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragOver, setIsDragOver] = useState(false);

  function handleFileList(files: FileList | null) {
    if (!files || files.length === 0 || isDisabled) {
      return;
    }

    onFilesSelected(Array.from(files));
  }

  function handleInputChange(event: ChangeEvent<HTMLInputElement>) {
    handleFileList(event.currentTarget.files);
    event.currentTarget.value = "";
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragOver(false);
    handleFileList(event.dataTransfer.files);
  }

  return (
    <section aria-label="Add PDFs" className="w-full">
      <div
        aria-busy={isReading}
        aria-disabled={isDisabled}
        className={`rounded-2xl border border-dashed bg-surface p-6 text-center transition-colors sm:p-10 ${
          isDragOver
            ? "border-accent bg-bg ring-2 ring-accent/10"
            : "border-border hover:border-accent/50"
        }`}
        onDragEnter={(event) => {
          event.preventDefault();
          if (!isDisabled) {
            setIsDragOver(true);
          }
        }}
        onDragOver={(event) => event.preventDefault()}
        onDragLeave={() => setIsDragOver(false)}
        onDrop={handleDrop}
      >
        <span className="mx-auto mb-5 grid size-12 place-items-center rounded-xl bg-bg text-accent">
          <svg
            aria-hidden="true"
            className="size-6"
            fill="none"
            viewBox="0 0 24 24"
          >
            <path
              d="M12 15.75V3.75m0 0L7.5 8.25M12 3.75l4.5 4.5M4.5 14.25v4.5A1.5 1.5 0 006 20.25h12a1.5 1.5 0 001.5-1.5v-4.5"
              stroke="currentColor"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="1.8"
            />
          </svg>
        </span>
        <p className="mb-2 text-xl font-semibold tracking-tight text-text">
          Drop {multiple ? "your PDFs" : "a PDF"} here
        </p>
        <p className="mb-6 text-sm text-muted">
          PDF files only · Processed privately on this device
        </p>
        <input
          ref={inputRef}
          accept="application/pdf,.pdf"
          aria-label={multiple ? "Choose PDF files" : "Choose a PDF file"}
          className="sr-only"
          disabled={isDisabled}
          multiple={multiple}
          onChange={handleInputChange}
          tabIndex={-1}
          type="file"
        />
        <button
          className="min-h-11 rounded-lg bg-accent px-5 py-2 text-sm font-medium text-surface outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
          disabled={isDisabled}
          onClick={() => inputRef.current?.click()}
          type="button"
        >
          Browse {multiple ? "PDFs" : "PDF"}
        </button>
        {isReading && (
          <p aria-live="polite" className="mt-6 text-sm text-muted">
            Reading PDFs…
          </p>
        )}
      </div>
    </section>
  );
}
