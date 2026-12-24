"use client";

import * as React from "react";
import { getSpring } from "@/registry/tokens/motion";
import { svgDataUri, useElementSize, useShaderId, useShaderLoop } from "@/registry/lib/shader";
import { type SpringState, springSettled, stepSpring } from "@/registry/lib/spring";
import { resolveScheme } from "@/registry/lib/use-fluid";
import type { MotionProp } from "@/registry/lib/use-motion";
import { cn } from "@/registry/lib/utils";

export interface LiquidProps extends React.ComponentProps<"div"> {
  /**
   * `ambient`: always rippling. `hover`: ripples while the pointer is over it.
   * `pointer`: a liquid lens follows the pointer and swells with its speed.
   */
  trigger?: "ambient" | "hover" | "pointer";
  /** Roughly how far pixels travel, in CSS pixels. */
  strength?: number;
  /** Size of one ripple, in CSS pixels. */
  scale?: number;
  /** Flow speed; 1 is a lazy current. */
  speed?: number;
  /** With `trigger="pointer"`: radius of the lens, in CSS pixels. */
  radius?: number;
  /** A different ripple pattern. */
  seed?: number;
  /** Pause the flow (ambient). */
  playing?: boolean;
  motion?: MotionProp;
}

/** A soft white disc: where the lens is, the ripples show; outside it, nothing moves. */
const LENS = svgDataUri(
  `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><radialGradient id="l">` +
    `<stop offset="0" stop-color="#fff"/><stop offset=".45" stop-color="#fff" stop-opacity=".78"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>` +
    `</radialGradient><rect width="64" height="64" fill="url(#l)"/></svg>`,
);

const spring = (value = 0): SpringState => ({ value, velocity: 0 });

/*
 * Warps whatever it wraps (text, images, shapes, whole cards) like it sits
 * under moving water:
 *   <Liquid trigger="pointer"><h1 className="text-display-large">Flow</h1></Liquid>
 * The content stays real DOM: selectable, clickable and read by screen
 * readers. With `hover` and `pointer` the filter comes off entirely at rest,
 * so text is crisp and costs nothing until someone interacts.
 */
