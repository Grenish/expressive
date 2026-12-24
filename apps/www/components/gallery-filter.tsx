"use client";

import { cn } from "@/registry/lib/utils";

export function GalleryFilter({ label, categories, value, onChange }: {
  label: string;
  categories: string[];
  value: string;
  onChange: (category: string) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1.5 max-[380px]:gap-1 sm:gap-2">
      {["All", ...categories].map((category) => (
        <button
          key={category}
          type="button"
          aria-pressed={value === category}
          onClick={() => onChange(category)}
          className={cn(
            "focus-ring min-h-10 min-w-9 cursor-pointer rounded-full px-2.5 text-xs max-[400px]:px-2 max-[380px]:px-1.5 font-medium sm:text-sm transition-colors sm:px-5",
            value === category ? "bg-(--landing-ink) text-surface-container-lowest dark:text-surface" : "bg-on-surface/5 hover:bg-on-surface/10",
          )}
        >
          {category}
        </button>
      ))}
    </div>
  );
}
