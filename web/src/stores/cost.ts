import { create } from "zustand";

/** The landing page's cost strip and calculator share these two numbers. */
export const useCost = create<{
  staff: number;
  salaryNaira: number;
  setStaff: (n: number) => void;
  setSalaryNaira: (n: number) => void;
}>((set) => ({
  staff: 25,
  salaryNaira: 70_000,
  setStaff: (staff) => set({ staff }),
  setSalaryNaira: (salaryNaira) => set({ salaryNaira }),
}));
