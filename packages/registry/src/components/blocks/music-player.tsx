"use client";

import * as React from "react";
import { Button, ToggleButton } from "@/registry/components/button";
import { ButtonGroup, ConnectedButton, ConnectedButtonGroup } from "@/registry/components/button-group";
import { FilterChip } from "@/registry/components/chip";
import { List, ListItem } from "@/registry/components/list";
import {
  Menu,
  MenuContent,
  MenuGroup,
  MenuGroupLabel,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuTrigger,
} from "@/registry/components/menu";
import { ScrollArea } from "@/registry/components/scroll-area";
import { Shape } from "@/registry/components/shape";
import { Slider } from "@/registry/components/slider";
import { Tab, Tabs, TabsList, TabsPanel } from "@/registry/components/tabs";
import { Tooltip, TooltipProvider } from "@/registry/components/tooltip";
import { cn } from "@/registry/lib/utils";
import { type MaterialShapeName, shapeMask } from "@/registry/tokens/material-shapes";

/*
 * Music player block: a studio-grade Material 3 Expressive audio player with
 * track-reactive ambient tinting, shape-morphing vinyl artwork, interactive
 * waveform + split-track timeline slider, ButtonGroup neighbor-squish transport,
 * a live 5-band Web Audio equalizer, sleep timer, filterable Up Next queue, and
 * cinema time-synced lyrics.
 *
 * Pass `tracks` with real `audioUrl` and `coverUrl` fields to stream your own
 * audio. Without `audioUrl`, a gentle built-in Web Audio ambient chord synth
 * plays live (responding to volume, mute, playback speed and the 5-band EQ) so
 * every control is immediately audible and testable out of the box. Set
 * `synthPreview={false}` to run silently on a timer instead.
 */

export type RepeatMode = "off" | "all" | "one";
export type TrackTone = "primary" | "secondary" | "tertiary";
export type EqPresetId = "flat" | "warm" | "vocal" | "bass" | "studio" | "custom";
export type SleepTimerMode = "off" | "15" | "30" | "track";

export interface LyricLine {
  /** Timestamp in seconds when this line becomes active. */
  time: number;
  text: string;
}

export interface MusicTrack {
  id: string;
  title: string;
  artist: string;
  album: string;
  /** Duration in seconds. */
  duration: number;
  /** Material shape the artwork morphs into while this track is playing. */
  shape?: MaterialShapeName;
  /** Semantic palette family for ambient wash and geometric cover art. */
  tone?: TrackTone;
  /** Optional audio badge shown in the header, e.g. `"Lossless · 24-bit"`. */
  quality?: string;
  /** Optional tempo in beats per minute. */
  bpm?: number;
  /** Optional musical key label, e.g. `"F♯m"`. */
  musicalKey?: string;
  /** Optional producer / credits line shown in the Audio details tab. */
  producer?: string;
  /** Optional MIDI chord progression used by the built-in ambient synth preview. */
  chords?: number[][];
  /** Optional album cover image URL (masked cleanly inside the expressive artwork). */
  coverUrl?: string;
  /** Optional real audio source URL (MP3/OGG/WAV/HLS). */
  audioUrl?: string;
  /** Optional time-synced lyrics; clicking any line seeks directly to its timestamp. */
  lyrics?: LyricLine[];
}

export interface MusicPlayerBlockProps {
  /** Playlist tracks. Defaults to a built-in 5-track showcase queue. */
  tracks?: MusicTrack[];
  /** Initial track id to load. */
  defaultTrackId?: string;
  /** Start playing immediately on mount. */
  defaultPlaying?: boolean;
  /** Initial favorite track ids. */
  defaultFavorites?: string[];
  /** Play a soft built-in Web Audio ambient synth when a track has no `audioUrl`. Default `true`. */
  synthPreview?: boolean;
  onTrackChange?: (track: MusicTrack) => void;
  onPlayStateChange?: (playing: boolean, track: MusicTrack) => void;
  onToggleFavorite?: (trackId: string, favorited: boolean) => void;
  className?: string;
}

export const DEFAULT_TRACKS: MusicTrack[] = [
  {
    id: "calculated-motion",
    title: "Calculated Motion",
    artist: "Nora Lin & The Sprung Quartet",
    album: "Surface Tensions",
    duration: 214,
    shape: "soft-burst",
    tone: "tertiary",
    quality: "Lossless · 24-bit",
    bpm: 118,
    musicalKey: "F♯m",
    producer: "Nora Lin · Studio 4B",
    chords: [
      [54, 61, 64, 68, 73], // F#m9
      [50, 57, 61, 64, 69], // Dmaj9
      [57, 64, 68, 71, 76], // Amaj9
      [52, 59, 63, 66, 71], // Emaj9
    ],
    lyrics: [
      { time: 0, text: "Soft light settles on the studio glass" },
      { time: 18, text: "Hold the tempo steady while the corners pass" },
      { time: 38, text: "Every chord rebounds with a gentle curve" },
      { time: 62, text: "Measured in momentum, never out of nerve" },
      { time: 88, text: "Color from a single seed across the room" },
      { time: 114, text: "Warm notes blooming out of quiet gloom" },
      { time: 142, text: "Carry the rhythm past the midnight line" },
      { time: 174, text: "Let the final cadence settle right on time" },
    ],
  },
  {
    id: "amber-horizon",
    title: "Amber Horizon",
    artist: "Kaito Mori",
    album: "Tonal Studies Vol. 2",
    duration: 196,
    shape: "flower",
    tone: "primary",
    quality: "Hi-Res · 96kHz",
    bpm: 96,
    musicalKey: "D maj",
    producer: "Kaito Mori · Kyoto Tape Room",
    chords: [
      [50, 57, 61, 64, 66], // Dmaj9
      [47, 54, 57, 61, 66], // Bm9
      [55, 62, 66, 69, 71], // Gmaj9
      [57, 64, 67, 71, 74], // A11
    ],
    lyrics: [
      { time: 0, text: "Early train humming down the coastal rail" },
      { time: 24, text: "Salt air fading through a golden veil" },
      { time: 52, text: "Analog chords warm up the morning mist" },
      { time: 84, text: "Every quiet echo that the night dismissed" },
      { time: 118, text: "Stay a little longer where the tide turns slow" },
      { time: 152, text: "Watch the amber horizon begin to glow" },
    ],
  },
  {
    id: "velvet-oscillator",
    title: "Velvet Oscillator",
    artist: "Soraia",
    album: "Midnight Tape Loops",
    duration: 242,
    shape: "cookie-9",
    tone: "secondary",
    quality: "Lossless · 24-bit",
    bpm: 108,
    musicalKey: "C min",
    producer: "Soraia & M. Delgado",
    chords: [
      [48, 55, 58, 62, 63], // Cm9
      [56, 63, 67, 70, 72], // Abmaj9
      [53, 60, 63, 67, 70], // Fm11
      [55, 62, 65, 68, 70], // Gm7b13
    ],
    lyrics: [
      { time: 0, text: "Tape hiss breathing before the bass arrives" },
      { time: 30, text: "Warm sine waves weaving where the synth revives" },
      { time: 66, text: "Step through the chorus in electric blue" },
      { time: 108, text: "Velvet harmonics pulling cleanly through" },
      { time: 156, text: "Spin the reel back to the opening bar" },
      { time: 198, text: "Fade out softly beneath the evening star" },
    ],
  },
  {
    id: "glass-botanical",
    title: "Glass Botanical",
    artist: "Maren Solberg",
    album: "Greenhouse Acoustics",
    duration: 184,
    shape: "clover-4",
    tone: "primary",
    quality: "Dolby Atmos",
    bpm: 88,
    musicalKey: "E maj",
    producer: "Maren Solberg · Oslo Conservatory",
    chords: [
      [52, 59, 63, 66, 68], // Emaj9
      [49, 56, 59, 63, 68], // C#m9
      [57, 64, 68, 71, 73], // Amaj9
      [59, 66, 69, 73, 76], // B11
    ],
    lyrics: [
      { time: 0, text: "Raindrops tapping on the conservatory roof" },
      { time: 28, text: "Strings in suspension, delicate and aloof" },
      { time: 60, text: "Leaves catch the prism of a passing ray" },
      { time: 96, text: "Soft marimba keeps the afternoon at bay" },
      { time: 136, text: "Quiet resonance lingering in the air" },
    ],
  },
  {
    id: "solar-drift",
    title: "Solar Drift",
    artist: "Telescopia",
    album: "Orbital Postcards",
    duration: 268,
    shape: "sunny",
    tone: "tertiary",
    quality: "Hi-Res · 96kHz",
    bpm: 102,
    musicalKey: "A maj",
    producer: "Telescopia · Signal Lab",
    chords: [
      [45, 52, 56, 59, 61], // Amaj9
      [54, 61, 64, 68, 71], // F#m11
      [50, 57, 61, 64, 66], // Dmaj9
      [52, 59, 62, 66, 69], // E11
    ],
    lyrics: [
      { time: 0, text: "Telemetry blinking on a silent screen" },
      { time: 34, text: "Drifting past the border of the twilight scene" },
      { time: 76, text: "Wide open chords across a weightless sea" },
      { time: 124, text: "Slow satellites humming in a minor key" },
      { time: 176, text: "Homeward signal glowing clear and bright" },
      { time: 222, text: "Floating on the edge of the morning light" },
    ],
  },
];

