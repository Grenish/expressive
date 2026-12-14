"use client";

import * as React from "react";
import { cn } from "@/registry/lib/utils";
import { resolveScheme } from "@/registry/lib/use-fluid";
import type { MotionProp } from "@/registry/lib/use-motion";
import { useReducedMotion } from "@/registry/lib/use-reduced-motion";

export type VoiceOrbState = "idle" | "connecting" | "listening" | "thinking" | "speaking" | "talking";

export interface VoiceOrbProps {
  state?: VoiceOrbState;
  level?: number;
  /** Normalized low-to-high frequency samples. */
  spectrum?: readonly number[];
  /** The caller owns the audio graph and any microphone permissions. */
  analyser?: AnalyserNode;
  variant?: "fog" | "ribbon";
  /** Base color for the fog or starting hue of the ribbon. */
  color?: string;
  /** Stir the fog or tilt the ribbon. Press for a burst of motion. */
  interactive?: boolean;
  label?: string;
  motion?: MotionProp;
  className?: string;
}

const unit = (n: number) => Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 0;
const isTalking = (state: VoiceOrbState) => state === "speaking" || state === "talking";

function pose(state: VoiceOrbState) {
  return {
    time: 0, bass: 0, mid: 0, high: 0,
    x: 0, y: 0, hover: 0, trailX: 0, trailY: 0,
    originX: 0, originY: 0, burst: 1,
    connecting: Number(state === "connecting"), listening: Number(state === "listening"),
    thinking: Number(state === "thinking"), talking: Number(isTalking(state)),
  };
}

type Pose = ReturnType<typeof pose>;

// Bake a seamless turbulence tile once. The moving volume samples it at
// different scales and depths instead of rebuilding octaves every frame.
let tile: Float32Array | undefined;
function turbulence() {
  if (tile) return tile;
  const field = new Float32Array(256 * 256);
  let seed = 37;
  for (let n = 4, gain = 1; n <= 128; n *= 2, gain *= 0.53) {
    const grid = Float32Array.from({ length: n * n }, () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 2147483648 - 1;
    });
    for (let y = 0; y < 256; y++) {
      const v = y * n / 256, row = Math.floor(v), f = v - row;
      const a = row * n, b = ((row + 1) % n) * n, dy = f * f * (3 - 2 * f);
      for (let x = 0; x < 256; x++) {
        const u = x * n / 256, i = Math.floor(u), j = (i + 1) % n;
        const g = u - i, dx = g * g * (3 - 2 * g);
        const top = grid[a + i]! * (1 - dx) + grid[a + j]! * dx;
        const bottom = grid[b + i]! * (1 - dx) + grid[b + j]! * dx;
        field[y * 256 + x]! += gain * (top * (1 - dy) + bottom * dy);
      }
    }
  }
  tile = field;
  return field;
}

function sample(map: Float32Array, x: number, y: number) {
  const i = Math.floor(x), j = Math.floor(y);
  const a = (j & 255) << 8, b = ((j + 1) & 255) << 8;
  const l = i & 255, r = (i + 1) & 255;
  const u = x - i, v = y - j;
  return (map[a + l]! * (1 - u) + map[a + r]! * u) * (1 - v)
    + (map[b + l]! * (1 - u) + map[b + r]! * u) * v;
}

// A fixed grid keeps the work independent of device pixel ratio. Leave
// enough space around the sphere for displaced fog to fade out.
const size = 208;
const radius = size * 0.334;
const defaultColor = "#638aff";

function swatchColor(node: HTMLCanvasElement) {
  const swatch = document.createElement("canvas");
  swatch.width = swatch.height = 1;
  const ctx = swatch.getContext("2d")!;
  ctx.fillStyle = getComputedStyle(node).color;
  ctx.fillRect(0, 0, 1, 1);
  return ctx.getImageData(0, 0, 1, 1).data;
}

