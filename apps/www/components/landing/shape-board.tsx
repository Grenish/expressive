"use client";

import { useState } from "react";
import { Shape } from "@/registry/components/shape";
import { type MaterialShapeName, shapeLabels, shapeNames, shapePaths } from "@/registry/tokens/material-shapes";
import { cn } from "@/registry/lib/utils";

const colors = [
  "bg-[#e9e1ff] text-[#6642d1]",
  "bg-[#ccf5e6] text-[#006653]",
  "bg-[#ffdfeb] text-[#c51c5e]",
  "bg-[#fff0bc] text-[#ac5700]",
];

export function ShapeBoard() {
  const [name, setName] = useState<MaterialShapeName>("flower");
  const color = colors[shapeNames.indexOf(name) % colors.length];
  return (
    <div className="grid gap-7 md:grid-cols-[2fr_3fr] lg:gap-14">
      <div className={cn("flex flex-col items-center justify-center gap-6 rounded-[2rem] p-6 transition-colors spring-effects-default", color)}>
        <Shape name={name} className="size-40 sm:size-56" />
        <span aria-live="polite" className="font-display text-xl font-bold">{shapeLabels[name]}</span>
      </div>
      <ul className="grid grid-cols-7 content-center gap-1.5 sm:gap-2" aria-label="Material 3 Expressive shapes">
        {shapeNames.map((shape, i) => (
          <li key={shape}>
            <button
              type="button"
              aria-label={shapeLabels[shape]}
              aria-pressed={name === shape}
              onPointerEnter={() => setName(shape)}
              onFocus={() => setName(shape)}
              onClick={() => setName(shape)}
              className={cn(
                "focus-ring grid aspect-square max-h-18 w-full cursor-pointer place-items-center rounded-xl transition-transform spring-spatial-fast hover:scale-105 aria-pressed:rounded-full aria-pressed:ring-2 aria-pressed:ring-current sm:rounded-2xl",
                colors[i % colors.length],
              )}
            >
              <svg viewBox="0 0 100 100" aria-hidden="true" className="size-[62%]">
                <path d={shapePaths[shape]} fill="currentColor" />
              </svg>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
