"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { Button } from "@/registry/components/button";
import { Tooltip } from "@/registry/components/tooltip";
import { useReducedMotion } from "@/registry/lib/use-reduced-motion";
import { cn } from "@/registry/lib/utils";
import { Icon } from "@/components/icons";
import { usePlayground, useSeason } from "@/lib/playground";

const FLURRY = "expressive:flurry";
let hinted = false;

/** A few seconds of heavy, windblown snow. Does nothing while the snow is off. */
export function startFlurry() {
  window.dispatchEvent(new Event(FLURRY));
}

function listenForSnow() {
  let typed = "";
  const onKey = (event: KeyboardEvent) => {
    const target = event.composedPath()[0];
    if (
      event.ctrlKey || event.metaKey || event.altKey || event.isComposing || event.defaultPrevented ||
      (target instanceof HTMLElement && (target.isContentEditable || target.closest("input, textarea, select"))) ||
      document.querySelector('dialog[open], [role="dialog"]:not([hidden], [aria-hidden="true"], [data-closed]), [role="alertdialog"]:not([hidden])')
    ) {
      typed = "";
      return;
    }
    if (event.repeat || event.key === "Shift") return;
    typed = (typed + event.key.toLowerCase()).slice(-4);
    if (typed === "snow") startFlurry();
  };
  window.addEventListener("keydown", onKey);
  return () => window.removeEventListener("keydown", onKey);
}

const FRAME = 1000 / 30;
/** The content column in landing/tokens.ts (`frame`), without its padding. */
const COLUMN = 1264;

interface Flake {
  x: number;
  y: number;
  radius: number;
  speed: number;
  drift: number;
  phase: number;
  alpha: number;
  color: string;
}

/** Flakes for the whole landing page. Reading pages only get them in the empty margins, when there are any. */
function flakeCount(width: number, landing: boolean, margin: number) {
  if (!landing) return margin < 40 ? 0 : Math.min(16, Math.round(margin / 10));
  return width < 640 ? 18 : width < 1024 ? 32 : 52;
}

/** Snow behind the page's content: anything with its own background covers it. */
export function Snowfall() {
  const { state, season } = usePlayground();
  const reducedMotion = useReducedMotion();
  const landing = usePathname() === "/";
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const falling = season.active && season.snow && !reducedMotion;

  React.useEffect(() => {
    if (!falling || hinted) return;
    // The visitor's own settings are read just after the first render: wait for them.
    const timer = setTimeout(() => {
      hinted = true;
      console.info("%cTry typing snow. There’s more to find.", "color: #729c90; font-style: italic");
    }, 500);
    return () => clearTimeout(timer);
  }, [falling]);

  React.useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;

    let width = 0;
    let height = 0;
    let margin = 0;
    let flakes: Flake[] = [];
    let gust: Flake[] = [];
    let began = 0;
    let frame = 0;
    let last = 0;

    const place = () => {
      if (landing) return Math.random() * width;
      const x = Math.random() * margin;
      return Math.random() < 0.5 ? x : width - x;
    };
    const createFlakes = (length: number, wide: boolean) =>
      Array.from({ length }, () => {
        const size = Math.random();
        return {
          x: wide ? Math.random() * width : place(),
          y: Math.random() * height,
          radius: 1.2 + size * (width < 640 ? 1.4 : 2.2),
          speed: 18 + size * 24,
          drift: 4 + Math.random() * 8,
          phase: Math.random() * Math.PI * 2,
          alpha: state.dark ? 0.2 + Math.random() * 0.35 : 0.55 + Math.random() * 0.45,
          // White alone would vanish on the light canvas, so half the flakes are the blue of snow in shade.
          color: state.dark ? "#e8fff8" : Math.random() < 0.5 ? "#ffffff" : "#bcd6d6",
        };
      });
    const fullWidth = () => createFlakes(Math.min(210, Math.round(width / 6)), true);
    const resize = () => {
      // Phones change the viewport height as their toolbars slide away: keep the flakes that are falling.
      const sameWidth = canvas.clientWidth === width;
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      margin = Math.max(0, (width - COLUMN) / 2 - 12);
      const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      if (sameWidth) return;
      flakes = createFlakes(flakeCount(width, landing, margin), false);
      if (gust.length) gust = fullWidth();
    };
    const draw = (now: number) => {
      frame = 0;
      const elapsed = now - last;
      if (elapsed < FRAME - 1) {
        frame = requestAnimationFrame(draw);
        return;
      }
      last = now;
      const seconds = Math.min(elapsed, 100) / 1000;
      context.clearRect(0, 0, width, height);
      const time = Math.max(0, (now - began) / 5500);
      if (time >= 1) gust.length = 0;
      const intensity = gust.length ? Math.sin(Math.PI * time) : 0;
      const wind = intensity * intensity;
      const paint = (flake: Flake, opacity: number) => {
        context.fillStyle = flake.color;
        context.globalAlpha = flake.alpha * opacity;
        context.beginPath();
        context.arc(flake.x + Math.sin(now / 2400 + flake.phase) * flake.drift, flake.y, flake.radius, 0, Math.PI * 2);
        context.fill();
      };
      for (const flake of flakes) {
        flake.y += flake.speed * seconds;
        if (flake.y > height + 4) {
          flake.y = -4;
          flake.x = place();
        }
        paint(flake, 1);
      }
      for (const flake of gust) {
        flake.x += flake.speed * 6 * wind * seconds;
        if (flake.x > width + 4) flake.x = -4;
        flake.y += flake.speed * (1 + 2 * wind) * seconds;
        if (flake.y > height + 4) flake.y = -4;
        paint(flake, intensity);
      }
      if (flakes.length || gust.length) frame = requestAnimationFrame(draw);
    };
    const flurry = () => {
      if (gust.length) return;
      began = performance.now();
      gust = fullWidth();
      if (!frame && gust.length) frame = requestAnimationFrame(draw);
    };
    // requestAnimationFrame already stops in background tabs; this stops it when no flakes fit the page.
    const start = () => {
      cancelAnimationFrame(frame);
      resize();
      frame = 0;
      if (flakes.length || gust.length) frame = requestAnimationFrame(draw);
    };
    start();
    const stopListening = listenForSnow();
    window.addEventListener(FLURRY, flurry);
    window.addEventListener("resize", start);
    return () => {
      cancelAnimationFrame(frame);
      stopListening();
      window.removeEventListener(FLURRY, flurry);
      window.removeEventListener("resize", start);
    };
  }, [falling, landing, state.dark]);

  if (!falling) return null;
  return <canvas ref={canvasRef} aria-hidden="true" data-md-skip="" className="pointer-events-none fixed inset-0 -z-1 size-full" />;
}

/** Stops the snow and the swaying ornaments. */
export function SnowToggle({ className }: { className?: string }) {
  const { active, snow, setSnow } = useSeason();
  const reducedMotion = useReducedMotion();
  // Nothing moves for people who asked for reduced motion, so there's nothing to stop.
  if (!active || reducedMotion) return null;
  return (
    <Tooltip content={snow ? "Stop the snow" : "Let it snow"}>
      <Button size="icon" variant="standard" aria-label="Snowfall" aria-pressed={snow} onClick={() => setSnow(!snow)} className={cn("relative", className)}>
        <Icon name="snowflake" />
        {!snow && (
          <svg aria-hidden="true" viewBox="0 0 24 24" className="absolute inset-0 m-auto size-6 fill-none stroke-current" strokeWidth="2.25" strokeLinecap="round">
            <path d="M4 4l16 16" />
          </svg>
        )}
      </Button>
    </Tooltip>
  );
}
