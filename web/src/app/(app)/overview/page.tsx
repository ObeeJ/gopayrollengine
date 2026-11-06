import type { Metadata } from "next";
import { Overview } from "./overview";

export const metadata: Metadata = { title: "Overview · Prometheus" };

// These pages sit behind sign-in and render on the client once we know who the
// person is, so there is no static shell to validate for instant navigation.
export const instant = false;

export default function OverviewPage() {
  return <Overview />;
}
