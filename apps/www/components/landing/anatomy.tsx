"use client";

import { useState } from "react";
import { Icon } from "@/components/icons";
import { Shape } from "@/registry/components/shape";
import { cn } from "@/registry/lib/utils";

const parts = [
  { id: "container", label: "Container", token: "Primary", icon: "palette" },
  { id: "label", label: "Label", token: "On primary", icon: "bold" },
  { id: "shape", label: "Shape", token: "Full to large", icon: "favorite" },
  { id: "state", label: "State layer", token: "8% on hover", icon: "sun" },
  { id: "focus", label: "Focus ring", token: "3px secondary", icon: "search" },
  { id: "motion", label: "Motion", token: "Fast spring", icon: "bolt" },
] as const;

type Part = (typeof parts)[number]["id"];

export function Anatomy() {
  const [active, setActive] = useState<Part>("container");
  const [pressed, setPressed] = useState(false);

  function show(id: Part) {
    setActive(id);
    setPressed(id === "motion");
  }

  return (
    <div className="grid gap-7 md:grid-cols-[2fr_3fr] lg:gap-14">
      <div className="relative isolate grid min-h-56 place-items-center overflow-hidden rounded-[2rem] bg-primary-container/50 md:min-h-[26rem]" aria-hidden="true">
        <Shape name="soft-burst" className="absolute -top-8 -left-7 -z-10 size-32 rotate-12 text-tertiary-container sm:size-44" />
        <Shape name="clover-4" className="absolute -right-6 -bottom-7 -z-10 size-32 -rotate-12 text-primary/25 sm:size-44" />
        <div
          onTransitionEnd={(event) => {
            if (event.propertyName === "scale") setPressed(false);
          }}
          className={cn(
            "relative flex h-22 items-center bg-primary px-9 text-title-large text-on-primary outline-offset-4 outline-secondary transition-[border-radius,scale,box-shadow] spring-spatial-fast",
            active === "shape" || pressed ? "rounded-shape-large" : "rounded-[2.75rem]",
            pressed && "motion-safe:scale-90",
            active === "focus" && "outline-3 outline-solid",
            active === "container" && "ring-8 ring-primary/20",
          )}
        >
          {active === "state" && <span className="absolute inset-0 rounded-[inherit] bg-on-primary opacity-(--ex-state-hover)" />}
          <span className={cn(active === "label" && "underline underline-offset-4")}>Get started</span>
        </div>
      </div>
      <div role="group" aria-label="Button parts" className="grid grid-cols-2 gap-2 sm:gap-3">
        {parts.map(({ id, label, token, icon }) => (
          <button
            type="button"
            key={id}
            aria-pressed={id === active}
            onPointerEnter={(e) => { if (e.pointerType === "mouse") show(id); }}
            onFocus={() => show(id)}
            onClick={() => show(id)}
            className="focus-ring flex cursor-pointer flex-col items-start justify-center rounded-3xl bg-on-surface/5 p-4 text-left transition-colors spring-effects-fast aria-pressed:bg-primary aria-pressed:text-on-primary sm:px-6"
          >
            <Icon name={icon} className="mb-3 size-5" />
            <span className="font-display text-base font-semibold sm:text-xl">{label}</span>
            <span className="text-sm opacity-80">{token}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
