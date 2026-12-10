"use client";

import * as React from "react";
import { cn } from "@/registry/lib/utils";
import { useReducedMotion } from "@/registry/lib/use-reduced-motion";
import { type SpringState, springSettled, stepSpring } from "@/registry/lib/spring";
import { type MotionScheme, defaultMotion, getSpring } from "@/registry/tokens/motion";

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
 *   <Carousel aria-label="Featured trips">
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

interface Geometry {
  width: number;
  large: number;
  small: number;
  /** Keylines at the start of the row and at its end; the row shifts between them over the last stretch. */
  start: Keyline[];
  end: Keyline[];
  maxScroll: number;
  shiftFrom: number;
  /** Resting scroll positions. */
  snaps: number[];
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
  const snaps: number[] = [];
  for (let i = 0; i < count && i * (large + GAP) <= shiftFrom + 0.5; i++) snaps.push(i * (large + GAP));
  if (maxScroll - (snaps.at(-1) ?? 0) > 0.5) snaps.push(maxScroll);
  return { width, large, small, start, end, maxScroll, shiftFrom, snaps };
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

export interface CarouselProps extends Omit<React.ComponentProps<"section">, "aria-label"> {
  /** Names the carousel (required: it's a landmark-like region). */
  "aria-label": string;
  layout?: Layout;
  /** Item height. */
  height?: string;
  /** Show previous/next buttons. */
  controls?: boolean;
  /** Labels, for translation. */
  labels?: { previous?: string; next?: string; slide?: (index: number, count: number) => string };
}

export function Carousel({
  className,
  layout = "multi-browse",
  height = "16rem",
  controls = true,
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
  const [edges, setEdges] = React.useState({ start: true, end: false });
  const settle = React.useRef<(direction: 1 | -1) => void>(() => {});
  const count = React.Children.count(children);
  const keyed = layout !== "uncontained";
  const slideName = labels?.slide ?? ((index: number, total: number) => `${index + 1} of ${total}`);

  React.useEffect(() => {
    const root = viewport.current;
    if (!root) return;
    const rtl = getComputedStyle(root).direction === "rtl" ? -1 : 1;
    let geo: Geometry | null = null;
    let snaps: number[] = [0];
    let maxScroll = 0;
    let items: { item: HTMLElement; label: HTMLElement | null; transform: string; clip: string; fade: string }[] = [];
    let radius = 28;
    let atStart = true;
    let atEnd = false;

    const scrollPos = () => Math.abs(root.scrollLeft);

    /* Layout: measured once, and again only when the row's width or the item count changes. */
    const measure = () => {
      radius = parseFloat(getComputedStyle(root).getPropertyValue("--ex-shape-corner-extra-large")) || 28;
      const found = Array.from(root.querySelectorAll<HTMLElement>('[data-slot="carousel-item"]'));
      items = found.map((item) => ({ item, label: item.querySelector<HTMLElement>('[data-slot="carousel-label"]'), transform: "", clip: "", fade: "" }));
      if (keyed) {
        // Not laid out yet (inside a hidden tab, say): the resize observer measures again once it is.
        if (root.clientWidth <= 0) {
          geo = null;
          return;
        }
        const next = arrange(layout, root.clientWidth, found.length);
        geo = next;
        snaps = next.snaps;
        maxScroll = next.maxScroll;
        setGeometry((prev) =>
          prev && prev.width === next.width && prev.large === next.large && prev.maxScroll === next.maxScroll ? prev : next,
        );
      } else {
        maxScroll = root.scrollWidth - root.clientWidth;
        const box = root.getBoundingClientRect();
        const scrolled = scrollPos();
        const starts = found.map((item) => {
          const rect = item.getBoundingClientRect();
          return Math.min(maxScroll, (rtl > 0 ? rect.left - box.left : box.right - rect.right) + scrolled);
        });
        snaps = [...new Set(starts.map((s) => Math.round(s)))].sort((a, b) => a - b);
      }
    };

    /* Per frame: one read (the scroll position), then arithmetic and style writes. */
    const update = () => {
      const s = scrollPos();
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
      // Re-render only when an end is reached or left, not on every frame.
      const start = s <= 1;
      const finish = s >= maxScroll - 1;
      if (start !== atStart || finish !== atEnd) {
        atStart = start;
        atEnd = finish;
        setEdges({ start, end: finish });
      }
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
      const scheme = (getComputedStyle(root).getPropertyValue("--ex-motion-scheme").trim() || defaultMotion.scheme) as MotionScheme | "none";
      const from = scrollPos();
      if (reduced.current || scheme === "none" || Math.abs(target - from) < 0.5) {
        root.scrollTo({ left: target * rtl, behavior: "instant" });
        return;
      }
      const spring = getSpring(scheme, "spatial", "default");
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
    const nearest = (position: number) => snaps.reduce((best, snap) => (Math.abs(snap - position) < Math.abs(best - position) ? snap : best), snaps[0] ?? 0);
    settle.current = (direction) => {
      const s = scrollPos();
      const target = direction > 0 ? snaps.find((snap) => snap > s + 1) : [...snaps].reverse().find((snap) => snap < s - 1);
      if (target !== undefined) glide(target);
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
        glide(nearest(scrollPos() + velocity * 0.2), velocity);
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
      if (index >= 0) glide(nearest(Math.min(geo.maxScroll, index * (geo.large + GAP))));
    };

    remeasure();
    setEdges({ start: atStart, end: atEnd });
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

  const arrow = (d: string) => (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" className="size-6 rtl:-scale-x-100">
      <path d={d} />
    </svg>
  );
  const button =
    "state-layer focus-ring inline-flex size-10 cursor-pointer items-center justify-center rounded-shape-full bg-secondary-container text-on-secondary-container disabled:cursor-default disabled:opacity-(--ex-disabled-content)";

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
            {geometry?.snaps.map((snap) => (
              <span key={snap} aria-hidden="true" className="absolute top-0 size-px snap-start" style={{ insetInlineStart: snap }} />
            ))}
          </div>
        ) : (
          slides
        )}
      </div>
      {controls && count > 1 && (
        <div className="flex justify-end gap-2">
          <button type="button" aria-label={labels?.previous ?? "Previous"} disabled={edges.start} onClick={() => settle.current(-1)} className={button}>
            {arrow("M14 18 8 12l6-6 1.4 1.4-4.6 4.6 4.6 4.6Z")}
          </button>
          <button type="button" aria-label={labels?.next ?? "Next"} disabled={edges.end} onClick={() => settle.current(1)} className={button}>
            {arrow("M12.6 12 8 7.4 9.4 6l6 6-6 6L8 16.6Z")}
          </button>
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
