"use client";

import * as React from "react";
import { Popover } from "@base-ui/react/popover";
import { Toggle } from "@base-ui/react/toggle";
import { ToggleGroup } from "@base-ui/react/toggle-group";
import { Button } from "@/registry/components/button";
import { Morphing } from "@/registry/components/morphing";
import { RollingNumber } from "@/registry/components/rolling-number";
import { BITS, RIM, type Look, type ReactionFace, type ReactionMove, ReactionRig, type ReactionShape, bodyTransform, drawFace, faces, reactionPath, tearPath } from "@/registry/lib/reaction";
import { useComposedRef } from "@/registry/lib/use-fluid";
import { type MotionProp, resolveScheme } from "@/registry/lib/use-motion";
import { useReducedMotion } from "@/registry/lib/use-reduced-motion";
import { cn } from "@/registry/lib/utils";

/*
 * React to a post, a message or a photo. Press for a like; hover, or hold on a
 * phone, for a tray with the rest. The icon melts into the one you choose and
 * acts it out: the laugh laughs, the heart beats.
 *
 *   <ReactionButton value={reaction} onValueChange={setReaction} count={128} />
 *
 * Reactions are Material shapes with a face, not pictures, so they take the
 * theme's colors and any of them can turn into any other. Make your own:
 *
 *   <ReactionButton reactions={["like", "love", { name: "hot", label: "Hot", shape: "very-sunny", face: "smile", color: "error" }]} />
 */

export type ReactionColor = "primary" | "secondary" | "tertiary" | "error";

export interface Reaction {
  /** What `value` is when this one is chosen. */
  name: string;
  /** The word on the button, and what screen readers say. */
  label: string;
  /** A thumbs up, or any Material shape. */
  shape: ReactionShape;
  face?: ReactionFace;
  /** What it does when it's chosen, or pointed at. Goes with the face unless you say otherwise. */
  move?: ReactionMove;
  color?: ReactionColor;
}

export const reactions = {
  like: { name: "like", label: "Like", shape: "thumb", face: "cuff", color: "primary" },
  love: { name: "love", label: "Love", shape: "heart", color: "error" },
  laugh: { name: "laugh", label: "Haha", shape: "sunny", face: "laugh", color: "tertiary" },
  wow: { name: "wow", label: "Wow", shape: "circle", face: "wow", color: "secondary" },
  sad: { name: "sad", label: "Sad", shape: "ghostish", face: "sad", color: "primary" },
  angry: { name: "angry", label: "Angry", shape: "soft-burst", face: "angry", color: "error" },
} satisfies Record<string, Reaction>;

export type ReactionName = keyof typeof reactions;

const all = Object.values(reactions) as Reaction[];
const find = (reaction: ReactionName | Reaction): Reaction => (typeof reaction === "string" ? reactions[reaction] : reaction);

const moveOf: Record<ReactionFace, ReactionMove> = { none: "beat", cuff: "cheer", smile: "cheer", laugh: "laugh", wow: "gasp", sad: "weep", angry: "fume" };
const lookOf = ({ shape, face = "none", move = moveOf[face] }: Reaction, outlined: boolean): Look => ({ shape, face, move, outlined });

/** The shape's color and the face's. Faces are light with dark lines in both modes; there's no such pair for errors. */
const colorsOf = ({ color = "primary", face = "none" }: Reaction) => {
  const role = (name: string) => `var(--ex-color-${name})`;
  return color === "error" || face === "none" || face === "cuff"
    ? { "--ex-reaction-body": role(color), "--ex-reaction-ink": role(`on-${color}`) }
    : { "--ex-reaction-body": role(`${color}-fixed-dim`), "--ex-reaction-ink": role(`on-${color}-fixed`) };
};

/* ------------------------------------------------------------------ icon -- */

export interface ReactionIconProps extends Omit<React.ComponentProps<"svg">, "children"> {
  reaction: ReactionName | Reaction;
  /** Only its outline, in the color of the text around it: nothing chosen yet. */
  outlined?: boolean;
  /** How lively it is by itself, from 0 (still) to 1. It always acts out a change. */
  energy?: number;
  motion?: MotionProp;
}

