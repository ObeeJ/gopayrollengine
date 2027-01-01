"use client";

import { useId, useState } from "react";
import { useCost } from "@/stores/cost";
import { prefersLessMotion } from "@/components/ui/motion";

/** One square frame: team size, usual pay, action. Fills in the calculator further down the page. */
export function CostStrip() {
  const id = useId();
  const { setStaff, setSalaryNaira } = useCost();
  const [staff, setLocalStaff] = useState("25");
  const [pay, setPay] = useState("70000");

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        setStaff(Number(staff));
        setSalaryNaira(Number(pay));
        const target = document.getElementById("calculator");
        const calm = prefersLessMotion();
        target?.scrollIntoView({ behavior: calm ? "auto" : "smooth" });
        if (!calm) {
          target?.firstElementChild?.animate(
            [{ boxShadow: "0 0 0 0 rgb(2 132 199 / 0.5)" }, { boxShadow: "0 0 0 18px rgb(2 132 199 / 0)" }],
            { duration: 900, delay: 700, iterations: 2 },
          );
        }
      }}
      className="mx-auto flex w-full max-w-[540px] flex-col border border-dark bg-white text-left sm:h-[52px] sm:flex-row"
    >
      <label htmlFor={`${id}-staff`} className="flex h-[50px] items-center gap-2 bg-canvas pl-4 text-sm text-muted focus-within:bg-brand-soft sm:w-[165px]">
        Workers
        <input
          id={`${id}-staff`}
          type="number"
          inputMode="numeric"
          required
          min={1}
          max={5000}
          value={staff}
          onChange={(e) => setLocalStaff(e.target.value)}
          className="h-full w-full min-w-0 bg-transparent pr-2 text-base font-medium text-dark"
        />
      </label>
      <label htmlFor={`${id}-pay`} className="flex h-[50px] items-center sm:flex-1 gap-2 border-t border-dark bg-canvas pl-4 text-sm text-muted focus-within:bg-brand-soft sm:border-l sm:border-t-0">
        <span className="whitespace-nowrap">Monthly pay ₦</span>
        <input
          id={`${id}-pay`}
          type="number"
          inputMode="numeric"
          required
          min={1000}
          value={pay}
          onChange={(e) => setPay(e.target.value)}
          className="h-full w-full min-w-0 bg-transparent pr-2 text-base font-medium text-dark"
        />
      </label>
      <button type="submit" className="h-[50px] shrink-0 cursor-pointer whitespace-nowrap shine bg-brand-dark px-5 text-sm font-medium text-white hover:bg-dark">
        See my cost
      </button>
    </form>
  );
}
