import type { Metadata } from "next";
import { Onboarding } from "./onboarding";

export const metadata: Metadata = { title: "About your business · Haytcharr" };

export default function OnboardingPage() {
  return <Onboarding />;
}
