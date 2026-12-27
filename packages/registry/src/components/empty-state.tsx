"use client";

import * as React from "react";
import { Shape } from "@/registry/components/shape";
import type { MaterialShapeName } from "@/registry/tokens/material-shapes";
import { clamp, n, useSprings } from "@/registry/lib/dial";
import type { MotionProp } from "@/registry/lib/use-motion";
import { useReducedMotion } from "@/registry/lib/use-reduced-motion";
import { cn } from "@/registry/lib/utils";

/*
 * What to show when there is nothing to show: a list without items, a search
 * without results, a page that didn't load. Say what goes here and give a way on:
 *   <EmptyState title="No invoices yet" description="…"><Button>New invoice</Button></EmptyState>
 *
 * The little character is always the same five shapes. Another `scene` morphs
 * them into place, so "no results" can turn into "you're offline" on screen.
 * It looks at the pointer, blinks a few times and then keeps still.
 */

export type EmptyStateScene = "nothing" | "search" | "error" | "offline" | "done";

export interface EmptyStateProps extends Omit<React.ComponentProps<"div">, "title"> {
  title: React.ReactNode;
  description?: React.ReactNode;
  /** The ways on, usually one or two buttons. */
  children?: React.ReactNode;
  /** The character's mood. Change it and the picture morphs. */
  scene?: EmptyStateScene;
  /** Your own icon instead of the face. */
  icon?: React.ReactNode;
  /** Your own picture instead of the character, or null for none. */
  media?: React.ReactNode;
  /** `sm` fits a menu or a card and puts the picture beside the text. */
  size?: "sm" | "md" | "lg";
  align?: "center" | "start";
  /** Heading level of the title. */
  level?: 1 | 2 | 3 | 4 | 5 | 6;
  /** Read out when it appears, for results that change while someone types. */
  announce?: boolean;
  motion?: MotionProp;
}

