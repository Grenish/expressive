"use client";

import * as React from "react";
import { HeartIcon, MusicNotesIcon, PauseIcon, SkipForwardIcon } from "@phosphor-icons/react/ssr";
import { Button } from "@/registry/components/button";
import { ColorDial, ColorPicker } from "@/registry/components/color-picker";
import { FilterChip } from "@/registry/components/chip";
import { LinearProgress } from "@/registry/components/progress";
import { Shape } from "@/registry/components/shape";
import { Switch } from "@/registry/components/switch";
import { type ColorRoles, generateScheme, toKebab } from "@/registry/tokens/colors";

const seeds = ["#d9446f", "#e4682f", "#e0b01f", "#2f9e5f", "#1f8fb8", "#3f6fe0", "#8450d8"];

export function ColorPickerDemo() {
  const [seed, setSeed] = React.useState("#d9446f");
  const [label, setLabel] = React.useState("#3f6fe0");
  return (
    <div className="flex w-full max-w-3xl flex-col gap-8">
      <div className="grid items-center justify-items-center gap-8 md:grid-cols-[17.5rem_1fr]">
        <ColorDial value={seed} onValueChange={setSeed} swatches={seeds} />
        <Themed seed={seed} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <ColorPicker label="Label color" value={label} onValueChange={setLabel} swatches={seeds} supportingText="Shown next to the calendar’s name" />
        <ColorPicker label="Highlight" variant="outlined" alpha defaultValue="#ffd23f80" supportingText="With opacity" />
      </div>
    </div>
  );
}

/** A few components in a theme of their own, made from the picked color. */
function Themed({ seed }: { seed: string }) {
  const id = React.useId();
  // Making a theme takes a moment: the wheel comes first.
  const { light, dark } = generateSchemeOf(React.useDeferredValue(seed));
  const css = (roles: ColorRoles) => Object.entries(roles).map(([role, value]) => `--ex-color-${toKebab(role)}:${value}`).join(";");
  const [liked, setLiked] = React.useState(true);
  return (
    <div data-seeded={id} className="flex w-full max-w-sm flex-col gap-5 rounded-shape-extra-large bg-surface-container p-6 text-on-surface">
      <style>{`[data-seeded="${id}"]{${css(light)}}.dark [data-seeded="${id}"]{${css(dark)}}`}</style>
      <div className="flex items-center gap-4">
        <span className="relative grid size-20 shrink-0 place-items-center text-on-tertiary-container">
          <Shape name="cookie-9" className="absolute inset-0 size-full text-tertiary-container" />
          <MusicNotesIcon weight="fill" className="relative size-9" />
        </span>
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-title-large-emphasized">Slow Ferry</span>
          <span className="truncate text-body-medium text-on-surface-variant">The Tidewaters</span>
        </span>
      </div>
      <LinearProgress wavy value={62} aria-label="Played" />
      <div className="flex items-center gap-2">
        <Button size="icon-md" width="wide" aria-label="Pause">
          <PauseIcon weight="fill" />
        </Button>
        <Button size="icon-md" variant="tonal" aria-label="Next song">
          <SkipForwardIcon weight="fill" />
        </Button>
        <Button size="icon-md" variant="standard" aria-label="Like" aria-pressed={liked} onClick={() => setLiked(!liked)} className="ms-auto text-primary">
          <HeartIcon weight={liked ? "fill" : "bold"} />
        </Button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <FilterChip defaultPressed>Calm</FilterChip>
        <FilterChip>Lively</FilterChip>
        <label className="ms-auto flex items-center gap-3 text-body-medium">
          Repeat
          <Switch defaultChecked />
        </label>
      </div>
    </div>
  );
}

let last: { seed: string; scheme: ReturnType<typeof generateScheme> } | undefined;
function generateSchemeOf(seed: string) {
  if (last?.seed !== seed) last = { seed, scheme: generateScheme({ seed }) };
  return last.scheme;
}
