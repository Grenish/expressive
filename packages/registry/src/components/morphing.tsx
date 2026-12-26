"use client";

import * as React from "react";
import { type MaterialShapeName, shapePaths } from "@/registry/tokens/material-shapes";
import { type MotionScheme, durations, getSpring } from "@/registry/tokens/motion";
import { type Draw, type Melt, meltIcon, meltWords } from "@/registry/lib/morph-canvas";
import { resolveScheme } from "@/registry/lib/use-fluid";
import type { MotionProp } from "@/registry/lib/use-motion";
import { useReducedMotion } from "@/registry/lib/use-reduced-motion";
import { cn } from "@/registry/lib/utils";
import { clamp, mix } from "@/registry/lib/word-morph";

type Side = "icon" | "word";
type Mark =
  | { icon: React.ComponentType | React.ReactElement; shape?: never }
  | { shape: MaterialShapeName; icon?: never }
  | { icon?: never; shape?: never };

export type MorphingProps = Omit<React.ComponentPropsWithoutRef<"span">, "children"> & Mark & {
  /** The word. Change it and the old one melts into the new one. A list takes turns by itself. */
  word: string | readonly string[];
  /** Set the destination yourself. Without it the icon and the word alternate. */
  show?: Side;
  /** First side of an automatic loop. */
  start?: Side;
  /** Time in ms to travel from one side to the other, or from one word to the next. */
  duration?: number;
  /** Time in ms to hold each stop of a loop. */
  hold?: number;
  paused?: boolean;
  /** Seek directly from 0 (icon) to 1 (word), overriding playback. In a list every next word is one more. */
  progress?: number;
  onProgressChange?: (progress: number) => void;
  motion?: MotionProp;
};

/** Something to rest on, and its number on the way. The icon has no word. */
interface Stop {
  word: string | null;
  at: number;
}

const isWord = (stop: Stop): stop is { word: string; at: number } => stop.word !== null;

/** How springily letters land: as much as the rest of the scheme. */
const springiness = (scheme: MotionScheme, element: HTMLElement) =>
  clamp((1 - getSpring(scheme, "spatial", "fast", element).dampingRatio) / 0.4);

/** What decides how letters are drawn, apart from their color. */
const typeOf = (label: HTMLElement) => {
  const css = getComputedStyle(label);
  return [css.font, css.letterSpacing, css.textTransform, css.direction].join("|");
};

