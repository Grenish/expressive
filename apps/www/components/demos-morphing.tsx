"use client";

import * as React from "react";
import { ArrowsLeftRightIcon, HeartIcon, HouseIcon, PauseIcon, PlayIcon, PaperPlaneTiltIcon } from "@phosphor-icons/react/ssr";
import { Button } from "@/registry/components/button";
import { Morphing } from "@/registry/components/morphing";
import { type SelectItemData, Select, SelectGroup, SelectGroupLabel, SelectItem } from "@/registry/components/select";
import { Shape } from "@/registry/components/shape";
import { TextField } from "@/registry/components/text-field";
import { useReducedMotion } from "@/registry/lib/use-reduced-motion";
import { shapeLabels, shapeNames } from "@/registry/tokens/material-shapes";
import { durations } from "@/registry/tokens/motion";

const icons: { value: string; label: string; word: string; icon: React.ComponentType | React.ReactElement }[] = [
  { value: "like", label: "Heart", word: "Love", icon: HeartIcon },
  { value: "home", label: "House", word: "Home", icon: <HouseIcon weight="bold" /> },
  { value: "send", label: "Plane", word: "Send", icon: <PaperPlaneTiltIcon weight="fill" /> },
  {
    value: "spark", label: "Spark", word: "Surprise",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round">
        <path d="M10 3C11 10 12 12 19 13C12 14 11 16 10 23C9 16 8 14 1 13C8 12 9 10 10 3Z" />
        <path d="M19 1V7M16 4H22" />
      </svg>
    ),
  },
];

const shapes = shapeNames.map((shape) => ({
  value: shape, label: shapeLabels[shape], icon: <Shape name={shape} />, shape,
}));
const groups: { label: string; items: SelectItemData<string>[] }[] = [
  { label: "SVG icons", items: icons.map(({ value, label, icon }) => ({ value, label, icon: React.isValidElement(icon) ? icon : React.createElement(icon) })) },
  { label: "Material shapes", items: shapes },
];
const options = groups.flatMap(({ items }) => items);
const speeds = [1, 0.5, 0.25, 1.5];

