"use client";

import { CheckCircle2, AlertCircle } from "lucide-react";
import { useToasts } from "@/stores/toast";

export function Toaster() {
  const toasts = useToasts((s) => s.toasts);
  return (
    <div aria-live="polite" className="pointer-events-none fixed bottom-4 right-4 z-[60] flex w-[min(92vw,360px)] flex-col gap-2">
      {toasts.map((t) => (
        <div
          key={t.id}
          role="status"
          className="pointer-events-auto flex animate-slide-in items-start gap-2 rounded-xl border border-line bg-white p-4 text-sm text-ink shadow-lg"
        >
          {t.tone === "success" ? (
            <CheckCircle2 size={18} className="tick mt-0.5 shrink-0 text-brand" aria-hidden="true" />
          ) : (
            <AlertCircle size={18} className="mt-0.5 shrink-0 text-danger" aria-hidden="true" />
          )}
          {t.message}
        </div>
      ))}
    </div>
  );
}
