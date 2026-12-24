"use client";

import * as React from "react";
import { getSpring } from "@/registry/tokens/motion";
import { type ShaderColor, shaderColor, useElementSize, useShaderId, useShaderLoop } from "@/registry/lib/shader";
import { type SpringState, springSettled, stepSpring } from "@/registry/lib/spring";
import { resolveScheme } from "@/registry/lib/use-fluid";
import type { MotionProp } from "@/registry/lib/use-motion";
import { cn } from "@/registry/lib/utils";

export interface ChromaticProps extends React.ComponentProps<"div"> {
  /**
   * What splits the colors. `pointer`: how fast the pointer moves across it.
   * `hover`: leans toward the pointer while it's over it. `scroll`: how fast
   * the page scrolls. `ambient`: a slow wobble, always on.
   */
  trigger?: "pointer" | "hover" | "scroll" | "ambient";
  /** The furthest the color copies move apart, in CSS pixels. */
  amount?: number;
  /**
   * `tint`: two copies in theme colors peek out behind the content (for text
   * and icons on any background). `rgb`: the red and blue channels slide
   * apart (for photos and anything with its own background).
   */
  variant?: "tint" | "rgb";
  /** With `variant="tint"`: the two fringe colors. */
  colors?: [ShaderColor, ShaderColor];
  /** With `trigger="ambient"`: wobble speed. */
  speed?: number;
  playing?: boolean;
  motion?: MotionProp;
}

/** Keep one color channel (0 red, 1 green, 2 blue) and the alpha. */
const channel = (index: number) =>
  [0, 1, 2].map((row) => (row === index ? `${[0, 1, 2].map((col) => (col === index ? 1 : 0)).join(" ")} 0 0` : "0 0 0 0 0")).join(" ") + " 0 0 0 1 0";

/*
 * Chromatic aberration: the content splits into color fringes as it moves,
 * then springs back together.
 *   <Chromatic><h1 className="text-display-large">Velocity</h1></Chromatic>
 *   <Chromatic variant="rgb" trigger="hover"><img src="/cover.jpg" alt="…" /></Chromatic>
 * At rest the filter comes off, so text is pixel-sharp and nothing is drawn.
 */
