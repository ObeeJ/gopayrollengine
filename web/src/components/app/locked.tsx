"use client";

import { Lock } from "lucide-react";
import Link from "next/link";
import { Skeleton } from "@/components/ui/card";
import { useOnboarding } from "@/hooks/onboarding";
import { useSession } from "@/stores/auth";

const LINK = "springy inline-flex h-11 items-center justify-center rounded-lg bg-brand-dark px-5 text-sm font-bold text-white hover:bg-dark";

/** What to do next, in the words that fit where the business is in the process. */
export function useSetupStep() {
  const { data } = useOnboarding();
  const { session } = useSession();
  const isAdmin = session?.role === "admin";
  if (data?.status === "pending" && isAdmin && data.email_confirmed === false)
    return { title: "Confirm your email", body: "We need this before we can finish checking your business.", cta: "Confirm my email" };
  if (data?.status === "pending")
    return { title: "We are checking your business", body: "You do not need to do anything. Everything opens here once we finish.", cta: null };
  if (!isAdmin)
    return { title: "Business set-up is not finished", body: "An admin on your team needs to finish it. Then everything opens.", cta: null };
  if (data?.status === "rejected")
    return { title: "We need you to correct something", body: data.review_note ?? "Please check your business details and send them again.", cta: "Correct my details" };
  return { title: "Finish setting up your business", body: "Tell us about your business so we can check it. Paying staff and early pay stay locked until then.", cta: "Finish set-up" };
}

export function SetupLink() {
  const { cta } = useSetupStep();
  return cta ? <Link href="/onboarding" className={LINK}>{cta}</Link> : null;
}

/** Sits on top of every page until the business is verified. */
export function SetupBanner() {
  const { data } = useOnboarding();
  const step = useSetupStep();
  if (!data || data.status === "verified") return null;
  return (
    <section aria-label="Business set-up" className="mb-6 flex flex-wrap items-center justify-between gap-4 border-l-4 border-accent bg-white p-4 shadow-sm sm:px-5">
      <div className="min-w-0 flex-1 basis-64">
        <p className="font-bold text-dark">{step.title}</p>
        <p className="mt-0.5 break-words text-sm text-body">{step.body}</p>
      </div>
      <SetupLink />
    </section>
  );
}

/** Shows its children only to a verified business; everyone else sees what they will get. */
export function Locked({ title, points, children }: { title: string; points: string[]; children: React.ReactNode }) {
  const { data, isFetched } = useOnboarding();
  if (!isFetched) return <Skeleton className="h-48 w-full" />;
  if (!data || data.status === "verified") return children;
  return (
    <section className="card-surface rise rounded-xl border border-line bg-white p-6 sm:p-8">
      <span className="tick grid h-12 w-12 place-items-center rounded-full bg-brand-soft text-brand-dark">
        <Lock size={22} aria-hidden="true" />
      </span>
      <h2 className="mt-4 text-2xl font-bold tracking-tight text-dark">{title}</h2>
      <ul className="mt-3 space-y-2 text-base text-body">
        {points.map((p) => (
          <li key={p} className="flex gap-3">
            <span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" aria-hidden="true" />
            {p}
          </li>
        ))}
      </ul>
      <p className="mt-5 text-sm font-semibold text-dark">This opens when your business is verified.</p>
      <div className="mt-4 empty:hidden"><SetupLink /></div>
    </section>
  );
}
