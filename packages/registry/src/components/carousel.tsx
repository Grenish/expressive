"use client";

import * as React from "react";
import { cn } from "@/registry/lib/utils";
import { resolveScheme } from "@/registry/lib/use-fluid";
import { useReducedMotion } from "@/registry/lib/use-reduced-motion";
import { type SpringState, springSettled, stepSpring } from "@/registry/lib/spring";
import { getSpring } from "@/registry/tokens/motion";

/*
 * Carousel (M3): a row of visual items that scrolls sideways and snaps.
 *
 * `multi-browse` and `hero` follow M3's keyline model. The row is laid out as
 * large items, then a medium and a small one at the end (hero: one large and
 * a small). As you scroll, each item travels between those keylines and its
 * rounded mask grows or shrinks with it, so items swell into focus and shrink
 * away at the edges, never sliced into slivers. The content stays centered in
 * the mask, which gives M3's parallax. At the end of the row the arrangement
 * flips (small, medium, large) so the last item lands large.
 * `uncontained` lets same-size items run off the edge as they are.
 *
 * Native scrolling drives everything (touch, trackpad, wheel, arrow keys on the
 * focused row). Items sit in a sticky layer and are placed from the scroll
 * position each frame, positions and masks from the same number, so nothing
 * swims. A mouse can drag the row and fling it; releases and the buttons
 * settle on the nearest item with the motion scheme's spatial spring.
 *
 * The row rests at a few stops, each with one item in focus. The last few items
 * share the stop at the end, so there can be fewer stops than items. `value`,
 * the dots and the buttons all go by these stops.
 *
 *   <Carousel aria-label="Featured trips" indicators>
 *     <CarouselItem><img src="…" alt="Lisbon" /></CarouselItem>
 *   </Carousel>
 */

type Layout = "multi-browse" | "hero" | "uncontained";

/** Gap between items, px. */
const GAP = 8;

/** Uncontained items keep a fixed width and scroll natively. */
const uncontainedWidth = "w-[min(16rem,64cqw)]";

const ItemContext = React.createContext<{ index: number; count: number; layout: Layout; name: (index: number, count: number) => string } | null>(null);

/** A keyline: where an item's unmasked center (`u`) maps to on screen (`loc`), and its masked width there. */
interface Keyline {
  u: number;
  loc: number;
  size: number;
}

/** A resting scroll position, and the item in focus there. */
interface Stop {
  at: number;
  item: number;
}

/** Index of the stop that brings an item into focus: its own, or the end of the row. */
function stopOf(stops: Stop[], item: number): number {
  const own = stops.findIndex((stop) => stop.item >= item);
  return own < 0 ? stops.length - 1 : own;
}

interface Geometry {
  width: number;
  large: number;
  small: number;
  /** Keylines at the start of the row and at its end; the row shifts between them over the last stretch. */
  start: Keyline[];
  end: Keyline[];
  maxScroll: number;
  shiftFrom: number;
  stops: Stop[];
}

/** Keylines for one arrangement of masked sizes, with an off-screen anchor at each end. `ref` is the focal keyline whose `u` equals its `loc`. */
function keylines(sizes: number[], ref: number, large: number, small: number): Keyline[] {
  const lines: Keyline[] = [{ u: 0, loc: -GAP - small / 2, size: small }];
  let cursor = 0;
  for (const size of sizes) {
    lines.push({ u: 0, loc: cursor + size / 2, size });
    cursor += size + GAP;
  }
  lines.push({ u: 0, loc: cursor + small / 2, size: small });
  // Unmasked centers are one large item apart, so items move 1:1 through the focal (large) keylines.
  const anchor = lines[ref + 1]!.loc;
  lines.forEach((line, i) => (line.u = anchor + (i - ref - 1) * (large + GAP)));
  return lines;
}

