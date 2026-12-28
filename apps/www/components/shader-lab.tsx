"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowUpRightIcon, PauseIcon, PlayIcon } from "@phosphor-icons/react/ssr";
import { collectionAction, collectionTitle } from "@/components/landing/tokens";
import { GalleryFilter } from "@/components/gallery-filter";
import { type PaperCardName, paperCards } from "@/components/paper-cards";
import { useRouter } from "next/navigation";
import { Button } from "@/registry/components/button";
import { ConnectedButton, ConnectedButtonGroup } from "@/registry/components/button-group";
import { AsciiBrain, type AsciiBrainProps } from "@/registry/components/shaders/ascii-brain";
import { AsciiDonut, type AsciiDonutProps } from "@/registry/components/shaders/ascii-donut";
import { AsciiHand, type AsciiHandProps } from "@/registry/components/shaders/ascii-hand";
import { AsciiKoi, type AsciiKoiProps } from "@/registry/components/shaders/ascii-koi";
import { AsciiLoong, type AsciiLoongProps } from "@/registry/components/shaders/ascii-loong";
import { AsciiPeaks, type AsciiPeaksProps } from "@/registry/components/shaders/ascii-peaks";
import { AsciiRose, type AsciiRoseProps } from "@/registry/components/shaders/ascii-rose";
import { AsciiPhoenix, type AsciiPhoenixProps } from "@/registry/components/shaders/ascii-phoenix";
import { AsciiReach, type AsciiReachProps } from "@/registry/components/shaders/ascii-reach";
import { AsciiYinYang, type AsciiYinYangProps } from "@/registry/components/shaders/ascii-yin-yang";
import { Echo, type EchoProps } from "@/registry/components/shaders/echo";
import { NeonScript, type NeonScriptProps } from "@/registry/components/shaders/neon-script";
import { Silk, type SilkProps } from "@/registry/components/shaders/silk";
import { useCopy } from "@/registry/lib/use-copy";
import { Ethereal, type EtherealProps } from "@/registry/components/shaders/ethereal";
import { Cloudscape, type CloudscapeProps } from "@/registry/components/shaders/cloudscape";
import { Hedgerow, type HedgerowProps } from "@/registry/components/shaders/hedgerow";
import { Sunset } from "@/registry/components/shaders/sunset";
import { Aurora } from "@/registry/components/shaders/aurora";
import { Meadow } from "@/registry/components/shaders/meadow";
import { Chromatic } from "@/registry/components/shaders/chromatic";
import { Dither, type DitherProps } from "@/registry/components/shaders/dither";
import { DotField } from "@/registry/components/shaders/dot-field";
import { GooBlobs } from "@/registry/components/shaders/goo";
import { Grain } from "@/registry/components/shaders/grain";
import { Guilloche, type GuillocheProps } from "@/registry/components/shaders/guilloche";
import { Halftone } from "@/registry/components/shaders/halftone";
import { Liquid } from "@/registry/components/shaders/liquid";
import { MeshGradient, type MeshGradientProps } from "@/registry/components/shaders/mesh-gradient";
import { MilkyWay, type MilkyWayProps } from "@/registry/components/shaders/milky-way";
import { Nebula, type NebulaProps } from "@/registry/components/shaders/nebula";
import { Umbra, type UmbraProps } from "@/registry/components/shaders/umbra";
import { type CraneState, PaperCrane } from "@/registry/components/shaders/paper-crane";
import { TopoWaves, type TopoWavesProps } from "@/registry/components/shaders/topo-waves";
import { WarpGrid, type WarpGridProps } from "@/registry/components/shaders/warp-grid";
import { Shape } from "@/registry/components/shape";
import { Slider } from "@/registry/components/slider";
import { Switch } from "@/registry/components/switch";
import { TextField } from "@/registry/components/text-field";
import { useElementSize } from "@/registry/lib/shader";
import { useReducedMotion } from "@/registry/lib/use-reduced-motion";
import { cn } from "@/registry/lib/utils";
import { StatusBadge } from "@/components/docs/status-badge";
import { DocsShell } from "@/components/docs/docs-shell";
import { sectionArt } from "@/lib/docs-nav";
import { titles } from "@/lib/site";
import { Icon } from "@/components/icons";
import { trackCopy, trackOnce, trackSettled } from "@/lib/analytics";
import { usePlayground } from "@/lib/playground";

/*
 * One definition per shader (defaults, controls and the scene) drives both
 * views: a tile in the /shaders gallery and the full-screen viewer at
 * /shaders/<name>, which has the shader's docs below it.
 */

export type ShaderSlug =
  | "paper-crane"
  | "umbra"
  | "ethereal"
  | "cloudscape"
  | "milky-way"
  | "guilloche"
  | "nebula"
  | "dither"
  | "ascii-reach"
  | "ascii-phoenix"
  | "ascii-yin-yang"
  | "ascii-loong"
  | "ascii-koi"
  | "ascii-rose"
  | "ascii-brain"
  | "ascii-donut"
  | "ascii-hand"
  | "ascii-peaks"
  | "echo"
  | "neon-script"
  | "silk"
  | "hedgerow"
  | "sunset"
  | "aurora"
  | "meadow"
  | "mesh-gradient"
  | "topo-waves"
  | "dot-field"
  | "warp-grid"
  | "grain"
  | "liquid"
  | "goo"
  | "halftone"
  | "chromatic";

type Value = string | number | boolean;
type Settings = Record<string, Value>;
/** `tile`: a gallery card. `full`: the whole viewport. */
type Mode = "tile" | "full";

type Control =
  | { type: "choice"; key: string; label: string; options: readonly string[]; full?: readonly string[] }
  | { type: "range"; key: string; label: string; min: number; max: number; step: number }
  | { type: "switch"; key: string; label: string }
  | { type: "text"; key: string; label: string; maxLength: number };

interface Lab {
  landscape?: boolean;
  defaults: Settings;
  controls: Control[];
  /** What to try, shown on the stage. */
  hint?: (settings: Settings) => string | undefined;
  /** `set` is there in full screen, for a scene with its own buttons. */
  Stage: (props: { settings: Settings; mode: Mode; set?: (key: string, value: Value) => void }) => React.ReactNode;
}

const str = (value: Value | undefined) => String(value ?? "");
const num = (value: Value | undefined) => Number(value ?? 0);

// ---------------------------------------------------------------------------
// Scenes

const meshPalettes: Record<string, Pick<MeshGradientProps, "colors" | "background">> = {
  // The component's defaults: containers with fixed-dim accents, so dark mode stays moody.
  calm: {},
  vivid: { colors: ["primary-container", "primary", "tertiary-fixed-dim", "secondary-container", "primary-fixed-dim"], background: "primary-container" },
  // Fixed roles don't flip with the theme: always a dark sky with glowing color.
  night: {
    colors: ["on-primary-fixed-variant", "primary-fixed-dim", "on-tertiary-fixed-variant", "tertiary-fixed-dim", "on-secondary-fixed-variant"],
    background: "on-primary-fixed",
  },
};

function MeshStage({ settings }: { settings: Settings; mode: Mode }) {
  return (
    <MeshGradient
      {...meshPalettes[str(settings.palette)]}
      warp={num(settings.warp)}
      grain={num(settings.grain)}
      speed={num(settings.speed)}
      interactive
      className="size-full"
    />
  );
}

const topoPalettes: Record<string, Pick<TopoWavesProps, "colors" | "background">> = {
  theme: {},
  midnight: { colors: ["on-primary-fixed-variant", "primary-fixed-dim", "primary-fixed"], background: "on-primary-fixed" },
  dusk: { colors: ["#3a1f3d", "#8e3b5f", "#e0654f", "#f7b267"], background: "#1b1120" },
};

function TopoStage({ settings }: { settings: Settings; mode: Mode }) {
  return (
    <TopoWaves
      {...topoPalettes[str(settings.palette)]}
      variant={str(settings.variant) as "terrain" | "lines"}
      lines={num(settings.lines)}
      amplitude={num(settings.amplitude)}
      scale={num(settings.scale)}
      speed={num(settings.speed)}
      interactive
      className="size-full"
    />
  );
}

const dotPalettes: Record<string, { color: string; accent: string; background: string }> = {
  surface: { color: "outline-variant", accent: "primary", background: "surface-container-low" },
  tertiary: { color: "outline-variant", accent: "tertiary", background: "surface-container-lowest" },
  midnight: { color: "on-primary-fixed-variant", accent: "primary-fixed-dim", background: "on-primary-fixed" },
};

function DotStage({ settings }: { settings: Settings; mode: Mode }) {
  const pal = dotPalettes[str(settings.palette)] ?? dotPalettes.surface!;
  return (
    <DotField
      shape={str(settings.shape) as "dots" | "diamonds" | "crosses"}
      color={pal.color}
      accent={pal.accent}
      background={pal.background}
      spacing={num(settings.spacing)}
      wave={num(settings.wave)}
      radius={num(settings.radius)}
      speed={num(settings.speed)}
      interactive
      className="size-full"
    />
  );
}

const warpPalettes: Record<string, Pick<WarpGridProps, "color" | "glow" | "background">> = {
  midnight: { color: "primary-fixed-dim", glow: "tertiary-fixed-dim", background: "on-primary-fixed" },
  paper: { color: "primary", glow: "tertiary-fixed-dim", background: "surface-container-lowest" },
  synth: { color: "#6bf1ff", glow: "#ff67b2", background: "#0b0a1f" },
};

function WarpStage({ settings }: { settings: Settings; mode: Mode }) {
  return (
    <WarpGrid
      {...warpPalettes[str(settings.palette)]}
      density={num(settings.density)}
      horizon={num(settings.horizon)}
      relief={num(settings.relief)}
      speed={num(settings.speed)}
      interactive
      className="size-full"
    />
  );
}

function GrainStage({ settings, mode }: { settings: Settings; mode: Mode }) {
  const label = cn("absolute top-4 rounded-shape-full bg-surface-container-lowest/90 px-3 py-1 text-label-large text-on-surface", mode === "full" && "top-24");
  return (
    <div className="relative size-full bg-linear-to-br from-primary via-tertiary-fixed-dim to-primary-container">
      <div className="absolute inset-y-0 right-0 w-1/2">
        <Grain opacity={num(settings.opacity)} size={num(settings.size)} animated={Boolean(settings.animated)} blend={str(settings.blend) as "overlay"} />
      </div>
      <div className="absolute inset-y-0 left-1/2 w-px bg-surface-container-lowest/60" />
      <span className={cn(label, "right-[calc(50%+1rem)]")}>Plain</span>
      <span className={cn(label, "left-[calc(50%+1rem)]")}>Grain</span>
    </div>
  );
}

/** Display type that scales with the stage, and shrinks past eight characters so an edited word stays on one line. */
function wordStyle(mode: Mode, word: string): React.CSSProperties {
  const size = mode === "full" ? "clamp(3rem, 9vw, 9rem)" : "min(15cqw, 5.5rem)";
  return { fontSize: `calc(${size} * ${Math.min(1, 8 / Math.max(word.length, 1)).toFixed(3)})` };
}

