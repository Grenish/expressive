"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { ArrowUpRightIcon, PauseIcon, PlayIcon } from "@phosphor-icons/react/ssr";
import { MeshGradient } from "@/registry/components/shaders/mesh-gradient";
import { useReducedMotion } from "@/registry/lib/use-reduced-motion";
import { useSeason } from "@/lib/playground";
import type { ShaderSlug } from "@/components/shader-lab";

const AsciiPeaks = dynamic(() => import("@/registry/components/shaders/ascii-peaks").then((m) => m.AsciiPeaks));
const Echo = dynamic(() => import("@/registry/components/shaders/echo").then((m) => m.Echo));
const Silk = dynamic(() => import("@/registry/components/shaders/silk").then((m) => m.Silk));

const effects = {
  "mesh-gradient": "Mesh gradient",
  silk: "Silk",
  echo: "Echo",
  "ascii-peaks": "ASCII Peaks",
} satisfies Partial<Record<ShaderSlug, string>>;

type FeaturedShader = keyof typeof effects;

function Glint({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 100 100" aria-hidden className={`absolute fill-current ${className}`}>
      <path d="M47 5Q50 -5 53 5C60 37 63 40 95 47Q105 50 95 53C63 60 60 63 53 95Q50 105 47 95C40 63 37 60 5 53Q-5 50 5 47C37 40 40 37 47 5Z" />
    </svg>
  );
}

function Lettering() {
  return (
    <h2 id="shaders-title" className="pointer-events-none relative font-display text-[17cqw] leading-none font-extrabold tracking-[-0.015em] select-none">
      <Glint className="top-[8%] -left-[16%] size-[0.5em] -rotate-12" />
      <Glint className="top-[60%] -left-[9%] size-[0.22em] rotate-12" />
      Shaders
      <Glint className="-right-[10%] top-[15%] size-[0.27em] -rotate-12" />
      <Glint className="-right-[19%] bottom-[6%] size-[0.55em] rotate-12" />
    </h2>
  );
}

const mesh = { background: "#4017a2", colors: ["#ff6233", "#cf136e", "#5521ed", "#1c30cb", "#fb3887"] };
const christmasMesh = { background: "#073c34", colors: ["#b33b60", "#00664e", "#852442", "#154f62", "#248971"] };

const stage = "grid size-full place-items-center";

function PosterArt({ effect, playing, palette }: { effect: FeaturedShader; playing: boolean; palette: typeof mesh }) {
  switch (effect) {
    case "echo":
      return (
        <Echo interactive={playing} playing={playing} horizon={0.76} className={`${stage} [&_h2]:drop-shadow-lg`}>
          <Lettering />
        </Echo>
      );
    case "silk":
      return (
        <Silk interactive={playing} playing={playing} className={stage}>
          <Lettering />
        </Silk>
      );
    case "ascii-peaks":
      return (
        <>
          <AsciiPeaks className="size-full" interactive={playing} playing={playing} />
          <div className={`${stage} pointer-events-none absolute inset-0 bg-linear-to-b from-black/10 via-black/45 to-black/10`}>
            <Lettering />
          </div>
        </>
      );
    case "mesh-gradient":
      return (
        <MeshGradient
          {...palette}
          grain={0.24} interactive={playing} playing={playing} className={stage}
        >
          <Lettering />
        </MeshGradient>
      );
  }
}

export function ShaderPoster() {
  const [effect, setEffect] = useState<FeaturedShader>("mesh-gradient");
  const [paused, setPaused] = useState(false);
  const reducedMotion = useReducedMotion();
  const palette = useSeason().active ? christmasMesh : mesh;
  const PlaybackIcon = paused ? PlayIcon : PauseIcon;

  return (
    <div className="@container relative isolate h-[clamp(25rem,48vw,34rem)] overflow-hidden rounded-[2rem] text-white sm:rounded-[2.5rem]" style={{ backgroundColor: palette.background }}>
      <PosterArt palette={palette} effect={effect} playing={!paused && !reducedMotion} />
      <div data-md-skip="" className="absolute inset-x-4 top-4 flex items-center justify-between sm:inset-x-7 sm:top-7">
        <Link href={`/shaders/${effect}`} className="focus-ring group flex h-11 items-center gap-2 rounded-full bg-black/60 px-4 text-sm font-medium hover:bg-black/75">
          {effects[effect]}
          <ArrowUpRightIcon aria-hidden weight="bold" className="size-4 transition-transform spring-spatial-fast group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
        </Link>
        {!reducedMotion && (
          <button
            type="button" aria-label={paused ? "Play shader" : "Pause shader"} onClick={() => setPaused(!paused)}
            className="focus-ring grid size-11 cursor-pointer place-items-center rounded-full bg-black/60 hover:bg-black/75"
          >
            <PlaybackIcon aria-hidden weight="fill" className="size-5" />
          </button>
        )}
      </div>
      <div
        data-md-skip="" role="group" aria-label="Preview a shader"
        className="absolute inset-x-3 bottom-4 mx-auto flex w-fit flex-wrap justify-center gap-0.5 rounded-[1.5rem] bg-black/60 p-1.5 font-medium sm:bottom-7"
      >
        {(Object.keys(effects) as FeaturedShader[]).map((slug) => (
          <button
            key={slug} type="button" aria-pressed={effect === slug} onClick={() => setEffect(slug)}
            className="focus-ring min-h-9 cursor-pointer rounded-full px-2.5 text-xs @max-[22rem]:px-1.5 transition-colors hover:bg-white/15 aria-pressed:bg-white aria-pressed:text-[#1b1724] sm:text-sm lg:px-3"
          >
            {effects[slug]}
          </button>
        ))}
      </div>
    </div>
  );
}
