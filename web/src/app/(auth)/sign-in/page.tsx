import type { Metadata } from "next";
import { Suspense } from "react";
import { SignInForm } from "./sign-in-form";

export const metadata: Metadata = { title: "Sign in · Prometheus" };

export default function SignInPage() {
  // useSearchParams needs a Suspense boundary under cacheComponents.
  return (
    <Suspense>
      <SignInForm />
    </Suspense>
  );
}