/** Full screen: center the subject in the space the controls panel leaves free (the viewer sets --stage-inset). */
const free = (mode: Mode) => mode === "full" && "pr-(--stage-inset) transition-[padding] spring-spatial-default";

function LiquidStage({ settings, mode }: { settings: Settings; mode: Mode }) {
  const word = str(settings.text).trim() || "Liquid";
  return (
    <div className={cn("flex size-full items-center justify-center overflow-hidden bg-surface-container-low", free(mode))}>
      <Liquid
        key={str(settings.trigger)}
        trigger={str(settings.trigger) as "ambient"}
        strength={num(settings.strength)}
        scale={num(settings.scale) * (mode === "full" ? 1.6 : 1)}
        speed={num(settings.speed)}
        radius={mode === "full" ? 220 : 140}
        className="flex items-center gap-[0.2em] px-[0.4em] py-[0.25em] leading-none whitespace-nowrap"
        style={wordStyle(mode, word)}
      >
        <Shape name="flower" className="size-[0.85em] shrink-0 text-tertiary-fixed-dim" />
        <span className="font-display font-semibold tracking-tight text-primary">{word}</span>
      </Liquid>
    </div>
  );
}

function GooStage({ settings, mode }: { settings: Settings; mode: Mode }) {
  return (
    <GooBlobs
      key={num(settings.count)}
      count={num(settings.count) + (mode === "full" ? 3 : 0)}
      strength={num(settings.strength)}
      morphEvery={num(settings.morph)}
      speed={num(settings.speed)}
      interactive
      className="size-full bg-surface-container-low"
    />
  );
}

function HalftoneStage({ settings, mode }: { settings: Settings; mode: Mode }) {
  return (
    <Halftone
      pattern={str(settings.pattern) as "dots"}
      angle={settings.angle === "0°" ? 0 : 45}
      color={str(settings.ink)}
      size={num(settings.size) * (mode === "full" ? 1.4 : 1)}
      contrast={num(settings.contrast)}
      background="surface-container-lowest"
      className="size-full"
    >
      <MeshGradient
        colors={["primary", "tertiary-container", "secondary", "surface-container-lowest", "primary-fixed-dim"]}
        background="surface-container-lowest"
        seed={2}
        speed={1.6}
        className={cn("flex size-full items-center justify-center", free(mode))}
      >
        <Shape name="cookie-9" className="aspect-square h-1/2 w-auto text-on-surface" />
      </MeshGradient>
    </Halftone>
  );
}

function ChromaticStage({ settings, mode }: { settings: Settings; mode: Mode }) {
  const rgb = settings.variant === "rgb";
  const word = str(settings.text).trim() || "Velocity";
  return (
    <div className={cn("flex size-full items-center justify-center overflow-hidden", rgb ? "bg-inverse-surface" : "bg-surface-container-low", free(mode))}>
      <Chromatic
        key={`${str(settings.trigger)}-${str(settings.variant)}`}
        trigger={str(settings.trigger) as "pointer"}
        variant={str(settings.variant) as "tint"}
        amount={num(settings.amount) * (mode === "full" ? 1.8 : 1)}
        className="flex items-center gap-[0.2em] px-[0.4em] py-[0.25em] leading-none whitespace-nowrap"
        style={wordStyle(mode, word)}
      >
        <Shape name="soft-burst" className={cn("size-[0.75em] shrink-0", rgb ? "text-inverse-primary" : "text-primary")} />
        <span className={cn("font-display font-semibold tracking-tight", rgb ? "text-inverse-on-surface" : "text-on-surface")}>{word}</span>
      </Chromatic>
    </div>
  );
}

const sceneControls: Control[] = [
  { type: "range", key: "speed", label: "Speed", min: 0, max: 3, step: 0.25 },
  { type: "switch", key: "interactive", label: "Follow pointer" },
  { type: "switch", key: "playing", label: "Play animation" },
];

const sceneDefaults = { speed: 1, interactive: true, playing: true };

function sceneProps(s: Settings) {
  return { speed: num(s.speed), playing: Boolean(s.playing), interactive: Boolean(s.interactive), className: "size-full touch-pan-y touch-pinch-zoom" };
}

function SilkStage({ settings, mode }: { settings: Settings; mode: Mode }) {
  const { copied, copy } = useCopy();
  const [failed, setFailed] = React.useState(false);
  const focus = settings.focus as SilkProps["focus"];
  const palette = settings.palette as SilkProps["palette"];
  const { speed, interactive, playing, className } = sceneProps(settings);
  const intensity = num(settings.intensity);
  const grain = num(settings.grain);
  const snippet = `import { Silk } from "@/components/expressive/shaders/silk";

export function Hero() {
  return (
    <Silk
      palette="${palette}"
      focus="${focus}"
      intensity={${intensity}}
      grain={${grain}}
      speed={${speed}}
      interactive={${interactive}}
      playing={${playing}}
      className="grid min-h-[30rem] items-center px-[8%] text-${focus} ${palette === "pearl" ? "text-black" : "text-white"}"
    >
      <h1 className="font-display text-[clamp(2.3rem,6.6vw,7rem)] leading-none font-extrabold tracking-tight">Made to flow.</h1>
    </Silk>
  );
}`;
  return (
    <Silk {...{ palette, focus, speed, interactive, playing, intensity, grain, className }}>
      {mode === "full" && settings.preview && (
        <div className={cn(
          "flex h-full flex-col justify-center gap-6 px-[8%] sm:mr-(--stage-inset)",
          focus === "left" ? "items-start" : focus === "right" ? "items-end text-right" : "items-center text-center",
          palette === "pearl" ? "text-black" : "text-white",
        )}>
          <p className="font-display text-[clamp(2.3rem,6.6vw,7rem)] leading-none font-extrabold tracking-tight text-balance">Made to flow.</p>
          <Button
            icon={<Icon name={copied ? "check" : "copy"} />}
            className={palette === "pearl" ? "bg-black text-white" : "bg-white text-black"}
            onClick={async () => {
              const ok = await copy(snippet);
              setFailed(!ok);
              if (ok) trackCopy(snippet, { label: "Copy Silk JSX" });
            }}
          >
            <span aria-live="polite">{copied ? "Copied" : "Copy JSX"}</span>
          </Button>
          {failed && <p role="status">Clipboard unavailable. See the example in Docs.</p>}
        </div>
      )}
    </Silk>
  );
}

/** Folds, flies and unfolds by itself for a gallery tile, while that is on screen. */
function useCraneShow(tile: React.RefObject<Element | null>, playing: boolean) {
  const [state, setState] = React.useState<CraneState>("card"), [settled, setSettled] = React.useState<CraneState>("card");
  const [seen, setSeen] = React.useState(false);
  React.useEffect(() => {
    if (!playing || !tile.current) return;
    const observer = new IntersectionObserver(([entry]) => setSeen(Boolean(entry?.isIntersecting)));
    observer.observe(tile.current);
    return () => observer.disconnect();
  }, [tile, playing]);
  React.useEffect(() => {
    if (!playing || !seen || state !== settled) return;
    const timer = window.setTimeout(() => setState(state === "card" ? "flying" : "card"), state === "card" ? 1500 : 4500);
    return () => window.clearTimeout(timer);
  }, [playing, seen, state, settled]);
  return [state, setSettled] as const;
}

function CraneStage({ settings: s, mode, set }: Parameters<Lab["Stage"]>[0]) {
  const full = mode === "full", { Card, width, height } = paperCards[s.card as PaperCardName], side = Math.min(width, height);
  const stage = React.useRef<HTMLDivElement>(null), place = React.useRef<HTMLDivElement>(null), reduced = useReducedMotion();
  const area = useElementSize(stage), box = useElementSize(place);
  const [shown, settle] = useCraneShow(stage, !full && !reduced), [flown, setFlown] = React.useState(false);
  const state = full ? (s.state as CraneState) : reduced ? "crane" : shown, gone = state === "flying" || state === "away";
  // The widest round that stays in sight.
  const room = area && box ? (area.width / Math.min(box.width, box.height) / 2 - 0.35) / 0.93 : 1;
  return (
    <div
      ref={stage} aria-hidden={!full || undefined}
      className={cn("grid size-full place-items-center overflow-hidden bg-[#c9e4f4] dark:bg-[#14283b]", free(mode), full && "pt-8 pb-[var(--stage-bottom,0px)]")}
    >
      <div
        ref={place} className="relative"
        style={{
          fontSize: full
            ? `min(1.3rem, ${(Math.min(84 / width, 66 / side)).toFixed(2)}vw, calc((100dvh - var(--stage-bottom, 0px) - 6rem) * ${(0.72 / height).toFixed(4)}))`
            : `${Math.min(62 / width, 44 / height, 37 / side).toFixed(2)}cqw`,
        }}
      >
        <div aria-hidden className={cn("absolute inset-0 rounded-[1.75em] border-2 border-dashed border-[#12355b]/35 transition-opacity duration-300 dark:border-white/25", gone && !reduced ? "delay-1000" : "opacity-0")} />
        <PaperCrane
          state={state} speed={num(s.speed)} playing={Boolean(s.playing)} interactive={full && Boolean(s.interactive)}
          reach={Math.min(full ? num(s.reach) : 0.85, room)}
          onSettle={(now) => {
            settle(now);
            if (now === "flying" || now === "away") setFlown(true);
          }}
          onClick={state === "crane" ? () => set?.("state", "card") : undefined}
        >
          <Card text={str(s.text).trim()} sent={flown} onSend={full ? () => set?.("state", "flying") : undefined} />
        </PaperCrane>
      </div>
    </div>
  );
}

/** Paper and ink. The fixed roles stay light in dark mode, so the shadows stay dark. */
const brainPalettes: Record<string, Pick<AsciiBrainProps, "color" | "background" | "glow">> = {
  blush: { color: "#3f0a1e", background: "#f6b3bd" },
  theme: {},
  newsprint: { color: "#17171a", background: "#f1f0ec" },
  terminal: { color: "#8dffb8", background: "#06130d", glow: true },
};

const ditherPalettes: Record<string, DitherProps["colors"]> = {
  dusk: ["#1a0f2e", "#6b2d7b", "#f2545b", "#ffb56b", "#fff1c9"],
  night: ["#0b1020", "#24408e", "#6f9bff", "#f4f1de"],
  peach: ["#fff3e4", "#ffc49b", "#f2747c", "#6a4bb0"],
  ink: ["#f3efe4", "#16130f"],
  theme: undefined,
};

const umbraPalettes: Record<string, Pick<UmbraProps, "colors" | "ink">> = {
  dusk: {},
  ember: { colors: ["#fff3d6", "#ffb067", "#c02a5a"] },
  lagoon: { colors: ["#f4fff2", "#a9f0c4", "#0f7f86"] },
  milk: { ink: "white", colors: ["#ff5a36", "#ffb3c7", "#8fb4ff"] },
  theme: { colors: ["#ffffff", "primary-fixed", "primary"] },
};

