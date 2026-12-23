"use client";

import { useSeason } from "@/lib/playground";
import { cn } from "@/registry/lib/utils";

/** Two pine leaves and a berry. */
export function Sprig({ className }: { className?: string }) {
  if (!useSeason().active) return null;
  return (
    <svg aria-hidden="true" data-md-skip="" viewBox="0 0 18 12" className={cn("season-sprig", className)}>
      <path d="M9 8.5C6.5 9.6 2.6 8.7.8 4.6 4.8 3.4 8 5 9 8.5Z" />
      <path d="M9 8.5C8.6 5.6 11.4 2 16.4 2.2 16.6 6.4 13 9.4 9 8.5Z" />
      <circle cx="8.8" cy="8.9" r="2.6" />
    </svg>
  );
}