// Map density to a transparent shadow, saturated body and white-hot wisps.
function palette(node: HTMLCanvasElement) {
  const rgb = swatchColor(node);
  const ramp = new Uint8ClampedArray(256 * 4);
  for (let i = 0; i < 256; i++) {
    const d = i / 255;
    const hot = unit((d - 0.47) * 1.89);
    for (let j = 0; j < 3; j++) {
      const c = rgb[j]! / 255;
      // Blend toward the neighboring hue in the light and shadow.
      const tint = (rgb[(j + 1) % 3]! - rgb[(j + 2) % 3]!) / 255;
      const base = Math.pow(unit(c + tint * (d - 0.38) * 0.83), 1.75 - 1.25 * d) * Math.min(1, 0.58 + d);
      ramp[4 * i + j] = 255 * (base + (1 - base) * hot * hot);
    }
    ramp[4 * i + 3] = rgb[3]! * Math.min(1, 2.4 * d);
  }
  return new Uint32Array(ramp.buffer);
}

function renderer(output: CanvasRenderingContext2D) {
  const map = turbulence();
  const image = output.createImageData(size, size);
  const pixels = new Uint32Array(image.data.buffer);
  let seed = 91;
  const drift = Float32Array.from({ length: size * size }, () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2147483648 - 1;
  });
  const density = new Float32Array(size * size);
  let colors = palette(output.canvas);

  function draw(p: Pose) {
    const { time: t, connecting, listening, thinking, talking, bass, mid, high } = p;
    const gather = connecting * (0.5 + 0.5 * Math.cos(t * 3.2));
    const scale = 1 + 0.025 * Math.sin(t * 1.8) - 0.24 * gather - 0.09 * connecting
      + 0.04 * listening - 0.06 * thinking + 0.13 * bass + 0.04 * talking;
    const turn = t * 0.36;
    const cos = Math.cos(turn), sin = Math.sin(turn);
    const scatter = p.burst < 1 ? Math.sin(Math.PI * Math.pow(p.burst, 0.55)) ** 2 : 0;
    const swirl = 0.86 + 1.65 * thinking + 0.46 * mid + 0.32 * Math.sin(t);
    const warp = 26 + 13 * mid + 10 * thinking;
    const energy = 1 + 0.07 * listening + 0.1 * talking + 0.26 * mid + high * 0.18;
    density.fill(0);
    for (let i = 0; i < density.length; i++) {
      const px = (i % size + 0.5 - size / 2) / radius;
      const py = (Math.floor(i / size) + 0.5 - size / 2) / radius;
      let x = px, y = py;
      let hollow = 0;
      // A local vortex follows the pointer. Its lagging center pulls
      // wisps into the wake, leaving the far side of the orb untouched.
      if (p.hover > 0.001) {
        const dx = x - p.x, dy = y - p.y;
        const pull = Math.max(0, 1 - 1.8 * (dx * dx + dy * dy));
        const twist = pull * pull * p.hover;
        hollow = twist * (pull * pull) ** 3;
        x += twist * (dx + 1.95 * dy + 0.58 * (p.trailX - p.x));
        y += twist * (dy - 1.95 * dx + 0.58 * (p.trailY - p.y));
      }
      x /= scale;
      y /= scale;
      const r2 = x * x + y * y;
      if (r2 > 1.96) continue;
      const z = Math.sqrt(Math.max(0, 1 - r2 * 0.88));
      // Differential rotation curls the center faster than the limb.
      const angle = (1 - r2) * swirl;
      const c = Math.cos(angle), s = Math.sin(angle);
      const u = (x * c - y * s) * 58, v = (y * c + x * s) * 58;
      const a = sample(map, u + 12 * t, v + 75 + 22 * z);
      const b = sample(map, v - 8 * t + 35, 140 - u + 5 * t);
      const wx = u * cos - v * sin + warp * a;
      const wy = v * cos + u * sin + warp * b;
      const mist = sample(map, wx + 35, wy - 11 * t);
      const wisp = sample(map, wx * 1.8 + 28 * mist, wy * 1.8 + 9 * t + 16 * a);
      const cloud = unit(0.5 + 0.42 * mist + 0.28 * wisp + 0.15 * a);
      const boundary = 1 - r2 + 0.12 * b + (0.09 + high * 0.17) * wisp;
      const edge = unit(0.54 + boundary * 1.48);
      const rim = 1 / (1 + 34 * (boundary - 0.17) ** 2);
      const light = 0.78 - 0.19 * y - 0.12 * x + 0.17 * z;
      const core = sample(map, 74 * y + 13 * b + 10 * t, 74 * x + 19 * wisp - 6 * t);
      const haze = z * (0.5 + core * 0.38 - 0.18 * b);
      const body = edge * edge * (3 - 2 * edge) * (0.078 + cloud * cloud * 0.78 + rim * (0.26 + 0.19 * listening) + haze * haze * 0.61);
      const value = (body * light * energy + 0.14 * unit(1 - r2 * 0.51) ** 2) * (1 - 0.86 * hollow);
      if (!scatter) {
        density[i] = value;
        continue;
      }
      // Advect the density samples away from the press. Nearby samples
      // travel together in plumes, with a few breaking free as fine dust.
      const dx = px - p.originX, dy = py - p.originY;
      const dust = drift[i]!, jitter = drift[density.length - 1 - i]!;
      // Keep the blast velocity field stable even as audio changes the fog.
      const windX = sample(map, 58 * px + 27, 58 * py + 80);
      const windY = sample(map, 58 * py + 70, 120 - 58 * px);
      const speed = (0.46 + 0.26 * windX + 0.12 * dust) / Math.sqrt(dx * dx + dy * dy + 0.08);
      const curl = 0.56 * (1 - p.burst) + 0.32 * windY;
      const tx = px + scatter * (speed * dx + curl * dy + 0.61 * windX + 0.06 * jitter);
      const ty = py + scatter * (speed * dy - curl * dx + 0.61 * windY + 0.06 * dust);
      const fade = unit((1.46 - Math.sqrt(tx * tx + ty * ty)) * 3.7);
      if (fade <= 0) continue;
      const fx = tx * radius + size / 2 - 0.5, fy = ty * radius + size / 2 - 0.5;
      const ix = Math.floor(fx), iy = Math.floor(fy), k = iy * size + ix;
      const sx = fx - ix, sy = fy - iy;
      const amount = value * fade * (1 + scatter * (dust > 0.94 ? 5 : -0.1));
      density[k]! += amount * (1 - sx) * (1 - sy);
      density[k + 1]! += amount * sx * (1 - sy);
      density[k + size]! += amount * (1 - sx) * sy;
      density[k + size + 1]! += amount * sx * sy;
    }
    for (let i = 0; i < pixels.length; i++) {
      let d = density[i]!;
      if (scatter && i > size && i < pixels.length - size) {
        const average = (density[i + 1]! + density[i - 1]! + density[i + size]! + density[i - size]!) * 0.25;
        d = 0.56 * d + 0.44 * average;
      }
      pixels[i] = colors[Math.min(255, Math.floor(255 * d))]!;
    }
    output.putImageData(image, 0, 0);
  }
  return { draw, recolor() { colors = palette(output.canvas); } };
}

