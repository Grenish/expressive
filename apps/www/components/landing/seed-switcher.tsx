"use client";

import { SITE_SEED } from "@/lib/brand";
import { usePlayground, useSeason } from "@/lib/playground";
import { SEASON } from "@/lib/season";
import { Icon } from "@/components/icons";
import { Shape } from "@/registry/components/shape";

const seeds = ["#0B57D0", "#8447DF", "#D53378", "#DD4629", "#F3A316", "#409A3E"];

export function SeedSwitcher() {
  const { state, update } = usePlayground();
  const season = useSeason();
  return (
    <div className="flex flex-col items-center justify-between gap-5 rounded-[2rem] bg-primary-container/50 p-5 sm:p-7 dark:bg-primary-container/25">
      <div className="flex w-full items-center justify-between gap-3">
        <span className="font-display text-xl font-bold">Seed color</span>
        <code className="rounded-full bg-surface-container-lowest/80 px-3 py-1.5 font-mono text-sm text-on-surface">{state.seed.toUpperCase()}</code>
      </div>
      <div aria-hidden="true" className="relative grid w-full max-w-[23rem] place-items-center">
        <Shape name="soft-burst" className="absolute top-[5%] left-[3%] size-[22%] h-auto -rotate-12 text-tertiary" />
        <Shape name="heart" className="absolute right-[2%] bottom-[6%] size-1/5 h-auto rotate-12 text-secondary" />
        <div className="relative aspect-square w-[56%] -rotate-12 text-primary transition-transform spring-spatial-default motion-safe:hover:rotate-6">
          <Shape name="cookie-9" className="size-full" />
          <svg viewBox="0 0 100 100" className="absolute inset-0 size-full fill-current text-on-primary">
            <ellipse cx="41" cy="43" rx="3.4" ry="7" />
            <ellipse cx="59" cy="43" rx="3.4" ry="7" />
            <path d="M33 56 C39 70 61 70 67 56" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
          </svg>
        </div>
      </div>
      <div role="group" aria-label="Seed color" className="flex w-full max-w-[23rem] items-center justify-between gap-1">
        {[season.active ? SEASON.seed : SITE_SEED, ...seeds].map((color) => (
          <button
            key={color}
            type="button"
            aria-label={`Seed ${color}`}
            aria-pressed={state.seed.toUpperCase() === color}
            onClick={() => update({ seed: color })}
            className="focus-ring grid aspect-square w-full max-w-10 cursor-pointer place-items-center rounded-full border border-black/5 text-white transition-transform spring-spatial-fast hover:scale-110 active:scale-90 aria-pressed:outline-2 aria-pressed:outline-offset-2 aria-pressed:outline-on-surface [&:not([aria-pressed=true])>svg]:hidden"
            style={{ backgroundColor: color }}
          >
            <Icon name="check" className="size-1/2 drop-shadow-sm" />
          </button>
        ))}
        <label className="relative aspect-square w-full max-w-10 overflow-hidden rounded-full bg-[conic-gradient(#f2494b,#ffca3b,#39cb92,#3985ed,#9d56ee,#f2494b)] focus-within:outline-2 focus-within:outline-offset-2">
          <Icon name="add" className="absolute inset-0 m-auto size-1/2 text-white" />
          <input
            aria-label="Custom seed color" type="color" value={state.seed}
            onChange={(event) => update({ seed: event.target.value })}
            className="absolute inset-0 size-full cursor-pointer opacity-0"
          />
        </label>
      </div>
    </div>
  );
}
