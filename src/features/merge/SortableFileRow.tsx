import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { SourceFile } from "../../types/pdf";

interface SortableFileRowProps {
  file: SourceFile;
  index: number;
  totalFiles: number;
  isDisabled: boolean;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onRemove: () => void;
}

export function SortableFileRow({
  file,
  index,
  totalFiles,
  isDisabled,
  onMoveUp,
  onMoveDown,
  onRemove,
}: SortableFileRowProps) {
  const {
    attributes,
    listeners,
    setActivatorNodeRef,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: file.id, disabled: isDisabled });

  return (
    <li
      ref={setNodeRef}
      className={`flex flex-wrap items-center gap-3 rounded-xl border bg-surface p-4 ${
        isDragging ? "border-accent opacity-70" : "border-border"
      }`}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
      }}
    >
      <button
        ref={setActivatorNodeRef}
        {...attributes}
        {...listeners}
        aria-label={`Drag to reorder ${file.name}`}
        className="min-h-11 rounded-lg border border-border bg-bg px-3 text-sm font-medium text-text outline-none transition-colors hover:bg-border focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-60"
        disabled={isDisabled}
        type="button"
      >
        Drag
      </button>
      <span
        aria-hidden="true"
        className="w-7 text-center text-sm font-medium text-muted"
      >
        {index + 1}
      </span>
      <div className="min-w-0 flex-1">
        <p className="break-all text-sm font-medium text-text">{file.name}</p>
        <p className="mt-1 text-sm text-muted">
          {file.pageCount} {file.pageCount === 1 ? "page" : "pages"}
        </p>
      </div>
      <div className="flex gap-2">
        <button
          aria-label={`Move ${file.name} up`}
          className="min-h-11 rounded-lg border border-border bg-surface px-3 text-sm text-text outline-none transition-colors hover:bg-bg focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-60"
          disabled={isDisabled || index === 0}
          onClick={onMoveUp}
          type="button"
        >
          Up
        </button>
        <button
          aria-label={`Move ${file.name} down`}
          className="min-h-11 rounded-lg border border-border bg-surface px-3 text-sm text-text outline-none transition-colors hover:bg-bg focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-60"
          disabled={isDisabled || index === totalFiles - 1}
          onClick={onMoveDown}
          type="button"
        >
          Down
        </button>
        <button
          aria-label={`Remove ${file.name}`}
          className="min-h-11 rounded-lg border border-border bg-surface px-3 text-sm text-danger outline-none transition-colors hover:bg-bg focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-60"
          disabled={isDisabled}
          onClick={onRemove}
          type="button"
        >
          Remove
        </button>
      </div>
    </li>
  );
}
