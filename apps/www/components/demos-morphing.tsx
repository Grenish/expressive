"use client";

import * as React from "react";
import { ArrowsLeftRightIcon, CursorClickIcon, HeartIcon, HouseIcon, PauseIcon, PlayIcon, PaperPlaneTiltIcon, TextAaIcon } from "@phosphor-icons/react/ssr";
import { Button } from "@/registry/components/button";
import { ConnectedButton, ConnectedButtonGroup } from "@/registry/components/button-group";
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

/** Room for the longest of `words`, whether that's "ill" or "WWW". */
function Stage({ words, children }: { words: readonly string[]; children: React.ReactNode }) {
  const measure = React.useRef<HTMLSpanElement>(null);
  const lines = words.join("\n");
  // Measured once at a fixed size, so it never has to be guessed.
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
  }, [lines]);
  return (
    <div className="relative flex h-[clamp(10rem,45cqi,15rem)] items-center justify-center overflow-clip font-display text-[min(8rem,24cqi)] font-extrabold tracking-[-0.015em] text-primary">
      <span ref={measure} aria-hidden="true" className="invisible absolute text-[100px] tracking-[-0.015em] whitespace-pre">{lines}</span>
      {children}
    </div>
  );
}

/** Pause, scrub from 0 to `end` and change the speed. Give `play` to the Morphing. */
function useTimeline({ end, describe, onMove, onSeek }: {
  end: number;
  describe: (value: number) => string;
  onMove?: (value: number) => void;
  onSeek?: () => void;
}) {
  const [paused, setPaused] = React.useState(false);
  const [seek, setSeek] = React.useState<number>();
  const [speed, setSpeed] = React.useState(0);
  const input = React.useRef<HTMLInputElement>(null);
  const reduced = useReducedMotion();
  const stopped = paused || seek !== undefined;

  function resume() {
    setPaused(false);
    setSeek(undefined);
  }

  function update(value: number) {
    const share = value / end;
    if (input.current) {
      input.current.value = String(Math.round(share * 1000));
      input.current.setAttribute("aria-valuetext", describe(value));
      input.current.style.setProperty("--position", `${share * 100}%`);
    }
    onMove?.(value);
  }

  const controls = !reduced && (
    <div className="flex items-center gap-4">
      <Button
        size="icon"
        title={stopped ? "Play animation" : "Pause animation"}
        aria-label={stopped ? "Play animation" : "Pause animation"}
        onClick={() => (stopped ? resume() : setPaused(true))}
      >
        {stopped ? <PlayIcon weight="fill" /> : <PauseIcon weight="fill" />}
      </Button>
      <input
        type="range"
        ref={input}
        aria-label="Morph position"
        min={0}
        max={1000}
        defaultValue={0}
        onChange={(event) => {
          onSeek?.();
          setSeek((event.currentTarget.valueAsNumber / 1000) * end);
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
  );
  return { controls, resume, play: { paused, progress: seek, duration: (durations["extra-long"] * 2) / speeds[speed]!, onProgressChange: update } };
}

function IconToWord() {
  const [mark, setMark] = React.useState("flower");
  const [word, setWord] = React.useState("Bloom");
  const [target, setTarget] = React.useState<"icon" | "word">();
  const last = React.useRef(0);
  const forward = React.useRef(true);
  const customWord = React.useRef(false);
  const reduced = useReducedMotion();
  const icon = icons.find((item) => item.value === mark);
  const shape = shapes.find((item) => item.value === mark)?.shape ?? "flower";

  const { controls, play, resume } = useTimeline({
    end: 1,
    describe: (value) => `${Math.round(value * 100)}% toward the word`,
    onSeek: () => setTarget(undefined),
    onMove(value) {
      if (value !== last.current) forward.current = value > last.current;
      last.current = value;
      if (!reduced && (target === "word" ? value === 1 : target === "icon" && value === 0)) setTarget(undefined);
    },
  });

  function reverse() {
    const toWord = last.current === 0 || (last.current < 1 && !forward.current);
    setTarget(toWord ? "word" : "icon");
    resume();
  }

  return (
    <>
      <Stage words={[word.trim()]}>
        <Morphing
          {...(icon ? { icon: icon.icon } : { shape })}
          {...play}
          word={word.trim()}
          dir="auto"
          className="shrink-0 font-extrabold"
          show={target}
        />
      </Stage>
      <div className="mx-auto flex w-full max-w-md flex-col gap-5">
        {controls}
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
    </>
  );
}

function WordToWord() {
  const [text, setText] = React.useState("Play, Playful, Joyful, Alive");
  const words = text.split(",").map((word) => word.trim()).filter(Boolean);
  const { controls, play } = useTimeline({
    end: Math.max(1, words.length - 1),
    describe(value) {
      const [from, to] = [words[Math.floor(value + 0.01)], words[Math.ceil(value - 0.01)]];
      return from === to ? from ?? "" : `Between ${from} and ${to}`;
    },
  });
  return (
    <>
      <Stage words={words}>
        <Morphing word={words} {...play} dir="auto" className="shrink-0" />
      </Stage>
      <div className="mx-auto flex w-full max-w-md flex-col gap-5">
        {controls}
        <TextField label="Words, with commas in between" variant="soft" value={text} onChange={(event) => setText(event.currentTarget.value)} />
      </div>
    </>
  );
}

const labels = [
  { off: "Follow", on: "Following", variant: "filled" },
  { off: "Save", on: "Saved", variant: "tonal" },
  { off: "Add to cart", on: "Added", variant: "tonal" },
  { off: "Copy", on: "Copied", variant: "outlined" },
] as const;

function InUse() {
  const [done, setDone] = React.useState<readonly string[]>([]);
  const [paused, setPaused] = React.useState(false);
  const toggle = (label: string) => setDone((all) => (all.includes(label) ? all.filter((other) => other !== label) : [...all, label]));
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-10 py-6">
      <p className="font-display text-[min(3.25rem,9.5cqi)] leading-tight font-extrabold tracking-[-0.015em] whitespace-nowrap">
        We <Morphing word={["design", "build", "ship"]} paused={paused} className="text-primary" /> together.
      </p>
      <div className="grid grid-cols-2 justify-items-center gap-3 @md:flex">
        {labels.map(({ off, on, variant }) => (
          <Button key={off} variant={variant} onClick={() => toggle(off)}>
            <Morphing word={done.includes(off) ? on : off} duration={durations.long * 2} />
          </Button>
        ))}
      </div>
      <Button size="sm" variant="text" onClick={() => setPaused(!paused)}>
        <Morphing word={paused ? "Play" : "Pause"} duration={durations.long * 2} />
      </Button>
    </div>
  );
}

const views = [
  { value: "icon", label: "Icon to word", icon: <HeartIcon weight="bold" />, Example: IconToWord },
  { value: "words", label: "Word to word", icon: <TextAaIcon weight="bold" />, Example: WordToWord },
  { value: "use", label: "In use", icon: <CursorClickIcon weight="bold" />, Example: InUse },
];

export function MorphingDemo() {
  const [current, setCurrent] = React.useState("icon");
  const { Example } = views.find((view) => view.value === current)!;
  return (
    <div className="@container mx-auto flex w-full max-w-lg flex-col items-center gap-6">
      <ConnectedButtonGroup value={[current]} onValueChange={([next]) => next && setCurrent(next)} aria-label="Example">
        {views.map(({ value, label, icon }) => (
          <ConnectedButton key={value} value={value} aria-label={label}>
            {icon}
            <span className="hidden @lg:inline">{label}</span>
          </ConnectedButton>
        ))}
      </ConnectedButtonGroup>
      <div className="flex min-h-70 w-full flex-col @md:min-h-90">
        <Example key={current} />
      </div>
    </div>
  );
}