// Project a band of closed strands onto the canvas. Each strand follows a
// slightly different path around the same twisted loop. Drawing them in
// order lets the folds shade one another without a mesh or a WebGL context.
const ribbonSize = 600;
function ribbonRenderer(ctx: CanvasRenderingContext2D) {
  const strands = 76;
  const paths = Array.from({ length: 144 }, (_, i) => {
    const angle = i * Math.PI * 2 / 144;
    return { angle, x: Math.cos(angle), y: Math.sin(angle), twist: 0, ripple: 0, depth: 0 };
  });
  const colors: CanvasGradient[] = [];
  function recolor() {
    const rgb = swatchColor(ctx.canvas);
    const r = rgb[0]!, g = rgb[1]!, b = rgb[2]!;
    const hue = Math.atan2(Math.sqrt(3) * (g - b), 2 * r - g - b) * 180 / Math.PI;
    for (let i = 0; i < strands; i++) {
      const t = i / (strands - 1);
      const base = hue + t * 17;
      const sheen = Math.cos(t * 7 + 0.6);
      const gradient = ctx.createLinearGradient(-70, -100, 65, 103);
      gradient.addColorStop(0, `hsl(${base - 14} 88% ${43 + 13 * sheen}%)`);
      gradient.addColorStop(0.32, `hsl(${base + 1} 88% ${40 + 15 * sheen}%)`);
      gradient.addColorStop(0.66, `hsl(${base + 28} 88% ${42 + 18 * sheen}%)`);
      gradient.addColorStop(1, `hsl(${base + 54} 88% ${54 + 13 * sheen}%)`);
      colors[i] = gradient;
    }
  }
  recolor();

  function draw(p: Pose) {
    const pulse = Math.sin(Math.PI * p.burst) ** 2;
    const phase = p.time * 0.75 + 0.65 + p.hover * p.x * 0.6;
    const lift = 0.36 + p.hover * p.y * 0.08;
    const radius = 78 + 9 * p.listening + 11 * p.bass - 13 * p.connecting;
    const width = 37 - 8 * p.listening - 9 * p.mid + 3 * p.thinking;
    const spread = 1.84 + 0.35 * p.talking + p.mid * 0.4 + pulse * 0.9;

    // Low notes open the loop, mids change its twist, and higher notes
    // make small ripples along the outer edge.
    for (const point of paths) {
      const a = point.angle;
      const wave = 2 * a - phase;
      point.twist = 3 * a + phase + (p.thinking + pulse) * 0.38 * Math.sin(wave);
      point.ripple = 7 * Math.sin(wave) + 7 * p.high * Math.cos(6 * a - phase * 2);
      point.depth = 21 * Math.cos(wave) + 18 * pulse * Math.sin(5 * a - p.burst * 9);
    }

    ctx.clearRect(0, 0, ribbonSize, ribbonSize);
    ctx.save();
    ctx.translate(ribbonSize / 2, ribbonSize / 2);
    ctx.scale(2, 2);
    ctx.lineJoin = "round";
    ctx.lineWidth = 1.24;
    ctx.globalAlpha = 0.9;
    for (let i = 0; i < strands; i++) {
      const across = i * 2 / (strands - 1) - 1;
      const angle = -across * 0.21 + pulse * 0.42;
      const cos = Math.cos(angle), sin = Math.sin(angle);
      ctx.beginPath();
      for (const point of paths) {
        const twist = point.twist + across * spread;
        const r = radius + width * Math.cos(twist) + point.ripple;
        const z = 42 * Math.sin(twist) + point.depth;
        const x = r * point.x, y = r * point.y * 0.93 + z * lift;
        ctx.lineTo(x * cos - y * sin, x * sin + y * cos);
      }
      ctx.closePath();
      ctx.strokeStyle = colors[i]!;
      ctx.stroke();
    }
    ctx.restore();
  }
  return { draw, recolor };
}

