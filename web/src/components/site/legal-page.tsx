import { Reveal } from "@/components/ui/motion";
import { PageTop } from "./page-top";
import { WRAP } from "./type";

/** Turn this to true only after a Nigerian lawyer has approved both pages and the company details are filled in. */
const APPROVED = false;
const UPDATED = "1 January 2027";

export type Clause = { id: string; title: string; short: string; points: string[] };

/** Legal text people can read: each part opens with one plain sentence, then the details. */
export function LegalPage({ title, lead, clauses }: { title: string; lead: string; clauses: Clause[] }) {
  return (
    <>
      <PageTop title={title} lead={lead} />
      <div className={`${WRAP} grid gap-10 pb-24 lg:grid-cols-[280px_minmax(0,1fr)] lg:gap-20 lg:pb-32`}>
        <nav aria-label="On this page" className="self-start lg:sticky lg:top-24">
          <p className="text-sm text-body">Last updated {UPDATED}</p>
          {!APPROVED && <p className="mt-3 border-l-4 border-accent bg-white py-1 pl-3 text-sm font-semibold text-dark">Draft. Not in force until our lawyer has checked it.</p>}
          <ol className="mt-4 max-lg:hidden">
            {clauses.map((c) => (
              <li key={c.id}><a href={`#${c.id}`} className="sweep inline-block py-1.5 text-dark">{c.title}</a></li>
            ))}
          </ol>
        </nav>
        <div>
          {clauses.map((c, i) => (
            <Reveal key={c.id}>
              <section id={c.id} className="scroll-mt-24 border-t border-dark py-8 lg:py-10">
                <h2 className="text-2xl font-semibold tracking-tight text-dark lg:text-3xl">{i + 1}. {c.title}</h2>
                <p className="mt-3 max-w-2xl text-lg font-medium leading-snug text-dark">{c.short}</p>
                <ul className="mt-4 max-w-2xl list-disc space-y-2 pl-5 text-base leading-relaxed text-body marker:text-brand">
                  {c.points.map((p) => <li key={p}>{p}</li>)}
                </ul>
              </section>
            </Reveal>
          ))}
        </div>
      </div>
    </>
  );
}
