"use client";

import { Volume2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";

const SOUND = "/audio/haytcharr-hr.mp3";

/** If the recording cannot play, let the device say the two letters, in a British voice when it has one. */
function speakInstead(done: () => void) {
  if (typeof window.speechSynthesis === "undefined") return false;
  const line = new SpeechSynthesisUtterance("H. R.");
  const british = window.speechSynthesis.getVoices().filter((v) => v.lang.replace("_", "-") === "en-GB");
  line.lang = "en-GB";
  line.voice = british.find((v) => /female|kate|serena|martha|sonia|libby|hazel|susan/i.test(v.name)) ?? british[0] ?? null;
  line.rate = 0.85;
  line.onend = done;
  line.onerror = done;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(line);
  return true;
}

/** Plays how the name is said: a recorded British woman's voice, so it sounds the same on every phone and computer. */
export function SayIt({ compact = false }: { compact?: boolean }) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const [state, setState] = useState<"idle" | "playing" | "failed">("idle");

  useEffect(() => () => audio.current?.pause(), []);

  const play = () => {
    const sound = (audio.current ??= new Audio(SOUND));
    const failed = () => {
      if (audio.current !== sound) return; // onerror and play() can both report the same failure
      audio.current = null; // start fresh next time: a broken player never recovers by itself
      if (!speakInstead(() => setState("idle"))) setState("failed");
    };
    sound.onended = () => setState("idle");
    sound.onerror = failed;
    sound.currentTime = 0;
    setState("playing");
    sound.play().catch(failed);
  };

  const icon = (
    <span className={`say-waves relative grid place-items-center ${state === "playing" ? "say-on" : ""}`} aria-hidden="true">
      <Volume2 size={compact ? 18 : 30} strokeWidth={2.2} />
    </span>
  );

  return (
    <>
      {compact ? (
        <button type="button" onClick={play} aria-label="Hear the name" className="grid h-11 w-11 cursor-pointer place-items-center rounded-full text-brand-dark hover:bg-brand-soft">
          {icon}
        </button>
      ) : (
        <button type="button" onClick={play} aria-label="Hear how to say haytcharr" className="springy grid h-20 w-20 shrink-0 cursor-pointer place-items-center rounded-full bg-brand-dark text-white hover:bg-dark">
          {icon}
        </button>
      )}
      <span role="status" className={state === "failed" && !compact ? "text-sm text-body" : "sr-only"}>
        {state === "failed" ? "Sound could not play. Say it like the letters H R." : ""}
      </span>
    </>
  );
}
