import { Reveal } from "@/components/ui/motion";

export function Faqs({ items }: { items: readonly { q: string; a: string }[] }) {
  return (
    <Reveal kind="stagger">
      {items.map((item) => (
        <details key={item.q} className="border-b border-dark py-5 first:pt-0 lg:first:pt-3">
          <summary className="flex cursor-pointer justify-between gap-4 text-lg font-medium text-dark lg:text-xl">{item.q}</summary>
          <p className="mt-3 max-w-xl text-base leading-relaxed text-body">{item.a}</p>
        </details>
      ))}
    </Reveal>
  );
}