/** One reaction. Give it another and it melts into that one. */
export function ReactionIcon({ reaction: given, outlined = false, energy = 0, motion, className, style, ref, ...props }: ReactionIconProps) {
  const svg = React.useRef<SVGSVGElement>(null);
  const rig = React.useRef<ReactionRig>(null);
  const reducedMotion = useReducedMotion();
  const reaction = find(given);
  const { shape, face, move } = lookOf(reaction, outlined);

  // React draws the first one. After that the drawing belongs to the rig.
  const [first] = React.useState(() => lookOf(reaction, outlined));
  const [parts] = React.useState(() => drawFace(faces[first.face]));

  React.useLayoutEffect(() => {
    const scheme = resolveScheme(svg.current, motion);
    rig.current ??= new ReactionRig(svg.current!, first);
    rig.current.show({ shape, face, move, outlined }, energy, reducedMotion || scheme === "none" ? null : scheme, svg.current!);
  }, [first, shape, face, move, outlined, energy, motion, reducedMotion]);
  React.useEffect(() => () => rig.current?.stop(), []);

  const line = (name: keyof typeof parts, extra?: React.SVGProps<SVGPathElement>) => {
    const { "stroke-width": strokeWidth, ...attributes } = parts[name] as { d?: string; transform: string; "stroke-width"?: number };
    return <path data-part={name} strokeWidth={strokeWidth} {...attributes} {...extra} />;
  };
  return (
    <svg
      ref={useComposedRef(svg, ref)}
      data-slot="reaction-icon"
      data-reaction={reaction.name}
      viewBox="0 0 100 100"
      aria-hidden="true"
      className={cn("size-6 shrink-0 overflow-visible", className)}
      style={{ ...(outlined ? { "--ex-reaction-body": "currentColor", "--ex-reaction-ink": "currentColor" } : colorsOf(reaction)), ...style } as React.CSSProperties}
      {...props}
    >
      <g className="text-(--ex-reaction-body)" fill="currentColor">
        {Array.from({ length: BITS }, (_, i) => <path key={i} data-bit="" transform="scale(0)" />)}
      </g>
      <g data-part="stance">
        <path
          data-part="body"
          d={reactionPath(first.shape)}
          transform={bodyTransform}
          fill="currentColor"
          fillOpacity={first.outlined ? 0 : 1}
          stroke="currentColor"
          strokeWidth={RIM}
          strokeLinejoin="round"
          className="text-(--ex-reaction-body) transition-[color] spring-effects-default"
        />
        <g fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" className="text-(--ex-reaction-ink) transition-[color] spring-effects-default">
          {line("eye-left")}
          {line("eye-right")}
          {line("brow-left")}
          {line("brow-right")}
          {line("mouth", { fill: "currentColor" })}
          {line("tongue", { className: "stroke-[color-mix(in_oklab,var(--ex-reaction-ink)_45%,var(--ex-reaction-body))]" })}
          {line("tear", { d: tearPath, stroke: "none", className: "fill-[color-mix(in_oklab,var(--ex-reaction-ink)_55%,var(--ex-reaction-body))]" })}
        </g>
      </g>
    </svg>
  );
}

/* ---------------------------------------------------------------- button -- */

type Size = "xs" | "sm" | "md" | "lg";

const iconSizes: Record<Size, string> = { xs: "[&_svg]:size-5", sm: "[&_svg]:size-6", md: "[&_svg]:size-7", lg: "[&_svg]:size-12" };

/** Once something is chosen, the container takes a little of its color. The words stay as they are, so they can melt. */
const tint = "data-chosen:bg-[color-mix(in_oklab,var(--ex-reaction-body)_20%,var(--ex-color-surface-container-highest))]";
const variants = {
  tonal: cn("bg-surface-container-highest text-on-surface", tint),
  outlined: cn("border border-outline-variant text-on-surface data-chosen:border-transparent", tint),
  text: "text-on-surface",
};

