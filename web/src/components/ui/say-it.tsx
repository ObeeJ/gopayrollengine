"use client";

import { Volume2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";

const SOUND = "/audio/haytcharr-us.mp3";

/** If the recording cannot play, let the device say the two letters, in an American voice when it has one, so the R is heard. */
function speakInstead(done: () => void) {
  if (typeof window.speechSynthesis === "undefined") return false;
  const line = new SpeechSynthesisUtterance("H. R.");
  const american = window.speechSynthesis.getVoices().filter((v) => v.lang.replace("_", "-") === "en-US");
  line.lang = "en-US";
  line.voice = american.find((v) => /female|samantha|zira|jenny|aria|ava|allison/i.test(v.name)) ?? american[0] ?? null;
  line.rate = 0.85;
  line.onend = done;
  line.onerror = done;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(line);
  return true;
}

/**
 * Plays how the name is said: a real woman saying H, then R with the R sounded, the same on every phone and computer.
 * Recording: "Flame, not lame" on Wikimedia Commons (Lingua Libre), CC0, so no credit is required.
 */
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
