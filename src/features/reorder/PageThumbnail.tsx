import { useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import type { PageRef } from "../../types/pdf";

interface PageThumbnailProps {
  document: PDFDocumentProxy;
  page: PageRef;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Could not render this page.";
}

export function PageThumbnail({ document, page }: PageThumbnailProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isVisible, setIsVisible] = useState(false);
  const [isRendering, setIsRendering] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const element = containerRef.current;
    if (!element) {
      return;
    }

    if (typeof IntersectionObserver === "undefined") {
      setIsVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "200px" },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!isVisible || !canvas) {
      return;
    }

    let isCancelled = false;
    let cancelRender: (() => void) | undefined;
    setIsRendering(true);
    setError(null);

    async function renderPage() {
      try {
        const pdfPage = await document.getPage(page.pageIndex + 1);
        if (isCancelled) {
          return;
        }
        const renderCanvas = canvasRef.current;
        if (!renderCanvas) {
          return;
        }

        const viewport = pdfPage.getViewport({
          scale: 0.45,
          rotation: (pdfPage.rotate + page.rotation) % 360,
        });
        renderCanvas.width = Math.ceil(viewport.width);
        renderCanvas.height = Math.ceil(viewport.height);
        const renderTask = pdfPage.render({ canvas: renderCanvas, viewport });
        cancelRender = () => renderTask.cancel();
        await renderTask.promise;
        if (!isCancelled) {
          setIsRendering(false);
        }
      } catch (renderError: unknown) {
        if (!isCancelled) {
          setError(errorMessage(renderError));
          setIsRendering(false);
        }
      }
    }

    void renderPage();
    return () => {
      isCancelled = true;
      cancelRender?.();
    };
  }, [document, isVisible, page.pageIndex, page.rotation]);

  return (
    <div
      ref={containerRef}
      className="flex min-h-56 flex-col items-center justify-center gap-2 overflow-hidden bg-bg p-3"
    >
      {error ? (
        <p aria-live="polite" className="text-center text-sm text-danger">
          {error}
        </p>
      ) : (
        <>
          <canvas
            ref={canvasRef}
            aria-label={`Preview of PDF page ${page.pageIndex + 1}`}
            className="h-auto max-h-80 max-w-full object-contain"
            role="img"
          />
          {isRendering && (
            <p aria-live="polite" className="text-sm text-muted">
              {isVisible ? "Loading preview…" : "Preview loads when nearby."}
            </p>
          )}
        </>
      )}
      {!isVisible && (
        <span className="sr-only">Page preview loads when it is nearby.</span>
      )}
    </div>
  );
}