export function VoiceOrb({ state = "idle", variant = "fog", level, spectrum, analyser, color = defaultColor, interactive = true, label, motion, className }: VoiceOrbProps) {
  const resolution = variant === "ribbon" ? ribbonSize : size;
  const canvas = React.useRef<HTMLCanvasElement>(null);
  const input = React.useRef({ state, level, spectrum, analyser });
  const pointer = React.useRef({ x: 0, y: 0, inside: false });
  const current = React.useRef(pose(state));
  const painter = React.useRef<ReturnType<typeof renderer> | null>(null);
  const playing = React.useRef(false);
  const reduced = useReducedMotion();
  const canStir = interactive && !reduced && motion !== "none";
  React.useEffect(() => { input.current = { state, level, spectrum, analyser }; }, [state, level, spectrum, analyser]);
  React.useEffect(() => {
    painter.current?.recolor();
    painter.current?.draw(current.current);
  }, [color]);

  React.useEffect(() => {
    if (canStir) return;
    pointer.current.inside = false;
    if (!interactive || reduced) {
      current.current.hover = 0;
      current.current.burst = 1;
    }
  }, [canStir, interactive, reduced]);

  React.useEffect(() => {
    if (painter.current && !playing.current) {
      current.current = pose(state);
      painter.current.draw(current.current);
    }
  }, [state]);

  React.useEffect(() => {
    const node = canvas.current;
    if (!node || typeof CanvasRenderingContext2D === "undefined") return;
    const ctx = node.getContext("2d");
    if (!ctx) return;
    painter.current = variant === "ribbon" ? ribbonRenderer(ctx) : renderer(ctx);
    const { draw } = painter.current;
    const p = current.current;
    draw(p);
    if (reduced || resolveScheme(node, motion) === "none") return;
    playing.current = true;
    let last = 0, frame = 0;
    let bins = new Uint8Array(0);
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const { state, spectrum, level, analyser } = input.current;
      const target = pointer.current;
      const idle = state === "idle" && !target.inside && p.hover < 0.01 && p.burst === 1;
      if (now - last < 1000 / (idle ? 20 : 30) - 1) return;
      const dt = Math.min((now - last) / 1000, 0.06);
      last = now;
      const ease = 1 - Math.exp(-dt * 6);
      p.connecting += (Number(state === "connecting") - p.connecting) * ease;
      p.listening += (Number(state === "listening") - p.listening) * ease;
      p.thinking += (Number(state === "thinking") - p.thinking) * ease;
      p.talking += (Number(isTalking(state)) - p.talking) * ease;
      const catchUp = p.hover < 0.01 ? 1 : 1 - Math.exp(-dt * 23);
      p.x += (target.x - p.x) * catchUp;
      p.y += (target.y - p.y) * catchUp;
      p.trailX += (p.x - p.trailX) * (catchUp === 1 ? 1 : ease);
      p.trailY += (p.y - p.trailY) * (catchUp === 1 ? 1 : ease);
      p.hover += (Number(target.inside) - p.hover) * (1 - Math.exp(-dt * 10));
      p.burst = Math.min(1, p.burst + dt / 1.85);
      const live = isTalking(state) || state === "listening";
      if (live && analyser) {
        if (bins.length !== analyser.frequencyBinCount) bins = new Uint8Array(analyser.frequencyBinCount);
        analyser.getByteFrequencyData(bins);
      }
      const samples = analyser ? bins : spectrum;
      const length = analyser ? Math.min(bins.length, Math.ceil(6000 * analyser.fftSize / analyser.context.sampleRate)) : samples?.length ?? 0;
      // A quiet cadence for a speaking indicator without a connected audio
      // source. Explicit silence (level=0) always takes precedence.
      const cadence = isTalking(state) ? unit(0.34 + 0.32 * Math.sin(p.time * 8) + 0.24 * Math.sin(p.time * 13.7)) : 0;
      for (const band of ["bass", "mid", "high"] as const) {
        let value = unit(level ?? cadence);
        if (live && samples && length) {
          const a = Math.floor(length * (band === "bass" ? 0 : band === "mid" ? 0.06 : 0.33));
          const b = Math.ceil(length * (band === "bass" ? 0.06 : band === "mid" ? 0.33 : 1));
          let sum = 0;
          for (let j = a; j < b; j++) {
            const sample = unit(samples[j]! / (analyser ? 255 : 1));
            sum += sample * sample;
          }
          value = unit(Math.sqrt(sum / (b - a)) * (analyser ? 1.5 : 1));
        }
        const goal = live ? value : 0;
        p[band] += (goal - p[band]) * (1 - Math.exp(-dt * (goal > p[band] ? 25 : 7)));
      }
      p.time += dt * (0.56 + 0.83 * p.connecting + 0.32 * p.listening + 1.7 * p.thinking + 0.69 * p.talking + 1.4 * p.mid);
      draw(p);
    };
    let visible = typeof IntersectionObserver === "undefined";
    function update() {
      cancelAnimationFrame(frame);
      if (visible && !document.hidden) frame = requestAnimationFrame(tick);
    }
    const observer = visible ? null : new IntersectionObserver(([entry]) => { visible = !!entry?.isIntersecting; update(); });
    if (observer) observer.observe(node);
    else update();
    document.addEventListener("visibilitychange", update);
    return () => {
      playing.current = false;
      observer?.disconnect();
      document.removeEventListener("visibilitychange", update);
      cancelAnimationFrame(frame);
    };
  }, [motion, reduced, variant]);

  function move(event: React.PointerEvent<HTMLCanvasElement>) {
    if (!canStir) return;
    const box = event.currentTarget.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const target = pointer.current;
    target.x = ((event.clientX - box.left) / box.width - 0.5) * size / radius;
    target.y = ((event.clientY - box.top) / box.height - 0.5) * size / radius;
    target.inside = true;
  }

  function scatter(centered: boolean) {
    const p = current.current;
    if (!canStir || p.burst < 0.75) return;
    pointer.current.inside = false;
    p.burst = 0;
    p.originX = centered ? 0 : pointer.current.x;
    p.originY = centered ? 0 : pointer.current.y;
  }

  function reset() { pointer.current.inside = false; }

  return (
    <canvas ref={canvas} width={resolution} height={resolution} style={{ color }}
      role={canStir ? "button" : "img"} tabIndex={canStir ? 0 : undefined}
      aria-label={label ?? `Voice ${state}`} aria-description={canStir ? (variant === "ribbon" ? "Ripple the ribbon" : "Scatter the fog") : undefined}
      onPointerMove={move} onPointerDown={move} onPointerLeave={reset} onPointerCancel={reset}
      onPointerUp={(event) => { if (event.pointerType !== "mouse") reset(); }}
      onClick={(event) => scatter(event.detail === 0)}
      onKeyDown={(event) => {
        if (canStir && (event.key === "Enter" || event.key === " ")) {
          event.preventDefault();
          if (!event.repeat) scatter(true);
        }
      }}
      data-slot="voice-orb" data-state={state} data-variant={variant}
      className={cn("aspect-square w-56 max-w-full", canStir && "focus-ring touch-pan-y cursor-pointer rounded-full", className)}
    />
  );
}