export function Liquid({
  trigger = "ambient",
  strength = 14,
  scale = 140,
  speed = 1,
  radius = 140,
  seed = 3,
  playing = true,
  motion,
  className,
  style,
  children,
  onPointerEnter,
  onPointerMove,
  onPointerLeave,
  ...props
}: LiquidProps) {
  const id = useShaderId("liquid");
  const ref = React.useRef<HTMLDivElement>(null);
  const filterRef = React.useRef<SVGFilterElement>(null);
  const noiseRef = React.useRef<SVGFETurbulenceElement>(null);
  const flowRef = React.useRef<SVGFEOffsetElement>(null);
  const lensRef = React.useRef<SVGFEImageElement>(null);
  const mapRef = React.useRef<SVGFEDisplacementMapElement>(null);

  const ambient = trigger === "ambient";
  const frequency = 1 / Math.max(scale, 8);
  const sway = scale * 0.35;

  // Leave room around the content for the swaying noise and the displaced pixels.
  useElementSize(ref, (width, height) => {
    const margin = sway + strength * 1.5 + 4;
    const filter = filterRef.current;
    filter?.setAttribute("x", `${(-margin / width) * 100}%`);
    filter?.setAttribute("y", `${(-margin / height) * 100}%`);
    filter?.setAttribute("width", `${(1 + (2 * margin) / width) * 100}%`);
    filter?.setAttribute("height", `${(1 + (2 * margin) / height) * 100}%`);
  });

  const live = React.useRef({
    clock: 0,
    intensity: spring(ambient ? 1 : 0),
    lens: { x: spring(), y: spring() },
    pointer: null as { x: number; y: number; time: number } | null,
    speed: 0,
    effects: getSpring("expressive", "effects", "slow"),
    spatial: getSpring("expressive", "spatial", "default"),
    applied: ambient,
  });

  const { wake } = useShaderLoop(
    ref,
    (_, delta) => {
      const state = live.current;
      const element = ref.current;
      if (playing || !ambient) state.clock += delta * speed;
      const time = state.clock;

      // Where the effect wants to be.
      state.speed *= Math.exp(-delta * 3.5);
      const hovered = state.pointer !== null;
      const target = ambient ? 1 : !hovered ? 0 : trigger === "hover" ? 1 : Math.min(1, 0.4 + state.speed / 1400);
      stepSpring(state.intensity, target, state.effects, delta);
      if (trigger === "pointer" && state.pointer) {
        stepSpring(state.lens.x, state.pointer.x, state.spatial, delta);
        stepSpring(state.lens.y, state.pointer.y, state.spatial, delta);
      }

      const intensity = Math.max(0, state.intensity.value);
      const resting = !ambient && target === 0 && springSettled(state.intensity, 0, 1);
      if (resting === state.applied) {
        state.applied = !resting;
        if (element) element.style.filter = resting ? "" : `url(#${id})`;
      }
      if (resting) return false;

      noiseRef.current?.setAttribute(
        "baseFrequency",
        `${(frequency * (1 + 0.05 * Math.sin(time * 0.6))).toFixed(5)} ${(frequency * (1 + 0.05 * Math.cos(time * 0.45))).toFixed(5)}`,
      );
      flowRef.current?.setAttribute("dx", (sway * Math.sin(time * 0.5)).toFixed(2));
      flowRef.current?.setAttribute("dy", (sway * Math.cos(time * 0.37)).toFixed(2));
      mapRef.current?.setAttribute("scale", (strength * 2.5 * intensity).toFixed(2));
      if (lensRef.current) {
        lensRef.current.setAttribute("x", (state.lens.x.value - radius).toFixed(1));
        lensRef.current.setAttribute("y", (state.lens.y.value - radius).toFixed(1));
      }
      return true;
    },
    { playing: ambient && playing, motion },
  );

  const track = (event: React.PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - box.left;
    const y = event.clientY - box.top;
    const state = live.current;
    const previous = state.pointer;
    if (previous) {
      const elapsed = Math.max((event.timeStamp - previous.time) / 1000, 1 / 240);
      state.speed = Math.max(state.speed, Math.hypot(x - previous.x, y - previous.y) / elapsed);
    } else {
      // Entering: start the lens under the pointer instead of sliding in from a corner.
      state.lens = { x: spring(x), y: spring(y) };
    }
    state.pointer = { x, y, time: event.timeStamp };
    wake();
  };

  return (
    <div
      ref={ref}
      data-slot="liquid"
      data-trigger={trigger}
      className={cn("relative", className)}
      style={{ filter: ambient ? `url(#${id})` : undefined, ...style }}
      onPointerEnter={(event) => {
        onPointerEnter?.(event);
        if (ambient) return;
        const scheme = resolveScheme(ref.current, motion);
        const name = scheme === "none" ? "expressive" : scheme;
        live.current.effects = getSpring(name, "effects", "slow", ref.current);
        live.current.spatial = getSpring(name, "spatial", "default", ref.current);
        track(event);
      }}
      onPointerMove={(event) => {
        onPointerMove?.(event);
        if (!ambient) track(event);
      }}
      onPointerLeave={(event) => {
        onPointerLeave?.(event);
        live.current.pointer = null;
        wake();
      }}
      {...props}
    >
      {children}
      <svg aria-hidden width="0" height="0" className="pointer-events-none absolute size-0 overflow-hidden">
        <filter ref={filterRef} id={id} x="-15%" y="-15%" width="130%" height="130%" colorInterpolationFilters="sRGB">
          <feTurbulence ref={noiseRef} type="fractalNoise" baseFrequency={frequency} numOctaves={2} seed={seed} result="noise" />
          <feOffset ref={flowRef} in="noise" dx={0} dy={sway} result="flow" />
          {trigger === "pointer" && (
            <>
              <feColorMatrix in="flow" values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 0 1" result="opaque" />
              <feImage ref={lensRef} href={LENS} x={-radius * 2} y={-radius * 2} width={radius * 2} height={radius * 2} preserveAspectRatio="none" result="lens" />
              <feComposite in="opaque" in2="lens" operator="in" result="local" />
              {/* Mid gray displaces nothing: everything outside the lens stays put. */}
              <feFlood floodColor="rgb(128, 128, 128)" result="still" />
              <feComposite in="local" in2="still" operator="over" result="map" />
            </>
          )}
          <feDisplacementMap
            ref={mapRef}
            in="SourceGraphic"
            in2={trigger === "pointer" ? "map" : "flow"}
            scale={ambient ? strength * 2.5 : 0}
            xChannelSelector="R"
            yChannelSelector="G"
          />
          {/* Displacement samples nearest-neighbor, so edges stair-step: a sub-pixel blur anti-aliases them. */}
          <feGaussianBlur stdDeviation={0.45} />
        </filter>
      </svg>
    </div>
  );
}