const nebulaPalettes: Record<string, Pick<NebulaProps, "colors" | "background">> = {
  natural: {},
  theme: { colors: ["primary-fixed", "on-primary-fixed-variant", "on-tertiary-fixed-variant"], background: "scrim" },
  rose: { colors: ["#fff0f6", "#ff4f9e", "#7a4bff"], background: "#170d18" },
  aqua: { colors: ["#eafff6", "#18b8a6", "#2f5bd8"], background: "#071619" },
  ember: { colors: ["#ffd9a0", "#ff6a4a", "#a8324a"], background: "#1d100f" },
};

const milkyWayPalettes: Record<string, Pick<MilkyWayProps, "colors" | "background">> = {
  natural: {},
  vivid: { colors: ["#ffab58", "#ff5c9c", "#7a5ce6", "#3f7bf0"], background: "#070a1c" },
  theme: { colors: ["primary-fixed-dim", "tertiary-fixed-dim", "on-tertiary-fixed-variant", "on-primary-fixed-variant"], background: "scrim" },
  aurora: { colors: ["#ffe08a", "#3df0b2", "#1c9aa8", "#3a6cf0"], background: "#04121a" },
  ember: { colors: ["#ffc46b", "#ff3f4f", "#b0306a", "#6a3ad0"], background: "#12060f" },
  ice: { colors: ["#e8f3ff", "#7fd4ff", "#5b7fe0", "#2f5bd8"], background: "#050c1a" },
};

const phoenixPalettes: Record<string, Pick<AsciiPhoenixProps, "color" | "background" | "body" | "feathers" | "fire" | "ash">> = {
  ember: { color: "#1c0709", background: "#150a14", body: "#8f1626", feathers: ["#d8322c", "#f47a2a", "#ffbe46", "#ffedb8"], fire: ["#fff0b0", "#ff8a2b"], ash: "#6f5f68" },
  theme: { color: "scrim", background: "scrim", body: "on-primary-fixed", feathers: ["on-tertiary-fixed-variant", "tertiary-fixed-dim", "primary-fixed-dim", "primary-fixed"], fire: ["tertiary-fixed", "tertiary-fixed-dim"], ash: "outline" },
  frost: { color: "#04142b", background: "#071426", body: "#15407f", feathers: ["#1f74c4", "#45b6e8", "#a5e6f5", "#f4fdff"], fire: ["#f0fdff", "#5cc8ff"], ash: "#41587a" },
  feng: { color: "#200a17", background: "#f6e9d2", body: "#23408e", feathers: ["#0f8a74", "#d9363a", "#f5a623", "#ffe08a"], fire: ["#ffd23f", "#f0562d"], ash: "#8a7468" },
  ink: { color: "#17130f", background: "#f3ecdf" },
};

const yinYangPalettes: Record<string, Pick<AsciiYinYangProps, "color" | "background" | "yang" | "yin" | "ring">> = {
  elements: { color: "#0a0914", background: "#0b0a15", yang: ["#ffe9a0", "#ff8432", "#cf2f27"], yin: ["#f2f9ff", "#4a9ce0", "#1c4a96"], ring: "#d6b06a" },
  theme: {},
  ink: { color: "#17130f", background: "#f3ecdf" },
  dusk: { color: "#170d33", background: "#251a4a", yang: ["#fff4c9", "#ffbe55", "#f0823a"], yin: ["#f1edff", "#9d8bf0", "#5a45bd"], ring: "#f2a7c3" },
  jade: { color: "#06231c", background: "#f2ead6", yang: ["#fff3da", "#f28a52", "#cc4230"], yin: ["#f4fff9", "#52b896", "#1f7a65"], ring: "#c9a24f" },
};

const loongPalettes: Record<string, Omit<AsciiLoongProps, "text">> = {
  ivory: { color: "#1b0d14", background: "#12203a", body: "#fbf3e2", belly: "#e8cfa0", scales: "#d9bd8c", mane: "#d8282c", horns: "#ecb93f", pearl: "#ffe07a", fire: "#ff6a2b", cloud: "#2b4270" },
  theme: {},
  temple: { color: "#2a0508", background: "#8e1418", body: "#f6b72f", belly: "#ffe9ab", scales: "#d98a1c", mane: "#1fa58c", horns: "#fff3d6", pearl: "#fffbe6", fire: "#ff7a2b", cloud: "#b3282a" },
  jade: { color: "#04211c", background: "#f3ead3", body: "#3fb58f", belly: "#dff0c4", scales: "#1f8a6d", mane: "#f0873a", horns: "#fffaf0", pearl: "#ffd34d", fire: "#ee4b2b", cloud: "#dfd0ab" },
  ink: { color: "#17130f", background: "#efe6d2", pearl: "#d8282c", fire: "#d8282c" },
};

const koiPalettes: Record<string, Pick<AsciiKoiProps, "color" | "background" | "body" | "patches" | "fins">> = {
  pond: { color: "#06262e", background: "#2c8c86", body: "#fff6ea", patches: "#f2502b" },
  theme: {},
  night: { color: "#04101c", background: "#123450", body: "#f6f1e6", patches: "#f04a2a" },
  paper: { color: "#20140a", background: "#f4e7d0", body: "#fffaf0", patches: "#e8432a" },
  gold: { color: "#0f2a1c", background: "#5f9c78", body: "#ffc744", patches: "#f07f1e", fins: "#ffe7a3" },
};

/** The ink matches the page in "velvet", so the shadows melt into the dark. */
const rosePalettes: Record<string, Pick<AsciiRoseProps, "color" | "background" | "body" | "rim" | "leaves">> = {
  velvet: { color: "#1a0710", background: "#1a0710", body: "#e2374f", rim: "#ff9a9a", leaves: "#5c9a62" },
  theme: {},
  garden: { color: "#3a0a18", background: "#f3ead7", body: "#e2374f", rim: "#ff9a9a", leaves: "#6fa562" },
  tea: { color: "#47200f", background: "#c9dcec", body: "#ffc655", rim: "#ff9583", leaves: "#6da267" },
};

const donutPalettes: Record<string, Pick<AsciiDonutProps, "color" | "background" | "body" | "icing" | "sprinkleColors">> = {
  strawberry: { color: "#4a1230", background: "#ffd9e4", body: "#f0b97a", icing: "#ff8fb8", sprinkleColors: ["#fff6d8", "#ffd84d", "#7fe0d0"] },
  theme: {},
  matcha: { color: "#24381c", background: "#f3efd9", body: "#eebf82", icing: "#a5cf78", sprinkleColors: ["#fffbe9", "#ff9db4"] },
};

const reachPalettes: Record<string, Pick<AsciiReachProps, "color" | "background">> = {
  marble: {},
  theme: { color: "on-primary-fixed", background: "primary-fixed" },
  paper: { color: "#281c16", background: "#f5e9ce" },
  cobalt: { color: "#fcf5e4", background: "#1935ab" },
  terminal: { color: "#8dffb8", background: "#06130d" },
};

const handPalettes: Record<string, Pick<AsciiHandProps, "color" | "background" | "body" | "glow">> = {
  mint: { color: "#0b3b36", background: "#86cfc3", body: "#fbf8f6" },
  theme: {},
  plum: { color: "#2b1140", background: "#b79be8", body: "#fff7ec" },
  terminal: brainPalettes.terminal!,
};

const lights = {
  polar: undefined,
  orchid: ["#ff62be", "#a580ff", "#51cbff"],
  solar: ["#fa5777", "#ffcd71", "#ff7a51"],
} satisfies Record<string, [string, string, string] | undefined>;

