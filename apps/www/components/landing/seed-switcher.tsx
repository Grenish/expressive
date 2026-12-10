"use client";

import { SITE_SEED } from "@/lib/brand";
import { usePlayground } from "@/lib/playground";
import { cn } from "@/registry/lib/utils";
import { spec } from "@/components/landing/tokens";

const SEEDS = [SITE_SEED, "#0B57D0", "#B3261E", "#E8710A", "#146C2E", "#7D5260", "#6750A4"];

/*
 * The landing page's seed control: a floating inverse-surface bar of seeds.
 * Picking one re-themes the whole site (it writes the shared playground state).
 * The selected swatch springs from a circle to a rounded square.
 */
export function SeedSwitcher({ className }: { className?: string }) {
  const { state, update } = usePlayground();
  const current = state.seed.toLowerCase();
  return (
    <div
      role="group"
      aria-label="Seed color"
      className={cn(
        "flex items-center gap-3 rounded-shape-extra-large bg-inverse-surface py-3 ps-5 pe-4 text-inverse-on-surface shadow-elevation-3 sm:gap-4",
        className,
      )}
    >
      <span className={cn(spec, "max-sm:hidden")}>seed</span>
      <div className="flex items-center gap-1.5 sm:gap-2">
        {SEEDS.map((color) => (
          <button
            key={color}
            type="button"
            aria-label={`Seed ${color}`}
            aria-pressed={current === color.toLowerCase()}
            onClick={() => update({ seed: color })}
            className="focus-ring size-7 cursor-pointer rounded-pill ring-inverse-on-surface ring-offset-2 ring-offset-inverse-surface transition-[border-radius] spring-spatial-fast [--ex-control-height:1.75rem] aria-pressed:rounded-shape-small aria-pressed:ring-2 sm:size-8 sm:[--ex-control-height:2rem]"
            style={{ backgroundColor: color }}
          />
        ))}
        <label className="relative size-7 cursor-pointer overflow-hidden rounded-shape-full bg-[conic-gradient(#e53935,#fdd835,#43a047,#1e88e5,#8e24aa,#e53935)] focus-within:outline-(length:--ex-focus-ring-width) focus-within:outline-(--ex-focus-ring-color) focus-within:outline-solid sm:size-8">
          <span className="sr-only">Custom seed color</span>
          <input type="color" value={state.seed} onChange={(event) => update({ seed: event.target.value })} className="absolute -inset-2 size-12 cursor-pointer opacity-0" />
        </label>
      </div>
      <code className="font-mono text-[13px] text-inverse-on-surface tabular-nums max-sm:hidden">{state.seed.toUpperCase()}</code>
    </div>
  );
}