/** Melt an SVG or Material shape into live type and back, or one word into another. */
export function Morphing({
  icon, shape, word, show, start = "icon", duration = durations["extra-long"] + durations.long,
  hold = durations["extra-long"] * 2, paused = false, progress, onProgressChange, motion, className, ...props
}: MorphingProps) {
  const root = React.useRef<HTMLSpanElement>(null);
  const mark = React.useRef<HTMLSpanElement>(null);
  const text = React.useRef<HTMLSpanElement>(null);
  const canvas = React.useRef<HTMLCanvasElement>(null);
  const reduced = useReducedMotion();

  // Go by the words themselves: a parent can pass word={["Design", "Build"]}, which is a new array each time.
  const list = typeof word !== "string";
  const spelled = list ? word.filter((entry) => entry.trim()).join("\n") : word;
  const words = React.useMemo(() => (list ? spelled.split("\n") : [spelled]), [list, spelled]);
  const marked = !!icon || !!shape;
  /** The number of the first word: the icon goes before it. */
  const first = marked ? 1 : 0;
  const end = first + words.length - 1;
  const [turn, setTurn] = React.useState(0);
  const seek = progress === undefined ? null : Math.max(0, Math.min(end, progress || 0));
  const index = seek === null ? turn % words.length : Math.max(0, Math.round(seek) - first);
  const current = words[index]!;

  const stopAt = (at: number): Stop => ({ word: at < first ? null : words[at - first]!, at });
  const initial = React.useRef(stopAt(marked && (seek === null ? (show ?? start) === "icon" : seek < 0.5) ? 0 : first + index)).current;
  const clock = React.useRef({
    // On the way from one stop to another, `t` of it done. Without a melt it rests on `from`.
    from: initial, to: initial, t: 0, melt: null as Melt | null,
    /** What the melt was made from, to tell when it's out of date. */
    source: null as unknown,
    /** Where it's going. After a seek that's away from the nearest side. */
    side: (isWord(initial) === (seek === null) ? "word" : "icon") as Side,
    wait: hold,
  });
  /** The frames between the icon and a word. They're made ahead of time, and null when that can't be done. */
  const [ready, setReady] = React.useState<{ word: string; draw: Draw | null }>();
  const [style, setStyle] = React.useState("");
  const measure = React.useRef<() => void>(undefined);
  const notify = React.useRef(onProgressChange);
  React.useLayoutEffect(() => { notify.current = onProgressChange; });

  React.useLayoutEffect(() => {
    const element = root.current!, source = mark.current, label = text.current!;
    const scheme = resolveScheme(element, motion);
    if (reduced || scheme === "none" || !current.trim()) {
      setReady({ word: current, draw: null });
      return;
    }
    const bounce = springiness(scheme, element);
    // Watch DOM changes instead of the JSX object's identity. Scrubbing in a
    // parent that passes icon={<Heart />} mustn't re-sample the icon every frame.
    let version = 0, lastStyle = "";
    const textStyle = () => `${getComputedStyle(label).color}|${typeOf(label)}`;
    const refresh = async () => {
      const id = ++version, { from, to, melt } = clock.current;
      lastStyle = textStyle();
      // While words melt the box is on the move, so the icon has to wait. But a frame that's held needs the new look.
      if (melt && isWord(from) && isWord(to)) setStyle(lastStyle);
      else if (source) {
        const svg = source.querySelector("svg");
        const draw = svg ? await meltIcon(element, canvas.current!, svg, label, bounce).catch(() => null) : null;
        if (id === version) setReady({ word: current, draw });
      }
    };
    measure.current = refresh;
    const resize = typeof ResizeObserver !== "undefined" ? new ResizeObserver(refresh) : null;
    if (source) resize?.observe(element);
    resize?.observe(label);
    const changes = new MutationObserver((records) => {
      // Ignore unrelated parent animations and our wrapper's opacity.
      const changed = records.some((r) => r.type === "childList" || (r.target !== source && source?.contains(r.target)));
      if (changed || textStyle() !== lastStyle) void refresh();
    });
    if (source) changes.observe(source, { subtree: true, childList: true, attributes: true });
    // The theme can change while playback is paused on a colored frame.
    for (let node: HTMLElement | null = element; node; node = node.parentElement) {
      changes.observe(node, { attributes: true, attributeFilter: ["class", "style", "dir", "data-theme"] });
    }
    document.fonts?.addEventListener("loadingdone", refresh);
    if (!resize) void refresh();
    return () => {
      version++;
      resize?.disconnect();
      changes.disconnect();
      document.fonts?.removeEventListener("loadingdone", refresh);
    };
  }, [current, motion, reduced, className, marked]);

  React.useLayoutEffect(() => {
    const element = root.current!, label = text.current!, state = clock.current;
    const scheme = resolveScheme(element, motion);
    const still = reduced || scheme === "none" || !Number.isFinite(duration) || duration <= 0 || (marked && !current.trim());
    if (show) state.side = show;
    const goal = () => stopAt(marked && (state.side === "icon" || !current.trim()) ? 0 : first + index);

    const rest = (stop: Stop) => {
      state.melt?.release();
      Object.assign(state, { from: stop, to: stop, t: 0, melt: null });
    };
    /** What to paint between two stops: null when they can't melt, undefined when the icon isn't measured yet. */
    const melting = (from: Stop, to: Stop): Melt | null | undefined => {
      const between = isWord(from) && isWord(to);
      const measured = ready?.word === (from.word ?? to.word) ? ready!.draw : undefined;
      const source = between ? typeOf(label) : marked ? measured : null;
      if (source === undefined) return undefined;
      if (state.melt && state.source === source && state.from.word === from.word && state.to.word === to.word) return state.melt;
      state.melt?.release();
      state.source = source;
      if (!between) return measured ? { draw: (t) => measured(isWord(to) ? t : 1 - t), release() {} } : null;
      if (scheme === "none") return null;
      try {
        return meltWords(element, canvas.current!, label, from.word, to.word, springiness(scheme, element));
      } catch {
        // A browser that can't measure or paint them swaps them, as it does with an icon.
        return null;
      }
    };
    const paint = () => {
      const { from, to, melt } = state;
      // Until it has begun, the icon or the word itself can stay. Between two words the page has the new one by now.
      const moving = !!melt && (state.t > 0 || (isWord(from) && isWord(to)));
      if (moving) melt.draw(state.t);
      const side = moving ? "morphing" : isWord(from) ? "word" : "icon";
      if (element.dataset.state !== side) element.dataset.state = side;
      for (const [part, seen] of [[mark.current, "icon"], [label, "word"], [canvas.current, "morphing"]] as const) {
        const opacity = side === seen ? "1" : "0";
        if (part && part.style.opacity !== opacity) part.style.opacity = opacity;
      }
      if (marked || list) notify.current?.(mix(state.from.at, state.to.at, state.t));
    };

    if (seek !== null) {
      const at = Math.floor(seek);
      const melt = still || seek === at ? null : melting(stopAt(at), stopAt(at + 1));
      if (melt) Object.assign(state, { from: stopAt(at), to: stopAt(at + 1), melt });
      // Hold on to the last word's frames until the ones of a new word are there.
      if (melt || (melt === undefined && state.melt)) state.t = seek - at;
      else rest(still && marked && !current.trim() ? stopAt(0) : stopAt(Math.round(seek)));
      // Playback goes on from here, and the way it was going when that's between the icon and a word.
      if (seek === 0 || seek >= first) state.side = marked && seek === end ? "icon" : "word";
      setTurn(Math.max(0, state.to.at - first));
      state.wait = 0;
      paint();
      return;
    }

    if (state.melt) {
      const { from, to } = state, { word } = goal();
      const melt = still || (paused && isWord(from) && isWord(to) && word !== from.word && word !== to.word) ? null : melting(from, to);
      if (melt) state.melt = melt;
      else if (melt === null) rest(goal());
    }

    let frame = 0, timer = 0, since = 0, last = 0, visible = true;
    const halt = () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      if (timer) state.wait = Math.max(0, state.wait - (performance.now() - since));
      timer = last = 0;
    };
    const depart = () => {
      const to = goal();
      // The page already has the new word when that changes together with the side.
      const from = isWord(state.from) && !isWord(to) ? stopAt(first + index) : state.from;
      const between = isWord(from) && isWord(to);
      if (still || from.word === to.word || (paused && between)) return rest(to);
      const melt = paused ? undefined : melting(from, to);
      if (melt) Object.assign(state, { from, to, melt });
      else if (melt === null) rest(to);
    };
    const arrive = (stop: Stop) => {
      const between = isWord(state.from) && isWord(state.to);
      rest(stop);
      state.wait = hold;
      state.side = isWord(stop) ? "word" : "icon";
      if (between) measure.current?.();
      if (!isWord(stop)) setTurn(0);
    };
    const tick = (now: number) => {
      const delta = last ? Math.min(now - last, durations.short) : 0;
      last = now;
      const { word } = goal();
      const back = word === state.from.word;
      // When it should be somewhere else by now, it gets this over with first.
      const speed = back || word === state.to.word ? 1 : 4;
      state.t = clamp(state.t + ((back ? -delta : delta) * speed) / duration);
      if (state.t === (back ? 0 : 1)) {
        arrive(back ? state.from : state.to);
        run();
      } else {
        paint();
        frame = requestAnimationFrame(tick);
      }
    };
    /** What a loop does after a rest here, if anything. */
    const next = () => {
      const loops = marked && !show && !still && ready?.draw !== null;
      if (state.side === "word" && words.length > 1 && (!loops || index < words.length - 1)) return () => setTurn((index + 1) % words.length);
      return loops ? () => { state.side = state.side === "icon" ? "word" : "icon"; } : null;
    };
    const run = () => {
      halt();
      if (!state.melt) depart();
      paint();
      if (paused || !visible || document.hidden) return;
      const move = next();
      if (state.melt) frame = requestAnimationFrame(tick);
      else if (move && state.from.word === goal().word) {
        since = performance.now();
        timer = window.setTimeout(() => {
          timer = 0;
          state.wait = hold;
          move();
          run();
        }, Math.min(hold, state.wait));
      }
    };
    const observer = typeof IntersectionObserver !== "undefined" ? new IntersectionObserver(([entry]) => {
      visible = !!entry?.isIntersecting;
      run();
    }) : null;
    observer?.observe(element);
    document.addEventListener("visibilitychange", run);
    run();
    return () => {
      halt();
      observer?.disconnect();
      document.removeEventListener("visibilitychange", run);
    };
  }, [current, duration, end, first, hold, index, list, marked, motion, paused, ready, reduced, seek, show, style, words]);

  const name = words.join(", ");
  return (
    <span
      ref={root}
      data-slot="morphing"
      role={marked || props["aria-label"] ? "img" : undefined}
      aria-label={(marked && name) || undefined}
      aria-hidden={marked && !name.trim() && !props["aria-label"] ? true : undefined}
      className={cn("relative inline-grid", marked ? "place-items-center align-middle font-bold leading-none" : "place-content-center", className)}
      {...props}
    >
      {marked && (
        <span ref={mark} aria-hidden="true" className="grid size-[1em] place-items-center [grid-area:1/1] [&_svg]:size-full!" style={{ opacity: isWord(initial) ? 0 : 1 }}>
          {shape ? (
            <svg viewBox="0 0 100 100" fill="currentColor"><path d={shapePaths[shape]} /></svg>
          ) : React.isValidElement(icon) ? icon : icon && React.createElement(icon)}
        </span>
      )}
      {/* With an icon, the box fits the longest word all along. Otherwise it follows each word, and they're all read out at once. */}
      {words.length > 1 && (marked
        ? words.map((entry, i) => <span key={i} aria-hidden="true" className="invisible whitespace-pre [grid-area:1/1]">{entry}</span>)
        : <span className="sr-only">{name}</span>)}
      <span ref={text} aria-hidden={marked || words.length > 1 || undefined} className="whitespace-pre [grid-area:1/1]" style={{ opacity: isWord(initial) ? 1 : 0 }}>
        {current}<span className="inline-block w-0 align-baseline" />
      </span>
      <canvas ref={canvas} aria-hidden="true" className="pointer-events-none absolute top-0 left-0 size-0 max-w-none" style={{ opacity: 0 }} />
    </span>
  );
}