const SPEEDS = ["0.75", "1", "1.25", "1.5"] as const;

const EQ_BANDS = [
  { freq: 60, label: "60 Hz", role: "Sub" },
  { freq: 230, label: "230 Hz", role: "Warmth" },
  { freq: 910, label: "910 Hz", role: "Mid" },
  { freq: 3600, label: "3.6 kHz", role: "Presence" },
  { freq: 14000, label: "14 kHz", role: "Air" },
] as const;

const EQ_PRESETS: Record<Exclude<EqPresetId, "custom">, { label: string; gains: [number, number, number, number, number] }> = {
  flat: { label: "Flat", gains: [0, 0, 0, 0, 0] },
  warm: { label: "Warm", gains: [3, 4, 1, -1, -2] },
  vocal: { label: "Vocal", gains: [-2, 0, 4, 3, 1] },
  bass: { label: "Bass", gains: [5, 3, 0, 1, 2] },
  studio: { label: "Studio", gains: [2, -1, 1, 2, 3] },
};

const toneSurface: Record<
  TrackTone,
  { bg: string; ink: string; accent: string; bar: string; soft: string; wash: string }
> = {
  primary: {
    bg: "bg-primary-container",
    ink: "text-on-primary-container",
    accent: "text-primary",
    bar: "bg-primary",
    soft: "bg-primary/14",
    wash: "from-primary-container/40 via-primary-container/10 to-transparent",
  },
  secondary: {
    bg: "bg-secondary-container",
    ink: "text-on-secondary-container",
    accent: "text-secondary",
    bar: "bg-secondary",
    soft: "bg-secondary/14",
    wash: "from-secondary-container/45 via-secondary-container/12 to-transparent",
  },
  tertiary: {
    bg: "bg-tertiary-container",
    ink: "text-on-tertiary-container",
    accent: "text-tertiary",
    bar: "bg-tertiary",
    soft: "bg-tertiary/14",
    wash: "from-tertiary-container/45 via-tertiary-container/12 to-transparent",
  },
};

function formatTime(seconds: number) {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

function midiToHz(midi: number) {
  return 440 * 2 ** ((midi - 69) / 12);
}

/** Deterministic waveform profile per track so SSR and client match cleanly. */
function buildWaveform(id: string, count = 44): number[] {
  let seed = 2166136261;
  for (let i = 0; i < id.length; i++) {
    seed ^= id.charCodeAt(i);
    seed = Math.imul(seed, 16777619);
  }
  return Array.from({ length: count }, (_, i) => {
    seed = Math.imul(seed ^ (i + 17), 1664525) + 1013904223;
    const rand = ((seed >>> 0) % 1000) / 1000;
    const arch = Math.sin(((i + 0.5) / count) * Math.PI);
    const wave = 0.5 + 0.5 * Math.sin(i * 0.55 + (seed & 7));
    return Math.round((0.22 + arch * 0.42 + wave * 0.2 + rand * 0.16) * 100) / 100;
  });
}

/**
 * Gentle Web Audio ambient Rhodes/pad synth that plays live when no external
 * `audioUrl` is supplied. Automatically responds to volume, mute, playback
 * speed and the 5-band EQ sliders, and degrades silently in non-audio contexts.
 */
function useAmbientSynth({
  active,
  track,
  volume,
  playbackRate,
  eqGains,
}: {
  active: boolean;
  track: MusicTrack;
  volume: number;
  playbackRate: number;
  eqGains: number[];
}) {
  const ctxRef = React.useRef<AudioContext | null>(null);
  const masterRef = React.useRef<GainNode | null>(null);
  const filtersRef = React.useRef<BiquadFilterNode[]>([]);
  const stepRef = React.useRef(0);

  const ensureGraph = React.useCallback(() => {
    if (ctxRef.current) return ctxRef.current;
    if (typeof window === "undefined") return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    try {
      const ctx = new AudioCtx();
      const master = ctx.createGain();
      master.gain.value = 0;

      const filters = EQ_BANDS.map((band) => {
        const node = ctx.createBiquadFilter();
        node.type = "peaking";
        node.frequency.value = band.freq;
        node.Q.value = 1.2;
        node.gain.value = 0;
        return node;
      });

      // Chain: master -> EQ filters -> destination
      let prev: AudioNode = master;
      for (const f of filters) {
        prev.connect(f);
        prev = f;
      }
      prev.connect(ctx.destination);

      ctxRef.current = ctx;
      masterRef.current = master;
      filtersRef.current = filters;
      return ctx;
    } catch {
      return null;
    }
  }, []);

  // Update master gain smoothly on volume / active changes
  React.useEffect(() => {
    const ctx = ctxRef.current;
    const master = masterRef.current;
    if (!ctx || !master) return;
    const target = active ? (volume / 100) * 0.16 : 0;
    master.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
  }, [active, volume]);

  // Update 5-band EQ filter gains in real time
  React.useEffect(() => {
    const ctx = ctxRef.current;
    if (!ctx || filtersRef.current.length === 0) return;
    filtersRef.current.forEach((node, i) => {
      node.gain.setTargetAtTime(eqGains[i] ?? 0, ctx.currentTime, 0.06);
    });
  }, [eqGains]);

  // Reset chord step on track switch
  React.useEffect(() => {
    stepRef.current = 0;
  }, [track.id]);

  // Trigger warm rolled chords on the track's tempo while playing
  React.useEffect(() => {
    if (!active) return;
    const ctx = ensureGraph();
    const master = masterRef.current;
    if (!ctx || !master) return;
    if (ctx.state === "suspended") ctx.resume().catch(() => {});

    // Apply current volume & EQ immediately when waking up
    master.gain.setTargetAtTime((volume / 100) * 0.16, ctx.currentTime, 0.08);
    filtersRef.current.forEach((node, i) => {
      node.gain.setTargetAtTime(eqGains[i] ?? 0, ctx.currentTime, 0.06);
    });

    const progression = track.chords ?? DEFAULT_TRACKS[0]!.chords!;
    const bpm = track.bpm ?? 100;
    const barMs = Math.max(900, Math.round(((60 / bpm) * 4 * 1000) / playbackRate));

    const playChord = () => {
      const chord = progression[stepRef.current % progression.length]!;
      stepRef.current += 1;
      const now = ctx.currentTime;
      const durationSec = Math.min(3.2, (barMs / 1000) * 1.12);

      chord.forEach((midi, idx) => {
        const osc = ctx.createOscillator();
        const voiceGain = ctx.createGain();
        const toneFilter = ctx.createBiquadFilter();

        osc.type = idx === 0 ? "sine" : "triangle";
        osc.frequency.value = midiToHz(midi);
        osc.detune.value = idx % 2 === 0 ? -3.5 : 3.5;

        toneFilter.type = "lowpass";
        toneFilter.frequency.value = idx === 0 ? 520 : 1450;

        const start = now + idx * 0.038;
        const peak = idx === 0 ? 0.36 : 0.19;
        voiceGain.gain.setValueAtTime(0.0001, start);
        voiceGain.gain.linearRampToValueAtTime(peak, start + 0.12);
        voiceGain.gain.exponentialRampToValueAtTime(0.0001, start + durationSec);

        osc.connect(toneFilter);
        toneFilter.connect(voiceGain);
        voiceGain.connect(master);

        osc.start(start);
        osc.stop(start + durationSec + 0.06);
      });
    };

    playChord();
    const timer = window.setInterval(playChord, barMs);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- volume & eqGains update smoothly in their own effects
  }, [active, ensureGraph, playbackRate, track.bpm, track.chords, track.id]);

  // Clean up AudioContext on unmount
  React.useEffect(() => {
    return () => {
      ctxRef.current?.close().catch(() => {});
      ctxRef.current = null;
      masterRef.current = null;
      filtersRef.current = [];
    };
  }, []);
}

function PlayIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" className="size-6">
      <path d="M8 5.14v13.72a1 1 0 0 0 1.54.84l10.6-6.86a1 1 0 0 0 0-1.68L9.54 4.3A1 1 0 0 0 8 5.14Z" />
    </svg>
  );
}

function PauseIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" className="size-6">
      <rect x="6" y="4" width="4.5" height="16" rx="1.5" />
      <rect x="13.5" y="4" width="4.5" height="16" rx="1.5" />
    </svg>
  );
}

function SkipPrevIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" className="size-5">
      <path d="M6 5a1 1 0 0 1 1 1v12a1 1 0 1 1-2 0V6a1 1 0 0 1 1-1Zm12.46.3a1 1 0 0 1 .54.89v11.62a1 1 0 0 1-1.54.84L8.6 12.84a1 1 0 0 1 0-1.68l8.86-5.81a1 1 0 0 1 1-.05Z" />
    </svg>
  );
}

function SkipNextIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" className="size-5">
      <path d="M18 5a1 1 0 0 1 1 1v12a1 1 0 1 1-2 0V6a1 1 0 0 1 1-1ZM5.54 5.3a1 1 0 0 1 1 .05l8.86 5.81a1 1 0 0 1 0 1.68l-8.86 5.81A1 1 0 0 1 5 17.81V6.19a1 1 0 0 1 .54-.89Z" />
    </svg>
  );
}

function ShuffleIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-4.5">
      <path d="m18 14 4 4-4 4" />
      <path d="m18 2 4 4-4 4" />
      <path d="M2 18h1.973a4 4 0 0 0 3.3-1.7l5.454-8.6a4 4 0 0 1 3.3-1.7H22" />
      <path d="M2 6h1.972a4 4 0 0 1 3.6 2.2" />
      <path d="M22 18h-6.041a4 4 0 0 1-3.3-1.8l-.359-.45" />
    </svg>
  );
}

function RepeatIcon({ one = false }: { one?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-4.5">
      <path d="m17 2 4 4-4 4" />
      <path d="M3 11v-1a4 4 0 0 1 4-4h14" />
      <path d="m7 22-4-4 4-4" />
      <path d="M21 13v1a4 4 0 0 1-4 4H3" />
      {one && <path d="M11 10h1v4" />}
    </svg>
  );
}

function HeartIcon({ filled = false }: { filled?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-4.5">
      <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
    </svg>
  );
}

function VolumeIcon({ level }: { level: number }) {
  if (level <= 0) {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-4.5">
        <path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z" />
        <path d="m22 9-6 6" />
        <path d="m16 9 6 6" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-4.5">
      <path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z" />
      <path d="M16 9a5 5 0 0 1 0 6" />
      {level > 50 && <path d="M19.364 18.364a9 9 0 0 0 0-12.728" />}
    </svg>
  );
}

function SpeedIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-4">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}

function NoteIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-3.5 shrink-0">
      <path d="M9 18V5l12-2v13" />
      <circle cx="6" cy="18" r="3" />
      <circle cx="18" cy="16" r="3" />
    </svg>
  );
}

function TimerIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-3.5 shrink-0">
      <path d="M10 2h4" />
      <path d="M12 14l3-3" />
      <circle cx="12" cy="14" r="8" />
    </svg>
  );
}