export const labs: Record<ShaderSlug, Lab> = {
  "paper-crane": {
    landscape: true,
    defaults: { ...sceneDefaults, state: "card", card: "letter", text: "", reach: 1.2 },
    controls: [
      { type: "choice", key: "state", label: "State", options: ["card", "crane", "flying", "away"] },
      { type: "choice", key: "card", label: "Card", options: Object.keys(paperCards) },
      { type: "text", key: "text", label: "Put your words on it", maxLength: 40 },
      { type: "range", key: "reach", label: "Reach", min: 0.4, max: 2, step: 0.1 },
      ...sceneControls,
    ],
    hint: (s) =>
      ({
        card: `Press ${paperCards[s.card as PaperCardName].verb}`,
        crane: s.playing && s.interactive ? "Drag to turn it around. Press to unfold it" : "Press to unfold it",
        flying: s.playing && s.interactive ? "Lead it with the pointer" : undefined,
        away: undefined,
      })[s.state as CraneState],
    Stage: CraneStage,
  },
  "milky-way": {
    landscape: true,
    defaults: { ...sceneDefaults, view: "sky", palette: "natural", align: "center", stars: 0.7, dust: 0.8, grain: 0.15, meteors: true },
    controls: [
      { type: "choice", key: "view", label: "View", options: ["sky", "edge", "spiral"] },
      { type: "choice", key: "palette", label: "Palette", options: Object.keys(milkyWayPalettes) },
      { type: "choice", key: "align", label: "Position", options: ["left", "center", "right"] },
      { type: "range", key: "stars", label: "Stars", min: 0, max: 1, step: 0.05 },
      { type: "range", key: "dust", label: "Dust", min: 0, max: 1, step: 0.05 },
      { type: "range", key: "grain", label: "Grain", min: 0, max: 1, step: 0.05 },
      { type: "switch", key: "meteors", label: "Shooting stars" },
      ...sceneControls,
    ],
    hint: (s) => (s.playing && s.interactive ? (s.view === "sky" ? "Look around. Press for a shooting star" : "Look around. Press to blow up a star") : undefined),
    Stage: ({ settings: s }) => (
      <MilkyWay {...sceneProps(s)} {...milkyWayPalettes[str(s.palette)]} view={s.view as MilkyWayProps["view"]} align={s.align as MilkyWayProps["align"]}
        stars={num(s.stars)} dust={num(s.dust)} grain={num(s.grain)} meteors={Boolean(s.meteors)} />
    ),
  },
  guilloche: {
    landscape: true,
    defaults: { ...sceneDefaults, text: "MINT", palette: "emerald", petals: 9, density: 12, flourishes: true },
    controls: [
      { type: "text", key: "text", label: "Lettering", maxLength: 16 },
      { type: "choice", key: "palette", label: "Finish", options: ["emerald", "midnight", "paper"] },
      { type: "range", key: "petals", label: "Petals", min: 4, max: 18, step: 1 },
      { type: "range", key: "density", label: "Lines per bundle", min: 5, max: 20, step: 1 },
      { type: "switch", key: "flourishes", label: "Flourishes" },
      ...sceneControls,
    ],
    hint: (s) => s.playing && s.interactive ? "Move sideways to turn the rosettes or up to open them" : undefined,
    Stage: ({ settings: s, mode }) => (
      <Guilloche {...sceneProps(s)} text={str(s.text)} palette={s.palette as GuillocheProps["palette"]}
        petals={num(s.petals)} density={num(s.density)} flourishes={Boolean(s.flourishes)}
        className={cn("size-full touch-pan-y touch-pinch-zoom", free(mode),
          mode === "full" && "pt-[min(5rem,13dvh)] pb-[var(--stage-bottom,min(7rem,18dvh))]")} />
    ),
  },
  nebula: {
    landscape: true,
    defaults: { ...sceneDefaults, shape: "halo", palette: "natural", align: "center", split: 0.5, stars: 0.6, grain: 0.5 },
    controls: [
      { type: "choice", key: "shape", label: "Shape", options: ["halo", "horizon", "dunes", "river"] },
      { type: "choice", key: "palette", label: "Palette", options: Object.keys(nebulaPalettes) },
      { type: "choice", key: "align", label: "Position", options: ["left", "center", "right"] },
      { type: "range", key: "split", label: "Color split", min: 0, max: 1, step: 0.05 },
      { type: "range", key: "stars", label: "Stars", min: 0, max: 1, step: 0.05 },
      { type: "range", key: "grain", label: "Grain", min: 0, max: 1, step: 0.05 },
      ...sceneControls,
    ],
    hint: (s) => (s.playing && s.interactive ? "Pull the light around. Press to split it" : undefined),
    Stage: ({ settings: s }) => (
      <Nebula {...sceneProps(s)} {...nebulaPalettes[str(s.palette)]} shape={s.shape as NebulaProps["shape"]} align={s.align as NebulaProps["align"]}
        split={num(s.split)} stars={num(s.stars)} grain={num(s.grain)} />
    ),
  },
  dither: {
    landscape: true,
    defaults: { ...sceneDefaults, pattern: "dunes", palette: "dusk", pixel: 6, matrix: "4", scale: 1, intensity: 1, seed: 1 },
    controls: [
      { type: "choice", key: "pattern", label: "Pattern", options: ["dunes", "clouds", "planet"] },
      { type: "choice", key: "palette", label: "Palette", options: Object.keys(ditherPalettes) },
      { type: "range", key: "pixel", label: "Pixel size", min: 3, max: 16, step: 1 },
      { type: "choice", key: "matrix", label: "Dither matrix", options: ["2", "4", "8"] },
      { type: "range", key: "scale", label: "Zoom", min: 0.5, max: 2, step: 0.05 },
      { type: "range", key: "intensity", label: "Light", min: 0.3, max: 1.7, step: 0.05 },
      { type: "range", key: "seed", label: "Seed", min: 1, max: 99, step: 1 },
      ...sceneControls,
    ],
    hint: (s) =>
      s.playing && s.interactive
        ? { dunes: "Raise a ridge with the pointer. Press to send a ring", clouds: "Light the clouds with the pointer. Press to send a ring", planet: "Your pointer is the sun. Press to send a ring" }[str(s.pattern)]
        : undefined,
    Stage: ({ settings: s, mode }) => (
      <Dither {...sceneProps(s)} pattern={s.pattern as DitherProps["pattern"]} colors={ditherPalettes[str(s.palette)]}
        pixel={mode === "tile" ? Math.min(4, num(s.pixel)) : num(s.pixel)} matrix={num(s.matrix) as DitherProps["matrix"]}
        scale={num(s.scale)} intensity={num(s.intensity)} seed={num(s.seed)} />
    ),
  },
  "ascii-brain": {
    landscape: true,
    defaults: { ...sceneDefaults, text: "", palette: "blush", align: "center", rows: 72, zoom: 1, angle: 18, activity: 0.6, seed: 1 },
    controls: [
      { type: "text", key: "text", label: "Fill it with your words", maxLength: 280 },
      { type: "choice", key: "palette", label: "Palette", options: Object.keys(brainPalettes) },
      { type: "choice", key: "align", label: "Position", options: ["left", "center", "right"] },
      { type: "range", key: "rows", label: "Character rows", min: 28, max: 110, step: 2 },
      { type: "range", key: "zoom", label: "Zoom", min: 0.5, max: 1.8, step: 0.05 },
      { type: "range", key: "angle", label: "Start angle", min: -180, max: 180, step: 2 },
      { type: "range", key: "activity", label: "Activity", min: 0, max: 1, step: 0.05 },
      { type: "range", key: "seed", label: "Seed", min: 1, max: 99, step: 1 },
      ...sceneControls,
    ],
    hint: (s) => (str(s.text).trim() ? undefined : "Add your own words in the controls"),
    Stage: ({ settings: s, mode }) => (
      <AsciiBrain {...sceneProps(s)} {...brainPalettes[str(s.palette)]} text={str(s.text).trim() || undefined}
        align={s.align as AsciiBrainProps["align"]} rows={mode === "tile" ? 44 : num(s.rows)} zoom={num(s.zoom)}
        angle={num(s.angle)} activity={num(s.activity)} seed={num(s.seed)} />
    ),
  },
  "ascii-phoenix": {
    landscape: true,
    defaults: { ...sceneDefaults, state: "flying", text: "", palette: "ember", align: "center", spirit: 0.5, pyre: true, rebirth: true, intro: true, rows: 104, zoom: 1 },
    controls: [
      { type: "choice", key: "state", label: "State", options: ["flying", "idle"] },
      { type: "text", key: "text", label: "Fill it with your words", maxLength: 280 },
      { type: "choice", key: "palette", label: "Palette", options: Object.keys(phoenixPalettes) },
      { type: "choice", key: "align", label: "Position", options: ["left", "center", "right"] },
      { type: "range", key: "spirit", label: "Spirit", min: 0, max: 1, step: 0.05 },
      { type: "switch", key: "pyre", label: "Pyre" },
      { type: "switch", key: "rebirth", label: "Rebirth" },
      { type: "switch", key: "intro", label: "Intro" },
      { type: "range", key: "rows", label: "Character rows", min: 28, max: 110, step: 2 },
      { type: "range", key: "zoom", label: "Zoom", min: 0.5, max: 1.8, step: 0.05 },
      ...sceneControls,
    ],
    hint: (s) => (s.rebirth ? "Press to burn it down to ash" : s.state === "idle" ? "Its eyes follow the pointer" : "Lead it with the pointer"),
    // A new key plays the intro again when it's switched back on.
    Stage: ({ settings: s, mode }) => (
      <AsciiPhoenix key={String(s.intro)} {...sceneProps(s)} {...phoenixPalettes[str(s.palette)]} text={str(s.text).trim() || undefined}
        state={s.state as AsciiPhoenixProps["state"]} align={s.align as AsciiPhoenixProps["align"]} rows={mode === "tile" ? 72 : num(s.rows)} zoom={num(s.zoom)}
        spirit={num(s.spirit)} pyre={Boolean(s.pyre)} rebirth={Boolean(s.rebirth)} intro={Boolean(s.intro)} />
    ),
  },
  "ascii-yin-yang": {
    landscape: true,
    defaults: { ...sceneDefaults, yangText: "", yinText: "", palette: "elements", align: "center", wild: 0.7, trigrams: true, trade: true, intro: true, rows: 104, zoom: 1 },
    controls: [
      { type: "text", key: "yangText", label: "Fill the fire with your words", maxLength: 280 },
      { type: "text", key: "yinText", label: "And the water", maxLength: 280 },
      { type: "choice", key: "palette", label: "Palette", options: Object.keys(yinYangPalettes) },
      { type: "choice", key: "align", label: "Position", options: ["left", "center", "right"] },
      { type: "range", key: "wild", label: "Flames and waves", min: 0, max: 1, step: 0.05 },
      { type: "switch", key: "trigrams", label: "Trigrams" },
      { type: "switch", key: "trade", label: "Trade places" },
      { type: "switch", key: "intro", label: "Intro" },
      { type: "range", key: "rows", label: "Character rows", min: 28, max: 110, step: 2 },
      { type: "range", key: "zoom", label: "Zoom", min: 0.5, max: 1.8, step: 0.05 },
      ...sceneControls,
    ],
    hint: (s) => (s.trade ? "Press to trade fire and water" : "Lean it with the pointer"),
    // A new key plays the intro again when it's switched back on.
    Stage: ({ settings: s, mode }) => (
      <AsciiYinYang key={String(s.intro)} {...sceneProps(s)} {...yinYangPalettes[str(s.palette)]} yangText={str(s.yangText).trim() || undefined} yinText={str(s.yinText).trim() || undefined}
        align={s.align as AsciiYinYangProps["align"]} rows={mode === "tile" ? 72 : num(s.rows)} zoom={num(s.zoom)}
        wild={num(s.wild)} trigrams={Boolean(s.trigrams)} trade={Boolean(s.trade)} intro={Boolean(s.intro)} />
    ),
  },
  "ascii-loong": {
    landscape: true,
    defaults: { ...sceneDefaults, text: "", palette: "ivory", align: "center", rows: 104, zoom: 1, activity: 0.5, clouds: 0.7, breath: true },
    controls: [
      { type: "text", key: "text", label: "Fill it with your words", maxLength: 280 },
      { type: "choice", key: "palette", label: "Palette", options: Object.keys(loongPalettes) },
      { type: "choice", key: "align", label: "Position", options: ["left", "center", "right"] },
      { type: "range", key: "activity", label: "Restlessness", min: 0, max: 1, step: 0.05 },
      { type: "range", key: "clouds", label: "Clouds", min: 0, max: 1, step: 0.1 },
      { type: "switch", key: "breath", label: "Breathe fire" },
      { type: "range", key: "rows", label: "Character rows", min: 28, max: 110, step: 2 },
      { type: "range", key: "zoom", label: "Zoom", min: 0.5, max: 1.8, step: 0.05 },
      ...sceneControls,
    ],
    hint: (s) => (s.breath ? "Lead it with the pointer. Press to breathe fire" : "Lead it with the pointer"),
    Stage: ({ settings: s, mode }) => (
      <AsciiLoong {...sceneProps(s)} {...loongPalettes[str(s.palette)]} text={str(s.text).trim() || undefined}
        align={s.align as AsciiLoongProps["align"]} rows={mode === "tile" ? 72 : num(s.rows)} zoom={num(s.zoom)}
        activity={num(s.activity)} clouds={num(s.clouds)} breath={Boolean(s.breath)} />
    ),
  },
  "ascii-koi": {
    landscape: true,
    defaults: { ...sceneDefaults, text: "", palette: "pond", align: "center", rows: 100, zoom: 1, activity: 0.6, angle: 28, shadow: true },
    controls: [
      { type: "text", key: "text", label: "Fill it with your words", maxLength: 280 },
      { type: "choice", key: "palette", label: "Palette", options: Object.keys(koiPalettes) },
      { type: "choice", key: "align", label: "Position", options: ["left", "center", "right"] },
      { type: "range", key: "activity", label: "Swimming", min: 0, max: 1, step: 0.05 },
      { type: "switch", key: "shadow", label: "Shadow" },
      { type: "range", key: "rows", label: "Character rows", min: 28, max: 110, step: 2 },
      { type: "range", key: "zoom", label: "Zoom", min: 0.5, max: 1.8, step: 0.05 },
      { type: "range", key: "angle", label: "Start angle", min: -180, max: 180, step: 2 },
      ...sceneControls,
    ],
    hint: (s) => (str(s.text).trim() ? undefined : "Add your own words in the controls"),
    Stage: ({ settings: s, mode }) => (
      <AsciiKoi {...sceneProps(s)} {...koiPalettes[str(s.palette)]} text={str(s.text).trim() || undefined}
        align={s.align as AsciiKoiProps["align"]} rows={mode === "tile" ? 64 : num(s.rows)} zoom={num(s.zoom)}
        activity={num(s.activity)} angle={num(s.angle)} shadow={Boolean(s.shadow)} />
    ),
  },
  "ascii-rose": {
    landscape: true,
    defaults: { ...sceneDefaults, text: "", palette: "velvet", align: "center", rows: 92, zoom: 1, bloom: 0.85, activity: 0.5, angle: -20, seed: 1 },
    controls: [
      { type: "text", key: "text", label: "Fill it with your words", maxLength: 280 },
      { type: "choice", key: "palette", label: "Palette", options: Object.keys(rosePalettes) },
      { type: "choice", key: "align", label: "Position", options: ["left", "center", "right"] },
      { type: "range", key: "bloom", label: "Bloom", min: 0, max: 1, step: 0.02 },
      { type: "range", key: "activity", label: "Petal movement", min: 0, max: 1, step: 0.05 },
      { type: "range", key: "rows", label: "Character rows", min: 28, max: 110, step: 2 },
      { type: "range", key: "zoom", label: "Zoom", min: 0.5, max: 1.8, step: 0.05 },
      { type: "range", key: "angle", label: "Start angle", min: -180, max: 180, step: 2 },
      { type: "range", key: "seed", label: "Seed", min: 1, max: 99, step: 1 },
      ...sceneControls,
    ],
    hint: (s) => (str(s.text).trim() ? undefined : "Add your own words in the controls"),
    Stage: ({ settings: s, mode }) => (
      <AsciiRose {...sceneProps(s)} {...rosePalettes[str(s.palette)]} text={str(s.text).trim() || undefined}
        align={s.align as AsciiRoseProps["align"]} rows={mode === "tile" ? 62 : num(s.rows)} zoom={num(s.zoom)}
        bloom={num(s.bloom)} activity={num(s.activity)} angle={num(s.angle)} seed={num(s.seed)} />
    ),
  },
  "ascii-donut": {
    landscape: true,
    defaults: { ...sceneDefaults, text: "", palette: "strawberry", align: "center", rows: 84, zoom: 1, sprinkles: 0.7, bite: false, tumble: 0.6, angle: -24, seed: 1 },
    controls: [
      { type: "text", key: "text", label: "Fill it with your words", maxLength: 280 },
      { type: "choice", key: "palette", label: "Palette", options: Object.keys(donutPalettes) },
      { type: "choice", key: "align", label: "Position", options: ["left", "center", "right"] },
      { type: "range", key: "sprinkles", label: "Sprinkles", min: 0, max: 1, step: 0.05 },
      { type: "switch", key: "bite", label: "Take a bite" },
      { type: "range", key: "tumble", label: "Tumble", min: 0, max: 1, step: 0.05 },
      { type: "range", key: "rows", label: "Character rows", min: 28, max: 110, step: 2 },
      { type: "range", key: "zoom", label: "Zoom", min: 0.5, max: 1.8, step: 0.05 },
      { type: "range", key: "angle", label: "Start angle", min: -180, max: 180, step: 2 },
      { type: "range", key: "seed", label: "Seed", min: 1, max: 99, step: 1 },
      ...sceneControls,
    ],
    hint: (s) => (str(s.text).trim() ? undefined : "Add your own words in the controls"),
    Stage: ({ settings: s, mode }) => (
      <AsciiDonut {...sceneProps(s)} {...donutPalettes[str(s.palette)]} text={str(s.text).trim() || undefined}
        align={s.align as AsciiDonutProps["align"]} rows={mode === "tile" ? 58 : num(s.rows)} zoom={num(s.zoom)}
        sprinkles={num(s.sprinkles)} bite={Boolean(s.bite)} tumble={num(s.tumble)} angle={num(s.angle)} seed={num(s.seed)} />
    ),
  },
  "ascii-reach": {
    landscape: true,
    defaults: { ...sceneDefaults, text: "", palette: "marble", align: "center", rows: 68, gap: 0.5, zoom: 1 },
    controls: [
      { type: "text", key: "text", label: "Fill with your words", maxLength: 280 },
      { type: "choice", key: "palette", label: "Palette", options: Object.keys(reachPalettes) },
      { type: "choice", key: "align", label: "Position", options: ["top", "center", "bottom"] },
      { type: "range", key: "gap", label: "Fingertip gap", min: 0, max: 1, step: 0.02 },
      { type: "range", key: "rows", label: "Character rows", min: 32, max: 96, step: 2 },
      { type: "range", key: "zoom", label: "Zoom", min: 0.7, max: 1.25, step: 0.05 },
      ...sceneControls,
    ],
    hint: (s) => s.playing && s.interactive && num(s.gap) > 0 ? "Hold to bring the fingertips together" : undefined,
    Stage: ({ settings: s, mode }) => (
      <AsciiReach {...sceneProps(s)} {...reachPalettes[str(s.palette)]} text={str(s.text)}
        align={s.align as AsciiReachProps["align"]} rows={mode === "tile" ? 48 : num(s.rows)}
        gap={num(s.gap)} zoom={num(s.zoom)} />
    ),
  },
  "ascii-hand": {
    landscape: true,
    defaults: { ...sceneDefaults, text: "", palette: "mint", align: "center", rows: 100, zoom: 1, angle: 56, rotate: 0, curl: 0.4, activity: 0.6, shadow: true },
    controls: [
      { type: "text", key: "text", label: "Fill it with your words", maxLength: 280 },
      { type: "choice", key: "palette", label: "Palette", options: Object.keys(handPalettes) },
      { type: "choice", key: "align", label: "Position", options: ["left", "center", "right"] },
      { type: "range", key: "rotate", label: "Rotate", min: -180, max: 180, step: 2 },
      { type: "range", key: "curl", label: "Curl", min: 0, max: 1, step: 0.02 },
      { type: "range", key: "activity", label: "Finger movement", min: 0, max: 1, step: 0.05 },
      { type: "range", key: "rows", label: "Character rows", min: 28, max: 110, step: 2 },
      { type: "range", key: "zoom", label: "Zoom", min: 0.5, max: 1.8, step: 0.05 },
      { type: "range", key: "angle", label: "Start angle", min: -180, max: 180, step: 2 },
      { type: "switch", key: "shadow", label: "Shadow" },
      ...sceneControls,
    ],
    hint: (s) => (str(s.text).trim() ? undefined : "Add your own words in the controls"),
    Stage: ({ settings: s, mode }) => (
      <AsciiHand {...sceneProps(s)} {...handPalettes[str(s.palette)]} text={str(s.text).trim() || undefined}
        align={s.align as AsciiHandProps["align"]} rows={mode === "tile" ? 66 : num(s.rows)} zoom={num(s.zoom)}
        angle={num(s.angle)} rotate={num(s.rotate)} curl={num(s.curl)} activity={num(s.activity)} shadow={Boolean(s.shadow)} />
    ),
  },
  "ascii-peaks": {
    landscape: true,
    defaults: { ...sceneDefaults, palette: "mono", rows: 108, horizon: 0.5, span: 1, seed: 1 },
    controls: [
      { type: "choice", key: "palette", label: "Palette", options: ["mono", "phosphor", "amber"] },
      { type: "range", key: "rows", label: "Character rows", min: 48, max: 140, step: 4 },
      { type: "range", key: "span", label: "Arch width", min: 0.5, max: 1.4, step: 0.05 },
      { type: "range", key: "horizon", label: "Horizon", min: 0.35, max: 0.65, step: 0.01 },
      { type: "range", key: "seed", label: "Seed", min: 1, max: 99, step: 1 },
      ...sceneControls,
    ],
    Stage: ({ settings: s, mode }) => (
      <AsciiPeaks {...sceneProps(s)} palette={s.palette as AsciiPeaksProps["palette"]} rows={mode === "tile" ? 62 : num(s.rows)}
        horizon={num(s.horizon)} span={num(s.span)} seed={num(s.seed)} />
    ),
  },
  echo: {
    landscape: true,
    defaults: { ...sceneDefaults, palette: "iris", horizon: 0.91, curvature: 1, grain: 0.36, replay: 0 },
    controls: [
      { type: "choice", key: "palette", label: "Palette", options: ["iris", "solar", "ice"] },
      { type: "range", key: "horizon", label: "Wave origin", min: 0.5, max: 1, step: 0.01 },
      { type: "range", key: "curvature", label: "Curvature", min: 0, max: 1.5, step: 0.05 },
      { type: "range", key: "grain", label: "Grain", min: 0, max: 1, step: 0.02 },
      ...sceneControls,
    ],
    Stage: ({ settings: s, mode }) => (
      <Echo key={num(s.replay)} intro={mode === "full"} {...sceneProps(s)} palette={s.palette as EchoProps["palette"]} horizon={num(s.horizon)} curvature={num(s.curvature)} grain={num(s.grain)} />
    ),
  },
  "neon-script": {
    landscape: true,
    defaults: { text: "Expressive", palette: "candy", thickness: 15, tilt: -10, underline: true, speed: 1, playing: true, replay: 0 },
    controls: [
      { type: "text", key: "text", label: "Sign text", maxLength: 24 },
      { type: "choice", key: "palette", label: "Glass", options: ["candy", "citrus", "mint"] },
      { type: "range", key: "thickness", label: "Tube width", min: 6, max: 24, step: 1 },
      { type: "range", key: "tilt", label: "Tilt", min: -20, max: 20, step: 1 },
      { type: "switch", key: "underline", label: "Underline" },
      { type: "range", key: "speed", label: "Speed", min: 0.25, max: 3, step: 0.25 },
      { type: "switch", key: "playing", label: "Play animation" },
    ],
    Stage: ({ settings: s, mode }) => (
      <div className={cn("grid size-full place-items-center bg-[#110e16]", free(mode))}>
        <NeonScript
          key={num(s.replay)} text={str(s.text).trim() || "Expressive"} palette={s.palette as NeonScriptProps["palette"]}
          thickness={num(s.thickness)} tilt={num(s.tilt)} underline={Boolean(s.underline)}
          speed={num(s.speed)} playing={Boolean(s.playing)} write={num(s.replay) > 0}
          className="h-[84%] w-[91%]"
        />
      </div>
    ),
  },
  silk: {
    landscape: true,
    defaults: { ...sceneDefaults, palette: "opal", focus: "center", intensity: 1, grain: 0.16, preview: false },
    controls: [
      { type: "choice", key: "palette", label: "Palette", options: ["opal", "pearl", "tide", "ember"] },
      { type: "choice", key: "focus", label: "Space for text", options: ["left", "center", "right"] },
      { type: "switch", key: "preview", label: "Preview headline and button" },
      { type: "range", key: "intensity", label: "Intensity", min: 0, max: 1, step: 0.05 },
      { type: "range", key: "grain", label: "Grain", min: 0, max: 0.5, step: 0.02 },
      ...sceneControls,
    ],
    hint: (s) => s.playing && s.interactive && !s.preview ? "Move to shift the light" : undefined,
    Stage: SilkStage,
  },
  umbra: {
    landscape: true,
    defaults: { ...sceneDefaults, palette: "dusk", align: "center", weight: 0.5, open: 0.75, split: 0.5, grain: 0.2, seed: 1 },
    controls: [
      { type: "choice", key: "palette", label: "Palette", options: Object.keys(umbraPalettes) },
      { type: "choice", key: "align", label: "Position", options: ["left", "center", "right"] },
      { type: "range", key: "weight", label: "Ink", min: 0, max: 1, step: 0.05 },
      { type: "range", key: "open", label: "Opening", min: 0, max: 1, step: 0.05 },
      { type: "range", key: "split", label: "Color split", min: 0, max: 1, step: 0.05 },
      { type: "range", key: "grain", label: "Grain", min: 0, max: 1, step: 0.05 },
      { type: "range", key: "seed", label: "Seed", min: 1, max: 99, step: 1 },
      ...sceneControls,
    ],
    hint: (s) => (s.playing && s.interactive ? "Move to stir the ink. Hold to close it, let go to release the light" : undefined),
    Stage: ({ settings: s }) => (
      <Umbra {...sceneProps(s)} {...umbraPalettes[str(s.palette)]} align={s.align as UmbraProps["align"]}
        weight={num(s.weight)} open={num(s.open)} split={num(s.split)} grain={num(s.grain)} seed={num(s.seed)} />
    ),
  },
  ethereal: {
    landscape: true,
    defaults: { ...sceneDefaults, palette: "coral", intensity: 1, grain: 0.03 },
    controls: [
      { type: "choice", key: "palette", label: "Palette", options: ["coral", "iris", "lagoon"] },
      { type: "range", key: "intensity", label: "Light intensity", min: 0, max: 1, step: 0.05 },
      { type: "range", key: "grain", label: "Grain", min: 0, max: 1, step: 0.01 },
      ...sceneControls,
    ],
    hint: (s) => s.playing && s.interactive && num(s.intensity) > 0 ? "Move to shift the light" : undefined,
    Stage: ({ settings: s }) => (
      <Ethereal {...sceneProps(s)} palette={s.palette as EtherealProps["palette"]} intensity={num(s.intensity)} grain={num(s.grain)} />
    ),
  },
  cloudscape: {
    landscape: true,
    defaults: { ...sceneDefaults, palette: "twilight", stars: 0.9, grain: 0.07, seed: 1 },
    controls: [
      { type: "choice", key: "palette", label: "Sky", options: ["twilight", "dawn", "moonlight"] },
      { type: "range", key: "stars", label: "Stars", min: 0, max: 1, step: 0.05 },
      { type: "range", key: "grain", label: "Grain", min: 0, max: 1, step: 0.01 },
      { type: "range", key: "seed", label: "Billows", min: 1, max: 20, step: 1 },
      ...sceneControls,
    ],
    hint: (s) => s.playing && s.interactive ? "Move to look around the clouds" : undefined,
    Stage: ({ settings: s }) => (
      <Cloudscape {...sceneProps(s)} palette={s.palette as CloudscapeProps["palette"]} stars={num(s.stars)} grain={num(s.grain)} seed={num(s.seed)} />
    ),
  },
  hedgerow: {
    landscape: true,
    defaults: { ...sceneDefaults, palette: "summer", grain: 0.22, seed: 1 },
    controls: [
      { type: "choice", key: "palette", label: "Inks", options: ["summer", "harvest", "dusk"] },
      { type: "range", key: "grain", label: "Paper grain", min: 0, max: 1, step: 0.02 },
      { type: "range", key: "seed", label: "Foliage", min: 1, max: 20, step: 1 },
      ...sceneControls,
    ],
    hint: (s) => s.playing && s.interactive ? "Move to guide the breeze" : undefined,
    Stage: ({ settings: s }) => (
      <Hedgerow {...sceneProps(s)} palette={s.palette as HedgerowProps["palette"]} grain={num(s.grain)} seed={num(s.seed)} />
    ),
  },
  sunset: {
    landscape: true,
    defaults: { ...sceneDefaults, palette: "peach", elevation: 0.4, radius: 80 },
    controls: [
      { type: "choice", key: "palette", label: "Sky", options: ["peach", "ember", "lilac"] },
      { type: "range", key: "elevation", label: "Sun height", min: 0, max: 1, step: 0.05 },
      { type: "range", key: "radius", label: "Sun size", min: 30, max: 120, step: 5 },
      ...sceneControls,
    ],
    hint: (s) => s.playing && s.interactive ? "Move the sun across the sky" : undefined,
    Stage: ({ settings: s }) => (
      <Sunset {...sceneProps(s)} palette={s.palette as "peach" | "ember" | "lilac"} elevation={num(s.elevation)} radius={num(s.radius)} />
    ),
  },
  aurora: {
    landscape: true,
    defaults: { ...sceneDefaults, palette: "polar", intensity: 0.8 },
    controls: [
      { type: "choice", key: "palette", label: "Lights", options: Object.keys(lights) },
      { type: "range", key: "intensity", label: "Curtain height", min: 0, max: 1, step: 0.05 },
      ...sceneControls,
    ],
    hint: (s) => s.playing && s.interactive ? "Move your pointer to bend the lights" : undefined,
    Stage: ({ settings: s }) => (
      <Aurora {...sceneProps(s)} colors={lights[s.palette as keyof typeof lights]} intensity={num(s.intensity)} />
    ),
  },
  meadow: {
    landscape: true,
    defaults: { ...sceneDefaults, wind: 0.6, seed: 1 },
    controls: [
      { type: "range", key: "wind", label: "Breeze", min: 0, max: 1, step: 0.05 },
      { type: "range", key: "seed", label: "Flower layout", min: 1, max: 20, step: 1 },
      ...sceneControls,
    ],
    hint: (s) => s.playing && s.interactive ? "Brush through the flowers" : undefined,
    Stage: ({ settings: s }) => <Meadow {...sceneProps(s)} wind={num(s.wind)} seed={num(s.seed)} />,
  },
  "mesh-gradient": {
    defaults: { palette: "vivid", warp: 0, grain: 0.18, speed: 1 },
    controls: [
      { type: "choice", key: "palette", label: "Palette", options: ["calm", "vivid", "night"] },
      { type: "range", key: "warp", label: "Warp", min: 0, max: 1, step: 0.05 },
      { type: "range", key: "grain", label: "Grain", min: 0, max: 0.5, step: 0.02 },
      { type: "range", key: "speed", label: "Speed", min: 0, max: 4, step: 0.25 },
    ],
    hint: () => "Move your pointer across it",
    Stage: MeshStage,
  },
  "topo-waves": {
    defaults: { variant: "terrain", palette: "theme", lines: 14, amplitude: 1, scale: 1, speed: 1 },
    controls: [
      { type: "choice", key: "variant", label: "Style", options: ["terrain", "lines"] },
      { type: "choice", key: "palette", label: "Palette", options: ["theme", "midnight", "dusk"] },
      { type: "range", key: "lines", label: "Contours", min: 6, max: 24, step: 1 },
      { type: "range", key: "amplitude", label: "Relief", min: 0.3, max: 1.8, step: 0.1 },
      { type: "range", key: "scale", label: "Hill size", min: 0.5, max: 2, step: 0.1 },
      { type: "range", key: "speed", label: "Speed", min: 0, max: 3, step: 0.25 },
    ],
    hint: () => "Hover to raise a hill",
    Stage: TopoStage,
  },
  "dot-field": {
    defaults: { shape: "dots", palette: "surface", spacing: 28, wave: 0.65, radius: 170, speed: 1 },
    controls: [
      { type: "choice", key: "shape", label: "Glyph", options: ["dots", "diamonds", "crosses"] },
      { type: "choice", key: "palette", label: "Palette", options: ["surface", "tertiary", "midnight"] },
      { type: "range", key: "spacing", label: "Spacing", min: 20, max: 48, step: 2 },
      { type: "range", key: "wave", label: "Wave", min: 0, max: 1, step: 0.05 },
      { type: "range", key: "radius", label: "Spotlight", min: 90, max: 260, step: 10 },
      { type: "range", key: "speed", label: "Speed", min: 0, max: 3, step: 0.25 },
    ],
    hint: () => "Move your pointer to illuminate and bend the matrix",
    Stage: DotStage,
  },
  "warp-grid": {
    defaults: { palette: "midnight", density: 16, horizon: 0.42, relief: 1, speed: 1 },
    controls: [
      { type: "choice", key: "palette", label: "Palette", options: ["midnight", "paper", "synth"] },
      { type: "range", key: "density", label: "Density", min: 10, max: 24, step: 2 },
      { type: "range", key: "horizon", label: "Horizon", min: 0.25, max: 0.62, step: 0.03 },
      { type: "range", key: "relief", label: "Hills", min: 0, max: 2, step: 0.1 },
      { type: "range", key: "speed", label: "Speed", min: 0, max: 3, step: 0.25 },
    ],
    hint: () => "Move your pointer to steer",
    Stage: WarpStage,
  },
  grain: {
    defaults: { opacity: 0.3, size: 1, animated: true, blend: "overlay" },
    controls: [
      { type: "range", key: "opacity", label: "Opacity", min: 0, max: 0.8, step: 0.05 },
      { type: "range", key: "size", label: "Size", min: 0.5, max: 3, step: 0.25 },
      { type: "choice", key: "blend", label: "Blend", options: ["overlay", "soft-light", "multiply"] },
      { type: "switch", key: "animated", label: "Animated" },
    ],
    Stage: GrainStage,
  },
  liquid: {
    defaults: { text: "Liquid", trigger: "ambient", strength: 14, scale: 140, speed: 1 },
    controls: [
      { type: "text", key: "text", label: "Text", maxLength: 24 },
      { type: "choice", key: "trigger", label: "Trigger", options: ["ambient", "hover", "pointer"] },
      { type: "range", key: "strength", label: "Strength", min: 4, max: 32, step: 1 },
      { type: "range", key: "scale", label: "Ripple size", min: 40, max: 320, step: 10 },
      { type: "range", key: "speed", label: "Speed", min: 0, max: 4, step: 0.25 },
    ],
    hint: (s) => (s.trigger === "hover" ? "Hover over the word" : s.trigger === "pointer" ? "Move your pointer over the word" : undefined),
    Stage: LiquidStage,
  },
  goo: {
    defaults: { count: 6, strength: 0.5, morph: 3.5, speed: 1 },
    controls: [
      { type: "range", key: "count", label: "Blobs", min: 2, max: 10, step: 1 },
      { type: "range", key: "strength", label: "Stickiness", min: 0, max: 1, step: 0.05 },
      { type: "range", key: "morph", label: "Morph every", min: 0, max: 8, step: 0.5 },
      { type: "range", key: "speed", label: "Speed", min: 0, max: 4, step: 0.25 },
    ],
    hint: () => "Bring your pointer in: it joins the goo",
    Stage: GooStage,
  },
  halftone: {
    defaults: { pattern: "dots", angle: "45°", ink: "primary", size: 9, contrast: 1 },
    controls: [
      { type: "choice", key: "pattern", label: "Pattern", options: ["dots", "lines"] },
      { type: "choice", key: "angle", label: "Angle", options: ["0°", "45°"] },
      { type: "choice", key: "ink", label: "Ink", options: ["on-surface", "primary", "source"] },
      { type: "range", key: "size", label: "Size", min: 4, max: 18, step: 1 },
      { type: "range", key: "contrast", label: "Contrast", min: 0.5, max: 2.5, step: 0.1 },
    ],
    Stage: HalftoneStage,
  },
  chromatic: {
    defaults: { text: "Velocity", trigger: "pointer", variant: "tint", amount: 8 },
    controls: [
      { type: "text", key: "text", label: "Text", maxLength: 24 },
      // The viewer doesn't scroll, so its scroll trigger would never fire.
      { type: "choice", key: "trigger", label: "Trigger", options: ["pointer", "hover", "scroll", "ambient"], full: ["pointer", "hover", "ambient"] },
      { type: "choice", key: "variant", label: "Variant", options: ["tint", "rgb"] },
      { type: "range", key: "amount", label: "Amount", min: 2, max: 16, step: 1 },
    ],
    hint: (s) =>
      s.trigger === "pointer" ? "Swipe your pointer across it, fast" : s.trigger === "hover" ? "Hover and lean toward an edge" : s.trigger === "scroll" ? "Scroll the page" : undefined,
    Stage: ChromaticStage,
  },
};

