"use client";

// Small confirmations at the bottom of the screen, with Undo for anything reversible.
import { createContext, useCallback, useContext, useRef, useState } from "react";
import { X } from "lucide-react";

type Toast = { id: number; message: string; tone: "success" | "error"; undo?: () => Promise<void> | void };
type Ctx = { show: (message: string, opts?: { undo?: Toast["undo"]; tone?: Toast["tone"] }) => void };

const ToastCtx = createContext<Ctx>({ show: () => {} });

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const next = useRef(1);

  const dismiss = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);
  const show = useCallback<Ctx["show"]>((message, opts) => {
    const id = next.current++;
    setToasts((t) => [...t.slice(-2), { id, message, tone: opts?.tone ?? "success", undo: opts?.undo }]);
    setTimeout(() => dismiss(id), opts?.undo ? 7000 : 4000);
  }, [dismiss]);

  return (
    <ToastCtx.Provider value={{ show }}>
      {children}
      <div className="no-print pointer-events-none fixed inset-x-0 bottom-4 z-50 flex flex-col items-center gap-2 px-4" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} role="status"
               className={`pointer-events-auto flex max-w-lg items-center gap-3 rounded-panel px-4 py-2.5 text-sm shadow-[0_4px_16px_rgba(41,39,36,0.16)] ${t.tone === "error" ? "bg-overdue text-white" : "bg-ink text-white"}`}>
            <span>{t.message}</span>
            {t.undo && (
              <button type="button" className="font-semibold text-[#e9d9a8] hover:text-white"
                      onClick={async () => { dismiss(t.id); await t.undo?.(); }}>
                Undo
              </button>
            )}
            <button type="button" aria-label="Dismiss" className="text-white/60 hover:text-white" onClick={() => dismiss(t.id)}>
              <X size={14} />
            </button>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

export const useToast = () => useContext(ToastCtx);
