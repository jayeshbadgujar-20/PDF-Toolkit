import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

type ToastType = "success" | "error" | "info";

interface ToastMessage {
  id: number;
  message: string;
  type: ToastType;
}

type ShowToast = (type: ToastType, message: string) => void;

const MAX_VISIBLE_TOASTS = 4;
const SUCCESS_TOAST_DURATION_MS = 5000;
const ToastContext = createContext<ShowToast | null>(null);

const toastTone: Record<ToastType, string> = {
  success: "border-l-accent",
  error: "border-l-danger",
  info: "border-l-border",
};

function toastRole(type: ToastType): "alert" | "status" {
  return type === "error" ? "alert" : "status";
}

function toastAnnouncement(type: ToastType): "assertive" | "polite" {
  return type === "error" ? "assertive" : "polite";
}

interface ToastProviderProps {
  children: ReactNode;
}

export function ToastProvider({ children }: ToastProviderProps) {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const nextIdRef = useRef(0);
  const timersRef = useRef(new Map<number, number>());

  const dismissToast = useCallback((id: number) => {
    const timer = timersRef.current.get(id);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((currentToasts) =>
      currentToasts.filter((toast) => toast.id !== id),
    );
  }, []);

  const showToast = useCallback<ShowToast>(
    (type, message) => {
      const id = nextIdRef.current + 1;
      nextIdRef.current = id;
      setToasts((currentToasts) =>
        [...currentToasts, { id, message, type }].slice(
          -MAX_VISIBLE_TOASTS,
        ),
      );

      if (type === "success") {
        const timer = window.setTimeout(
          () => dismissToast(id),
          SUCCESS_TOAST_DURATION_MS,
        );
        timersRef.current.set(id, timer);
      }
    },
    [dismissToast],
  );

  useEffect(() => {
    const visibleIds = new Set(toasts.map((toast) => toast.id));
    for (const [id, timer] of timersRef.current) {
      if (!visibleIds.has(id)) {
        window.clearTimeout(timer);
        timersRef.current.delete(id);
      }
    }
  }, [toasts]);

  useEffect(
    () => () => {
      for (const timer of timersRef.current.values()) {
        window.clearTimeout(timer);
      }
      timersRef.current.clear();
    },
    [],
  );

  return (
    <ToastContext.Provider value={showToast}>
      {children}
      {toasts.length > 0 && (
        <div
          aria-label="Notifications"
          className="pointer-events-none fixed left-4 right-4 top-4 z-50 mx-auto flex max-w-lg flex-col gap-3 sm:left-auto sm:right-6 sm:mx-0 sm:w-[28rem]"
          role="region"
        >
          {toasts.map((toast) => (
            <div
              aria-atomic="true"
              aria-live={toastAnnouncement(toast.type)}
              className={`pointer-events-auto flex items-start gap-3 rounded-xl border border-border border-l-4 ${toastTone[toast.type]} bg-surface p-4 text-text`}
              key={toast.id}
              role={toastRole(toast.type)}
            >
              <p className="min-w-0 flex-1 whitespace-pre-line text-sm leading-6">
                {toast.message}
              </p>
              <button
                aria-label="Dismiss notification"
                className="min-h-11 shrink-0 rounded-lg px-3 text-sm text-muted outline-none hover:bg-bg hover:text-text focus-visible:ring-2 focus-visible:ring-accent"
                onClick={() => dismissToast(toast.id)}
                type="button"
              >
                Dismiss
              </button>
            </div>
          ))}
        </div>
      )}
    </ToastContext.Provider>
  );
}

export function useToast(): ShowToast {
  const showToast = useContext(ToastContext);
  if (!showToast) {
    throw new Error("useToast must be used inside a ToastProvider.");
  }
  return showToast;
}
