"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/icons";
import { sectionArt, sectionOf } from "@/lib/docs-nav";
import { Shape } from "@/registry/components/shape";
import { useReducedMotion } from "@/registry/lib/use-reduced-motion";
import type { MaterialShapeName } from "@/registry/tokens/material-shapes";
import { cn } from "@/registry/lib/utils";

interface Item {
  id: string;
  text: string;
  level: 2 | 3;
}

interface NodeGeom {
  id: string;
  level: 2 | 3;
  x: number;
  y: number;
  top: number;
  height: number;
  distance: number;
}

interface RailGeom {
  width: number;
  height: number;
  path: string;
  totalLength: number;
  nodes: NodeGeom[];
}

/** Header offset (sticky header plus breathing room) at which a heading counts as "current". */
const OFFSET = 140;
/** Horizontal center of the H2 and H3 tracks inside the 28px rail gutter. */
const X_H2 = 9;
const X_H3 = 19;
const RAIL_WIDTH = 28;
/** Circular progress ring geometry (centered on X_H2 = 9px). */
const RING_SIZE = 18;
const RING_STROKE = 2.25;
const RING_RADIUS = (RING_SIZE - RING_STROKE) / 2;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

/** Radially symmetric silhouettes that stay crisp at 13–14px at any roll angle. */
const BASE_SHAPES: MaterialShapeName[] = [
  "sunny",
  "cookie-4",
  "flower",
  "soft-burst",
  "clover-4",
  "cookie-6",
  "burst",
  "cookie-9",
];

/** Section shapes with a clear "up" orientation stay upright rather than rolling sideways. */
const UPRIGHT_SHAPES = new Set<MaterialShapeName>(["arch", "bun", "ghostish", "arrow", "triangle", "heart"]);

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** Numeric arc-length of a vertical-tangent cubic S-bend from (x1, y1) to (x2, y2). */
function sBendLength(x1: number, y1: number, x2: number, y2: number): number {
  const midY = (y1 + y2) / 2;
  const steps = 16;
  let length = 0;
  let px = x1;
  let py = y1;
  for (let s = 1; s <= steps; s++) {
    const t = s / steps;
    const u = 1 - t;
    const x = u * u * u * x1 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x2;
    const y = u * u * u * y1 + 3 * u * u * t * midY + 3 * u * t * t * midY + t * t * t * y2;
    length += Math.hypot(x - px, y - py);
    px = x;
    py = y;
  }
  return length;
}

/**
 * Build a stepped organic contour path that follows H2/H3 depth changes with
 * vertical-tangent cubic S-bends, recording each heading's exact arc distance.
 */
function buildRail(list: HTMLUListElement, items: Item[]): RailGeom | null {
  if (!items.length) return null;
  const links = [...list.querySelectorAll<HTMLElement>("a[data-id]")];
  if (links.length !== items.length) return null;

  const nodes: NodeGeom[] = items.map((item, i) => {
    const el = links[i]!;
    const top = el.offsetTop;
    const height = el.offsetHeight;
    return {
      id: item.id,
      level: item.level,
      x: item.level === 3 ? X_H3 : X_H2,
      // Anchor on the first line's optical midpoint so wrapped headings stay balanced.
      y: top + Math.min(height / 2, 15),
      top,
      height,
      distance: 0,
    };
  });

  if (nodes.length === 1) {
    return {
      width: RAIL_WIDTH,
      height: list.scrollHeight,
      path: "",
      totalLength: 0,
      nodes,
    };
  }

  let d = `M ${nodes[0]!.x} ${nodes[0]!.y}`;
  let dist = 0;

  for (let i = 0; i < nodes.length - 1; i++) {
    const a = nodes[i]!;
    const b = nodes[i + 1]!;
    if (a.x === b.x) {
      d += ` L ${b.x} ${b.y}`;
      dist += Math.abs(b.y - a.y);
    } else {
      // Place the S-bend cleanly in the boundary between the two items.
      const span = Math.max(8, Math.min(14, (b.y - a.y) * 0.55));
      const boundary = a.top + a.height;
      const bendStart = clamp(boundary - span * 0.5, a.y + 2, b.y - span - 2);
      const bendEnd = clamp(bendStart + span, bendStart + 4, b.y - 1);
      const midY = (bendStart + bendEnd) / 2;

      if (bendStart > a.y) {
        d += ` L ${a.x} ${bendStart}`;
        dist += bendStart - a.y;
      }
      d += ` C ${a.x} ${midY} ${b.x} ${midY} ${b.x} ${bendEnd}`;
      dist += sBendLength(a.x, bendStart, b.x, bendEnd);
      if (b.y > bendEnd) {
        d += ` L ${b.x} ${b.y}`;
        dist += b.y - bendEnd;
      }
    }
    b.distance = dist;
  }

  return {
    width: RAIL_WIDTH,
    height: list.scrollHeight,
    path: d,
    totalLength: dist,
    nodes,
  };
}