export interface ReactionButtonProps {
  /** The name of the chosen reaction, or null for none. */
  value?: string | null;
  defaultValue?: string | null;
  onValueChange?: (value: string | null) => void;
  /** What there is to choose from: names of the built-in ones, your own, or both. A press gives the first. */
  reactions?: ReadonlyArray<ReactionName | Reaction>;
  /** How many people reacted, shown after the word. It rolls when it changes. */
  count?: number;
  /** How to print the count. Takes the options of `Intl.NumberFormat`. */
  countFormat?: Intl.NumberFormatOptions;
  /** Show the word beside the icon. */
  showLabel?: boolean;
  variant?: keyof typeof variants;
  size?: Size;
  /** Where the tray opens. */
  side?: "top" | "bottom";
  align?: "start" | "center" | "end";
  /** Accessible name of the tray, and of the button that opens it from the keyboard. */
  trayLabel?: string;
  disabled?: boolean;
  motion?: MotionProp;
  className?: string;
  ref?: React.Ref<HTMLElement>;
}

/** How long to hover or hold before the tray opens, in ms, and how long it waits for the pointer to come back. */
const HOVER = 250;
const HOLD = 350;
const LINGER = 250;
/** One word into the next, in ms. Quicker than Morphing by itself, to keep up with the icon. */
const MELT = 750;

