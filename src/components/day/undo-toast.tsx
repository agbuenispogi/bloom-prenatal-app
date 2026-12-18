"use client";

import { ArrowUUpLeftIcon, XIcon } from "@phosphor-icons/react/ssr";

// A slip of paper at the foot of the page: what was just logged, and a way to take it back.
type ToastLike = { id: number; label: string; undo: readonly unknown[] | null; error: boolean };

export function UndoToast({ toast, onUndo, onDismiss }: { toast: ToastLike | null; onUndo: () => void; onDismiss: () => void }) {
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-40 flex justify-center px-3 md:bottom-6">
      {toast ? (
        <div
          key={toast.id}
          role={toast.error ? "alert" : undefined}
          className="settle-in pointer-events-auto flex min-h-14 w-full max-w-md items-center gap-2 rounded-[16px] bg-ink py-1.5 pr-1.5 pl-4 font-medium text-paper shadow-[0_12px_30px_-10px_rgb(0_0_0/0.4)]"
        >
          <p className={`min-w-0 flex-1 text-base ${toast.error ? "text-[#f9a8c8] dark:text-[#b4235f]" : ""}`}>{toast.label}</p>
          {toast.undo?.length ? (
            <button type="button" onClick={onUndo} className="flex min-h-11 items-center gap-1.5 rounded-[12px] px-3 text-base font-semibold text-[#f9a8c8] dark:text-[#b4235f]">
              <ArrowUUpLeftIcon aria-hidden className="size-5" /> Undo
            </button>
          ) : (
            <button type="button" onClick={onDismiss} aria-label="Dismiss" className="flex size-11 items-center justify-center rounded-[12px] text-paper">
              <XIcon aria-hidden className="size-5" />
            </button>
          )}
        </div>
      ) : null}
    </div>
  );
}