export function EmptyState({
  title,
  description,
  children,
  scene = "nothing",
  icon,
  media,
  size = "md",
  align = size === "sm" ? "start" : "center",
  level = 3,
  announce,
  motion,
  className,
  ...props
}: EmptyStateProps) {
  const Heading = `h${level}` as const;
  const beside = size === "sm" && align === "start";
  return (
    <div
      data-slot="empty-state"
      data-scene={scene}
      data-motion={motion}
      role={announce ? "status" : undefined}
      className={cn(
        "flex w-full text-on-surface",
        beside ? "items-center gap-4 p-4" : cn("flex-col p-6", align === "center" ? "items-center text-center" : "items-start"),
        !beside && (size === "lg" ? "gap-8 py-12" : size === "sm" ? "gap-3 p-4" : "gap-5"),
        className,
      )}
      {...props}
    >
      {media === undefined ? (
        <Character scene={scene} icon={icon} motion={motion} className={size === "lg" ? "w-64" : size === "sm" ? "w-24" : "w-44"} />
      ) : (
        media
      )}
      <div className={cn("flex min-w-0 flex-col", align === "center" && "items-center", size === "sm" ? "gap-3" : "gap-5")}>
        <div className={cn("flex flex-col", size === "lg" ? "gap-2" : "gap-1")}>
          <Heading
            data-slot="empty-state-title"
            className={cn("text-balance", size === "lg" ? "text-headline-medium-emphasized" : size === "sm" ? "text-title-medium-emphasized" : "text-title-large-emphasized")}
          >
            {title}
          </Heading>
          {description && (
            <p data-slot="empty-state-description" className={cn("max-w-[44ch] text-balance text-on-surface-variant", size === "lg" ? "text-body-large" : "text-body-medium")}>
              {description}
            </p>
          )}
        </div>
        {children && (
          <div data-slot="empty-state-actions" className={cn("flex flex-wrap gap-2", align === "center" && "justify-center")}>
            {children}
          </div>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------- character -- */

/** A shape on the 200 by 160 stage: where, how large, how far turned, which color. */
type Actor = [shape: MaterialShapeName, x: number, y: number, size: number, turn: number, color: string];
/** An eye: half its width and height, how far it curves (up is happy, down asleep) and how thick its line is. */
type Eye = [width: number, height: number, bend: number, weight: number];

interface Pose {
  body: Actor;
  eyes: [Eye, Eye];
  /** Holds a magnifying glass. */
  lens?: boolean;
  ink: string;
  friends: [Actor, Actor, Actor];
}

const open: Eye = [0, 3.5, 0, 10];
const happy: Eye = [7, 0, -9, 5];

const poses: Record<EmptyStateScene, Pose> = {
  nothing: {
    body: ["ghostish", 100, 82, 118, 0, "text-primary-container"],
    eyes: [open, open],
    ink: "text-on-primary-container",
    friends: [
      ["clover-4", 27, 62, 24, 12, "text-tertiary"],
      ["circle", 172, 112, 14, 0, "text-secondary"],
      ["pill", 168, 42, 22, -20, "text-primary"],
    ],
  },
  search: {
    body: ["cookie-9", 96, 82, 122, 8, "text-secondary-container"],
    eyes: [open, [0, 4, 0, 14]],
    lens: true,
    ink: "text-on-secondary-container",
    friends: [
      ["circle", 24, 42, 12, 0, "text-primary"],
      ["cookie-4", 178, 38, 22, 20, "text-tertiary"],
      ["circle", 30, 124, 18, 0, "text-secondary"],
    ],
  },
  error: {
    body: ["soft-burst", 100, 80, 126, -8, "text-error-container"],
    eyes: [[0, 1, 0, 15], [0, 1, 0, 8]],
    ink: "text-on-error-container",
    friends: [
      ["triangle", 24, 52, 24, -24, "text-error"],
      ["triangle", 176, 118, 18, 32, "text-tertiary"],
      ["circle", 172, 34, 12, 0, "text-secondary"],
    ],
  },
  offline: {
    body: ["puffy", 92, 88, 128, 0, "text-surface-container-highest"],
    eyes: [[7, 0, 7, 4.5], [7, 0, 7, 4.5]],
    ink: "text-on-surface-variant",
    friends: [
      ["circle", 156, 42, 10, 0, "text-outline-variant"],
      ["circle", 168, 25, 14, 0, "text-outline-variant"],
      ["circle", 184, 9, 18, 0, "text-outline-variant"],
    ],
  },
  done: {
    body: ["sunny", 100, 82, 128, 0, "text-tertiary-container"],
    eyes: [happy, happy],
    ink: "text-on-tertiary-container",
    friends: [
      ["burst", 24, 46, 28, 10, "text-primary"],
      ["heart", 178, 108, 24, 14, "text-tertiary"],
      ["flower", 174, 32, 24, 0, "text-secondary"],
    ],
  },
};

/** How often it blinks before it keeps still, so nothing moves forever. */
const BLINKS = 5;

function Character({ scene, icon, motion, className }: { scene: EmptyStateScene; icon?: React.ReactNode; motion?: MotionProp; className?: string }) {
  const ref = React.useRef<SVGSVGElement>(null);
  const pose = poses[scene];
  const reducedMotion = useReducedMotion() || motion === "none";
  const face = icon === undefined || icon === null;
  const asleep = scene === "offline";

  /** Where it looks, from -1 to 1 each way. */
  const [look, setLook] = React.useState({ x: 0, y: 0 });
  const [shut, setShut] = React.useState(false);
  const [poked, setPoked] = React.useState(false);
  /** Starts the blinking over. */
  const [awake, setAwake] = React.useState(0);

  React.useEffect(() => {
    if (!face || asleep || reducedMotion) return setLook({ x: 0, y: 0 });
    let frame = 0;
    let woke = 0;
    const follow = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const box = ref.current?.getBoundingClientRect();
        if (!box?.width) return;
        const [dx, dy] = [event.clientX - box.x - box.width / 2, event.clientY - box.y - box.height / 2];
        const far = Math.hypot(dx, dy) || 1;
        const reach = Math.min(far / 160, 1) / far;
        // Whole steps, so a small move of the pointer doesn't draw anything.
        setLook({ x: Math.round(dx * reach * 20) / 20, y: Math.round(dy * reach * 20) / 20 });
        if (event.timeStamp - woke > 5000) setAwake((woke = event.timeStamp));
      });
    };
    window.addEventListener("pointermove", follow, { passive: true });
    return () => {
      window.removeEventListener("pointermove", follow);
      cancelAnimationFrame(frame);
    };
  }, [face, asleep, reducedMotion]);

  React.useEffect(() => {
    if (!face || asleep || reducedMotion) return;
    let left = BLINKS;
    let timer = setTimeout(function blink() {
      setShut(true);
      timer = setTimeout(() => {
        setShut(false);
        if (--left) timer = setTimeout(blink, 2200 + Math.random() * 3200);
      }, 110);
    }, 1600);
    return () => {
      clearTimeout(timer);
      setShut(false);
    };
  }, [face, asleep, reducedMotion, scene, awake]);

  React.useEffect(() => {
    if (!poked) return;
    const timer = setTimeout(() => setPoked(false), 700);
    return () => clearTimeout(timer);
  }, [poked]);

  const [left, right] = poked ? [happy, happy] : pose.eyes;
  const now = useSprings(
    ref,
    {
      x: { to: look.x * 9, speed: "slow" },
      y: { to: look.y * 7, speed: "slow" },
      lids: { to: shut && !poked ? 0.08 : 1, speed: "fast" },
      face: { to: face ? 1 : 0 },
      lens: { to: face && pose.lens && !poked ? 1 : 0 },
      lw: { to: left[0] },
      lh: { to: left[1] },
      lb: { to: left[2] },
      lt: { to: left[3] },
      rw: { to: right[0] },
      rh: { to: right[1] },
      rb: { to: right[2] },
      rt: { to: right[3] },
    },
    motion,
  );

  const eye = (side: -1 | 1, width: number, height: number, bend: number, weight: number) => (
    <path
      d={`M${n(-width)} ${n(-height * side - bend / 3)}Q0 ${n(bend)} ${n(width)} ${n(height * side - bend / 3)}`}
      transform={`translate(${side * 16} 0) scale(1 ${n(clamp(now.lids, 0.05, 1.2))})`}
      strokeWidth={n(Math.max(weight, 0))}
    />
  );

  return (
    <svg
      ref={ref}
      data-slot="empty-state-art"
      viewBox="0 0 200 160"
      aria-hidden="true"
      onPointerDown={() => !reducedMotion && setPoked(true)}
      className={cn("shrink-0 overflow-visible select-none", className)}
    >
      {pose.friends.map((friend, i) => (
        // They follow the look a little, each at its own depth.
        <Actor key={i} actor={friend} dx={now.x * (i - 1.4) * 0.35} dy={now.y * (i - 1.4) * 0.35} motion={motion} />
      ))}
      <Actor actor={pose.body} squash={poked} motion={motion}>
        <g
          transform={`translate(${n(now.x)} ${n(now.y - 3)}) scale(${n(now.face)})`}
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={cn("transition-colors spring-effects-default", pose.ink)}
        >
          {eye(-1, now.lw, now.lh, now.lb, now.lt)}
          {now.lens > 0.01 && (
            <g transform={`translate(16 0) scale(${n(now.lens)})`}>
              <circle r="21" className="fill-surface/50" strokeWidth="5" />
              <path d="m15.5 15.5 15 15" strokeWidth="9" />
            </g>
          )}
          {eye(1, now.rw, now.rh, now.rb, now.rt)}
        </g>
        {!face && (
          <foreignObject x="-24" y="-26" width="48" height="48">
            <span className={cn("flex size-full animate-pop items-center justify-center [&_svg]:size-full", pose.ink)}>{icon}</span>
          </foreignObject>
        )}
      </Actor>
    </svg>
  );
}

/** Moves to its mark and grows in on the spring, while its shape morphs. */
function Actor({ actor: [shape, x, y, size, turn, color], dx = 0, dy = 0, squash, motion, children }: { actor: Actor; dx?: number; dy?: number; squash?: boolean; motion?: MotionProp; children?: React.ReactNode }) {
  return (
    <g transform={`translate(${n(dx)} ${n(dy)})`}>
      <g className="transition-transform spring-spatial-slow" style={{ transform: `translate(${x}px, ${y}px)` }}>
        <g className="transition-[scale] spring-spatial-slow starting:scale-0">
          <g className="transition-transform spring-spatial-fast" style={{ transform: squash ? "scale(1.08, 0.86)" : "scale(1, 1)" }}>
            <g className="transition-transform spring-spatial-slow" style={{ transform: `rotate(${turn}deg) scale(${size / 100})` }}>
              <Shape name={shape} speed="slow" motion={motion} x={-50} y={-50} width={100} height={100} className={cn("size-[100px] overflow-visible transition-colors spring-effects-slow", color)} />
            </g>
            {children}
          </g>
        </g>
      </g>
    </g>
  );
}
