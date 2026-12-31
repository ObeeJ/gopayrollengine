"use client";

import Image from "next/image";
import { useState } from "react";

// Stock photographs from Nappy (CC0). The people in them are not customers, so they are never named or quoted.
const PLACES = [
  {
    src: "/landing/owner.webp",
    alt: "A woman in a green jumper smiling behind her laptop",
    name: "Shops and small businesses",
    line: "Pay your people from your phone or laptop, between customers.",
    position: "object-center",
  },
  {
    src: "/landing/team.webp",
    alt: "A woman leading a planning session at a whiteboard covered in notes",
    name: "Offices and schools",
    line: "Finish salaries before the first meeting of the day.",
    position: "object-[28%_50%]",
  },
  {
    src: "/landing/clinic.webp",
    alt: "A health worker's hands checking a patient's blood pressure",
    name: "Clinics and care homes",
    line: "Staff can collect part of their pay before month-end.",
    position: "object-[42%_50%]",
  },
] as const;

/** Three photographs. The one you point at, tap or tab to opens up. */
export function Workplaces() {
  const [open, setOpen] = useState(0);
  return (
    <div className="flex h-[600px] flex-col gap-2 sm:h-[560px] sm:flex-row sm:gap-3 lg:h-[620px]">
      {PLACES.map((p, i) => {
        const on = i === open;
        return (
          <button
            key={p.src}
            type="button"
            aria-pressed={on}
            onClick={() => setOpen(i)}
            onFocus={() => setOpen(i)}
            onPointerEnter={(e) => e.pointerType === "mouse" && setOpen(i)}
            style={{ flexGrow: on ? 4 : 1 }}
            className="place group relative min-h-0 min-w-0 basis-0 cursor-pointer overflow-hidden bg-dark text-left"
          >
            <Image
              src={p.src}
              alt={p.alt}
              fill
              sizes="(min-width: 640px) 66vw, 100vw"
              className={`object-cover ${p.position} transition-[scale,opacity] duration-1000 ease-out ${on ? "scale-100 opacity-100" : "scale-110 opacity-60"}`}
            />
            <span className="absolute inset-x-0 bottom-0 h-2/3 bg-linear-to-t from-dark/90 to-transparent" aria-hidden="true" />
            <span className="absolute inset-x-0 bottom-0 block p-4 text-white sm:p-6">
              <span className={`block font-medium leading-tight transition-[font-size] duration-500 ${on ? "text-2xl lg:text-4xl" : "text-lg"}`}>{p.name}</span>
              <span className={`grid transition-[grid-template-rows,opacity] duration-500 ${on ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}>
                <span className="overflow-hidden">
                  <span className="block max-w-[36ch] pt-2 text-base leading-snug lg:text-lg">{p.line}</span>
                </span>
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
