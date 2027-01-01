import type { Metadata } from "next";
import { Suspense } from "react";
import { SignInForm } from "./sign-in-form";

export const metadata: Metadata = { title: "Sign in · Haytcharr" };

export default function SignInPage() {
  // useSearchParams needs a Suspense boundary when the page is built ahead of time.
  return (
    <Suspense>
      <SignInForm />
    </Suspense>
  );
}