/** Smooth zero-rerender equalizer bars anchored to the bottom baseline. */
function EqualizerBars({
  active,
  bars = 4,
  weights,
  className,
}: {
  active: boolean;
  bars?: 3 | 4 | 5;
  /** Optional per-bar gain boost (-6..6 dB) so the visualizer responds live to the EQ. */
  weights?: number[];
  className?: string;
}) {
  const restHeights = bars === 5 ? [0.55, 1, 0.76, 0.92, 0.52] : bars === 4 ? [0.55, 1, 0.7, 0.86] : [0.58, 1, 0.72];
  const barRefs = React.useRef<Array<HTMLSpanElement | null>>([]);
  const weightsRef = React.useRef(weights);
  weightsRef.current = weights;

  React.useEffect(() => {
    const reduced =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (!active || reduced) {
      barRefs.current.forEach((el, i) => {
        if (!el) return;
        el.style.transform = active ? `scaleY(${restHeights[i] ?? 0.7})` : "scaleY(0.28)";
      });
      return;
    }

    let raf = 0;
    const speeds = [5.2, 6.7, 4.4, 7.3, 5.9];
    const phases = [0.2, 1.5, 2.9, 0.8, 3.7];
    const start = performance.now();

    const tick = (now: number) => {
      const t = (now - start) / 1000;
      const eq = weightsRef.current;
      for (let i = 0; i < bars; i++) {
        const el = barRefs.current[i];
        if (!el) continue;
        const wave = 0.5 + 0.5 * Math.sin(t * speeds[i]! + phases[i]! + Math.sin(t * 2.1 + i));
        const eqBoost = eq ? 1 + ((eq[i] ?? 0) / 12) * 0.45 : 1;
        const scale = Math.min(1, Math.max(0.2, (0.28 + wave * 0.72) * eqBoost));
        el.style.transform = `scaleY(${scale.toFixed(3)})`;
      }
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- bars is constant per instance
  }, [active, bars]);

  return (
    <span aria-hidden="true" className={cn("inline-flex h-4 items-end gap-[2.5px]", className)}>
      {restHeights.map((h, i) => (
        <span
          key={i}
          ref={(node) => {
            barRefs.current[i] = node;
          }}
          className="h-full w-[3px] origin-bottom rounded-shape-full bg-current transition-transform duration-150"
          style={{ transform: `scaleY(${active ? h : 0.28})` }}
        />
      ))}
    </span>
  );
}

function TrackArtwork({
  track,
  trackNumber,
  totalTracks,
  playing,
  eqGains,
  onTogglePlay,
}: {
  track: MusicTrack;
  trackNumber: number;
  totalTracks: number;
  playing: boolean;
  eqGains: number[];
  onTogglePlay: () => void;
}) {
  const tone = toneSurface[track.tone ?? "tertiary"];
  const shapeName: MaterialShapeName = playing ? (track.shape ?? "soft-burst") : "square";
  const indexStamp = `${String(trackNumber).padStart(2, "0")} / ${String(totalTracks).padStart(2, "0")}`;

  return (
    <div className="relative mx-auto w-full max-w-[17rem] @lg:max-w-[19.5rem] @5xl:max-w-[22rem]">
      {/* Subtle ambient depth ring behind the sleeve */}
      <div
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute -inset-3 rounded-shape-extra-large opacity-55 blur-2xl transition-all spring-spatial-slow",
          tone.bg,
          playing ? "scale-100 opacity-65" : "scale-90 opacity-35",
        )}
      />

      <button
        type="button"
        onClick={onTogglePlay}
        aria-label={playing ? `Pause ${track.title}` : `Play ${track.title}`}
        className={cn(
          "group/art focus-ring relative isolate grid aspect-square w-full cursor-pointer place-items-center overflow-hidden rounded-shape-extra-large border border-outline-variant/40 text-start shadow-elevation-2 transition-[transform,translate,scale,rotate,background-color] spring-spatial-slow active:scale-[0.985]",
          !track.coverUrl && cn(tone.bg, tone.ink, "p-6"),
          track.coverUrl && "bg-surface-container",
        )}
      >
        {track.coverUrl ? (
          <div
            className={cn(
              "size-full overflow-hidden transition-transform spring-spatial-slow",
              playing ? "scale-100" : "scale-[0.95]",
            )}
            style={
              playing && track.shape
                ? { mask: shapeMask(track.shape), WebkitMask: shapeMask(track.shape) }
                : { borderRadius: "var(--ex-shape-corner-extra-large)" }
            }
          >
            <img src={track.coverUrl} alt={`${track.title} album cover`} className="size-full object-cover" />
          </div>
        ) : (
          <>
            {/* Concentric vinyl groove arcs */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute size-[92%] rounded-shape-full border border-current/12"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute size-[76%] rounded-shape-full border border-current/10"
            />
            <span aria-hidden="true" className={cn("pointer-events-none absolute size-[84%] rounded-shape-full opacity-55", tone.soft)} />

            {/* Outer soft ghost halo shape */}
            <Shape
              name={shapeName}
              speed="slow"
              className={cn(
                "pointer-events-none absolute size-[80%] opacity-22 transition-transform spring-spatial-slow",
                tone.accent,
                playing ? "scale-100 -rotate-12" : "scale-85 rotate-0",
              )}
            />

            {/* Primary spinning morphing Material 3 Expressive emblem */}
            <span
              aria-hidden="true"
              className="relative grid size-[66%] place-items-center animate-[spin_28s_linear_infinite] motion-reduce:animate-none"
              style={{ animationPlayState: playing ? "running" : "paused" }}
            >
              <Shape
                name={shapeName}
                speed="slow"
                className={cn(
                  "size-full transition-transform spring-spatial-slow",
                  tone.accent,
                  playing ? "scale-100" : "scale-[0.9]",
                )}
              />
            </span>

            {/* Center vinyl spindle with live equalizer */}
            <span
              aria-hidden="true"
              className={cn(
                "absolute grid size-16 place-items-center rounded-shape-full border border-outline-variant/40 bg-surface text-on-surface shadow-elevation-2 transition-transform spring-spatial-default group-hover/art:scale-105",
                playing ? "scale-100" : "scale-95",
              )}
            >
              <span className="transition-opacity spring-effects-fast group-hover/art:opacity-0">
                <EqualizerBars active={playing} bars={5} weights={eqGains} className={tone.accent} />
              </span>
              <span className="absolute opacity-0 transition-opacity spring-effects-fast group-hover/art:opacity-100">
                {playing ? <PauseIcon /> : <PlayIcon />}
              </span>
            </span>

            {/* Editorial top-left index stamp */}
            <span className="pointer-events-none absolute top-3.5 left-3.5 rounded-shape-full bg-surface/75 px-2.5 py-0.5 font-mono text-[11px] font-medium tabular-nums text-on-surface backdrop-blur-xs">
              {indexStamp}
            </span>

            {/* Bottom editorial sleeve strip */}
            <div className="pointer-events-none absolute inset-x-3 bottom-3 flex items-center justify-between gap-2">
              <span className="max-w-[68%] truncate rounded-shape-full bg-surface/82 px-3 py-1 text-label-small font-medium text-on-surface backdrop-blur-xs">
                {track.album}
              </span>
              {track.bpm && (
                <span className="shrink-0 rounded-shape-full bg-surface/75 px-2.5 py-1 font-mono text-[11px] tabular-nums text-on-surface-variant backdrop-blur-xs">
                  {track.bpm} BPM
                </span>
              )}
            </div>
          </>
        )}
      </button>
    </div>
  );
}