export function ReactionButton({
  value: valueProp,
  defaultValue = null,
  onValueChange,
  reactions: given = all,
  count,
  countFormat,
  showLabel = true,
  variant = "tonal",
  size = "sm",
  side = "top",
  align = "start",
  trayLabel = "Choose a reaction",
  disabled = false,
  motion,
  className,
  ref,
}: ReactionButtonProps) {
  const [own, setOwn] = React.useState(defaultValue);
  const value = valueProp === undefined ? own : valueProp;
  const choices = given.map(find);
  const chosen = choices.find(({ name }) => name === value);
  const shown = chosen ?? choices[0]!;

  const [open, setOpen] = React.useState(false);
  /** The one the pointer, the finger or the keyboard is on. */
  const [active, setActive] = React.useState<string | null>(null);
  const button = React.useRef<HTMLElement>(null);
  const tray = React.useRef<HTMLDivElement>(null);
  /** Opened from the keyboard, so focus goes in and comes back. */
  const typed = React.useRef(false);
  /** Just pressed: no tray until the pointer has been away. */
  const quiet = React.useRef(false);
  const hold = React.useRef({ timer: 0, held: false });

  const change = (next: string | null) => {
    if (next === (value ?? null)) return;
    setOwn(next);
    onValueChange?.(next);
  };
  const choose = (name: string) => {
    change(name === value ? null : name);
    setOpen(false);
  };
  const show = (byKeyboard: boolean) => {
    if (disabled) return;
    typed.current = byKeyboard;
    setActive(null);
    setOpen(true);
  };

  // While a finger is choosing, the page must not scroll. React's own listeners can't stop that.
  React.useEffect(() => {
    const element = button.current;
    const { current: state } = hold;
    const stay = (event: TouchEvent) => state.held && event.cancelable && event.preventDefault();
    element?.addEventListener("touchmove", stay, { passive: false });
    return () => {
      element?.removeEventListener("touchmove", stay);
      clearTimeout(state.timer);
    };
  }, []);

  /** The reaction nearest to the finger, which covers what's under it. Null when it's far from the tray. */
  const under = (event: React.PointerEvent) => {
    const box = tray.current?.getBoundingClientRect();
    if (!box || event.clientY < box.top - 48 || event.clientY > box.bottom + 72 || event.clientX < box.left - 24 || event.clientX > box.right + 24) return null;
    const middles = [...tray.current!.querySelectorAll<HTMLElement>("[data-name]")].map((item) => {
      const { left, width } = item.getBoundingClientRect();
      return { name: item.dataset.name!, away: Math.abs(event.clientX - left - width / 2) };
    });
    return middles.sort((a, b) => a.away - b.away)[0]?.name ?? null;
  };
  const release = () => {
    clearTimeout(hold.current.timer);
    const { held } = hold.current;
    if (held) {
      // The click that follows belongs to the hold.
      quiet.current = true;
      if (active) choose(active);
    }
    setActive(null);
  };

  /** Is there anything beside the icon? */
  const wordy = showLabel || count !== undefined;
  return (
    <Popover.Root
      open={open}
      onOpenChange={(next, details) => {
        // A press reacts. Only hovering opens.
        if (details.reason === "trigger-press" || (next && quiet.current)) return details.cancel();
        if (next) typed.current = false;
        setActive(null);
        setOpen(next);
      }}
    >
      <span data-slot="reaction-button" data-reaction={chosen?.name} data-motion={motion} className={cn("relative inline-flex max-w-full", className)}>
        <Popover.Trigger
          ref={useComposedRef(button, ref)}
          openOnHover
          delay={HOVER}
          closeDelay={LINGER}
          disabled={disabled}
          // It's a toggle that happens to have a tray. The button after it is the one that opens it.
          aria-haspopup={undefined}
          aria-expanded={undefined}
          aria-controls={undefined}
          aria-pressed={!!chosen}
          render={
            <Button
              variant="standard"
              size={size}
              motion={motion}
              shape={chosen ? "square" : "round"}
              icon={<ReactionIcon reaction={shown} outlined={!chosen} motion={motion} />}
              style={colorsOf(shown) as React.CSSProperties}
              className={cn(
                "min-w-0 touch-manipulation [-webkit-touch-callout:none]",
                !wordy && "aspect-square px-0",
                wordy && size !== "lg" && "ps-3",
                "transition-[border-radius,background-color,border-color,color]",
                variants[variant],
                iconSizes[size],
              )}
            />
          }
          data-chosen={chosen ? "" : undefined}
          onClick={() => {
            if (hold.current.held) return void (hold.current.held = false);
            quiet.current = true;
            change(chosen ? null : shown.name);
            setOpen(false);
          }}
          onKeyDown={(event) => {
            if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
            event.preventDefault();
            show(true);
          }}
          onPointerDown={(event) => {
            hold.current.held = false;
            if (event.pointerType === "mouse") return;
            clearTimeout(hold.current.timer);
            hold.current.timer = window.setTimeout(() => {
              hold.current.held = true;
              show(false);
            }, HOLD);
          }}
          onPointerMove={(event) => hold.current.held && setActive(under(event))}
          onPointerUp={release}
          onPointerCancel={() => {
            clearTimeout(hold.current.timer);
            setActive(null);
          }}
          onPointerLeave={(event) => event.pointerType === "mouse" && (quiet.current = false)}
          onContextMenu={(event) => hold.current.held && event.preventDefault()}
        >
          {/* Without the word on screen, it's still the button's name. */}
          {!showLabel && <span className="sr-only">{shown.label} </span>}
          {wordy && (
            <span className="flex min-w-0 items-center gap-1.5">
              {showLabel && <Morphing word={shown.label} duration={MELT} motion={motion} />}
              {count !== undefined && <RollingNumber value={count} format={countFormat} motion={motion} className={cn(showLabel && "opacity-75")} />}
            </span>
          )}
        </Popover.Trigger>
        {/* Hovering and holding need a pointer. This is for everyone else: it shows once it has focus. */}
        <button
          type="button"
          data-slot="reaction-button-more"
          aria-label={trayLabel}
          aria-haspopup="dialog"
          aria-expanded={open}
          disabled={disabled}
          onClick={() => show(true)}
          className="focus-ring absolute -end-2 -top-2 grid size-6 cursor-pointer place-items-center rounded-shape-full bg-inverse-surface text-inverse-on-surface not-focus-visible:sr-only"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="size-4">
            <path d={side === "top" ? "m7 14 5-5 5 5" : "m7 10 5 5 5-5"} />
          </svg>
        </button>
      </span>
      <Popover.Portal>
        <Popover.Positioner anchor={button} side={side} align={align} sideOffset={8} collisionPadding={8} className="z-50 outline-none">
          <Popover.Popup
            ref={tray}
            aria-label={trayLabel}
            initialFocus={() => typed.current && (tray.current?.querySelector<HTMLElement>("[aria-pressed=true]") ?? tray.current?.querySelector<HTMLElement>("[data-name]") ?? true)}
            finalFocus={() => typed.current && button.current}
            data-slot="reaction-tray"
            data-motion={motion}
            data-active={active === null ? undefined : ""}
            className="group/tray relative isolate p-1 outline-none select-none"
          >
            {/* It gives way a little while one of them stands out. */}
            <span
              aria-hidden="true"
              className={cn(
                "absolute inset-0 -z-10 rounded-pill bg-surface-container-high shadow-elevation-3 [--ex-control-height:3.5rem]",
                "origin-(--transform-origin) transition-[inset,scale,opacity] spring-spatial-fast",
                "group-data-active/tray:-inset-x-1 group-data-active/tray:inset-y-1",
                "group-data-starting-style/tray:scale-50 group-data-starting-style/tray:opacity-0 group-data-ending-style/tray:scale-75 group-data-ending-style/tray:opacity-0",
              )}
            />
            <ToggleGroup
              aria-label={trayLabel}
              value={chosen ? [chosen.name] : []}
              onPointerLeave={() => setActive(null)}
              className="flex"
            >
              {choices.map((choice, i) => (
                <TrayItem
                  key={choice.name}
                  reaction={choice}
                  index={i}
                  /** How far it is from the one that stands out, and on which side. */
                  away={active === null ? null : i - choices.findIndex(({ name }) => name === active)}
                  motion={motion}
                  onActive={() => setActive(choice.name)}
                  onChoose={() => choose(choice.name)}
                />
              ))}
            </ToggleGroup>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

interface TrayItemProps {
  reaction: Reaction;
  index: number;
  away: number | null;
  motion?: MotionProp;
  onActive: () => void;
  onChoose: () => void;
}

function TrayItem({ reaction, index, away, motion, onActive, onChoose }: TrayItemProps) {
  const active = away === 0;
  // The ones beside it step aside.
  const aside = away ? Math.sign(away) * Math.max(0, 8 - Math.abs(away) * 2) : 0;
  return (
    <Toggle
      value={reaction.name}
      aria-label={reaction.label}
      data-slot="reaction-tray-item"
      data-name={reaction.name}
      data-active={active ? "" : undefined}
      onClick={onChoose}
      onPointerEnter={(event) => event.pointerType === "mouse" && onActive()}
      onFocus={(event) => event.currentTarget.matches(":focus-visible") && onActive()}
      style={{ "--ex-stagger": index, "--ex-aside": `${aside}px` } as React.CSSProperties}
      className={cn(
        "group/item focus-ring relative grid size-12 cursor-pointer place-items-center rounded-shape-full",
        "translate-x-(--ex-aside) transition-[translate] spring-spatial-fast rtl:-translate-x-(--ex-aside)",
        "data-active:z-10 data-pressed:before:absolute data-pressed:before:inset-0.5 data-pressed:before:rounded-shape-full data-pressed:before:bg-secondary-container",
      )}
    >
      {/* They hop in one after another. */}
      <span
        className={cn(
          "relative transition-[scale,translate,opacity] [transition-delay:calc(var(--ex-stagger)*30ms)] spring-spatial-fast",
          "group-data-starting-style/tray:translate-y-6 group-data-starting-style/tray:scale-0 group-data-starting-style/tray:opacity-0",
          "group-data-ending-style/tray:scale-50 group-data-ending-style/tray:opacity-0 group-data-ending-style/tray:delay-0",
        )}
      >
        <span className="block origin-bottom transition-[scale,translate] spring-spatial-fast group-data-active/item:-translate-y-2 group-data-active/item:scale-150 group-active/item:scale-125">
          <ReactionIcon reaction={reaction} energy={active ? 1 : away === null ? 0.4 : 0.15} motion={motion} className="size-9" />
        </span>
      </span>
      <span
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute bottom-full mb-6 rounded-shape-full bg-inverse-surface px-2 py-0.5 text-label-medium whitespace-nowrap text-inverse-on-surface",
          "origin-bottom scale-75 opacity-0 transition-[scale,opacity] spring-spatial-fast group-data-active/item:scale-100 group-data-active/item:opacity-100 group-data-ending-style/tray:opacity-0!",
        )}
      >
        {reaction.label}
      </span>
    </Toggle>
  );
}
