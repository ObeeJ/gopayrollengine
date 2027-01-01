import { SayIt } from "@/components/ui/say-it";
import { Cascade } from "@/components/ui/motion";

const WORDS = [
  { title: "Same as", note: "synonyms", words: ["payday", "peace of mind", "on time"] },
  { title: "Opposite of", note: "antonyms", words: ["late salary", "loan app", "“please, next week”"] },
];

/** The name as a dictionary entry: how to say it, what it means, two examples, and words like and unlike it. */
export function Dictionary() {
  return (
    <Cascade className="grid gap-8 py-14 lg:grid-cols-[1fr_1.15fr] lg:gap-16 lg:py-20">
      <div className="item flex items-center gap-5 self-start">
        <SayIt />
        <div className="min-w-0">
          <h2 className="text-4xl font-semibold tracking-tight text-dark sm:text-5xl lg:text-6xl">
            haytch<span className="font-extrabold text-brand">ar</span><span className="font-extrabold text-accent">r</span>
          </h2>
          <p className="mt-2 text-lg text-body">
            <span lang="en-US-fonipa" className="font-sans text-dark">/ˌeɪtʃ ˈɑːr/</span>
            <span className="mx-2" aria-hidden="true">·</span>
            <span>say “aitch-ar”, like <strong className="font-semibold text-dark">HR</strong></span>
          </p>
        </div>
      </div>
      <div className="item">
        <p className="text-xl leading-snug text-dark lg:text-2xl">
          <em className="mr-2 text-base text-body">noun</em>
          The easy way to pay everyone who works for you, all at once.
        </p>
        <ul className="mt-5 space-y-2 border-l-2 border-brand-line pl-4 text-base italic text-body lg:text-lg">
          <li>“It is payday, and haytcharr has paid everybody.”</li>
          <li>“I needed money on the 15th, so I collected my pay early on haytcharr.”</li>
        </ul>
        <dl className="mt-6 grid gap-4 sm:grid-cols-2">
          {WORDS.map(({ title, note, words }) => (
            <div key={title}>
              <dt className="font-semibold text-dark">{title} <span className="text-sm font-normal text-body">({note})</span></dt>
              <dd className="mt-1 text-body">{words.join(", ")}</dd>
            </div>
          ))}
        </dl>
      </div>
    </Cascade>
  );
}
