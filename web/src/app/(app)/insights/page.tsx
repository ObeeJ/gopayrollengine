import { Suspense } from "react";
import { Insights } from "./insights";

export default function InsightsPage() {
  return (
    <Suspense>
      <Insights />
    </Suspense>
  );
}