/** M3 arrangement for a row `width` px wide: large items, then a medium (if it fits sensibly) and a small one. */
function arrange(layout: Exclude<Layout, "uncontained">, width: number, count: number): Geometry {
  const small = width >= 360 ? 56 : 40;
  let large: number;
  let medium = 0;
  let focal = 1;
  if (layout === "hero") {
    large = Math.max(small, width - small - GAP);
  } else {
    const target = Math.min(288, width * 0.72);
    focal = Math.max(1, Math.floor((width - small - GAP) / (target + GAP)));
    const room = width - focal * (target + GAP) - small;
    if (room - GAP >= small * 1.25) {
      large = target;
      medium = room - GAP;
      // A medium item reads as a step down only up to halfway between small and large; past that, the large items take the room.
      if (medium > (large + small) / 2) {
        large = (width - small * 1.5 - GAP - focal * GAP) / (focal + 0.5);
        medium = (large + small) / 2;
      }
    } else {
      large = (width - small - focal * GAP) / focal;
    }
    large = Math.max(small, large);
  }
  const sizes = [...Array<number>(focal).fill(large), ...(medium ? [medium] : []), small];
  const start = keylines(sizes, 0, large, small);
  const end = keylines([...sizes].reverse(), sizes.length - 1, large, small);

  const maxScroll = Math.max(0, count * (large + GAP) - GAP - width);
  // The end arrangement takes over once the last item leaves the small keyline: past that, nothing would fill the end.
  const smallKeyline = start.at(-2)!.u;
  const shiftFrom = Math.min(maxScroll, Math.max(0, (count - 1) * (large + GAP) + large / 2 - smallKeyline));
  const stops: Stop[] = [];
  for (let i = 0; i < count && i * (large + GAP) <= shiftFrom + 0.5; i++) stops.push({ at: i * (large + GAP), item: i });
  if (maxScroll - (stops.at(-1)?.at ?? 0) > 0.5) stops.push({ at: maxScroll, item: count - 1 });
  return { width, large, small, start, end, maxScroll, shiftFrom, stops };
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Where an item with unmasked center `u` sits on screen, and how wide its mask is. */
function place(lines: Keyline[], u: number): { loc: number; size: number } {
  const first = lines[0]!;
  const last = lines.at(-1)!;
  if (u <= first.u) return { loc: first.loc - (first.u - u), size: first.size };
  if (u >= last.u) return { loc: last.loc + (u - last.u), size: last.size };
  let i = 1;
  while (lines[i]!.u < u) i++;
  const a = lines[i - 1]!;
  const b = lines[i]!;
  const t = (u - a.u) / (b.u - a.u);
  return { loc: mix(a.loc, b.loc, t), size: mix(a.size, b.size, t) };
}

export interface CarouselProps extends Omit<React.ComponentProps<"section">, "aria-label" | "defaultValue"> {
  /** Names the carousel (required: it's a landmark-like region). */
  "aria-label": string;
  layout?: Layout;
  /** Item height. */
  height?: string;
  /** Index of the item in focus. The row can always be scrolled, so keep it up to date from `onValueChange`. */
  value?: number;
  /** Index of the item in focus at first. */
  defaultValue?: number;
  /** Called with the item's index when someone brings another one into focus: by scrolling, dragging, a button, a dot or Tab. */
  onValueChange?: (value: number) => void;
  /** Show previous/next buttons. */
  controls?: boolean;
  /** Show a dot for each place the row comes to rest: in the middle, or at the start, across from the buttons. `true` is `"center"`. */
  indicators?: boolean | "center" | "start";
  /** Labels, for translation. */
  labels?: { previous?: string; next?: string; slide?: (index: number, count: number) => string; indicators?: string };
}

export function Carousel({
  className,
  layout = "multi-browse",
  height = "16rem",
  value,
  defaultValue = 0,
  onValueChange,
  controls = true,
  indicators = false,
  labels,
  children,
  style,
  ...props
}: CarouselProps) {
  const viewport = React.useRef<HTMLDivElement>(null);
  const reducedMotion = useReducedMotion();
  const reduced = React.useRef(reducedMotion);
  reduced.current = reducedMotion;
  const [geometry, setGeometry] = React.useState<Geometry | null>(null);
  const [stops, setStops] = React.useState<Stop[]>([]);
  const [item, setItem] = React.useState(value ?? defaultValue);
  /** The item in focus, ahead of the render that shows it. */
  const focused = React.useRef(item);
  const change = React.useRef(onValueChange);
  change.current = onValueChange;
  const row = React.useRef<{ hold: () => void; follow: () => void; go: (index: number) => void }>(null);
  const count = React.Children.count(children);
  const keyed = layout !== "uncontained";
  const slideName = labels?.slide ?? ((index: number, total: number) => `${index + 1} of ${total}`);

  React.useEffect(() => {
    const root = viewport.current;
    if (!root) return;
    const rtl = getComputedStyle(root).direction === "rtl" ? -1 : 1;
    let geo: Geometry | null = null;
    let stops: Stop[] = [];
    /** Whether the row stands where it should since it was last laid out. Until then its scroll position says nothing about the item in focus. */
    let placed = false;
    /** The row's width when it was last measured. */
    let measured = 0;
    let maxScroll = 0;
    let items: { item: HTMLElement; label: HTMLElement | null; transform: string; clip: string; fade: string }[] = [];
    let radius = 28;

    const scrollPos = () => Math.abs(root.scrollLeft);

    /* Layout: measured once, and again only when the row's width or the item count changes. */
    const measure = () => {
      measured = root.clientWidth;
      radius = parseFloat(getComputedStyle(root).getPropertyValue("--ex-shape-corner-extra-large")) || 28;
      const found = Array.from(root.querySelectorAll<HTMLElement>('[data-slot="carousel-item"]'));
      items = found.map((item) => ({ item, label: item.querySelector<HTMLElement>('[data-slot="carousel-label"]'), transform: "", clip: "", fade: "" }));
      if (keyed) {
        // Not laid out yet (inside a hidden tab, say): the resize observer measures again once it is.
        if (root.clientWidth <= 0) {
          geo = null;
          placed = false;
          return;
        }
        const next = arrange(layout, root.clientWidth, found.length);
        if (geo?.width === next.width) return;
        geo = next;
        maxScroll = next.maxScroll;
        setGeometry(next);
        rest(next.stops);
      } else {
        maxScroll = root.scrollWidth - root.clientWidth;
        const box = root.getBoundingClientRect();
        const scrolled = scrollPos();
        const next: Stop[] = [];
        found.forEach((item, index) => {
          const rect = item.getBoundingClientRect();
          const at = Math.round(Math.min(maxScroll, (rtl > 0 ? rect.left - box.left : box.right - rect.right) + scrolled));
          const last = next.at(-1);
          if (last?.at === at) last.item = index;
          else next.push({ at, item: index });
        });
        if (next.length !== stops.length || next.some((stop, i) => stop.at !== stops[i]!.at)) rest(next);
      }
    };

    /** New stops. Once they're rendered, and the row is as long as it should be, `hold` puts it back on its item. */
    const rest = (next: Stop[]) => {
      stops = next;
      placed = false;
      setStops(next);
    };

    /* Per frame: read the scroll position, then arithmetic and style writes. */
    const update = () => {
      const s = scrollPos();
      // When the row's width changes, the browser scrolls it before it's measured again. Nobody did that, so it isn't reported.
      const steady = root.clientWidth === measured;
      if (geo) {
        const { width, large, small, start, end, shiftFrom } = geo;
        const uOf = (index: number) => index * (large + GAP) + large / 2 - s;
        /*
         * Past `shiftFrom`, blend from the start arrangement to the end one. The
         * blend is picked each frame so the last item's trailing edge stays on
         * the row's end: the start arrangement would leave a gap there, the end
         * one overshoots it. Gaps between items stay constant either way.
         */
        let p = 0;
        if (s > shiftFrom && items.length) {
          const u = uOf(items.length - 1);
          const a = place(start, u);
          const b = place(end, u);
          const from = a.loc + a.size / 2;
          const to = b.loc + b.size / 2;
          p = to - from > 0.5 ? Math.min(1, Math.max(0, (width - from) / (to - from))) : s >= geo.maxScroll - 0.5 ? 1 : 0;
        }
        items.forEach((slot, index) => {
          const u = uOf(index);
          const a = place(start, u);
          const b = p > 0 ? place(end, u) : a;
          const loc = mix(a.loc, b.loc, p);
          const size = mix(a.size, b.size, p);
          const inset = Math.max(0, (large - size) / 2);
          const transform = `translate3d(${((loc - large / 2) * rtl).toFixed(2)}px,0,0)`;
          const clip = `inset(0 ${inset.toFixed(2)}px round ${radius}px)`;
          // The label rides the mask's leading edge and fades as the item shrinks toward small.
          const t = (size - small) / Math.max(1, large - small);
          const fade = `${Math.min(1, Math.max(0, (t - 0.35) / 0.4)).toFixed(3)}|${(inset * rtl).toFixed(2)}`;
          if (transform !== slot.transform) slot.item.style.transform = slot.transform = transform;
          if (clip !== slot.clip) slot.item.style.clipPath = slot.clip = clip;
          if (slot.label && fade !== slot.fade) {
            slot.fade = fade;
            const [opacity, shift] = fade.split("|");
            slot.label.style.opacity = opacity!;
            slot.label.style.transform = `translate3d(${shift}px,0,0)`;
          }
        });
      }
      // While the row glides, the item it's heading for is in focus already.
      if (placed && !settling && steady) focus(nearest(s));
    };

    /** Index of the stop closest to a scroll position. */
    const nearest = (position: number) =>
      stops.reduce((best, stop, i) => (Math.abs(stop.at - position) < Math.abs(stops[best]!.at - position) ? i : best), 0);

    /** Re-renders only when the row gets to another stop, not on every frame. */
    const focus = (index: number) => {
      if (index === stopOf(stops, focused.current)) return;
      focused.current = stops[index]!.item;
      setItem(focused.current);
      change.current?.(focused.current);
    };

    let frame = 0;
    const schedule = () => {
      if (!frame)
        frame = requestAnimationFrame(() => {
          frame = 0;
          update();
        });
    };
    const remeasure = () => {
      measure();
      update();
    };

    /*
     * Spring settling: drag releases and the buttons glide to a resting
     * position on the scheme's spatial spring, carrying the fling's velocity.
     * Snapping is off while the spring runs (the target is a snap position, so
     * turning it back on doesn't move anything). Any new input takes over.
     */
    let settling = 0;
    const stop = () => {
      if (!settling) return;
      cancelAnimationFrame(settling);
      settling = 0;
      root.style.scrollSnapType = "";
    };
    const glide = (target: number, velocity = 0) => {
      stop();
      const scheme = resolveScheme(root);
      const from = scrollPos();
      if (reduced.current || scheme === "none" || Math.abs(target - from) < 0.5) {
        root.scrollTo({ left: target * rtl, behavior: "instant" });
        return;
      }
      const spring = getSpring(scheme, "spatial", "default", root);
      const state: SpringState = { value: from, velocity };
      const travel = target - from;
      root.style.scrollSnapType = "none";
      let last = performance.now();
      const tick = (now: number) => {
        stepSpring(state, target, spring, Math.min(0.064, (now - last) / 1000));
        last = now;
        const done = springSettled(state, target, travel);
        root.scrollLeft = (done ? target : Math.min(maxScroll, Math.max(0, state.value))) * rtl;
        update();
        if (done) {
          settling = 0;
          root.style.scrollSnapType = "";
        } else settling = requestAnimationFrame(tick);
      };
      settling = requestAnimationFrame(tick);
    };
    const go = (index: number, velocity?: number) => {
      const target = stops[index];
      if (!target) return;
      focus(index);
      glide(target.at, velocity);
    };
    const current = () => stops[stopOf(stops, focused.current)];
    row.current = {
      go,
      follow: () => {
        const target = current();
        if (placed && target) glide(target.at);
      },
      hold: () => {
        const target = current();
        if (!target) return;
        stop();
        if (Math.abs(target.at - scrollPos()) >= 1) root.scrollTo({ left: target.at * rtl, behavior: "instant" });
        placed = true;
        update();
      },
    };

    /*
     * Mouse drag: touch and trackpads scroll natively, but a mouse can only
     * use the buttons or Shift+wheel, so let it grab the row and fling it. A
     * drag never counts as a click on the item underneath.
     */
    let drag: { x: number; scroll: number; moved: boolean; samples: [number, number][] } | null = null;
    const down = (event: PointerEvent) => {
      stop();
      if (event.pointerType !== "mouse" || event.button !== 0) return;
      drag = { x: event.clientX, scroll: scrollPos(), moved: false, samples: [] };
    };
    const move = (event: PointerEvent) => {
      if (!drag) return;
      const dx = (event.clientX - drag.x) * rtl;
      if (!drag.moved && Math.abs(dx) < 4) return;
      if (!drag.moved) {
        drag.moved = true;
        root.setPointerCapture(event.pointerId);
        root.style.scrollSnapType = "none";
        root.style.cursor = "grabbing";
      }
      const position = Math.min(maxScroll, Math.max(0, drag.scroll - dx));
      root.scrollLeft = position * rtl;
      update();
      drag.samples.push([event.timeStamp, position]);
      if (drag.samples.length > 6) drag.samples.shift();
    };
    const up = (event: PointerEvent) => {
      if (!drag) return;
      if (drag.moved) {
        root.releasePointerCapture(event.pointerId);
        root.style.cursor = "";
        // Fling: velocity over the last few moves, projected forward, lands on the nearest resting position.
        const [first, last] = [drag.samples[0], drag.samples.at(-1)];
        const elapsed = first && last ? (last[0] - first[0]) / 1000 : 0;
        const velocity = first && last && elapsed > 0 && event.timeStamp - last[0] < 80 ? (last[1] - first[1]) / elapsed : 0;
        go(nearest(scrollPos() + velocity * 0.2), velocity);
        const suppress = (click: MouseEvent) => {
          click.preventDefault();
          click.stopPropagation();
        };
        root.addEventListener("click", suppress, { capture: true, once: true });
        setTimeout(() => root.removeEventListener("click", suppress, { capture: true }));
      }
      drag = null;
    };
    // Images are draggable by default, which would hijack the gesture.
    const noNativeDrag = (event: DragEvent) => event.preventDefault();
    // Keyboard focus moving into an item brings that item to rest in view.
    const focusIn = (event: FocusEvent) => {
      if (!geo) return;
      const item = (event.target as HTMLElement).closest<HTMLElement>('[data-slot="carousel-item"]');
      const index = items.findIndex((slot) => slot.item === item);
      if (index >= 0) go(stopOf(stops, index));
    };

    remeasure();
    root.addEventListener("scroll", schedule, { passive: true });
    root.addEventListener("wheel", stop, { passive: true });
    root.addEventListener("touchstart", stop, { passive: true });
    root.addEventListener("keydown", stop);
    root.addEventListener("pointerdown", down);
    root.addEventListener("pointermove", move);
    root.addEventListener("pointerup", up);
    root.addEventListener("pointercancel", up);
    root.addEventListener("dragstart", noNativeDrag);
    root.addEventListener("focusin", focusIn);
    const resize = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(() => requestAnimationFrame(remeasure));
    resize?.observe(root);
    if (!keyed) for (const slot of items) resize?.observe(slot.item);
    return () => {
      cancelAnimationFrame(frame);
      stop();
      root.removeEventListener("scroll", schedule);
      root.removeEventListener("wheel", stop);
      root.removeEventListener("touchstart", stop);
      root.removeEventListener("keydown", stop);
      root.removeEventListener("pointerdown", down);
      root.removeEventListener("pointermove", move);
      root.removeEventListener("pointerup", up);
      root.removeEventListener("pointercancel", up);
      root.removeEventListener("dragstart", noNativeDrag);
      root.removeEventListener("focusin", focusIn);
      resize?.disconnect();
    };
  }, [layout, count, keyed]);

  React.useLayoutEffect(() => row.current?.hold(), [stops]);

  React.useLayoutEffect(() => {
    // What the row just reported comes back as `value`; only a different one moves it.
    if (value === undefined || value === focused.current) return;
    focused.current = value;
    setItem(value);
    row.current?.follow();
  }, [value]);

  const arrow = (d: string) => (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" className="size-6 rtl:-scale-x-100">
      <path d={d} />
    </svg>
  );
  const button =
    "state-layer focus-ring inline-flex size-10 cursor-pointer items-center justify-center rounded-shape-full bg-secondary-container text-on-secondary-container disabled:cursor-default disabled:opacity-(--ex-disabled-content)";

  /** The stop the row is at, or heading for; -1 before it's laid out. */
  const active = stopOf(stops, item);
  const centered = indicators === true || indicators === "center";

  const slides = React.Children.map(children, (child, index) => (
    <ItemContext value={{ index, count, layout, name: slideName }}>{child}</ItemContext>
  ));

  return (
    <section
      data-slot="carousel"
      data-layout={layout}
      aria-roledescription="carousel"
      className={cn("flex w-full min-w-0 flex-col gap-3", className)}
      style={
        {
          "--ex-carousel-height": height,
          ...(geometry && { "--ex-carousel-large": `${geometry.large}px` }),
          ...style,
        } as React.CSSProperties
      }
      {...props}
    >
      <div
        ref={viewport}
        data-slot="carousel-viewport"
        tabIndex={0}
        className={cn(
          "focus-ring snap-x snap-mandatory overflow-x-auto overscroll-x-contain select-none [container-type:inline-size] pointer-fine:cursor-grab rtl:[--ex-carousel-dir:-1]",
          "[scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
          keyed ? "rounded-shape-extra-large" : "flex gap-2",
        )}
      >
        {keyed ? (
          // The track sets the scroll range; the sticky layer stays put while items are placed inside it.
          <div
            className="relative h-(--ex-carousel-height)"
            style={{ width: geometry ? geometry.maxScroll + geometry.width : `calc(${count} * (var(--ex-carousel-large, min(18rem, 72cqw)) + ${GAP}px) - ${GAP}px)` }}
          >
            <div className="sticky start-0 h-full w-[100cqw] overflow-clip">{slides}</div>
            {stops.map(({ at }) => (
              <span key={at} aria-hidden="true" className="absolute top-0 size-px snap-start" style={{ insetInlineStart: at }} />
            ))}
          </div>
        ) : (
          slides
        )}
      </div>
      {(controls || indicators) && count > 1 && (
        // Centered dots stay in the middle of the row: the space before them mirrors the buttons after.
        <div className={cn("flex min-h-6 items-center gap-3", centered && "justify-center", centered && controls && "before:flex-1")}>
          {indicators && stops.length > 1 && (
            <div role="group" aria-label={labels?.indicators ?? "Choose a slide"} data-slot="carousel-indicators" className="flex min-w-0">
              {stops.map((stop, index) => (
                <button
                  key={stop.item}
                  type="button"
                  aria-label={slideName(stop.item, count)}
                  aria-current={index === active ? "true" : undefined}
                  onClick={() => row.current?.go(index)}
                  // As many dots as there are, they share the room: narrower rather than on a second line.
                  className="group/dot focus-ring flex h-6 w-6 min-w-0 cursor-pointer items-center justify-center rounded-shape-full transition-[width] spring-spatial-fast aria-[current=true]:w-10"
                >
                  <span className="h-2 w-1/3 rounded-full bg-outline transition-[width,background-color] spring-spatial-fast group-hover/dot:bg-on-surface group-aria-[current=true]/dot:w-3/5 group-aria-[current=true]/dot:bg-primary" />
                </button>
              ))}
            </div>
          )}
          {controls && (
            <div className={cn("flex justify-end gap-2", centered ? "flex-1" : "ms-auto")}>
              <button type="button" aria-label={labels?.previous ?? "Previous"} disabled={active <= 0} onClick={() => row.current?.go(active - 1)} className={button}>
                {arrow("M14 18 8 12l6-6 1.4 1.4-4.6 4.6 4.6 4.6Z")}
              </button>
              <button type="button" aria-label={labels?.next ?? "Next"} disabled={active >= 0 && active === stops.length - 1} onClick={() => row.current?.go(active + 1)} className={button}>
                {arrow("M12.6 12 8 7.4 9.4 6l6 6-6 6L8 16.6Z")}
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

export interface CarouselItemProps extends React.ComponentProps<"div"> {
  /** Visible text over the bottom of the item, e.g. a title. */
  label?: React.ReactNode;
}

export function CarouselItem({ className, label, children, style, ...props }: CarouselItemProps) {
  const context = React.useContext(ItemContext);
  const layout = context?.layout ?? "multi-browse";
  const index = context?.index ?? 0;
  const keyed = layout !== "uncontained";
  const name = context?.name(index, context.count);
  return (
    <div
      data-slot="carousel-item"
      role="group"
      aria-roledescription="slide"
      aria-label={name}
      className={cn(
        "h-(--ex-carousel-height) overflow-hidden rounded-shape-extra-large bg-surface-container-highest",
        keyed
          ? // Placed by the carousel each frame; until then (server render), a plain row.
            "absolute start-0 top-0 w-[var(--ex-carousel-large,min(18rem,72cqw))] will-change-transform"
          : cn("relative shrink-0 snap-start", uncontainedWidth),
        className,
      )}
      style={
        keyed
          ? ({
              transform: `translateX(calc(${index} * (var(--ex-carousel-large, min(18rem, 72cqw)) + ${GAP}px) * var(--ex-carousel-dir, 1)))`,
              ...style,
            } as React.CSSProperties)
          : style
      }
      {...props}
    >
      {/* Media fills the item; the mask stays centered on it, so it shifts gently as the item shrinks (parallax). */}
      <div data-slot="carousel-media" className="size-full [&>img]:size-full [&>img]:object-cover [&>video]:size-full [&>video]:object-cover">
        {children}
      </div>
      {label && (
        <div
          data-slot="carousel-label"
          className="pointer-events-none absolute inset-x-0 bottom-0 truncate bg-linear-to-t from-inverse-surface/75 to-transparent p-4 pt-10 text-title-medium text-inverse-on-surface"
        >
          {label}
        </div>
      )}
    </div>
  );
}
