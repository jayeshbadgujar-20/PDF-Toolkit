import { useState } from "react";
import { useRegisterSW } from "virtual:pwa-register/react";

const buttonClass =
  "min-h-11 rounded-lg border border-border px-3 text-sm text-text outline-none focus-visible:ring-2 focus-visible:ring-accent";

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Unknown service worker error.";
}

export function PwaStatus() {
  const [registrationError, setRegistrationError] = useState<string | null>(
    null,
  );
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    offlineReady: [offlineReady, setOfflineReady],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisterError: (error: unknown) => {
      setRegistrationError(
        `Offline support could not be enabled: ${errorMessage(error)}`,
      );
    },
  });

  async function applyUpdate() {
    setRegistrationError(null);
    try {
      await updateServiceWorker();
    } catch (error: unknown) {
      setRegistrationError(`Update failed: ${errorMessage(error)}`);
    }
  }

  if (!offlineReady && !needRefresh && !registrationError) {
    return null;
  }

  return (
    <aside
      aria-label="Offline app status"
      className="fixed inset-x-4 bottom-4 z-50 mx-auto max-w-xl rounded-lg border border-border bg-surface p-4 text-sm text-text"
    >
      {registrationError && (
        <p aria-live="assertive" className="mb-3 text-danger" role="alert">
          {registrationError}
        </p>
      )}
      {offlineReady && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p aria-live="polite" role="status">
            PDF Toolkit is ready to open offline. PDF files are not cached.
          </p>
          <button
            className={buttonClass}
            onClick={() => setOfflineReady(false)}
            type="button"
          >
            Dismiss
          </button>
        </div>
      )}
      {needRefresh && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p aria-live="polite" role="status">
              An update is available.
            </p>
            <p className="mt-1 text-muted">
              Updating reloads this tab. Finish or download any work first.
            </p>
          </div>
          <div className="flex gap-2">
            <button className={buttonClass} onClick={() => void applyUpdate()} type="button">
              Update now
            </button>
            <button
              className={buttonClass}
              onClick={() => setNeedRefresh(false)}
              type="button"
            >
              Later
            </button>
          </div>
        </div>
      )}
    </aside>
  );
}