export function MusicPlayerBlock({
  tracks = DEFAULT_TRACKS,
  defaultTrackId,
  defaultPlaying = false,
  defaultFavorites = ["calculated-motion"],
  synthPreview = true,
  onTrackChange,
  onPlayStateChange,
  onToggleFavorite,
  className,
}: MusicPlayerBlockProps) {
  const safeTracks = tracks.length > 0 ? tracks : DEFAULT_TRACKS;
  const initialIndex = Math.max(
    0,
    defaultTrackId ? safeTracks.findIndex((t) => t.id === defaultTrackId) : 0,
  );

  const [trackIndex, setTrackIndex] = React.useState(initialIndex);
  const [playing, setPlaying] = React.useState(defaultPlaying);
  const [currentTime, setCurrentTime] = React.useState(38);
  const [showRemaining, setShowRemaining] = React.useState(true);
  const [volume, setVolume] = React.useState(76);
  const [muted, setMuted] = React.useState(false);
  const [shuffle, setShuffle] = React.useState(false);
  const [repeat, setRepeat] = React.useState<RepeatMode>("off");
  const [speed, setSpeed] = React.useState<(typeof SPEEDS)[number]>("1");
  const [favorites, setFavorites] = React.useState<Set<string>>(() => new Set(defaultFavorites));
  const [favoritesOnly, setFavoritesOnly] = React.useState(false);
  const [panelTab, setPanelTab] = React.useState<string>("queue");
  const [eqPreset, setEqPreset] = React.useState<EqPresetId>("warm");
  const [eqGains, setEqGains] = React.useState<number[]>([...EQ_PRESETS.warm.gains]);
  const [sleepTimer, setSleepTimer] = React.useState<SleepTimerMode>("off");
  const [sleepSecondsLeft, setSleepSecondsLeft] = React.useState<number | null>(null);

  const audioRef = React.useRef<HTMLAudioElement>(null);
  const activeLyricRef = React.useRef<HTMLButtonElement>(null);
  const prevVolume = React.useRef(volume);

  const track = safeTracks[trackIndex] ?? safeTracks[0]!;
  const tone = toneSurface[track.tone ?? "tertiary"];
  const isFavorited = favorites.has(track.id);
  const effectiveVolume = muted ? 0 : volume;
  const playbackRate = Number(speed);
  const progressRatio = track.duration > 0 ? Math.min(1, Math.max(0, currentTime / track.duration)) : 0;

  const waveform = React.useMemo(() => buildWaveform(track.id), [track.id]);
  const totalQueueDuration = React.useMemo(
    () => safeTracks.reduce((sum, item) => sum + item.duration, 0),
    [safeTracks],
  );

  const visibleQueue = React.useMemo(
    () =>
      safeTracks
        .map((item, index) => ({ item, index }))
        .filter(({ item }) => !favoritesOnly || favorites.has(item.id)),
    [favorites, favoritesOnly, safeTracks],
  );

  // Built-in live Web Audio ambient chord synth when no real `audioUrl` is provided
  useAmbientSynth({
    active: playing && synthPreview && !track.audioUrl,
    track,
    volume: effectiveVolume,
    playbackRate,
    eqGains,
  });

  const selectTrack = React.useCallback(
    (nextIndex: number, autoPlay = true) => {
      const normalized = ((nextIndex % safeTracks.length) + safeTracks.length) % safeTracks.length;
      const nextTrack = safeTracks[normalized]!;
      setTrackIndex(normalized);
      setCurrentTime(0);
      if (autoPlay) setPlaying(true);
      onTrackChange?.(nextTrack);
    },
    [onTrackChange, safeTracks],
  );

  const handleNext = React.useCallback(() => {
    if (shuffle && safeTracks.length > 1) {
      let pick = trackIndex;
      while (pick === trackIndex) pick = Math.floor(Math.random() * safeTracks.length);
      selectTrack(pick, true);
      return;
    }
    selectTrack(trackIndex + 1, true);
  }, [safeTracks.length, selectTrack, shuffle, trackIndex]);

  const handlePrevious = React.useCallback(() => {
    // Standard player behavior: restart the current track if past 3 seconds.
    if (currentTime > 3) {
      setCurrentTime(0);
      if (audioRef.current) audioRef.current.currentTime = 0;
      return;
    }
    selectTrack(trackIndex - 1, true);
  }, [currentTime, selectTrack, trackIndex]);

  const togglePlay = React.useCallback(() => {
    setPlaying((was) => {
      const next = !was;
      onPlayStateChange?.(next, track);
      return next;
    });
  }, [onPlayStateChange, track]);

  const toggleFavorite = (id: string) => {
    setFavorites((prev) => {
      const next = new Set(prev);
      const added = !next.has(id);
      if (added) next.add(id);
      else next.delete(id);
      onToggleFavorite?.(id, added);
      return next;
    });
  };

  const toggleMute = () => {
    if (effectiveVolume === 0) {
      setMuted(false);
      setVolume(prevVolume.current > 0 ? prevVolume.current : 70);
    } else {
      prevVolume.current = volume;
      setMuted(true);
    }
  };

  const cycleRepeat = () => {
    setRepeat((mode) => (mode === "off" ? "all" : mode === "all" ? "one" : "off"));
  };

  const seekTo = React.useCallback(
    (seconds: number) => {
      const clamped = Math.max(0, Math.min(track.duration, seconds));
      setCurrentTime(clamped);
      if (audioRef.current) audioRef.current.currentTime = clamped;
    },
    [track.duration],
  );

  const applyEqPreset = (preset: Exclude<EqPresetId, "custom">) => {
    setEqPreset(preset);
    setEqGains([...EQ_PRESETS[preset].gains]);
  };

  const applySleepTimer = (mode: SleepTimerMode) => {
    setSleepTimer(mode);
    if (mode === "15") setSleepSecondsLeft(15 * 60);
    else if (mode === "30") setSleepSecondsLeft(30 * 60);
    else setSleepSecondsLeft(null);
  };

  // Sync HTML5 audio element when `track.audioUrl` is provided.
  React.useEffect(() => {
    const el = audioRef.current;
    if (!el || !track.audioUrl) return;
    el.volume = effectiveVolume / 100;
    el.playbackRate = playbackRate;
    if (playing) {
      el.play().catch(() => setPlaying(false));
    } else {
      el.pause();
    }
  }, [effectiveVolume, playbackRate, playing, track.audioUrl, track.id]);

  // Built-in timer fallback when no external `audioUrl` is supplied.
  React.useEffect(() => {
    if (!playing || track.audioUrl) return;
    const interval = setInterval(() => {
      setCurrentTime((prev) => {
        const next = prev + 0.5 * playbackRate;
        if (next >= track.duration) {
          if (sleepTimer === "track") {
            setPlaying(false);
            setSleepTimer("off");
            return track.duration;
          }
          if (repeat === "one") return 0;
          if (repeat === "all" || trackIndex < safeTracks.length - 1 || shuffle) {
            setTimeout(() => handleNext(), 0);
            return 0;
          }
          setPlaying(false);
          return track.duration;
        }
        return next;
      });
    }, 500);
    return () => clearInterval(interval);
  }, [
    handleNext,
    playbackRate,
    playing,
    repeat,
    safeTracks.length,
    shuffle,
    sleepTimer,
    track.audioUrl,
    track.duration,
    trackIndex,
  ]);

  // Sleep timer countdown when 15m / 30m is active while playing
  React.useEffect(() => {
    if (!playing || sleepSecondsLeft === null) return;
    const timer = setInterval(() => {
      setSleepSecondsLeft((secs) => {
        if (secs === null) return null;
        if (secs <= 1) {
          setPlaying(false);
          setSleepTimer("off");
          return null;
        }
        return secs - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [playing, sleepSecondsLeft]);

  const activeLyricIndex = React.useMemo(() => {
    if (!track.lyrics?.length) return -1;
    let idx = 0;
    for (let i = 0; i < track.lyrics.length; i++) {
      if (track.lyrics[i]!.time <= currentTime) idx = i;
      else break;
    }
    return idx;
  }, [currentTime, track.lyrics]);

  const activeLyric = activeLyricIndex >= 0 ? track.lyrics?.[activeLyricIndex] : undefined;

  // Keep the active lyric line in view while playing in the Lyrics tab. Only its own
  // list scrolls: `scrollIntoView` would also move the page someone is reading.
  React.useEffect(() => {
    if (panelTab !== "lyrics" || !playing) return;
    const line = activeLyricRef.current;
    const list = line?.closest<HTMLElement>("[data-slot=scroll-area-viewport]");
    if (!line || !list) return;
    const [at, box] = [line.getBoundingClientRect(), list.getBoundingClientRect()];
    const by = at.top < box.top ? at.top - box.top : Math.max(at.bottom - box.bottom, 0);
    if (by) list.scrollBy?.({ top: by, behavior: "smooth" });
  }, [activeLyricIndex, panelTab, playing]);

  const repeatLabel =
    repeat === "one" ? "Repeat one track" : repeat === "all" ? "Repeat playlist" : "Repeat off";

  const sleepBadge =
    sleepTimer === "track"
      ? "End of track"
      : sleepSecondsLeft !== null
        ? formatTime(sleepSecondsLeft)
        : null;

  return (
    <TooltipProvider>
      <section
        data-slot="music-player-block"
        aria-label="Music player"
        className={cn(
          "@container flex w-full flex-col overflow-hidden rounded-shape-extra-large border border-outline-variant/70 bg-surface text-on-surface shadow-elevation-1",
          className,
        )}
      >
        {track.audioUrl && (
          <audio
            ref={audioRef}
            src={track.audioUrl}
            onTimeUpdate={(event) => setCurrentTime(event.currentTarget.currentTime)}
            onEnded={() => {
              if (sleepTimer === "track") {
                setPlaying(false);
                setSleepTimer("off");
                return;
              }
              if (repeat === "one") {
                seekTo(0);
                audioRef.current?.play().catch(() => {});
              } else if (repeat === "all" || trackIndex < safeTracks.length - 1 || shuffle) {
                handleNext();
              } else {
                setPlaying(false);
              }
            }}
          />
        )}

        {/* Screen-reader live announcement for track changes */}
        <span className="sr-only" aria-live="polite">
          {playing ? `Playing ${track.title} by ${track.artist}` : `Paused ${track.title} by ${track.artist}`}
        </span>

        <div className="grid min-h-0 flex-1 @4xl:grid-cols-12">
          {/* Left / Main Now Playing stage */}
          <div className="relative isolate flex flex-col justify-between gap-6 overflow-hidden p-5 sm:p-8 @4xl:col-span-7 @4xl:border-e @4xl:border-outline-variant/60">
            {/* Track-reactive ambient tonal wash derived from seed tokens */}
            <div
              aria-hidden="true"
              className={cn(
                "pointer-events-none absolute inset-x-0 top-0 -z-10 h-72 bg-linear-to-b transition-colors spring-effects-slow",
                tone.wash,
              )}
            />

            {/* Top status bar */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={cn(
                    "inline-flex items-center gap-2 rounded-shape-full px-3 py-1 text-label-medium transition-colors spring-effects-fast",
                    playing
                      ? cn(tone.bg, tone.ink)
                      : "bg-surface-container-high text-on-surface-variant",
                  )}
                >
                  {playing ? (
                    <EqualizerBars active bars={3} className="h-3" />
                  ) : (
                    <Shape name="circle" className="size-2.5 opacity-60" />
                  )}
                  {playing ? "Now playing" : "Paused"}
                </span>

                {track.quality && (
                  <span className="hidden rounded-shape-full border border-outline-variant/60 bg-surface/70 px-2.5 py-0.5 font-mono text-[11px] text-on-surface-variant backdrop-blur-xs sm:inline-flex">
                    {track.quality}
                  </span>
                )}

                {sleepBadge && (
                  <button
                    type="button"
                    onClick={() => setPanelTab("audio")}
                    className="state-layer focus-ring inline-flex cursor-pointer items-center gap-1.5 rounded-shape-full bg-secondary-container px-2.5 py-0.5 font-mono text-[11px] text-on-secondary-container"
                  >
                    <TimerIcon />
                    {sleepBadge}
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                <Tooltip content={isFavorited ? "Remove from favorites" : "Save to favorites"}>
                  <ToggleButton
                    size="icon-sm"
                    variant="standard"
                    aria-label={isFavorited ? "Remove from favorites" : "Save to favorites"}
                    pressed={isFavorited}
                    onPressedChange={() => toggleFavorite(track.id)}
                  >
                    <HeartIcon filled={isFavorited} />
                  </ToggleButton>
                </Tooltip>

                <Menu>
                  <MenuTrigger
                    render={
                      <Button
                        size="xs"
                        variant="tonal"
                        aria-label={`Playback speed, ${speed}x`}
                        icon={<SpeedIcon />}
                        className="font-mono tabular-nums"
                      >
                        {speed}×
                      </Button>
                    }
                  />
                  <MenuContent align="end">
                    <MenuGroup>
                      <MenuGroupLabel>Playback speed</MenuGroupLabel>
                      <MenuRadioGroup value={speed} onValueChange={(next) => setSpeed(next as (typeof SPEEDS)[number])}>
                        {SPEEDS.map((rate) => (
                          <MenuRadioItem key={rate} value={rate} trailing={rate === "1" ? "Normal" : undefined}>
                            {rate}×
                          </MenuRadioItem>
                        ))}
                      </MenuRadioGroup>
                    </MenuGroup>
                    <MenuSeparator />
                    <MenuGroup>
                      <MenuGroupLabel>Sleep timer</MenuGroupLabel>
                      <MenuRadioGroup value={sleepTimer} onValueChange={(next) => applySleepTimer(next as SleepTimerMode)}>
                        <MenuRadioItem value="off">Off</MenuRadioItem>
                        <MenuRadioItem value="15">15 minutes</MenuRadioItem>
                        <MenuRadioItem value="30">30 minutes</MenuRadioItem>
                        <MenuRadioItem value="track">End of track</MenuRadioItem>
                      </MenuRadioGroup>
                    </MenuGroup>
                  </MenuContent>
                </Menu>
              </div>
            </div>

            {/* Expressive morphing vinyl artwork */}
            <TrackArtwork
              track={track}
              trackNumber={trackIndex + 1}
              totalTracks={safeTracks.length}
              playing={playing}
              eqGains={eqGains}
              onTogglePlay={togglePlay}
            />

            {/* Track identity, live lyric snippet, waveform + scrubber & transport */}
            <div className="mx-auto flex w-full max-w-xl flex-col gap-4">
              <div className="flex flex-col items-center gap-1.5 text-center">
                <h2 className="font-display text-headline-small font-bold tracking-tight text-balance text-on-surface sm:text-headline-medium">
                  {track.title}
                </h2>
                <p className="text-body-medium text-on-surface-variant">
                  {track.artist}
                  {track.musicalKey && <span className="ms-2 font-mono text-[12px] opacity-75">· {track.musicalKey}</span>}
                </p>

                {/* Clickable live synced lyric preview */}
                {activeLyric && (
                  <button
                    type="button"
                    onClick={() => setPanelTab("lyrics")}
                    className="state-layer focus-ring mt-1 inline-flex max-w-full cursor-pointer items-center gap-1.5 rounded-shape-full bg-surface-container-low px-3 py-1 text-label-medium text-on-surface-variant transition-colors spring-effects-fast hover:bg-surface-container hover:text-on-surface"
                  >
                    <NoteIcon />
                    <span className="truncate">{activeLyric.text}</span>
                  </button>
                )}
              </div>

              {/* Interactive waveform strip + Expressive split-track timeline slider */}
              <div className="flex flex-col gap-1">
                <div
                  aria-hidden="true"
                  onClick={(event) => {
                    const rect = event.currentTarget.getBoundingClientRect();
                    if (rect.width <= 0) return;
                    const from = getComputedStyle(event.currentTarget).direction === "rtl" ? rect.right - event.clientX : event.clientX - rect.left;
                    const ratio = Math.min(1, Math.max(0, from / rect.width));
                    seekTo(Math.round(ratio * track.duration));
                  }}
                  className="flex h-8 cursor-pointer items-end gap-[3px] px-1 pt-1"
                >
                  {waveform.map((amp, i) => {
                    const barRatio = (i + 0.5) / waveform.length;
                    const played = barRatio <= progressRatio;
                    const nearHead = playing && Math.abs(barRatio - progressRatio) < 0.06;
                    return (
                      <span
                        key={i}
                        className={cn(
                          "flex-1 rounded-shape-full transition-colors spring-effects-fast",
                          played ? tone.bar : "bg-surface-container-highest",
                          nearHead && "opacity-100",
                          !played && "opacity-70",
                        )}
                        style={{
                          height: `${Math.round(amp * 100)}%`,
                          transform: nearHead ? "scaleY(1.12)" : undefined,
                        }}
                      />
                    );
                  })}
                </div>

                <Slider
                  size="sm"
                  min={0}
                  max={track.duration}
                  step={1}
                  value={Math.min(track.duration, Math.round(currentTime))}
                  onValueChange={(val) => {
                    const next = Array.isArray(val) ? (val[0] ?? 0) : (val as number);
                    seekTo(next);
                  }}
                  valueIndicator
                  formatValue={formatTime}
                  thumbLabels={["Playback position"]}
                />

                <div className="flex items-center justify-between font-mono text-label-small tabular-nums text-on-surface-variant">
                  <span>{formatTime(currentTime)}</span>
                  <button
                    type="button"
                    onClick={() => setShowRemaining((was) => !was)}
                    aria-label={showRemaining ? "Show total duration" : "Show remaining time"}
                    className="focus-ring cursor-pointer rounded-shape-extra-small px-1 text-on-surface-variant hover:text-on-surface"
                  >
                    {showRemaining ? `-${formatTime(Math.max(0, track.duration - currentTime))}` : formatTime(track.duration)}
                  </button>
                </div>
              </div>

              {/* Reactive M3 Expressive ButtonGroup transport */}
              <div className="flex items-center justify-center gap-2 sm:gap-3">
                <Tooltip content={shuffle ? "Shuffle on" : "Shuffle off"}>
                  <ToggleButton
                    size="icon-sm"
                    variant="standard"
                    aria-label="Shuffle"
                    pressed={shuffle}
                    onPressedChange={setShuffle}
                  >
                    <ShuffleIcon />
                  </ToggleButton>
                </Tooltip>

                <ButtonGroup size="md" aria-label="Playback transport">
                  <Tooltip content="Previous track">
                    <Button size="icon-md" variant="tonal" aria-label="Previous track" onClick={handlePrevious}>
                      <SkipPrevIcon />
                    </Button>
                  </Tooltip>

                  <Button
                    size="icon-md"
                    variant="filled"
                    shape={playing ? "square" : "round"}
                    aria-label={playing ? "Pause" : "Play"}
                    onClick={togglePlay}
                    className="shadow-elevation-2"
                  >
                    {playing ? <PauseIcon /> : <PlayIcon />}
                  </Button>

                  <Tooltip content="Next track">
                    <Button size="icon-md" variant="tonal" aria-label="Next track" onClick={handleNext}>
                      <SkipNextIcon />
                    </Button>
                  </Tooltip>
                </ButtonGroup>

                <Tooltip content={repeatLabel}>
                  <ToggleButton
                    size="icon-sm"
                    variant="standard"
                    aria-label={repeatLabel}
                    pressed={repeat !== "off"}
                    onPressedChange={cycleRepeat}
                  >
                    <RepeatIcon one={repeat === "one"} />
                  </ToggleButton>
                </Tooltip>
              </div>

              {/* Volume & live EQ shortcut bar */}
              <div className="flex items-center gap-3 rounded-shape-large bg-surface-container-low px-3.5 py-2">
                <Button
                  size="icon-xs"
                  variant="standard"
                  aria-label={effectiveVolume === 0 ? "Unmute" : "Mute"}
                  onClick={toggleMute}
                >
                  <VolumeIcon level={effectiveVolume} />
                </Button>
                <Slider
                  size="xs"
                  min={0}
                  max={100}
                  value={effectiveVolume}
                  onValueChange={(val) => {
                    const next = Array.isArray(val) ? (val[0] ?? 0) : (val as number);
                    setVolume(next);
                    setMuted(next === 0);
                  }}
                  thumbLabels={["Volume"]}
                  className="flex-1"
                />
                <span className="w-9 text-end font-mono text-label-small tabular-nums text-on-surface-variant">
                  {effectiveVolume}%
                </span>
                <button
                  type="button"
                  onClick={() => setPanelTab("audio")}
                  className="state-layer focus-ring hidden cursor-pointer rounded-shape-full bg-surface-container-high px-2.5 py-1 text-label-small text-on-surface-variant hover:text-on-surface sm:inline-flex"
                >
                  EQ · {eqPreset === "custom" ? "Custom" : EQ_PRESETS[eqPreset].label}
                </button>
              </div>
            </div>
          </div>

          {/* Right Panel: Up Next queue + Cinema Synced Lyrics + Live Audio/EQ */}
          <div className="flex min-h-[26rem] flex-col border-t border-outline-variant/60 bg-surface-container-lowest/60 dark:bg-surface-container-low/40 @4xl:col-span-5 @4xl:min-h-0 @4xl:border-t-0">
            <Tabs value={panelTab} onValueChange={(next) => setPanelTab(String(next))} className="flex min-h-0 flex-1 flex-col">
              <div className="flex items-center justify-between gap-2 border-b border-outline-variant/50 px-4 py-3 sm:px-5">
                <TabsList variant="segmented" aria-label="Player panels" className="w-full sm:w-auto">
                  <Tab value="queue" badge={safeTracks.length}>
                    Up next
                  </Tab>
                  <Tab value="lyrics">Lyrics</Tab>
                  <Tab value="audio">Audio</Tab>
                </TabsList>
              </div>

              {/* Queue tab */}
              <TabsPanel value="queue" className="flex min-h-0 flex-1 flex-col p-0">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-outline-variant/40 px-4 py-2.5">
                  <span className="font-mono text-label-small tabular-nums text-on-surface-variant">
                    {visibleQueue.length} {visibleQueue.length === 1 ? "track" : "tracks"} · {formatTime(totalQueueDuration)}
                  </span>
                  <FilterChip
                    pressed={favoritesOnly}
                    onPressedChange={setFavoritesOnly}
                    className="h-7 px-3 text-label-medium"
                  >
                    Favorites ({favorites.size})
                  </FilterChip>
                </div>

                <ScrollArea fade className="h-[24rem] flex-1 @4xl:h-auto @4xl:min-h-0">
                  <div className="p-3 sm:p-4">
                    {visibleQueue.length > 0 ? (
                      <List variant="segmented" aria-label="Up next queue">
                        {visibleQueue.map(({ item, index }) => {
                          const active = index === trackIndex;
                          const itemTone = toneSurface[item.tone ?? "primary"];
                          return (
                            <ListItem
                              key={item.id}
                              selected={active}
                              headline={item.title}
                              supportingText={
                                item.bpm ? `${item.artist} · ${item.bpm} BPM` : item.artist
                              }
                              render={<button type="button" onClick={() => selectTrack(index, true)} />}
                              leading={
                                <span
                                  className={cn(
                                    "grid size-10 place-items-center rounded-shape-medium transition-colors spring-effects-fast [&_svg]:size-5",
                                    active ? "bg-primary text-on-primary" : cn(itemTone.bg, itemTone.ink),
                                  )}
                                >
                                  {active ? (
                                    <EqualizerBars active={playing} bars={3} />
                                  ) : (
                                    <Shape name={item.shape ?? "flower"} className="size-5" />
                                  )}
                                </span>
                              }
                              trailing={
                                <span className="flex items-center gap-2 font-mono text-label-small tabular-nums">
                                  {favorites.has(item.id) && (
                                    <span className="text-primary in-data-selected:text-on-secondary-container [&_svg]:size-3.5">
                                      <HeartIcon filled />
                                    </span>
                                  )}
                                  <span>{formatTime(item.duration)}</span>
                                </span>
                              }
                            />
                          );
                        })}
                      </List>
                    ) : (
                      <div className="flex flex-col items-center justify-center gap-3 py-14 text-center">
                        <Shape name="heart" className="size-10 text-outline-variant" />
                        <div className="flex flex-col gap-0.5">
                          <p className="text-title-small text-on-surface">No favorites yet</p>
                          <p className="text-body-small text-on-surface-variant">
                            Save tracks with the heart icon to build a favorites mix.
                          </p>
                        </div>
                        <Button size="xs" variant="tonal" onClick={() => setFavoritesOnly(false)}>
                          Show full queue
                        </Button>
                      </div>
                    )}
                  </div>
                </ScrollArea>
              </TabsPanel>

              {/* Cinema Lyrics tab */}
              <TabsPanel value="lyrics" className="flex min-h-0 flex-1 flex-col p-0">
                <ScrollArea fade className="h-[24rem] flex-1 @4xl:h-auto @4xl:min-h-0">
                  <div className="flex flex-col gap-2 p-4 sm:p-5">
                    {track.lyrics && track.lyrics.length > 0 ? (
                      <>
                        <div className="mb-1 flex items-center justify-between text-label-medium text-on-surface-variant">
                          <span>Tap any line to seek</span>
                          <span className="font-mono text-[11px] tabular-nums">{track.album}</span>
                        </div>
                        {track.lyrics.map((line, i) => {
                          const isCurrent = i === activeLyricIndex;
                          const isPast = i < activeLyricIndex;
                          return (
                            <button
                              key={`${track.id}-${line.time}`}
                              ref={isCurrent ? activeLyricRef : undefined}
                              type="button"
                              aria-current={isCurrent ? "true" : undefined}
                              onClick={() => {
                                seekTo(line.time);
                                if (!playing) setPlaying(true);
                              }}
                              className={cn(
                                "state-layer focus-ring flex cursor-pointer items-baseline gap-3 rounded-shape-large px-3.5 py-3 text-start transition-[background-color,color,opacity] spring-spatial-fast",
                                isCurrent
                                  ? cn(tone.bg, tone.ink, "font-display text-title-large font-bold tracking-tight shadow-elevation-1")
                                  : isPast
                                    ? "text-body-large text-on-surface-variant/45 hover:text-on-surface"
                                    : "text-body-large text-on-surface-variant/85 hover:bg-surface-container-low hover:text-on-surface",
                              )}
                            >
                              <span className="w-9 shrink-0 font-mono text-label-small tabular-nums opacity-70">
                                {formatTime(line.time)}
                              </span>
                              <span className="flex-1 text-pretty">{line.text}</span>
                              {isCurrent && playing && <EqualizerBars active bars={3} className="h-3.5 shrink-0 self-center" />}
                            </button>
                          );
                        })}
                      </>
                    ) : (
                      <div className="flex flex-col items-center justify-center gap-2 py-16 text-center text-on-surface-variant">
                        <Shape name="clover-4" className="size-10 text-outline-variant" />
                        <p className="text-title-small text-on-surface">Instrumental track</p>
                        <p className="text-body-small">No lyrics available for this recording.</p>
                      </div>
                    )}
                  </div>
                </ScrollArea>
              </TabsPanel>

              {/* Live 5-band Equalizer, Sleep timer & Recording details tab */}
              <TabsPanel value="audio" className="flex min-h-0 flex-1 flex-col p-0">
                <ScrollArea fade className="h-[24rem] flex-1 @4xl:h-auto @4xl:min-h-0">
                  <div className="flex flex-col gap-5 p-4 sm:p-5">
                    {/* Preset selector */}
                    <div className="flex flex-col gap-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-title-small font-semibold text-on-surface">Equalizer</span>
                        <span className="font-mono text-[11px] text-on-surface-variant">
                          {eqPreset === "custom" ? "Custom curve" : `${EQ_PRESETS[eqPreset].label} preset`}
                        </span>
                      </div>

                      <ConnectedButtonGroup
                        aria-label="Equalizer preset"
                        size="xs"
                        value={eqPreset === "custom" ? [] : [eqPreset]}
                        onValueChange={(next) => {
                          const picked = next[0] as Exclude<EqPresetId, "custom"> | undefined;
                          if (picked) applyEqPreset(picked);
                        }}
                        className="flex-wrap"
                      >
                        {(Object.keys(EQ_PRESETS) as Array<Exclude<EqPresetId, "custom">>).map((key) => (
                          <ConnectedButton key={key} value={key} className="flex-1 px-2.5">
                            {EQ_PRESETS[key].label}
                          </ConnectedButton>
                        ))}
                      </ConnectedButtonGroup>
                    </div>

                    {/* 5-band sliders */}
                    <div className="flex flex-col gap-3 rounded-shape-large bg-surface-container p-3.5">
                      {EQ_BANDS.map((band, i) => {
                        const gain = eqGains[i] ?? 0;
                        return (
                          <div key={band.freq} className="grid grid-cols-[4.25rem_1fr_3.25rem] items-center gap-3">
                            <div className="flex flex-col">
                              <span className="font-mono text-label-small font-medium tabular-nums text-on-surface">
                                {band.label}
                              </span>
                              <span className="text-[11px] text-on-surface-variant">{band.role}</span>
                            </div>
                            <Slider
                              size="xs"
                              min={-6}
                              max={6}
                              step={1}
                              value={gain}
                              onValueChange={(val) => {
                                const nextVal = Array.isArray(val) ? (val[0] ?? 0) : (val as number);
                                setEqPreset("custom");
                                setEqGains((prev) => prev.map((g, idx) => (idx === i ? nextVal : g)));
                              }}
                              thumbLabels={[`${band.label} ${band.role} equalizer band`]}
                            />
                            <span className="text-end font-mono text-label-small tabular-nums text-on-surface-variant">
                              {gain > 0 ? `+${gain}` : gain} dB
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    {/* Sleep timer */}
                    <div className="flex flex-col gap-2">
                      <div className="flex items-center justify-between">
                        <span className="text-title-small font-semibold text-on-surface">Sleep timer</span>
                        {sleepBadge && (
                          <span className="font-mono text-label-small tabular-nums text-primary">{sleepBadge}</span>
                        )}
                      </div>
                      <ConnectedButtonGroup
                        aria-label="Sleep timer"
                        size="xs"
                        value={[sleepTimer]}
                        onValueChange={(next) => {
                          const picked = next[0] as SleepTimerMode | undefined;
                          if (picked) applySleepTimer(picked);
                        }}
                      >
                        <ConnectedButton value="off" className="flex-1">Off</ConnectedButton>
                        <ConnectedButton value="15" className="flex-1">15m</ConnectedButton>
                        <ConnectedButton value="30" className="flex-1">30m</ConnectedButton>
                        <ConnectedButton value="track" className="flex-1">Track end</ConnectedButton>
                      </ConnectedButtonGroup>
                    </div>

                    {/* Recording details */}
                    <dl className="grid grid-cols-2 gap-2.5 rounded-shape-large bg-surface-container-low p-3.5 text-body-small">
                      <div className="flex flex-col gap-0.5">
                        <dt className="text-label-small text-on-surface-variant">Format</dt>
                        <dd className="font-medium text-on-surface">{track.quality ?? "Standard stereo"}</dd>
                      </div>
                      <div className="flex flex-col gap-0.5">
                        <dt className="text-label-small text-on-surface-variant">Tempo & key</dt>
                        <dd className="font-mono text-[12px] font-medium tabular-nums text-on-surface">
                          {track.bpm ? `${track.bpm} BPM` : "—"} {track.musicalKey ? `· ${track.musicalKey}` : ""}
                        </dd>
                      </div>
                      <div className="col-span-2 flex flex-col gap-0.5 border-t border-outline-variant/40 pt-2">
                        <dt className="text-label-small text-on-surface-variant">Production</dt>
                        <dd className="font-medium text-on-surface">
                          {track.producer ?? `${track.artist} · ${track.album}`}
                        </dd>
                      </div>
                    </dl>
                  </div>
                </ScrollArea>
              </TabsPanel>
            </Tabs>
          </div>
        </div>
      </section>
    </TooltipProvider>
  );
}