export function MorphingDemo() {
  const [mark, setMark] = React.useState("flower");
  const [word, setWord] = React.useState("Bloom");
  const [speed, setSpeed] = React.useState(0);
  const [seek, setSeek] = React.useState<number>();
  const [target, setTarget] = React.useState<"icon" | "word">();
  const timeline = React.useRef<HTMLInputElement>(null);
  const measure = React.useRef<HTMLSpanElement>(null);
  const last = React.useRef(0);
  const forward = React.useRef(true);
  const customWord = React.useRef(false);
  const reduced = useReducedMotion();
  const icon = icons.find((item) => item.value === mark);
  const shape = shapes.find((item) => item.value === mark)?.shape ?? "flower";
  const paused = seek !== undefined;

  // Measure once at a fixed size so both "ill" and "WWW" fit the stage.
  React.useLayoutEffect(() => {
    const sample = measure.current!;
    const fit = () => {
      const ems = sample.getBoundingClientRect().width / 100;
      sample.parentElement!.style.fontSize = `min(8rem, 24cqi, ${90 / Math.max(1, ems)}cqi)`;
    };
    fit();
    const resize = new ResizeObserver(fit);
    resize.observe(sample);
    return () => resize.disconnect();
  }, [word]);

  function update(value: number) {
    if (value !== last.current) forward.current = value > last.current;
    last.current = value;
    const input = timeline.current;
    if (input) {
      input.value = String(Math.round(value * 1000));
      input.setAttribute("aria-valuetext", `${Math.round(value * 100)}% toward the word`);
      input.style.setProperty("--position", `${value * 100}%`);
    }
    if (!reduced && (target === "word" ? value === 1 : target === "icon" && value === 0)) setTarget(undefined);
  }

  function reverse() {
    const toWord = last.current === 0 || (last.current < 1 && !forward.current);
    setTarget(toWord ? "word" : "icon");
    setSeek(undefined);
  }

  return (
    <div className="@container mx-auto w-full max-w-lg">
      <div className="relative flex h-[clamp(10rem,45cqi,15rem)] items-center justify-center overflow-clip font-display text-[min(8rem,24cqi)] font-extrabold tracking-[-0.015em] text-primary">
        <span ref={measure} aria-hidden="true" className="invisible absolute text-[100px] tracking-[-0.015em] whitespace-pre">{word.trim()}</span>
        <Morphing
          {...(icon ? { icon: icon.icon } : { shape })}
          word={word.trim()}
          dir="auto"
          className="shrink-0 font-extrabold"
          duration={(durations["extra-long"] * 2) / speeds[speed]!}
          progress={seek}
          show={target}
          onProgressChange={update}
        />
      </div>
      <div className="mx-auto flex max-w-md flex-col gap-5">
        {!reduced && (
          <div className="flex items-center gap-4">
            <Button
              size="icon"
              title={paused ? "Play animation" : "Pause animation"}
              aria-label={paused ? "Play animation" : "Pause animation"}
              onClick={() => setSeek(paused ? undefined : last.current)}
            >
              {paused ? <PlayIcon weight="fill" /> : <PauseIcon weight="fill" />}
            </Button>
            <input
              type="range"
              ref={timeline}
              aria-label="Morph position"
              min={0}
              max={1000}
              defaultValue={0}
              onChange={(event) => {
                setTarget(undefined);
                setSeek(event.currentTarget.valueAsNumber / 1000);
              }}
              className="focus-ring h-10 min-w-0 flex-1 cursor-ew-resize appearance-none rounded-shape-small bg-transparent bg-[linear-gradient(to_right,var(--ex-color-primary)_var(--position,0%),var(--ex-color-surface-container-highest)_var(--position,0%))] bg-size-[100%_0.375rem] bg-center bg-no-repeat accent-primary [&::-webkit-slider-thumb]:h-7 [&::-webkit-slider-thumb]:w-1.5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-shape-full [&::-webkit-slider-thumb]:bg-primary"
            />
            <Button
              size="sm"
              variant="tonal"
              className="w-16 tabular-nums"
              title="Change playback speed"
              aria-label={`Playback speed ${speeds[speed]}×. Change speed`}
              onClick={() => setSpeed((speed + 1) % speeds.length)}
            >
              {speeds[speed]}×
            </Button>
          </div>
        )}
        <div className="grid grid-cols-[minmax(0,1.15fr)_auto_minmax(0,1fr)] items-center gap-1 @sm:gap-3">
          <Select
            label="Icon"
            variant="soft"
            items={options}
            value={mark}
            onValueChange={(value) => {
              if (!value) return;
              setMark(value);
              if (!customWord.current) setWord(icons.find((item) => item.value === value)?.word ?? (value === "flower" ? "Bloom" : "Surprise"));
            }}
            className="@max-sm:[&_[data-slot=select-leading]]:hidden @max-sm:[&_[data-slot=select-container]]:[--select-indent:0rem]!"
          >
            {groups.map((group) => (
              <SelectGroup key={group.label}>
                <SelectGroupLabel>{group.label}</SelectGroupLabel>
                {group.items.map((item) => <SelectItem key={item.value} value={item.value} icon={item.icon}>{item.label}</SelectItem>)}
              </SelectGroup>
            ))}
          </Select>
          <Button size="icon" variant="standard" aria-label="Reverse direction" title="Reverse direction" onClick={reverse}>
            <ArrowsLeftRightIcon weight="bold" />
          </Button>
          <TextField
            label="Word"
            variant="soft"
            value={word}
            onChange={(event) => {
              setWord(event.currentTarget.value);
              customWord.current = !!event.currentTarget.value.trim();
            }}
          />
        </div>
      </div>
    </div>
  );
}
