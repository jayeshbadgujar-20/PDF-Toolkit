import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ToolNavigation } from "./ToolNavigation";

interface ToolLayoutProps {
  children: ReactNode;
}

export function ToolLayout({ children }: ToolLayoutProps) {
  return (
    <div className="flex min-h-screen flex-col bg-bg text-text">
      <a
        className="sr-only rounded-lg bg-surface p-3 text-text focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:ring-2 focus:ring-accent"
        href="#main-content"
      >
        Skip to content
      </a>
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex max-w-6xl flex-col gap-5 px-4 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-8 sm:py-6">
          <div className="flex items-center justify-between gap-4">
            <Link
              aria-label="PDF Toolkit home"
              className="flex min-w-0 items-center gap-3 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-accent"
              to="/"
            >
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent text-surface">
                <svg
                  aria-hidden="true"
                  className="size-6"
                  fill="none"
                  viewBox="0 0 24 24"
                >
                  <path
                    d="M6.75 3.75h7.5l4.5 4.5v12h-12z"
                    stroke="currentColor"
                    strokeLinejoin="round"
                    strokeWidth="1.7"
                  />
                  <path
                    d="M14.25 3.75v4.5h4.5M9.75 12h6M9.75 15.5h6M9.75 19h4"
                    stroke="currentColor"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="1.7"
                  />
                </svg>
              </span>
              <span className="min-w-0">
                <span className="block truncate text-base font-semibold tracking-tight text-text">
                  PDF Toolkit
                </span>
                <span className="block text-xs text-muted">
                  Private PDF workspace
                </span>
              </span>
            </Link>
            <span className="hidden rounded-full border border-border bg-bg px-3 py-1.5 text-xs font-medium text-muted sm:inline-flex">
              Files stay on your device
            </span>
          </div>
          <ToolNavigation />
        </div>
      </header>
      <main
        className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 py-8 sm:px-8 sm:py-12"
        id="main-content"
      >
        {children}
      </main>
      <footer className="border-t border-border bg-surface">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-5 text-sm sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <p className="font-medium text-text">Private by design</p>
          <p className="text-muted">
            PDFs are processed in your browser and are never uploaded.
          </p>
        </div>
      </footer>
    </div>
  );
}
