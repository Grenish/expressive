"use client";

import { useState } from "react";
import { track } from "@/lib/analytics";
import { usePlayground } from "@/lib/playground";
import { useCopy } from "@/registry/lib/use-copy";
import { Icon } from "@/components/icons";

const tones = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 95, 99, 100] as const;
const palettes = [
  ["primary", "Primary"],
  ["secondary", "Secondary"],
  ["tertiary", "Tertiary"],
  ["neutral", "Neutral"],
  ["neutralVariant", "Neutral variant"],
] as const;

function PaletteRow({ name, label }: { name: typeof palettes[number][0]; label: string }) {
  const { theme } = usePlayground();
  const { copy, copied } = useCopy();
  const [selected, setSelected] = useState(5);
  const [preview, setPreview] = useState<number | null>(null);
  const [lastCopy, setLastCopy] = useState("");
  const colors = theme.colors.palettes[name];
  const tone = tones[preview ?? selected]!;

  async function copyTone(value: typeof tones[number]) {
    if (await copy(colors[value])) {
      setLastCopy(colors[value].toUpperCase());
      track("color_value_copied", { palette: name, tone: value, color: colors[value] });
    }
  }

  return (
    <div className="grid gap-1.5">
      <div className="flex items-center justify-between">
        <span className="font-display text-base font-semibold">{label}</span>
        <button
          type="button"
          aria-label={`Copy current ${label} color`}
          className="focus-ring inline-flex min-h-6 cursor-copy items-center gap-1.5 rounded-full px-2 font-mono text-xs opacity-75 hover:bg-on-surface/6"
          onClick={() => copyTone(tone)}
        >
          {copied ? <>Copied {lastCopy}<Icon name="check" className="size-3.5" /></> : <>{colors[tone].toUpperCase()}<Icon name="copy" className="size-3.5" /></>}
        </button>
        <span role="status" className="sr-only">{copied && `Copied ${lastCopy}`}</span>
      </div>
      <div
        role="group" aria-label={`${label} tones`}
        className="flex rounded-full bg-white ring-1 ring-black/10"
        onPointerLeave={() => setPreview(null)}
      >
        {tones.map((value, i) => (
          <button
            key={value}
            type="button"
            aria-label={`Copy ${label} ${value}, ${colors[value]}`}
            tabIndex={i === selected ? 0 : -1}
            onFocus={() => setSelected(i)}
            onPointerEnter={() => setPreview(i)}
            onClick={() => {
              setSelected(i);
              void copyTone(value);
            }}
            onKeyDown={(event) => {
              const next = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: tones.length - 1 }[event.key];
              if (next === undefined) return;
              event.preventDefault();
              setPreview(null);
              const buttons = event.currentTarget.parentElement!.querySelectorAll("button");
              buttons[(next + tones.length) % tones.length]?.focus();
            }}
            style={{ backgroundColor: colors[value], color: value >= 50 ? "#000" : "#fff" }}
            className="focus-ring h-9 min-w-0 flex-1 cursor-copy font-mono text-[10px] transition-transform spring-spatial-fast first:rounded-l-full last:rounded-r-full hover:z-1 hover:rounded-lg hover:scale-110 focus-visible:z-1 sm:h-11"
          >
            <span className="max-[420px]:sr-only">{value}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

export function PaletteBand() {
  return (
    <div className="grid content-center gap-3">
      {palettes.map(([name, label]) => <PaletteRow key={name} name={name} label={label} />)}
    </div>
  );
}