export function Chromatic({
  trigger = "pointer",
  amount = 6,
  variant = "tint",
  colors = ["primary", "tertiary"],
  speed = 1,
  playing = true,
  motion,
  className,
  style,
  children,
  onPointerEnter,
  onPointerMove,
  onPointerLeave,
  ...props
}: ChromaticProps) {
  const id = useShaderId("chromatic");
  const ref = React.useRef<HTMLDivElement>(null);
  const filterRef = React.useRef<SVGFilterElement>(null);
  const aRef = React.useRef<SVGFEOffsetElement>(null);
  const bRef = React.useRef<SVGFEOffsetElement>(null);
  const ambient = trigger === "ambient";

  useElementSize(ref, (width, height) => {
    const margin = amount * 1.5 + 2;
    const filter = filterRef.current;
    filter?.setAttribute("x", `${(-margin / width) * 100}%`);
    filter?.setAttribute("y", `${(-margin / height) * 100}%`);
    filter?.setAttribute("width", `${(1 + (2 * margin) / width) * 100}%`);
    filter?.setAttribute("height", `${(1 + (2 * margin) / height) * 100}%`);
  });

  const live = React.useRef({
    clock: 0,
    x: { value: ambient ? amount : 0, velocity: 0 } as SpringState,
    y: { value: 0, velocity: 0 } as SpringState,
    /** Pointer or scroll velocity in px/s, decaying. */
    vx: 0,
    vy: 0,
    lean: null as { x: number; y: number } | null,
    last: null as { x: number; y: number; time: number } | null,
    spring: getSpring("expressive", "spatial", "default"),
    applied: ambient,
  });

  const { wake } = useShaderLoop(
    ref,
    (_, delta) => {
      const state = live.current;
      const element = ref.current;
      let tx = 0;
      let ty = 0;
      if (ambient) {
        if (playing) state.clock += delta * speed;
        tx = amount * Math.cos(state.clock * 1.1);
        ty = amount * 0.6 * Math.sin(state.clock * 0.8);
      } else if (trigger === "hover") {
        tx = (state.lean?.x ?? 0) * amount;
        ty = (state.lean?.y ?? 0) * amount;
      } else {
        // Fringes trail the motion, like a lens that can't keep up.
        state.vx *= Math.exp(-delta * 6);
        state.vy *= Math.exp(-delta * 6);
        const length = Math.hypot(state.vx, state.vy);
        const reach = Math.min(1, length / 2400) * amount;
        tx = length ? (-state.vx / length) * reach : 0;
        ty = length ? (-state.vy / length) * reach : 0;
      }
      if (ambient) {
        state.x.value = tx;
        state.y.value = ty;
      } else {
        stepSpring(state.x, tx, state.spring, delta);
        stepSpring(state.y, ty, state.spring, delta);
      }

      const resting =
        !ambient && tx === 0 && ty === 0 && Math.abs(state.vx) + Math.abs(state.vy) < 1 && springSettled(state.x, 0, amount) && springSettled(state.y, 0, amount);
      if (resting === state.applied) {
        state.applied = !resting;
        if (element) element.style.filter = resting ? "" : `url(#${id})`;
      }
      const dx = resting ? 0 : state.x.value;
      const dy = resting ? 0 : state.y.value;
      aRef.current?.setAttribute("dx", dx.toFixed(2));
      aRef.current?.setAttribute("dy", dy.toFixed(2));
      bRef.current?.setAttribute("dx", (-dx).toFixed(2));
      bRef.current?.setAttribute("dy", (-dy).toFixed(2));
      return !resting;
    },
    { playing: ambient && playing, motion },
  );

  // Scroll velocity drives the split vertically.
  React.useEffect(() => {
    if (trigger !== "scroll") return;
    let previous = { y: window.scrollY, time: performance.now() };
    const onScroll = () => {
      const now = performance.now();
      const elapsed = Math.max((now - previous.time) / 1000, 1 / 240);
      live.current.vy = (window.scrollY - previous.y) / elapsed;
      previous = { y: window.scrollY, time: now };
      wake();
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [trigger, wake]);

  const point = (event: React.PointerEvent<HTMLDivElement>) => {
    const state = live.current;
    const box = event.currentTarget.getBoundingClientRect();
    if (trigger === "hover") {
      state.lean = { x: ((event.clientX - box.left) / box.width) * 2 - 1, y: ((event.clientY - box.top) / box.height) * 2 - 1 };
    } else if (trigger === "pointer") {
      const at = { x: event.clientX, y: event.clientY, time: event.timeStamp };
      if (state.last) {
        const elapsed = Math.max((at.time - state.last.time) / 1000, 1 / 240);
        state.vx = (at.x - state.last.x) / elapsed;
        state.vy = (at.y - state.last.y) / elapsed;
      }
      state.last = at;
    } else return;
    wake();
  };

  const [first, second] = colors;
  return (
    <div
      ref={ref}
      data-slot="chromatic"
      data-trigger={trigger}
      className={cn("relative", className)}
      style={{ filter: ambient ? `url(#${id})` : undefined, ...style }}
      onPointerEnter={(event) => {
        onPointerEnter?.(event);
        const scheme = resolveScheme(ref.current, motion);
        live.current.spring = getSpring(scheme === "none" ? "expressive" : scheme, "spatial", "default", ref.current);
        live.current.last = null;
        point(event);
      }}
      onPointerMove={(event) => {
        onPointerMove?.(event);
        point(event);
      }}
      onPointerLeave={(event) => {
        onPointerLeave?.(event);
        live.current.lean = null;
        live.current.last = null;
        wake();
      }}
      {...props}
    >
      {children}
      <svg aria-hidden width="0" height="0" className="pointer-events-none absolute size-0 overflow-hidden">
        <filter ref={filterRef} id={id} x="-5%" y="-5%" width="110%" height="110%" colorInterpolationFilters="sRGB">
          {variant === "rgb" ? (
            <>
              <feColorMatrix in="SourceGraphic" values={channel(0)} result="red" />
              <feOffset ref={aRef} in="red" dx={ambient ? amount : 0} dy={0} result="red-moved" />
              <feColorMatrix in="SourceGraphic" values={channel(1)} result="green" />
              <feColorMatrix in="SourceGraphic" values={channel(2)} result="blue" />
              <feOffset ref={bRef} in="blue" dx={ambient ? -amount : 0} dy={0} result="blue-moved" />
              <feBlend in="red-moved" in2="green" mode="screen" result="red-green" />
              <feBlend in="red-green" in2="blue-moved" mode="screen" />
            </>
          ) : (
            <>
              <feFlood style={{ floodColor: shaderColor(first) }} result="first-color" />
              <feComposite in="first-color" in2="SourceAlpha" operator="in" result="first" />
              <feOffset ref={aRef} in="first" dx={ambient ? amount : 0} dy={0} result="first-moved" />
              <feFlood style={{ floodColor: shaderColor(second) }} result="second-color" />
              <feComposite in="second-color" in2="SourceAlpha" operator="in" result="second" />
              <feOffset ref={bRef} in="second" dx={ambient ? -amount : 0} dy={0} result="second-moved" />
              <feBlend in="first-moved" in2="second-moved" mode="multiply" result="fringes" />
              <feMerge>
                <feMergeNode in="fringes" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </>
          )}
        </filter>
      </svg>
    </div>
  );
}
