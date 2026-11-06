import type { Metadata } from "next";
import { WorkerSignIn } from "./worker-sign-in";

export const metadata: Metadata = { title: "Staff sign in · Haytcharr" };

export default function Page() {
  return <WorkerSignIn />;
}
