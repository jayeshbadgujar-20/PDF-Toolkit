import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { PDFDocumentProxy } from "pdfjs-dist";
import type { PageRef } from "../../types/pdf";
import { PageThumbnail } from "./PageThumbnail";

interface SortablePageCardProps {
  page: PageRef;
  index: number;
  totalPages: number;
  document: PDFDocumentProxy;
  isDisabled: boolean;
  onMoveLeft: () => void;
  onMoveRight: () => void;
  onRotate: () => void;
  onRemove: () => void;
}

const actionClass =
  "min-h-11 rounded-lg border border-border bg-surface px-3 text-sm text-text outline-none transition-colors hover:bg-bg focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-60";
const destructiveActionClass =
  "min-h-11 rounded-lg border border-border bg-surface px-3 text-sm text-danger outline-none transition-colors hover:bg-bg focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-60";

export function SortablePageCard({
  page,
  index,
  totalPages,
  document,
  isDisabled,
  onMoveLeft,
  onMoveRight,
  onRotate,
  onRemove,
}: SortablePageCardProps) {
  const {
    attributes,
    listeners,
    setActivatorNodeRef,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: page.id, disabled: isDisabled });

  return (
    <li
      ref={setNodeRef}
      className={`overflow-hidden rounded-xl border bg-surface ${
        isDragging ? "border-accent opacity-70" : "border-border"
      }`}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
      }}
    >
      <div className="flex min-h-14 items-center gap-3 border-b border-border px-3">
        <button
          ref={setActivatorNodeRef}
          {...attributes}
          {...listeners}
          aria-label={`Drag to reorder page ${index + 1}`}
          className={actionClass}
          disabled={isDisabled}
          type="button"
        >
          Drag
        </button>
        <span className="text-sm font-medium text-text">
          Page {index + 1}
        </span>
      </div>
      <PageThumbnail
        key={`${page.id}-${page.rotation}`}
        document={document}
        page={page}
      />
      <div className="flex flex-wrap gap-2 border-t border-border p-3">
        <button
          aria-label={`Move page ${index + 1} left`}
          className={actionClass}
          disabled={isDisabled || index === 0}
          onClick={onMoveLeft}
          type="button"
        >
          Move left
        </button>
        <button
          aria-label={`Move page ${index + 1} right`}
          className={actionClass}
          disabled={isDisabled || index === totalPages - 1}
          onClick={onMoveRight}
          type="button"
        >
          Move right
        </button>
        <button
          aria-label={`Rotate page ${index + 1} clockwise`}
          className={actionClass}
          disabled={isDisabled}
          onClick={onRotate}
          type="button"
        >
          Rotate
        </button>
        <button
          aria-label={`Delete page ${index + 1}`}
          className={destructiveActionClass}
          disabled={isDisabled}
          onClick={onRemove}
          type="button"
        >
          Delete
        </button>
      </div>
    </li>
  );
}
