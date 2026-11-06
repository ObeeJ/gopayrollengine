import { Suspense } from "react";
import { Insights } from "./insights";

export const instant = false;

export default function InsightsPage() {
  return (
    <Suspense>
      <Insights />
    </Suspense>
  );
}
