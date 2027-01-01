import type { Metadata } from "next";
import { SignUpForm } from "./sign-up-form";

export const metadata: Metadata = { title: "Set up my business · Haytcharr" };

export default function SignUpPage() {
  return <SignUpForm />;
}