/** Optional local input for mic checks, voice sessions or playback. The
 * stream is available to the host for transcription while listening. */
export function useVoiceSession() {
  const [state, set] = React.useState<VoiceOrbState>("idle");
  const [error, fail] = React.useState("");
  const [analyserNode, setAnalyser] = React.useState<AnalyserNode>();
  const [microphone, setMicrophone] = React.useState<MediaStream>();
  const current = React.useRef<{ context: AudioContext; analyser: AnalyserNode; stream?: MediaStream; audio?: HTMLAudioElement } | null>(null);

  const release = React.useCallback(() => {
    const session = current.current;
    if (!session) return;
    current.current = null;
    session.stream?.getTracks().forEach((track) => track.stop());
    if (session.audio) {
      session.audio.pause();
      URL.revokeObjectURL(session.audio.src);
    }
    void session.context.close();
  }, []);

  React.useEffect(() => {
    const hide = () => {
      if (document.hidden) { release(); set("idle"); setAnalyser(undefined); setMicrophone(undefined); }
    };
    document.addEventListener("visibilitychange", hide);
    return () => { document.removeEventListener("visibilitychange", hide); release(); };
  }, [release]);

  function stop(message = "") {
    release();
    set("idle");
    setAnalyser(undefined);
    setMicrophone(undefined);
    fail(message);
  }

  async function start(file?: File) {
    stop();
    set("connecting");
    let context: AudioContext | undefined;
    try {
      context = new AudioContext();
      const analyser = context.createAnalyser();
      analyser.fftSize = 512;
      analyser.smoothingTimeConstant = 0.55;
      const session = { context, analyser };
      current.current = session;
      setAnalyser(analyser);
      await context.resume();
      if (current.current !== session) return;
      if (file) {
        const audio = new Audio(URL.createObjectURL(file));
        current.current.audio = audio;
        context.createMediaElementSource(audio).connect(analyser).connect(context.destination);
        audio.onended = () => { if (current.current === session) stop(); };
        audio.onerror = () => { if (current.current === session) stop("Choose a playable audio file."); };
        await audio.play();
        if (current.current === session) set("speaking");
      } else {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (current.current !== session) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        current.current.stream = stream;
        setMicrophone(stream);
        stream.getAudioTracks()[0]!.onended = () => { if (current.current === session) stop(); };
        context.createMediaStreamSource(stream).connect(analyser);
        set("listening");
      }
    } catch {
      if (current.current?.context === context) stop(file ? "Choose a playable audio file." : "Microphone unavailable. Check permissions or try a file.");
    }
  }

  return { state, error, analyser: analyserNode, stream: microphone, start, stop };
}
