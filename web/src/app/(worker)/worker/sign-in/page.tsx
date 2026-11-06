import type { Metadata } from "next";
import { WorkerSignIn } from "./worker-sign-in";

export const metadata: Metadata = { title: "Staff sign in · Prometheus" };

export default function Page() {
  return <WorkerSignIn />;
}
