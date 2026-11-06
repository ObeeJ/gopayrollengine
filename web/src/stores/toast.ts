import { create } from "zustand";

export type Toast = { id: number; message: string; tone: "success" | "error" };
type State = { toasts: Toast[]; push: (message: string, tone?: Toast["tone"]) => void; dismiss: (id: number) => void };

let next = 1;
export const useToasts = create<State>((set, get) => ({
  toasts: [],
  push: (message, tone = "success") => {
    const id = next++;
    set((s) => ({ toasts: [...s.toasts.slice(-3), { id, message, tone }] }));
    setTimeout(() => get().dismiss(id), 4500);
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));
