"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowUpRightIcon, PauseIcon, PlayIcon, SpeakerHighIcon } from "@phosphor-icons/react/ssr";
import { Icon } from "@/components/icons";
import { ToggleButton } from "@/registry/components/button";
import { ButtonGroup } from "@/registry/components/button-group";
import { Loading } from "@/registry/components/loading";
import { Shape } from "@/registry/components/shape";
import { Slider } from "@/registry/components/slider";
import { shapeLabels } from "@/registry/tokens/material-shapes";

function Sample({ title, slug, colors, children }: { title: string; slug: string; colors: string; children: ReactNode }) {
  return (
    <div className={`flex min-w-0 flex-col rounded-[1.75rem] px-5 pb-4 sm:rounded-[2rem] sm:px-6 sm:pb-5 ${colors}`}>
      <div className="grid h-44 place-items-center sm:h-52">{children}</div>
      <Link
        href={`/docs/components/${slug}`}
        prefetch={false}
        className="focus-ring group flex items-center justify-between rounded-shape-small font-display text-lg font-semibold tracking-tight"
      >
        {title}
        <ArrowUpRightIcon aria-hidden weight="bold" className="size-5 transition-transform spring-spatial-fast group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
      </Link>
    </div>
  );
}

const shapes = ["flower", "soft-burst", "heart", "clover-4", "cookie-9", "puffy-diamond"] as const;

function Morph() {
  const [index, setIndex] = useState(0);
  const name = shapes[index]!;
  return (
    <button
      type="button"
      className="focus-ring group relative size-32 cursor-pointer rounded-full transition-transform spring-spatial-fast active:scale-90"
      onClick={() => setIndex((i) => (i + 1) % shapes.length)}
      aria-label={`Change shape, currently ${shapeLabels[name]}`}
    >
      <Shape name={name} className="absolute inset-0 size-full -translate-x-5 -rotate-12 text-[#69daba] transition-transform spring-spatial-default group-hover:-translate-x-7" />
      <Shape name={name} className="absolute inset-0 size-full text-[#13b68b]" />
      <Shape name={name} className="absolute inset-0 size-full translate-x-5 rotate-12 text-[#006653] transition-transform spring-spatial-default group-hover:translate-x-7" />
    </button>
  );
}

function ProgressDemo() {
  const [value, setValue] = useState(68);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => setValue((v) => (v + 1) % 101), 85);
    return () => window.clearInterval(id);
  }, [playing]);

  const Glyph = playing ? PauseIcon : PlayIcon;
  return (
    <div className="relative grid place-items-center">
      <Loading variant="wavy" value={value} size={60} className="scale-[1.9]" aria-label="Demo progress" />
      <button
        type="button"
        className="focus-ring absolute grid size-16 cursor-pointer place-items-center rounded-full bg-[#ffcb44] transition-transform spring-spatial-fast hover:scale-110 active:scale-90"
        onClick={() => setPlaying(!playing)}
        aria-label={playing ? "Pause progress" : "Play progress"}
      >
        <Glyph weight="fill" aria-hidden className="size-7" />
      </button>
    </div>
  );
}

/** Independent example palettes show how the same tokens look across different brands. */
export function Samples() {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 lg:gap-4" data-md-skip="">
      <Sample
        title="Sliders" slug="slider"
        colors="bg-[#e9e1ff] text-[#37266d] [--ex-color-primary:#6642d1] [--ex-color-secondary-container:#cbb9ff] [--ex-color-on-primary:white] [--ex-color-on-secondary-container:#37266d]"
      >
        <div className="grid w-full max-w-64 gap-2">
          <Slider size="md" defaultValue={70} thumbLabels={["Volume"]} icon={<SpeakerHighIcon weight="fill" />} valueIndicator />
          <Slider size="md" defaultValue={42} thumbLabels={["Brightness"]} icon={<Icon name="sun" />} valueIndicator />
        </div>
      </Sample>
      <Sample title="Shapes" slug="shape" colors="bg-[#ccf5e6] text-[#004e3c]">
        <Morph />
      </Sample>
      <Sample
        title="Icon buttons" slug="button"
        colors="bg-[#ffdfeb] text-[#7e173e] [--ex-color-surface-container:#ffb9d4] [--ex-color-on-surface-variant:#9f154e] [--ex-color-primary:#c51c5e] [--ex-color-on-primary:white]"
      >
        <ButtonGroup aria-label="Reactions" size="md">
          {(["favorite", "star", "bolt"] as const).map((icon) => (
            <ToggleButton key={icon} size="icon-md" aria-label={icon} defaultPressed={icon === "favorite"} className="[&_svg]:size-7">
              <Icon name={icon} />
            </ToggleButton>
          ))}
        </ButtonGroup>
      </Sample>
      <Sample
        title="Progress" slug="loading"
        colors="bg-[#fff0bc] text-[#663700] [--ex-color-primary:#ac5700] [--ex-color-secondary-container:#ffda76]"
      >
        <ProgressDemo />
      </Sample>
    </div>
  );
}
