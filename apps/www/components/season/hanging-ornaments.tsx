"use client";

import * as React from "react";
import Image from "next/image";
import { useReducedMotion } from "@/registry/lib/use-reduced-motion";
import { startFlurry } from "@/components/season/snowfall";

type Sculpture = "sun" | "star" | "spring" | "heart";

function Art({ name, className }: { name: Sculpture; className: string }) {
  return (
    <Image alt="" src={`/landing/${name}.webp`} width={660} height={660} loading="eager" unoptimized draggable={false} className={className} />
  );
}

/** A push that dies down like a pendulum, on top of whatever sway is already running. */
function swing(element: Element, degrees: number, period: number, swings = 3) {
  // A few quick taps add up; a flood of them doesn't.
  if (element.getAnimations().filter((animation) => animation.id === "swing").length > 2) return;
  const steps = swings * 12;
  element.animate(
    Array.from({ length: steps + 1 }, (_, step) => {
      const t = step / steps;
      const angle = degrees * Math.sin(t * swings * 2 * Math.PI) * Math.exp(-3.2 * t) * (1 - t);
      return { transform: `rotate(${angle.toFixed(3)}deg)` };
    }),
    { id: "swing", duration: period * swings, composite: "add" },
  );
}

/** Which way a tap pushes: away from the side it landed on. */
function push(event: React.MouseEvent) {
  const box = event.currentTarget.getBoundingClientRect();
  return event.clientX < box.left + box.width / 2 ? -1 : 1;
}

/** Closes the sun's right eye, in the image's own pixels. */
function Wink() {
  return (
    <svg viewBox="0 0 660 660" className="season-wink">
      <defs>
        <radialGradient id="season-eyelid">
          <stop offset="0.8" stopColor="#e9ae2b" />
          <stop offset="1" stopColor="#e9ae2b" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="422" cy="290" rx="30" ry="54" transform="rotate(-8 422 290)" fill="url(#season-eyelid)" />
      <path d="M399 299Q419 275 446 291" fill="none" stroke="#17131f" strokeWidth="15" strokeLinecap="round" />
    </svg>
  );
}

const TAPS_TO_WINK = 3;

/**
 * The hero's sculptures on two strings. Phones have no room beside the text for
 * the lower pair, so those rest below it. Tapping one sets it swinging, and the
 * sun has a sense of humor about being poked.
 */
export function HangingOrnaments() {
  const reducedMotion = useReducedMotion();
  const [winking, setWinking] = React.useState(false);
  const taps = React.useRef<number[]>([]);

  React.useEffect(() => {
    if (!winking) return;
    const timer = setTimeout(() => setWinking(false), 650);
    return () => clearTimeout(timer);
  }, [winking]);

  const tapUpper = (event: React.MouseEvent<HTMLElement>, name: Sculpture) => {
    if (reducedMotion) return;
    const strand = event.currentTarget.parentElement!;
    const direction = push(event);
    swing(strand, direction * 7, 1250);
    // The one below trails behind.
    swing(strand.querySelector(".season-lower")!, direction * -6, 950);
    if (name !== "sun") return;
    const now = event.timeStamp;
    taps.current = [...taps.current.filter((time) => now - time < 2500), now];
    if (taps.current.length < TAPS_TO_WINK) return;
    taps.current = [];
    setWinking(true);
    // Phones have no keyboard to type "snow" on.
    startFlurry();
  };
  const tapLower = (event: React.MouseEvent<HTMLElement>) => {
    if (reducedMotion) return;
    const direction = push(event);
    swing(event.currentTarget, direction * 17, 950);
    swing(event.currentTarget.parentElement!, direction * 1.5, 1250);
  };
  const tapResting = (event: React.MouseEvent<HTMLElement>) => {
    if (!reducedMotion) swing(event.currentTarget, push(event) * 14, 600);
  };

  return (
    <div aria-hidden="true" data-md-skip="" className="season-ornaments">
      {([["left", "sun", "spring"], ["right", "star", "heart"]] as const).map(([side, upper, lower]) => (
        <div key={side} className={`season-strand season-strand-${side}`}>
          <span className="season-string" />
          <div className="season-upper" onClick={(event) => tapUpper(event, upper)}>
            <Art name={upper} className="w-full" />
            {upper === "sun" && winking && <Wink />}
          </div>
          <span className="season-ring season-ring-upper" />
          <div className="season-lower" onClick={tapLower}>
            <Art name={lower} className="w-full" />
            <span className="season-ring season-ring-lower" />
          </div>
        </div>
      ))}
      <div className="season-resting season-resting-spring" onClick={tapResting}><Art name="spring" className="w-full" /></div>
      <div className="season-resting season-resting-heart" onClick={tapResting}><Art name="heart" className="w-full" /></div>
    </div>
  );
}
