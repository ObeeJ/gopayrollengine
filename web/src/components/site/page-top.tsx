import { Words } from "@/components/ui/motion";
import { LEAD, WRAP } from "./type";

/** Opening of every public page after the home page. */
export function PageTop({ title, lead }: { title: string; lead: string }) {
  return (
    <section className={`${WRAP} pb-12 pt-16 lg:pb-20 lg:pt-28`}>
      <Words as="h1" className="max-w-5xl text-balance text-[46px] font-bold leading-[1.02] tracking-[-0.045em] text-dark sm:text-7xl lg:text-[88px]" text={title} />
      <p className={`enter mt-6 max-w-2xl ${LEAD}`} style={{ "--d": "350ms" } as React.CSSProperties}>{lead}</p>
    </section>
  );
}