/*
 * "On this page": built from the article's own H2/H3 headings (they already
 * carry slug ids). A stepped SVG contour traces section depth, fills live
 * with your reading position, and carries a morphing Material shape cursor
 * seeded from the page's section identity.
 */
export function OnThisPage({ top = "#" }: { top?: string }) {
  const pathname = usePathname();
  const reducedMotion = useReducedMotion();
  const [items, setItems] = React.useState<Item[]>([]);
  const [active, setActive] = React.useState<string | null>(null);
  const [hovered, setHovered] = React.useState<string | null>(null);
  const [percent, setPercent] = React.useState(0);
  const [scrolled, setScrolled] = React.useState(false);
  const [rail, setRail] = React.useState<RailGeom | null>(null);

  const listRef = React.useRef<HTMLUListElement>(null);
  const progressPathRef = React.useRef<SVGPathElement>(null);
  const ringCircleRef = React.useRef<SVGCircleElement>(null);
  const railRef = React.useRef<RailGeom | null>(null);
  const syncRef = React.useRef<(() => void) | null>(null);
  const lockedRef = React.useRef<{ id: string; until: number } | null>(null);

  // Track cumulative directional roll for the active shape cursor.
  const turnRef = React.useRef(0);
  const prevIndexRef = React.useRef(-1);
  const [turn, setTurn] = React.useState(0);

  // Seed the H2 morph sequence from the current docs section's own Material shape.
  const shapeSequence = React.useMemo<MaterialShapeName[]>(() => {
    const section = sectionOf(pathname);
    const seed = section ? sectionArt[section.title]?.current : undefined;
    if (!seed) return BASE_SHAPES;
    return [seed, ...BASE_SHAPES.filter((s) => s !== seed)];
  }, [pathname]);

  // Discover headings in the active article and wire up heading-synced scroll tracking.
  React.useEffect(() => {
    lockedRef.current = null;
    prevIndexRef.current = -1;
    turnRef.current = 0;
    setTurn(0);

    const article = document.querySelector<HTMLElement>("#content [data-pagefind-body]");
    const headings = article ? [...article.querySelectorAll<HTMLElement>("h2[id], h3[id]")] : [];
    const nextItems: Item[] = headings.map((heading) => ({
      id: heading.id,
      // H2s end with a hidden "#" anchor glyph.
      text: (heading.textContent ?? "").replace(/#\s*$/, "").trim(),
      level: heading.tagName === "H3" ? 3 : 2,
    }));
    setItems(nextItems);
    if (!headings.length || !article) {
      syncRef.current = null;
      setActive(null);
      setPercent(0);
      setScrolled(false);
      return;
    }

    let frame = 0;
    const sync = () => {
      const now = performance.now();
      const scrollY = window.scrollY;
      const viewportH = window.innerHeight;
      const scrollH = document.documentElement.scrollHeight;
      const canScroll = scrollH > viewportH + 4;
      const docMaxScroll = Math.max(1, scrollH - viewportH);
      const atBottom = canScroll && scrollY > 0 && viewportH + scrollY >= scrollH - 4;

      // Article-relative reading progress (works both on /docs and below the 100vh stage on /shaders).
      const articleRect = article.getBoundingClientRect();
      const articleTop = articleRect.top + scrollY;
      const articleBottom = articleTop + article.offsetHeight;
      const startY = Math.max(0, articleTop - OFFSET);
      const endY = Math.min(docMaxScroll, Math.max(startY + 1, articleBottom - viewportH + 48));
      const articleProgress = !canScroll
        ? 0
        : atBottom
          ? 1
          : clamp((scrollY - startY) / Math.max(1, endY - startY), 0, 1);

      // Update header ring stroke directly on the SVG ref for jank-free scrolling.
      const ring = ringCircleRef.current;
      if (ring) {
        ring.style.strokeDashoffset = `${RING_CIRCUMFERENCE * (1 - articleProgress)}`;
        ring.style.opacity = articleProgress > 0.005 ? "1" : "0";
      }

      const rounded = Math.round(articleProgress * 100);
      setPercent((prev) => (prev === rounded ? prev : rounded));
      setScrolled((prev) => {
        const next = canScroll && (scrollY - startY > 180 || articleProgress > 0.1);
        return prev === next ? prev : next;
      });

      // Compute scroll-spy heading index and intra-section progress.
      const tops = headings.map((h) => h.getBoundingClientRect().top);
      let scrollIdx = 0;
      for (let i = 0; i < tops.length; i++) {
        if (tops[i]! <= OFFSET) scrollIdx = i;
        else break;
      }
      if (atBottom) scrollIdx = headings.length - 1;

      const lock = lockedRef.current;
      let chosenId = headings[scrollIdx]!.id;
      if (lock && now < lock.until) {
        if (headings.some((h) => h.id === lock.id)) chosenId = lock.id;
      } else if (lock && now >= lock.until) {
        lockedRef.current = null;
      }
      setActive((prev) => (prev === chosenId ? prev : chosenId));

      // Piece-wise heading-synced fill along the stepped SVG contour path.
      const geom = railRef.current;
      const progressPath = progressPathRef.current;
      if (geom && progressPath && geom.totalLength > 0 && geom.nodes.length === headings.length) {
        let drawn = geom.nodes[scrollIdx]!.distance;
        if (atBottom) {
          drawn = geom.totalLength;
        } else if (scrollIdx < headings.length - 1) {
          const curTop = tops[scrollIdx]!;
          const nextTop = tops[scrollIdx + 1]!;
          const span = Math.max(1, nextTop - curTop);
          const localT = clamp((OFFSET - curTop) / span, 0, 1);
          const d0 = geom.nodes[scrollIdx]!.distance;
          const d1 = geom.nodes[scrollIdx + 1]!.distance;
          drawn = d0 + localT * (d1 - d0);
        }
        progressPath.style.strokeDashoffset = `${Math.max(0, geom.totalLength - drawn)}`;
      }
    };

    syncRef.current = sync;

    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(sync);
    };

    const unlockOnUserScroll = () => {
      lockedRef.current = null;
    };

    sync();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    window.addEventListener("wheel", unlockOnUserScroll, { passive: true });
    window.addEventListener("touchstart", unlockOnUserScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      syncRef.current = null;
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("wheel", unlockOnUserScroll);
      window.removeEventListener("touchstart", unlockOnUserScroll);
    };
  }, [pathname]);

  // Measure link geometry whenever items, viewport, or theme fonts change.
  React.useLayoutEffect(() => {
    const list = listRef.current;
    if (!list || !items.length) {
      railRef.current = null;
      setRail(null);
      return;
    }
    const measure = () => {
      const next = buildRail(list, items);
      railRef.current = next;
      setRail(next);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(list);
    return () => observer.disconnect();
  }, [items]);

  // Re-apply continuous SVG progress stroke right after rail geometry mounts or resizes.
  React.useLayoutEffect(() => {
    if (rail) syncRef.current?.();
  }, [rail]);

  const activeIndex = React.useMemo(
    () => (active ? items.findIndex((item) => item.id === active) : -1),
    [active, items],
  );

  // When inside an H3, keep its parent H2 subtly highlighted for instant section context.
  const activeParentIndex = React.useMemo(() => {
    if (activeIndex < 0 || items[activeIndex]?.level !== 3) return -1;
    for (let i = activeIndex - 1; i >= 0; i--) {
      if (items[i]!.level === 2) return i;
    }
    return -1;
  }, [activeIndex, items]);

  // Roll the morphing Material shape cursor in the direction of scroll travel.
  React.useEffect(() => {
    if (activeIndex < 0) return;
    const prev = prevIndexRef.current;
    prevIndexRef.current = activeIndex;
    if (prev < 0 || prev === activeIndex || reducedMotion) return;
    turnRef.current += activeIndex > prev ? 45 : -45;
    setTurn(turnRef.current);
  }, [activeIndex, reducedMotion]);

  // Keep the active ToC link visible inside long scrollable rails (e.g. /docs/why).
  React.useEffect(() => {
    if (!active || !listRef.current) return;
    const link = listRef.current.querySelector<HTMLElement>(`a[data-id="${CSS.escape(active)}"]`);
    let scroller = link?.parentElement ?? null;
    while (scroller && !/(auto|scroll)/.test(getComputedStyle(scroller).overflowY)) {
      scroller = scroller.parentElement;
    }
    if (!link || !scroller || scroller.scrollHeight <= scroller.clientHeight) return;
    const linkRect = link.getBoundingClientRect();
    const scrollerRect = scroller.getBoundingClientRect();
    const pad = 48;
    if (linkRect.top < scrollerRect.top + pad) {
      scroller.scrollTop -= scrollerRect.top + pad - linkRect.top;
    } else if (linkRect.bottom > scrollerRect.bottom - pad) {
      scroller.scrollTop += linkRect.bottom - (scrollerRect.bottom - pad);
    }
  }, [active]);

  // Assign each H2 a sequential shape from the page's sequence; H3s morph to a compact puffy-diamond.
  const activeShape = React.useMemo<MaterialShapeName>(() => {
    if (activeIndex < 0) return shapeSequence[0]!;
    const current = items[activeIndex]!;
    if (current.level === 3) return "puffy-diamond";
    let h2Rank = 0;
    for (let i = 0; i < activeIndex; i++) {
      if (items[i]!.level === 2) h2Rank++;
    }
    return shapeSequence[h2Rank % shapeSequence.length]!;
  }, [activeIndex, items, shapeSequence]);

  const activeNode = activeIndex >= 0 && rail ? rail.nodes[activeIndex] : null;
  const displayNode = activeNode ?? rail?.nodes[0] ?? null;
  const isComplete = percent >= 99;
  const cursorAngle = UPRIGHT_SHAPES.has(activeShape) ? 0 : turn;

  if (!items.length) return null;

  return (
    <nav aria-label="On this page" className="flex flex-col gap-3 px-1 py-1">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <svg
            viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`}
            width={RING_SIZE}
            height={RING_SIZE}
            aria-hidden="true"
            className="shrink-0 -rotate-90"
          >
            <circle
              cx={RING_SIZE / 2}
              cy={RING_SIZE / 2}
              r={RING_RADIUS}
              fill="none"
              strokeWidth={RING_STROKE}
              className="stroke-on-surface/14"
            />
            <circle
              ref={ringCircleRef}
              cx={RING_SIZE / 2}
              cy={RING_SIZE / 2}
              r={RING_RADIUS}
              fill="none"
              strokeWidth={RING_STROKE}
              strokeLinecap="round"
              strokeDasharray={RING_CIRCUMFERENCE}
              strokeDashoffset={RING_CIRCUMFERENCE}
              opacity={0}
              className="stroke-primary transition-opacity duration-150"
            />
            <circle
              cx={RING_SIZE / 2}
              cy={RING_SIZE / 2}
              r={2.25}
              className={cn(
                "origin-center [transform-box:fill-box] fill-primary motion-safe:transition-[transform,opacity] motion-safe:spring-spatial-fast",
                isComplete ? "scale-100 opacity-100" : "scale-0 opacity-0",
              )}
            />
          </svg>
          <span className="font-display text-[15px] font-bold tracking-tight text-on-surface">
            On this page
          </span>
        </div>
        <span
          aria-hidden="true"
          className={cn(
            "font-mono text-[11px] font-medium tabular-nums tracking-[0.04em] transition-colors duration-150",
            isComplete ? "text-primary" : "text-on-surface/45",
          )}
        >
          {percent}%
        </span>
      </div>

      <div className="relative">
        <ul ref={listRef} className="relative flex flex-col">
          {items.map((item, i) => {
            const current = active === item.id;
            const parentActive = i === activeParentIndex;
            const passed = activeIndex > i;
            return (
              <li key={`${item.id}-${i}`}>
                <a
                  href={`#${item.id}`}
                  data-id={item.id}
                  aria-current={current ? "location" : undefined}
                  onPointerEnter={() => setHovered(item.id)}
                  onPointerLeave={() => setHovered((prev) => (prev === item.id ? null : prev))}
                  onFocus={() => setHovered(item.id)}
                  onBlur={() => setHovered((prev) => (prev === item.id ? null : prev))}
                  onClick={() => {
                    lockedRef.current = { id: item.id, until: performance.now() + 850 };
                    setActive(item.id);
                  }}
                  className={cn(
                    "focus-ring group relative isolate block rounded-xl py-1.5 pr-2 leading-snug",
                    "transition-colors duration-150 hover:text-on-surface",
                    "before:pointer-events-none before:absolute before:inset-y-0.5 before:right-0 before:-z-10 before:rounded-lg before:transition-colors before:duration-150 hover:before:bg-on-surface/[0.045]",
                    item.level === 3 ? "pl-9 text-[13px] before:left-7" : "pl-7 text-[13.5px] before:left-5",
                    current
                      ? "font-semibold text-primary"
                      : parentActive
                        ? "font-medium text-on-surface/90"
                        : passed
                          ? "text-on-surface/62"
                          : "text-on-surface/72",
                  )}
                >
                  <span
                    className={cn(
                      "block motion-safe:transition-transform motion-safe:spring-spatial-fast",
                      current && "translate-x-0.5",
                    )}
                  >
                    {item.text}
                  </span>
                </a>
              </li>
            );
          })}
        </ul>

        {rail && (
          <svg
            aria-hidden="true"
            width={rail.width}
            height={rail.height}
            viewBox={`0 0 ${rail.width} ${rail.height}`}
            className="pointer-events-none absolute left-0 top-0 overflow-visible"
          >
            {rail.path && (
              <>
                <path
                  d={rail.path}
                  fill="none"
                  strokeWidth={1.5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="stroke-on-surface/14"
                />
                <path
                  ref={progressPathRef}
                  d={rail.path}
                  fill="none"
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  pathLength={rail.totalLength}
                  strokeDasharray={rail.totalLength}
                  strokeDashoffset={rail.totalLength}
                  className="stroke-primary"
                />
              </>
            )}
            {rail.nodes.map((node, i) => {
              const isCurrent = i === activeIndex;
              const isPassed = activeIndex > i;
              const isHovered = hovered === node.id;
              const radius = node.level === 3 ? (isHovered ? 2.25 : 1.5) : isHovered ? 3 : 2.25;
              return (
                <circle
                  key={`${node.id}-${i}`}
                  cx={node.x}
                  cy={node.y}
                  r={radius}
                  strokeWidth={1.5}
                  className={cn(
                    "transition-[r,fill,stroke,opacity] duration-150",
                    isCurrent
                      ? "opacity-0"
                      : isHovered
                        ? "fill-on-surface stroke-on-surface"
                        : isPassed
                          ? "fill-primary stroke-primary"
                          : "fill-surface-container-lowest stroke-on-surface/28 dark:fill-surface",
                  )}
                />
              );
            })}
          </svg>
        )}

        {/* Morphing Material shape cursor riding the stepped contour on the spatial spring. */}
        <span
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute left-0 top-0 grid size-[18px] place-items-center rounded-full bg-surface-container-lowest dark:bg-surface",
            "motion-safe:transition-[transform,opacity] motion-safe:spring-spatial-fast",
            displayNode ? "opacity-100" : "opacity-0",
          )}
          style={{
            transform: displayNode
              ? `translate3d(${displayNode.x - 9}px, ${displayNode.y - 9}px, 0) scale(${displayNode.level === 3 ? 0.78 : 1})`
              : "translate3d(0, 0, 0)",
          }}
        >
          <span
            className="grid place-items-center motion-safe:transition-transform motion-safe:spring-spatial-default"
            style={{ transform: `rotate(${cursorAngle}deg)` }}
          >
            <Shape name={activeShape} speed="fast" className="size-3.5 text-primary" />
          </span>
        </span>
      </div>

      <a
        href={top}
        aria-hidden={!scrolled}
        tabIndex={scrolled ? 0 : -1}
        className={cn(
          "focus-ring group mt-1 inline-flex items-center gap-2 self-start rounded-full bg-on-surface/5 px-3 py-1.5 text-label-medium text-on-surface/75 hover:bg-on-surface/9 hover:text-on-surface active:scale-[0.97]",
          "motion-safe:transition-[opacity,transform,background-color,color] motion-safe:spring-spatial-fast",
          scrolled ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-1.5 opacity-0",
        )}
      >
        <Icon
          name="arrow"
          className="size-3.5 -rotate-90 motion-safe:transition-transform motion-safe:spring-spatial-fast motion-safe:group-hover:-translate-y-0.5"
        />
        Back to top
      </a>
    </nav>
  );
}
