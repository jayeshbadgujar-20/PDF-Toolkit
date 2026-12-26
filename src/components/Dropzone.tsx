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
        className={`rounded-lg border-2 border-dashed bg-surface p-8 text-center transition-colors sm:p-10 ${
          isDragOver ? "border-accent bg-bg" : "border-border"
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
        <p className="mb-2 text-xl font-medium text-text">
          Drop {multiple ? "PDFs" : "a PDF"} here
        </p>
        <p className="mb-6 text-sm text-muted">
          or select {multiple ? "multiple files" : "a file"} from your device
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
          Browse PDFs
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