// ---------------------------------------------------------------------------
// Controls

function useSettings(lab: Lab) {
  const [settings, setSettings] = React.useState<Settings>(lab.defaults);
  const set = React.useCallback((key: string, value: Value) => setSettings((current) => ({ ...current, [key]: value })), []);
  return [settings, set, () => setSettings(lab.defaults)] as const;
}

function LabControls({ shader, lab, settings, set: setValue, mode }: { shader: ShaderSlug; lab: Lab; settings: Settings; set: (key: string, value: Value) => void; mode: Mode }) {
  const set = (key: string, value: Value) => {
    setValue(key, value);
    const text = lab.controls.find((control) => control.key === key)?.type === "text";
    trackSettled(`shader:${shader}:${key}`, "shader_customized", { shader, control: key, ...(!text && { value: String(value) }) });
  };
  return (
    <div className={cn("flex gap-x-6 gap-y-4", mode === "full" ? "flex-col" : "flex-wrap items-end")}>
      {lab.controls.map((control) => {
        const id = `shader-${control.key}`;
        if (control.type === "choice") {
          const options = (mode === "full" && control.full) || control.options;
          return (
            <div key={control.key} className="flex flex-col gap-2">
              <span className="text-label-medium text-on-surface-variant">{control.label}</span>
              <ConnectedButtonGroup
                aria-label={control.label}
                size="xs"
                value={[str(settings[control.key] ?? "")]}
                onValueChange={(next) => next[0] && set(control.key, next[0] as string)}
              >
                {options.map((option) => (
                  <ConnectedButton key={option} value={option}>
                    {option}
                  </ConnectedButton>
                ))}
              </ConnectedButtonGroup>
            </div>
          );
        }
        if (control.type === "range") {
          const value = num(settings[control.key] ?? control.min);
          return (
            <div key={control.key} className={cn("flex flex-col gap-2", mode === "full" ? "w-full" : "min-w-40 flex-1")}>
              <span id={id} className="flex justify-between text-label-medium text-on-surface-variant">
                {control.label} <span className="tabular-nums text-on-surface">{value}</span>
              </span>
              <Slider
                aria-labelledby={id}
                min={control.min}
                max={control.max}
                step={control.step}
                value={value}
                onValueChange={(next) => set(control.key, Array.isArray(next) ? (next[0] ?? control.min) : (next as number))}
              />
            </div>
          );
        }
        if (control.type === "text") {
          return (
            <TextField
              key={control.key}
              label={control.label}
              variant="soft"
              size="sm"
              labelPlacement="outside"
              maxLength={control.maxLength}
              value={str(settings[control.key])}
              onValueChange={(value) => set(control.key, String(value))}
              className={mode === "full" ? "w-full" : "min-w-48 flex-1 basis-full sm:basis-auto"}
            />
          );
        }
        return (
          <label key={control.key} className="flex items-center gap-3 pb-1 text-label-large text-on-surface">
            <Switch checked={Boolean(settings[control.key])} onCheckedChange={(checked) => set(control.key, checked)} />
            {control.label}
          </label>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Views

export interface ShaderInfo {
  slug: ShaderSlug;
  title: string;
  tagline: string;
}

/** Categories appear in this order, in the gallery's filter and the docs sidebar. Newest first within each. */
const genre: Record<ShaderSlug, string> = {
  "paper-crane": "Paper",
  "ascii-reach": "ASCII", "ascii-phoenix": "ASCII", "ascii-yin-yang": "ASCII", "ascii-loong": "ASCII", "ascii-koi": "ASCII", "ascii-rose": "ASCII", "ascii-donut": "ASCII", "ascii-brain": "ASCII", "ascii-hand": "ASCII", "ascii-peaks": "ASCII",
  cloudscape: "Scenes", hedgerow: "Scenes", sunset: "Scenes", aurora: "Scenes", meadow: "Scenes",
  umbra: "Backgrounds", ethereal: "Backgrounds", "milky-way": "Backgrounds", nebula: "Backgrounds", dither: "Backgrounds", echo: "Backgrounds", silk: "Backgrounds", "mesh-gradient": "Backgrounds", "topo-waves": "Backgrounds", "dot-field": "Backgrounds", "warp-grid": "Backgrounds",
  guilloche: "Type", "neon-script": "Type", liquid: "Type", chromatic: "Type",
  grain: "Effects", goo: "Effects", halftone: "Effects",
};

const categories = [...new Set(Object.values(genre))];
const shaderSections = categories.map((title) => ({
  title,
  links: Object.entries(genre)
    .filter(([, group]) => group === title)
    .map(([slug]) => ({ title: titles[slug] ?? slug, href: `/shaders/${slug}#docs` })),
}));

export function ShaderGallery({ items, install }: { items: ShaderInfo[]; install: React.ReactNode }) {
  const [category, setCategory] = React.useState("All");
  const [paused, setPaused] = React.useState(false);
  const [showInstall, setShowInstall] = React.useState(false);
  const reduced = useReducedMotion();
  const visible = items.filter((item) => category === "All" || genre[item.slug] === category);
  const Playback = paused ? PlayIcon : PauseIcon;

  return (
    <>
      <header className="relative isolate overflow-hidden rounded-[2rem] bg-[#130832] text-white sm:rounded-[2.5rem]">
        <Silk
          focus="left" playing={!paused && !reduced} interactive={!paused && !reduced}
          className="flex flex-col items-start px-6 py-8 sm:p-11 lg:px-16 lg:py-12"
        >
          <div className="pointer-events-none absolute inset-0 -z-1 bg-linear-to-r from-[#0e092d]/85 via-[#0e092d]/40 to-transparent max-sm:bg-[#0e092d]/40" />
          <h1 className={collectionTitle}>Shaders</h1>
          <p className="mt-4 max-w-[28rem] text-base leading-snug text-pretty sm:w-[58%] sm:text-xl">
            Interactive SVG paper, ASCII art, scenes, backgrounds, type, and effects for React. Open a shader to tune it live.
          </p>
          <div className="mt-6 flex flex-wrap gap-2">
            <Link href="/shaders/silk" className={`${collectionAction} bg-white text-[#211337] hover:bg-white/90`}>
              Try Silk <ArrowUpRightIcon aria-hidden weight="bold" className="size-4" />
            </Link>
            <button
              type="button" aria-expanded={showInstall} aria-controls="install-shaders" onClick={() => setShowInstall(!showInstall)}
              className={`${collectionAction} cursor-pointer bg-black/45 hover:bg-black/60`}
            >
              <Icon name="terminal" className="size-4" /> Install all
            </button>
          </div>
          {!reduced && (
            <button
              type="button" aria-label={paused ? "Play Silk" : "Pause Silk"} onClick={() => setPaused(!paused)}
              className="focus-ring absolute top-4 right-4 grid size-10 cursor-pointer place-items-center rounded-full bg-black/50 text-white hover:bg-black/70 sm:top-7 sm:right-7"
            >
              <Playback weight="fill" aria-hidden className="size-4" />
            </button>
          )}
        </Silk>
      </header>
      <section id="install-shaders" aria-label="Install all shaders" hidden={!showInstall} className="grid items-center gap-5 rounded-3xl bg-on-surface/5 p-5 sm:p-7 lg:grid-cols-[1fr_2fr]">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight">Install all {items.length} shaders</h2>
          <p className="mt-2 text-sm text-current/75">Shaders are in preview. Install them with the <Link href="/docs/cli" className="focus-ring underline underline-offset-4">Expressive CLI</Link>.</p>
        </div>
        {install}
      </section>
      <div className="flex flex-col gap-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <GalleryFilter label="Shader category" categories={categories} value={category} onChange={setCategory} />
          <span role="status" className="text-sm text-current/65">{visible.length} shaders</span>
        </div>
        <ul className="grid gap-x-5 gap-y-9 md:grid-cols-2 xl:grid-cols-3">
          {visible.map(({ slug, title, tagline }) => {
            const { Stage, defaults } = labs[slug];
            return (
              <li key={slug} className="min-w-0">
                <Link href={`/shaders/${slug}`} className="focus-ring group block rounded-[1.75rem]">
                  <div className="@container aspect-[1.4] overflow-hidden rounded-[1.75rem] bg-on-surface/5 transition-[border-radius] spring-spatial-fast group-hover:rounded-[2.5rem]">
                    <Stage settings={defaults} mode="tile" />
                  </div>
                  <div className="mt-4 flex items-start justify-between gap-3 px-1">
                    <div>
                      <h2 className="font-display text-2xl font-bold tracking-tight">{title}</h2>
                      <p className="mt-1 text-sm text-pretty text-current/70">{tagline}</p>
                    </div>
                    <span className="grid size-10 shrink-0 place-items-center rounded-full bg-on-surface/6 transition-colors group-hover:bg-on-surface group-hover:text-surface">
                      <ArrowUpRightIcon aria-hidden weight="bold" className="size-5" />
                    </span>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </>
  );
}

/**
 * A shader filling the viewport, with floating navigation and controls, and its
 * documentation below: scroll down to read it.
 */
export function ShaderViewer({
  slug,
  title,
  tagline,
  lead,
  install,
  docs,
  previous,
  next,
}: {
  slug: ShaderSlug;
  title: string;
  tagline: string;
  /** The component's one-line description, at the top of the docs. */
  lead: React.ReactNode;
  /** The CLI command, rendered on the server. */
  install: React.ReactNode;
  /** The component's docs, rendered on the server. */
  docs: React.ReactNode;
  previous: ShaderInfo;
  next: ShaderInfo;
}) {
  const lab = labs[slug];
  const [settings, set, reset] = useSettings(lab);
  const [panel, setPanel] = React.useState(!["paper-crane", "umbra", "milky-way", "guilloche", "nebula", "dither", "ascii-reach", "ascii-phoenix", "ascii-yin-yang", "ascii-loong", "ascii-koi", "ascii-rose", "ascii-brain", "ascii-donut", "ascii-hand", "ascii-peaks", "silk", "echo", "neon-script", "ethereal", "cloudscape", "hedgerow"].includes(slug));
  const reducedMotion = useReducedMotion();
  React.useEffect(() => {
    // Keep the interactive foreground reachable on phones.
    if (lab.landscape && window.matchMedia("(max-width: 639px)").matches) setPanel(false);
  }, [lab]);
  const { state, update } = usePlayground();
  const router = useRouter();
  const hero = React.useRef<HTMLElement>(null);
  // Only capture the navigation shortcuts while the full-screen preview is in view.
  const [docked, setDocked] = React.useState(false);

  React.useEffect(() => {
    const element = hero.current;
    if (!element) return;
    const observer = new IntersectionObserver(([entry]) => setDocked(!entry?.isIntersecting), { rootMargin: "-96px 0px 0px 0px" });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  React.useEffect(() => {
    if (docked) trackOnce(`shader-docs:${slug}`, "shader_docs_viewed", { shader: slug });
  }, [docked, slug]);

  // On the stage, ← and → step through the shaders and Escape goes back to the gallery. Not from
  // the controls panel (its sliders, button groups and tabs use the arrow keys) nor in the docs.
  React.useEffect(() => {
    if (docked) return;
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
      if (target?.closest("#shader-controls, #docs, [role=dialog], input, textarea, select, [contenteditable]")) return;
      if (event.key === "ArrowLeft") router.push(`/shaders/${previous.slug}`);
      else if (event.key === "ArrowRight") router.push(`/shaders/${next.slug}`);
      else if (event.key === "Escape") router.push("/shaders");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [docked, router, previous.slug, next.slug]);

  const chrome = "pointer-events-auto flex items-center rounded-full bg-surface-container-lowest/95 p-1.5 text-on-surface shadow-elevation-2 backdrop-blur-lg dark:bg-surface-container/95";
  const hint = reducedMotion ? undefined : lab.hint?.(settings);
  const category = genre[slug];
  const art = sectionArt[category]!;

  return (
    <>
      <header className="pointer-events-none absolute inset-x-0 top-0 z-30 flex items-start justify-between gap-3 p-3 sm:p-5">
        <div className={cn(chrome, "min-w-0 gap-2 pe-4")}>
          <Button size="icon" variant="standard" aria-label="All shaders" render={<Link href="/shaders" />} nativeButton={false}>
            <Icon name="back" />
          </Button>
          <h1 className="truncate font-display text-xl font-bold tracking-tight">{title}</h1>
          <StatusBadge status="preview" className="max-sm:hidden" />
        </div>
        <nav aria-label="Shaders" className={cn(chrome, "gap-0.5")}>
          {/* On phones these move to the bottom of the panel, to leave the title room. */}
          <Button size="icon" variant="standard" className="max-sm:hidden" aria-label={`Previous: ${previous.title}`} render={<Link href={`/shaders/${previous.slug}`} />} nativeButton={false}>
            <Icon name="back" />
          </Button>
          <Button size="icon" variant="standard" className="max-sm:hidden" aria-label={`Next: ${next.title}`} render={<Link href={`/shaders/${next.slug}`} />} nativeButton={false}>
            <Icon name="arrow" />
          </Button>
          <Button size="icon" variant="standard" aria-label="Dark theme" aria-pressed={state.dark} onClick={() => update({ dark: !state.dark })}>
            <Icon name={state.dark ? "sun" : "moon"} />
          </Button>
          <Button
            size="icon"
            variant={panel ? "tonal" : "standard"}
            aria-label="Controls"
            aria-pressed={panel}
            aria-controls="shader-controls"
            onClick={() => setPanel((open) => !open)}
          >
            <Icon name="settings" />
          </Button>
        </nav>
      </header>

      <section id="preview" ref={hero} aria-label={`${title} preview`} className="relative h-dvh w-full overflow-hidden bg-surface">
        <div className={cn("absolute inset-0", panel && "sm:[--stage-inset:23.25rem] max-sm:[--stage-bottom:60dvh]")}>
          <lab.Stage settings={settings} mode="full" set={set} />
        </div>

        <div
          className={cn(
            "pointer-events-none absolute bottom-5 left-1/2 flex w-max max-w-[90vw] -translate-x-1/2 flex-col items-center gap-2.5 text-center",
            panel && "max-sm:hidden sm:left-[calc(50%-11.625rem)]",
          )}
        >
          {hint && (
            <span className="rounded-shape-full bg-surface-container-lowest/90 px-3.5 py-1.5 text-label-large text-on-surface shadow-elevation-1">{hint}</span>
          )}
          <div className="flex gap-2">
            {(slug === "neon-script" || slug === "echo") && !reducedMotion && settings.playing && num(settings.speed) > 0 && (
              <button
                type="button"
                onClick={() => set("replay", num(settings.replay) + 1)}
                className="focus-ring pointer-events-auto flex h-10 cursor-pointer items-center gap-2 rounded-full bg-surface-container-high/95 px-4 text-label-large text-on-surface shadow-elevation-1 hover:bg-surface"
              >
                <Icon name="redo" className="size-4" /> Replay
              </button>
            )}
            {slug === "paper-crane" && settings.state !== "card" && (
              <button
                type="button"
                onClick={() => set("state", "card")}
                className="focus-ring pointer-events-auto flex h-10 cursor-pointer items-center gap-2 rounded-full bg-surface-container-high/95 px-4 text-label-large text-on-surface shadow-elevation-1 hover:bg-surface"
              >
                <Icon name="undo" className="size-4" /> {settings.state === "crane" ? "Unfold it" : "Call it back"}
              </button>
            )}
            {slug === "milky-way" && (
              <button
                type="button"
                onClick={() => set("view", settings.view === "sky" ? "spiral" : "sky")}
                className="focus-ring pointer-events-auto flex h-10 cursor-pointer items-center gap-2 rounded-full bg-surface-container-high/95 px-4 text-label-large text-on-surface shadow-elevation-1 hover:bg-surface"
              >
                {settings.view === "sky" ? "Leave the galaxy" : "Back to Earth"}
              </button>
            )}
            {slug === "silk" && !panel && (
              <button
                type="button"
                aria-pressed={Boolean(settings.preview)}
                onClick={() => set("preview", !settings.preview)}
                className="focus-ring pointer-events-auto flex h-10 cursor-pointer items-center gap-2 rounded-full bg-surface-container-high/95 px-4 text-label-large text-on-surface shadow-elevation-1 hover:bg-surface"
              >
                {settings.preview ? "Hide content" : "Preview content"}
              </button>
            )}
            <a
              href="#docs"
              className="focus-ring pointer-events-auto flex items-center gap-1.5 rounded-shape-full bg-surface-container-high/90 py-1.5 ps-3.5 pe-2.5 text-label-large text-on-surface shadow-elevation-1"
            >
              Docs <Icon name="arrow" className="size-4 rotate-90" />
            </a>
          </div>
        </div>

        <aside
          id="shader-controls"
          aria-label={`${title} controls`}
          hidden={!panel}
          className="absolute inset-x-3 bottom-3 flex max-h-[58dvh] flex-col gap-5 overflow-y-auto rounded-[2rem] bg-surface-container-lowest/95 p-5 text-on-surface shadow-elevation-3 backdrop-blur-lg dark:bg-surface-container/95 sm:inset-x-auto sm:right-5 sm:bottom-5 sm:max-h-[calc(100dvh-7rem)] sm:w-[22rem]"
        >
          <div>
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-2xl font-bold tracking-tight">Controls</h2>
              <button type="button" onClick={reset} className="focus-ring flex cursor-pointer items-center gap-1.5 rounded-full bg-on-surface/6 px-3 py-2 text-sm hover:bg-on-surface/10">
                <Icon name="undo" className="size-4" /> Reset
              </button>
            </div>
            <p className="mt-1 text-sm text-current/70">{tagline}</p>
          </div>
          <LabControls shader={slug} lab={lab} settings={settings} set={set} mode="full" />
          <div className="flex flex-col gap-3 border-t border-outline-variant pt-4">
            {install}
            <a href="#docs" className="focus-ring inline-flex items-center gap-1.5 self-start rounded-shape-small text-label-large text-primary">
              Props, usage and accessibility <Icon name="arrow" className="size-4 rotate-90" />
            </a>
          </div>
          <nav aria-label="More shaders" className="flex flex-wrap justify-between gap-2 sm:hidden">
            <Button size="sm" variant="tonal" render={<Link href={`/shaders/${previous.slug}`} />} nativeButton={false}>
              <Icon name="back" className="size-4" /> {previous.title}
            </Button>
            <Button size="sm" variant="tonal" render={<Link href={`/shaders/${next.slug}`} />} nativeButton={false}>
              {next.title} <Icon name="arrow" className="size-4" />
            </Button>
          </nav>
        </aside>
      </section>

      <div id="docs">
        <DocsShell sections={shaderSections}>
          <article data-pagefind-body="" className="flex min-w-0 flex-col">
            <header className={cn(
              "grid items-center gap-5 rounded-[1.75rem] p-3 sm:grid-cols-[minmax(0,1fr)_40%] sm:gap-6 sm:rounded-[2.25rem] sm:p-4",
              art.surface,
            )}>
              <div className="flex min-w-0 flex-col items-start gap-4 px-3 pt-3 sm:py-5 sm:ps-5">
                <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                  <Link href="/shaders" className="focus-ring rounded-sm opacity-75 hover:opacity-100">Shaders</Link>
                  <span aria-hidden className="opacity-40">/</span>
                  <Shape name={art.current} className={cn("size-4", art.color)} />
                  {category}
                  <StatusBadge status="preview" className="ms-1 bg-black/8 text-inherit dark:bg-white/12" />
                </nav>
                <h2 className="font-display text-[clamp(2.25rem,4.5vw,4rem)] leading-none font-extrabold tracking-[-0.02em] text-balance wrap-anywhere">
                  {title}
                </h2>
                <p className="text-base leading-snug tracking-[-0.015em] text-pretty text-current/80 sm:text-lg">{lead}</p>
                <div className="mt-1 flex flex-wrap gap-2">
                  <a href="#preview" onClick={() => setPanel(false)} className={`${collectionAction} bg-(--landing-ink) text-surface-container-lowest dark:text-surface`}>
                    <Icon name="expand" className="size-4" /> Full screen
                  </a>
                  <a href="#preview" onClick={() => setPanel(true)} className={`${collectionAction} bg-black/8 hover:bg-black/15 dark:bg-white/10 dark:hover:bg-white/15`}>
                    <Icon name="settings" className="size-4" /> Controls
                  </a>
                </div>
              </div>
              <div aria-hidden="true" className="@container relative aspect-[2/1] overflow-hidden rounded-[1.25rem] sm:aspect-auto sm:min-h-52 sm:self-stretch sm:rounded-[1.5rem]">
                <div className="absolute inset-0">
                  <lab.Stage settings={settings} mode="tile" />
                </div>
              </div>
            </header>
            {docs}
          </article>
        </DocsShell>
      </div>
    </>
  );
}
