"use client";

import * as React from "react";
import { type MaterialShapeName, shapePaths } from "@/registry/tokens/material-shapes";
import type { MotionProp } from "@/registry/lib/use-motion";
import { cn } from "@/registry/lib/utils";

/*
 * Material 3 Expressive charts: zero-dependency responsive SVG visualizations
 * themed entirely from Expressive's dynamic HCT color roles, typography, shape
 * and spring tokens.
 *
 *   <Chart config={config} variant="outlined">
 *     <ChartHeader>
 *       <div>
 *         <ChartTitle>Revenue</ChartTitle>
 *         <ChartDescription>Last 6 months</ChartDescription>
 *       </div>
 *       <ChartLegend />
 *     </ChartHeader>
 *     <AreaChart data={data} index="month" />
 *   </Chart>
 *
 * Includes AreaChart, LineChart, BarChart (vertical & horizontal, grouped &
 * stacked), DonutChart (donut & pie), Sparkline, and an interactive ChartLegend.
 * Every chart supports pointer hover, keyboard scrubbing (Arrow keys, Home,
 * End, Escape), live screen-reader announcements and an sr-only data table.
 */

// ---------------------------------------------------------------------------
// Types & token palettes
// ---------------------------------------------------------------------------

export type ChartColorRole = "primary" | "tertiary" | "secondary" | "error" | "on-surface-variant";
export type ChartVariant = "plain" | "outlined" | "filled";
export type ChartCurve = "monotone" | "linear" | "step";

export interface ChartSeriesConfig {
  /** Display name used in legends, tooltips and screen-reader tables. */
  label: string;
  /** Expressive color role or any CSS color / custom property. */
  color?: ChartColorRole | (string & {});
  /** Material 3 Expressive shape for swatches and point markers. */
  shape?: MaterialShapeName;
  /** Render line strokes dashed (useful for targets or comparison baselines). */
  dashed?: boolean;
}

export type ChartConfig = Record<string, ChartSeriesConfig>;
export type ChartDatum = Record<string, string | number | null | undefined>;

export interface ChartTooltipSeriesItem {
  key: string;
  label: string;
  value: number;
  formattedValue: string;
  color: string;
  shape: MaterialShapeName;
  dashed?: boolean;
}

export interface ChartTooltipPayload {
  label: string;
  formattedLabel: string;
  index: number;
  datum: ChartDatum;
  items: ChartTooltipSeriesItem[];
  total?: number;
}

const ROLE_COLORS: Record<ChartColorRole, string> = {
  primary: "var(--ex-color-primary)",
  tertiary: "var(--ex-color-tertiary)",
  secondary: "var(--ex-color-secondary)",
  error: "var(--ex-color-error)",
  "on-surface-variant": "var(--ex-color-on-surface-variant)",
};

/**
 * Six harmonious series colors derived strictly from the active theme's HCT roles.
 * Primary, tertiary, secondary and error share calibrated perceptual lightness
 * in both light and dark schemes, so oklab mixes preserve contrast automatically.
 */
const SERIES_PALETTE = [
  "var(--ex-color-primary)",
  "var(--ex-color-tertiary)",
  "var(--ex-color-secondary)",
  "color-mix(in oklab, var(--ex-color-primary) 52%, var(--ex-color-tertiary))",
  "color-mix(in oklab, var(--ex-color-tertiary) 54%, var(--ex-color-secondary))",
  "var(--ex-color-error)",
] as const;

const SERIES_SHAPES: readonly MaterialShapeName[] = [
  "circle",
  "clover-4",
  "diamond",
  "cookie-4",
  "flower",
  "sunny",
];

function resolveColor(color: ChartSeriesConfig["color"] | undefined, index: number): string {
  if (color && color in ROLE_COLORS) return ROLE_COLORS[color as ChartColorRole];
  if (color) return color;
  return SERIES_PALETTE[index % SERIES_PALETTE.length] ?? "var(--ex-color-primary)";
}

function resolveShape(shape: MaterialShapeName | undefined, index: number): MaterialShapeName {
  return shape ?? SERIES_SHAPES[index % SERIES_SHAPES.length] ?? "circle";
}

const compactFormatter = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
const numberFormatter = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });

function formatCompact(value: number): string {
  if (!Number.isFinite(value)) return "0";
  if (Math.abs(value) < 1000) return numberFormatter.format(value);
  return compactFormatter.format(value);
}

function formatNumber(value: number): string {
  return Number.isFinite(value) ? numberFormatter.format(value) : "0";
}

function toNumeric(raw: string | number | null | undefined): number {
  if (typeof raw === "number") return Number.isFinite(raw) ? raw : 0;
  if (typeof raw === "string") {
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

// ---------------------------------------------------------------------------
// Context
// ---------------------------------------------------------------------------

interface ChartContextValue {
  config: ChartConfig;
  motion?: MotionProp;
  titleId: string;
  hasTitle: boolean;
  setHasTitle: React.Dispatch<React.SetStateAction<boolean>>;
  hiddenSeries: ReadonlySet<string>;
  toggleSeries: (key: string) => void;
  resetSeries: () => void;
  hoveredSeries: string | null;
  setHoveredSeries: (key: string | null) => void;
  formatValue: (value: number, seriesKey?: string) => string;
  formatLabel: (label: string) => string;
}

const ChartContext = React.createContext<ChartContextValue | null>(null);

function useChartContext() {
  return React.useContext(ChartContext);
}

// ---------------------------------------------------------------------------
// Math & geometry helpers
// ---------------------------------------------------------------------------

interface ScaleResult {
  min: number;
  max: number;
  ticks: number[];
}

/** Compute human-friendly axis bounds and tick marks using 1 / 2 / 2.5 / 5 steps. */
function niceDomain(minVal: number, maxVal: number, targetTicks = 4, includeZero = true): ScaleResult {
  let lo = includeZero ? Math.min(0, minVal) : minVal;
  let hi = includeZero ? Math.max(0, maxVal) : maxVal;

  if (!Number.isFinite(lo) || !Number.isFinite(hi)) {
    return { min: 0, max: 10, ticks: [0, 5, 10] };
  }
  if (lo === hi) {
    if (lo === 0) return { min: 0, max: 10, ticks: [0, 5, 10] };
    const pad = Math.abs(lo) * 0.25 || 1;
    lo = includeZero ? Math.min(0, lo - pad) : lo - pad;
    hi = includeZero ? Math.max(0, hi + pad) : hi + pad;
  }

  const count = Math.max(2, targetTicks);
  const rawStep = (hi - lo) / count;
  const magnitude = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const normalized = rawStep / magnitude;
  const niceFactor = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 2.5 ? 2.5 : normalized <= 5 ? 5 : 10;
  const step = niceFactor * magnitude;

  const niceMin = Math.floor(lo / step) * step;
  const niceMax = Math.ceil(hi / step) * step;
  const ticks: number[] = [];
  // Clamp loop guard against floating-point overshoot.
  for (let v = niceMin; v <= niceMax + step * 0.001 && ticks.length < 16; v += step) {
    const clean = Math.abs(v) < step * 1e-6 ? 0 : Number(v.toPrecision(10));
    ticks.push(clean);
  }
  return { min: niceMin, max: niceMax, ticks };
}

interface Pt {
  x: number;
  y: number;
}

/**
 * Fritsch–Carlson monotone cubic Hermite tangents.
 * Guarantees smooth curves that pass through every datum without overshooting
 * local minima/maxima (e.g. never dipping below zero on positive series).
 */
function monotoneTangents(pts: Pt[]): number[] {
  const n = pts.length;
  if (n < 2) return pts.map(() => 0);

  const slopes: number[] = new Array(n - 1);
  for (let i = 0; i < n - 1; i++) {
    const p0 = pts[i]!;
    const p1 = pts[i + 1]!;
    const dx = p1.x - p0.x;
    slopes[i] = dx === 0 ? 0 : (p1.y - p0.y) / dx;
  }

  const m: number[] = new Array(n);
  m[0] = slopes[0] ?? 0;
  m[n - 1] = slopes[n - 2] ?? 0;

  for (let i = 1; i < n - 1; i++) {
    const s0 = slopes[i - 1] ?? 0;
    const s1 = slopes[i] ?? 0;
    m[i] = s0 * s1 <= 0 ? 0 : (s0 + s1) / 2;
  }

  for (let i = 0; i < n - 1; i++) {
    const s = slopes[i] ?? 0;
    if (s === 0) {
      m[i] = 0;
      m[i + 1] = 0;
      continue;
    }
    const a = (m[i] ?? 0) / s;
    const b = (m[i + 1] ?? 0) / s;
    const h = Math.hypot(a, b);
    if (h > 3) {
      const t = 3 / h;
      m[i] = t * a * s;
      m[i + 1] = t * b * s;
    }
  }
  return m;
}

const r2 = (n: number) => Math.round(n * 100) / 100;

function curveSegments(pts: Pt[], curve: ChartCurve, reverse = false): string {
  const ordered = reverse ? [...pts].reverse() : pts;
  const n = ordered.length;
  if (n < 2) return "";

  if (curve === "linear") {
    return ordered
      .slice(1)
      .map((p) => `L ${r2(p.x)} ${r2(p.y)}`)
      .join(" ");
  }

  if (curve === "step") {
    const parts: string[] = [];
    for (let i = 1; i < n; i++) {
      const prev = ordered[i - 1]!;
      const curr = ordered[i]!;
      const midX = (prev.x + curr.x) / 2;
      parts.push(`L ${r2(midX)} ${r2(prev.y)} L ${r2(midX)} ${r2(curr.y)} L ${r2(curr.x)} ${r2(curr.y)}`);
    }
    return parts.join(" ");
  }

  // Monotone cubic Hermite: compute tangents in forward X order, then traverse either way.
  const tangents = monotoneTangents(pts);
  const parts: string[] = [];
  if (!reverse) {
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i]!;
      const p1 = pts[i + 1]!;
      const dx = (p1.x - p0.x) / 3;
      const c1x = p0.x + dx;
      const c1y = p0.y + (tangents[i] ?? 0) * dx;
      const c2x = p1.x - dx;
      const c2y = p1.y - (tangents[i + 1] ?? 0) * dx;
      parts.push(`C ${r2(c1x)} ${r2(c1y)}, ${r2(c2x)} ${r2(c2y)}, ${r2(p1.x)} ${r2(p1.y)}`);
    }
  } else {
    for (let i = pts.length - 1; i > 0; i--) {
      const p1 = pts[i]!;
      const p0 = pts[i - 1]!;
      const dx = (p1.x - p0.x) / 3;
      const c2x = p1.x - dx;
      const c2y = p1.y - (tangents[i] ?? 0) * dx;
      const c1x = p0.x + dx;
      const c1y = p0.y + (tangents[i - 1] ?? 0) * dx;
      parts.push(`C ${r2(c2x)} ${r2(c2y)}, ${r2(c1x)} ${r2(c1y)}, ${r2(p0.x)} ${r2(p0.y)}`);
    }
  }
  return parts.join(" ");
}

function buildLinePath(pts: Pt[], curve: ChartCurve): string {
  const first = pts[0];
  if (!first) return "";
  if (pts.length === 1) return `M ${r2(first.x)} ${r2(first.y)}`;
  return `M ${r2(first.x)} ${r2(first.y)} ${curveSegments(pts, curve, false)}`;
}

function buildAreaPath(upper: Pt[], lower: Pt[], curve: ChartCurve): string {
  const lastLower = lower[lower.length - 1];
  if (upper.length === 0 || !lastLower) return "";
  const top = buildLinePath(upper, curve);
  const bottom = curveSegments(lower, curve, true);
  return `${top} L ${r2(lastLower.x)} ${r2(lastLower.y)} ${bottom} Z`;
}

/** Rectangle with per-corner radii (`[tl, tr, br, bl]`), clamped safely to dimensions. */
function roundedRectPath(
  x: number,
  y: number,
  w: number,
  h: number,
  radii: [number, number, number, number],
): string {
  if (w <= 0 || h <= 0) return "";
  const maxR = Math.min(w / 2, h / 2);
  const clampR = (r: number) => Math.max(0, Math.min(r, maxR));
  const tl = clampR(radii[0]);
  const tr = clampR(radii[1]);
  const br = clampR(radii[2]);
  const bl = clampR(radii[3]);
  return [
    `M ${r2(x + tl)} ${r2(y)}`,
    `H ${r2(x + w - tr)}`,
    tr > 0 ? `Q ${r2(x + w)} ${r2(y)}, ${r2(x + w)} ${r2(y + tr)}` : "",
    `V ${r2(y + h - br)}`,
    br > 0 ? `Q ${r2(x + w)} ${r2(y + h)}, ${r2(x + w - br)} ${r2(y + h)}` : "",
    `H ${r2(x + bl)}`,
    bl > 0 ? `Q ${r2(x)} ${r2(y + h)}, ${r2(x)} ${r2(y + h - bl)}` : "",
    `V ${r2(y + tl)}`,
    tl > 0 ? `Q ${r2(x)} ${r2(y)}, ${r2(x + tl)} ${r2(y)}` : "",
    "Z",
  ]
    .filter(Boolean)
    .join(" ");
}

function polarToCartesian(cx: number, cy: number, radius: number, angleRad: number): Pt {
  return { x: cx + radius * Math.cos(angleRad), y: cy + radius * Math.sin(angleRad) };
}

/**
 * Rounded annular sector (donut slice or pie wedge) with smooth corner arcs.
 * Angles are in radians starting from -π/2 (12 o'clock) clockwise.
 */
function annularSectorPath(
  cx: number,
  cy: number,
  rInner: number,
  rOuter: number,
  startAngle: number,
  endAngle: number,
  cornerRadius: number,
): string {
  const sweep = endAngle - startAngle;
  if (sweep <= 0.001 || rOuter <= 0) return "";

  // Full circle: draw two 180° arcs so SVG doesn't collapse start === end.
  if (sweep >= Math.PI * 2 - 0.002) {
    const outer = [
      `M ${r2(cx)} ${r2(cy - rOuter)}`,
      `A ${r2(rOuter)} ${r2(rOuter)} 0 1 1 ${r2(cx)} ${r2(cy + rOuter)}`,
      `A ${r2(rOuter)} ${r2(rOuter)} 0 1 1 ${r2(cx)} ${r2(cy - rOuter)}`,
      "Z",
    ].join(" ");
    if (rInner <= 0.5) return outer;
    const inner = [
      `M ${r2(cx)} ${r2(cy - rInner)}`,
      `A ${r2(rInner)} ${r2(rInner)} 0 1 0 ${r2(cx)} ${r2(cy + rInner)}`,
      `A ${r2(rInner)} ${r2(rInner)} 0 1 0 ${r2(cx)} ${r2(cy - rInner)}`,
      "Z",
    ].join(" ");
    return `${outer} ${inner}`;
  }

  const thickness = rOuter - rInner;
  const maxCorner = Math.min(cornerRadius, thickness / 2);

  // Pie wedge (no inner hole)
  if (rInner <= 0.5) {
    const outerArcLen = sweep * rOuter;
    const rc = Math.min(maxCorner, outerArcLen / 3);
    const dOuter = rc / rOuter;
    const pStartIn = polarToCartesian(cx, cy, rOuter - rc, startAngle);
    const pStartArc = polarToCartesian(cx, cy, rOuter, startAngle + dOuter);
    const pEndArc = polarToCartesian(cx, cy, rOuter, endAngle - dOuter);
    const pEndIn = polarToCartesian(cx, cy, rOuter - rc, endAngle);
    const largeArc = sweep - dOuter * 2 > Math.PI ? 1 : 0;
    return [
      `M ${r2(cx)} ${r2(cy)}`,
      `L ${r2(pStartIn.x)} ${r2(pStartIn.y)}`,
      rc > 0.2 ? `Q ${r2(polarToCartesian(cx, cy, rOuter, startAngle).x)} ${r2(polarToCartesian(cx, cy, rOuter, startAngle).y)}, ${r2(pStartArc.x)} ${r2(pStartArc.y)}` : "",
      `A ${r2(rOuter)} ${r2(rOuter)} 0 ${largeArc} 1 ${r2(pEndArc.x)} ${r2(pEndArc.y)}`,
      rc > 0.2 ? `Q ${r2(polarToCartesian(cx, cy, rOuter, endAngle).x)} ${r2(polarToCartesian(cx, cy, rOuter, endAngle).y)}, ${r2(pEndIn.x)} ${r2(pEndIn.y)}` : "",
      "Z",
    ]
      .filter(Boolean)
      .join(" ");
  }

  // Donut annular sector with 4 gently rounded corners
  const outerArcLen = sweep * rOuter;
  const innerArcLen = sweep * rInner;
  const rOutC = Math.min(maxCorner, outerArcLen / 2.6);
  const rInC = Math.min(maxCorner, innerArcLen / 2.6);

  const dOut = rOutC / rOuter;
  const dIn = rInC / rInner;

  const p0 = polarToCartesian(cx, cy, rOuter - rOutC, startAngle);
  const c0 = polarToCartesian(cx, cy, rOuter, startAngle);
  const p1 = polarToCartesian(cx, cy, rOuter, startAngle + dOut);
  const p2 = polarToCartesian(cx, cy, rOuter, endAngle - dOut);
  const c1 = polarToCartesian(cx, cy, rOuter, endAngle);
  const p3 = polarToCartesian(cx, cy, rOuter - rOutC, endAngle);

  const p4 = polarToCartesian(cx, cy, rInner + rInC, endAngle);
  const c2 = polarToCartesian(cx, cy, rInner, endAngle);
  const p5 = polarToCartesian(cx, cy, rInner, endAngle - dIn);
  const p6 = polarToCartesian(cx, cy, rInner, startAngle + dIn);
  const c3 = polarToCartesian(cx, cy, rInner, startAngle);
  const p7 = polarToCartesian(cx, cy, rInner + rInC, startAngle);

  const largeOut = sweep - dOut * 2 > Math.PI ? 1 : 0;
  const largeIn = sweep - dIn * 2 > Math.PI ? 1 : 0;

  return [
    `M ${r2(p0.x)} ${r2(p0.y)}`,
    rOutC > 0.2 ? `Q ${r2(c0.x)} ${r2(c0.y)}, ${r2(p1.x)} ${r2(p1.y)}` : `L ${r2(p1.x)} ${r2(p1.y)}`,
    `A ${r2(rOuter)} ${r2(rOuter)} 0 ${largeOut} 1 ${r2(p2.x)} ${r2(p2.y)}`,
    rOutC > 0.2 ? `Q ${r2(c1.x)} ${r2(c1.y)}, ${r2(p3.x)} ${r2(p3.y)}` : `L ${r2(p3.x)} ${r2(p3.y)}`,
    `L ${r2(p4.x)} ${r2(p4.y)}`,
    rInC > 0.2 ? `Q ${r2(c2.x)} ${r2(c2.y)}, ${r2(p5.x)} ${r2(p5.y)}` : `L ${r2(p5.x)} ${r2(p5.y)}`,
    `A ${r2(rInner)} ${r2(rInner)} 0 ${largeIn} 0 ${r2(p6.x)} ${r2(p6.y)}`,
    rInC > 0.2 ? `Q ${r2(c3.x)} ${r2(c3.y)}, ${r2(p7.x)} ${r2(p7.y)}` : `L ${r2(p7.x)} ${r2(p7.y)}`,
    "Z",
  ].join(" ");
}

/** Measure container width with ResizeObserver; falls back cleanly in SSR & jsdom. */
function useContainerWidth(ref: React.RefObject<HTMLElement | null>, fallback: number): number {
  const [width, setWidth] = React.useState(fallback);

  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const measure = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0) setWidth(Math.round(rect.width));
    };
    measure();

    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver((entries) => {
      const next = Math.round(entries[0]?.contentRect.width ?? 0);
      if (next > 0) setWidth((prev) => (prev === next ? prev : next));
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);

  return width;
}

// ---------------------------------------------------------------------------
// Visual primitives: SeriesGlyph, TooltipOverlay, AccessibleTable
// ---------------------------------------------------------------------------

function SeriesGlyph({
  shape,
  color,
  size = 10,
  dashed,
  kind = "shape",
}: {
  shape: MaterialShapeName;
  color: string;
  size?: number;
  dashed?: boolean;
  kind?: "dot" | "shape" | "line";
}) {
  if (kind === "line") {
    return (
      <svg width={16} height={8} viewBox="0 0 16 8" aria-hidden="true" className="shrink-0">
        <line
          x1="1"
          y1="4"
          x2="15"
          y2="4"
          stroke={color}
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeDasharray={dashed ? "3.5 3" : undefined}
        />
      </svg>
    );
  }
  if (kind === "dot") {
    return (
      <span
        aria-hidden="true"
        className="inline-block shrink-0 rounded-shape-full"
        style={{ width: size, height: size, backgroundColor: color }}
      />
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" className="shrink-0" fill={color}>
      <path d={shapePaths[shape]} />
    </svg>
  );
}

function ChartTooltipOverlay({
  payload,
  anchorX,
  anchorY,
  containerWidth,
  containerHeight,
  showTotal,
  placement = "follow",
  formatValue,
  renderTooltip,
}: {
  payload: ChartTooltipPayload | null;
  anchorX: number;
  anchorY: number;
  containerWidth: number;
  containerHeight: number;
  showTotal?: boolean;
  placement?: "follow" | "edge";
  formatValue: (value: number, seriesKey?: string) => string;
  renderTooltip?: (payload: ChartTooltipPayload) => React.ReactNode;
}) {
  if (!payload) return null;

  const estWidth = 176;
  const maxOffset = Math.max(4, containerWidth - estWidth - 4);
  const onRightHalf = anchorX > containerWidth * 0.5;
  const clampedY = Math.max(6, Math.min(anchorY, Math.max(6, containerHeight - 104)));

  const positionStyle: React.CSSProperties =
    placement === "edge"
      ? {
          left: "50%",
          top: anchorY > containerHeight * 0.5 ? 4 : undefined,
          bottom: anchorY <= containerHeight * 0.5 ? 4 : undefined,
          transform: "translateX(-50%)",
        }
      : onRightHalf
        ? {
            right: Math.max(4, Math.min(containerWidth - anchorX + 12, maxOffset)),
            top: clampedY,
          }
        : {
            left: Math.max(4, Math.min(anchorX + 12, maxOffset)),
            top: clampedY,
          };

  return (
    <div
      data-slot="chart-tooltip"
      className={cn(
        "pointer-events-none absolute z-20 min-w-40 max-w-56 rounded-shape-medium border border-outline-variant/70",
        "bg-surface-container-highest/95 px-3 py-2.5 text-on-surface shadow-elevation-2 backdrop-blur-xs",
        "transition-[top,left,right,opacity] spring-spatial-fast",
      )}
      style={positionStyle}
    >
      {renderTooltip ? (
        renderTooltip(payload)
      ) : (
        <div className="flex flex-col gap-1.5">
          <div className="text-label-medium text-on-surface-variant">{payload.formattedLabel}</div>
          <div className="flex flex-col gap-1">
            {payload.items.map((item) => (
              <div key={item.key} className="flex items-center justify-between gap-4">
                <span className="flex items-center gap-2 text-body-small text-on-surface-variant">
                  <SeriesGlyph shape={item.shape} color={item.color} size={9} dashed={item.dashed} />
                  <span className="truncate">{item.label}</span>
                </span>
                <span className="text-label-large text-on-surface tabular-nums">{item.formattedValue}</span>
              </div>
            ))}
          </div>
          {showTotal && payload.total !== undefined && payload.items.length > 1 && (
            <div className="mt-0.5 flex items-center justify-between gap-4 border-t border-outline-variant/60 pt-1.5">
              <span className="text-label-medium text-on-surface-variant">Total</span>
              <span className="text-label-large text-on-surface tabular-nums">{formatValue(payload.total)}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/** Screen-reader table exposing every datum cleanly alongside the visual SVG. */
function ChartDataTable({
  caption,
  indexLabel,
  columns,
  rows,
}: {
  caption: string;
  indexLabel: string;
  columns: Array<{ key: string; label: string }>;
  rows: Array<{ label: string; values: string[] }>;
}) {
  if (rows.length === 0 || columns.length === 0) return null;
  return (
    // Wrap in an sr-only container (not on <table> directly) so Firefox/Gecko also clips <caption>.
    <div className="sr-only">
      <table>
        <caption>{caption}</caption>
        <thead>
          <tr>
            <th scope="col">{indexLabel}</th>
            {columns.map((col) => (
              <th key={col.key} scope="col">
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, idx) => (
            <tr key={`${row.label}-${idx}`}>
              <th scope="row">{row.label}</th>
              {row.values.map((val, cIdx) => (
                <td key={cIdx}>{val}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ChartEmptyState({
  message,
  canReset,
  onReset,
  height,
}: {
  message: string;
  canReset?: boolean;
  onReset?: () => void;
  height: number;
}) {
  return (
    <div
      data-slot="chart-empty"
      className="flex w-full flex-col items-center justify-center gap-2 rounded-shape-medium border border-dashed border-outline-variant/70 bg-surface-container-lowest/60 px-4 text-center"
      style={{ height }}
    >
      <p className="text-body-medium text-on-surface-variant">{message}</p>
      {canReset && onReset && (
        <button
          type="button"
          onClick={onReset}
          className="state-layer focus-ring inline-flex h-(--ex-control-height) cursor-pointer items-center rounded-pill bg-secondary-container px-3 text-label-medium text-on-secondary-container [--ex-control-height:1.75rem]"
        >
          Show all series
        </button>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Chart root, header, legend
// ---------------------------------------------------------------------------

export interface ChartProps extends React.ComponentProps<"figure"> {
  /** Series metadata: labels, optional Expressive color roles, Material shapes and dash flags. */
  config: ChartConfig;
  /** `plain` sits flush inside a Card; `outlined` and `filled` stand alone. */
  variant?: ChartVariant;
  motion?: MotionProp;
  /** Controlled list of hidden series keys (toggled via ChartLegend). */
  hiddenSeries?: string[];
  /** Initially hidden series keys when uncontrolled. */
  defaultHiddenSeries?: string[];
  /** Fires when series visibility changes. */
  onHiddenSeriesChange?: (hidden: string[]) => void;
  /** Default formatter for tooltip and screen-reader values. */
  valueFormatter?: (value: number, seriesKey?: string) => string;
  /** Default formatter for category / X-axis labels in tooltips. */
  labelFormatter?: (label: string) => string;
}

export function Chart({
  config,
  variant = "plain",
  motion,
  hiddenSeries: controlledHidden,
  defaultHiddenSeries = [],
  onHiddenSeriesChange,
  valueFormatter,
  labelFormatter,
  className,
  children,
  ...props
}: ChartProps) {
  const titleId = React.useId();
  const [hasTitle, setHasTitle] = React.useState(false);
  const [internalHidden, setInternalHidden] = React.useState<string[]>(defaultHiddenSeries);
  const [hoveredSeries, setHoveredSeries] = React.useState<string | null>(null);

  const activeHiddenList = controlledHidden ?? internalHidden;
  const hiddenSet = React.useMemo(() => new Set(activeHiddenList), [activeHiddenList]);

  const setHidden = React.useCallback(
    (next: string[]) => {
      if (controlledHidden === undefined) setInternalHidden(next);
      onHiddenSeriesChange?.(next);
    },
    [controlledHidden, onHiddenSeriesChange],
  );

  const toggleSeries = React.useCallback(
    (key: string) => {
      const next = hiddenSet.has(key) ? activeHiddenList.filter((k) => k !== key) : [...activeHiddenList, key];
      setHidden(next);
    },
    [activeHiddenList, hiddenSet, setHidden],
  );

  const resetSeries = React.useCallback(() => setHidden([]), [setHidden]);

  const formatValue = React.useCallback(
    (value: number, seriesKey?: string) => (valueFormatter ? valueFormatter(value, seriesKey) : formatNumber(value)),
    [valueFormatter],
  );
  const formatLabel = React.useCallback(
    (label: string) => (labelFormatter ? labelFormatter(label) : label),
    [labelFormatter],
  );

  const value = React.useMemo<ChartContextValue>(
    () => ({
      config,
      motion,
      titleId,
      hasTitle,
      setHasTitle,
      hiddenSeries: hiddenSet,
      toggleSeries,
      resetSeries,
      hoveredSeries,
      setHoveredSeries,
      formatValue,
      formatLabel,
    }),
    [config, motion, titleId, hasTitle, hiddenSet, toggleSeries, resetSeries, hoveredSeries, formatValue, formatLabel],
  );

  return (
    <ChartContext value={value}>
      <figure
        data-slot="chart"
        data-variant={variant}
        data-motion={motion}
        aria-labelledby={!props["aria-label"] && hasTitle ? titleId : undefined}
        className={cn(
          "flex w-full flex-col gap-4",
          variant === "outlined" && "rounded-shape-large border border-outline-variant bg-surface p-5",
          variant === "filled" && "rounded-shape-large bg-surface-container-low p-5",
          className,
        )}
        {...props}
      >
        {children}
      </figure>
    </ChartContext>
  );
}

export function ChartHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="chart-header"
      className={cn("flex flex-wrap items-start justify-between gap-x-4 gap-y-2", className)}
      {...props}
    />
  );
}

export function ChartTitle({ className, id, ...props }: React.ComponentProps<"h3">) {
  const ctx = useChartContext();
  React.useEffect(() => {
    if (!ctx) return;
    ctx.setHasTitle(true);
    return () => ctx.setHasTitle(false);
  }, [ctx]);

  return (
    <h3
      data-slot="chart-title"
      id={id ?? ctx?.titleId}
      className={cn("text-title-large text-on-surface", className)}
      {...props}
    />
  );
}

export function ChartDescription({ className, ...props }: React.ComponentProps<"p">) {
  return (
    <p
      data-slot="chart-description"
      className={cn("text-body-medium text-on-surface-variant", className)}
      {...props}
    />
  );
}

export function ChartActions({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="chart-actions" className={cn("flex flex-wrap items-center gap-2", className)} {...props} />;
}

export interface ChartLegendProps extends React.ComponentProps<"div"> {
  /** Limit or reorder the series shown in the legend. Defaults to every key in `Chart`'s `config`. */
  keys?: string[];
  /** When true (default), clicking a legend pill hides or shows that series. */
  interactive?: boolean;
  /** Visual swatch style beside each label. */
  marker?: "shape" | "dot" | "line";
  /** Horizontal alignment of the legend row. */
  align?: "start" | "center" | "end";
}

export function ChartLegend({
  keys,
  interactive = true,
  marker = "shape",
  align = "start",
  className,
  ...props
}: ChartLegendProps) {
  const ctx = useChartContext();
  if (!ctx) return null;

  const allKeys = Object.keys(ctx.config);
  const seriesKeys = keys ?? allKeys;

  return (
    <div
      data-slot="chart-legend"
      role="group"
      aria-label="Chart series"
      className={cn(
        "flex flex-wrap items-center gap-1.5",
        align === "center" && "justify-center",
        align === "end" && "justify-end",
        className,
      )}
      {...props}
    >
      {seriesKeys.map((key) => {
        const entry = ctx.config[key];
        if (!entry) return null;
        const slotIndex = Math.max(0, allKeys.indexOf(key));
        const color = resolveColor(entry.color, slotIndex);
        const shape = resolveShape(entry.shape, slotIndex);
        const hidden = ctx.hiddenSeries.has(key);
        const emphasized = ctx.hoveredSeries === key;

        if (!interactive) {
          return (
            <span
              key={key}
              data-slot="chart-legend-item"
              className="inline-flex h-(--ex-control-height) items-center gap-2 rounded-pill px-2.5 text-label-medium text-on-surface-variant [--ex-control-height:1.75rem]"
            >
              <SeriesGlyph shape={shape} color={color} size={10} dashed={entry.dashed} kind={marker} />
              <span>{entry.label}</span>
            </span>
          );
        }

        return (
          <button
            key={key}
            type="button"
            data-slot="chart-legend-item"
            data-hidden={hidden ? "" : undefined}
            data-active={emphasized ? "" : undefined}
            aria-pressed={!hidden}
            onClick={() => ctx.toggleSeries(key)}
            onMouseEnter={() => !hidden && ctx.setHoveredSeries(key)}
            onMouseLeave={() => ctx.setHoveredSeries(null)}
            onFocus={() => !hidden && ctx.setHoveredSeries(key)}
            onBlur={() => ctx.setHoveredSeries(null)}
            className={cn(
              "state-layer focus-ring inline-flex h-(--ex-control-height) cursor-pointer items-center gap-2 rounded-pill px-2.5 text-label-medium [--ex-control-height:1.75rem]",
              "border border-outline-variant/60 bg-surface-container-lowest text-on-surface",
              "transition-[opacity,border-color,background-color] spring-effects-fast",
              emphasized && "border-outline bg-surface-container",
              hidden && "border-outline-variant/30 bg-transparent text-on-surface-variant opacity-50",
            )}
          >
            <SeriesGlyph shape={shape} color={color} size={10} dashed={entry.dashed} kind={marker} />
            <span className={cn(hidden && "line-through decoration-on-surface-variant/60")}>{entry.label}</span>
          </button>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Shared Cartesian hook & keyboard/pointer interaction
// ---------------------------------------------------------------------------

interface ResolvedSeries {
  key: string;
  label: string;
  color: string;
  shape: MaterialShapeName;
  dashed?: boolean;
}

function useResolvedSeries(seriesProp?: string[]): {
  all: ResolvedSeries[];
  visible: ResolvedSeries[];
  ctx: ChartContextValue | null;
} {
  const ctx = useChartContext();
  const config = ctx?.config;

  return React.useMemo(() => {
    const configKeys = config ? Object.keys(config) : [];
    const keys = seriesProp ?? configKeys;
    const all: ResolvedSeries[] = keys.map((key, idx) => {
      const slotIndex = configKeys.includes(key) ? configKeys.indexOf(key) : idx;
      const entry = config?.[key];
      return {
        key,
        label: entry?.label ?? key,
        color: resolveColor(entry?.color, slotIndex),
        shape: resolveShape(entry?.shape, slotIndex),
        dashed: entry?.dashed,
      };
    });
    const visible = ctx ? all.filter((s) => !ctx.hiddenSeries.has(s.key)) : all;
    return { all, visible, ctx };
  }, [config, seriesProp, ctx]);
}

export interface CartesianChartBaseProps {
  /** Array of records; each datum provides the category label (`index`) and numeric series fields. */
  data: ChartDatum[];
  /** Property name in each datum holding the category / X-axis label. */
  index: string;
  /** Ordered list of series keys to plot. Defaults to all keys in the enclosing `Chart`'s `config`. */
  series?: string[];
  /** Plot height in px. */
  height?: number;
  /** Draw subtle dashed reference gridlines. */
  showGrid?: boolean;
  /** Show category axis labels. */
  showXAxis?: boolean;
  /** Show numeric value axis labels. */
  showYAxis?: boolean;
  /** Show the floating hover/focus tooltip. */
  showTooltip?: boolean;
  /** Approximate number of value-axis tick intervals. */
  tickCount?: number;
  /** Custom formatter for value-axis tick labels (defaults to compact `Intl.NumberFormat`). */
  yAxisFormatter?: (value: number) => string;
  /** Custom formatter for category-axis tick labels. */
  xAxisFormatter?: (label: string) => string;
  /** Override tooltip & screen-reader numeric formatting. */
  valueFormatter?: (value: number, seriesKey?: string) => string;
  /** Override tooltip & screen-reader category label formatting. */
  labelFormatter?: (label: string) => string;
  /** Custom tooltip content renderer. */
  renderTooltip?: (payload: ChartTooltipPayload) => React.ReactNode;
  /** Called when a user clicks or presses Enter on a category/point. */
  onPointClick?: (datum: ChartDatum, index: number) => void;
  /** Message rendered when `data` is empty. */
  emptyText?: string;
  /** Accessible name for the chart plot. */
  "aria-label"?: string;
  motion?: MotionProp;
  className?: string;
}

function makeLiveAnnouncement(payload: ChartTooltipPayload | null): string {
  if (!payload) return "";
  const parts = payload.items.map((item) => `${item.label} ${item.formattedValue}`);
  return `${payload.formattedLabel}: ${parts.join(", ")}`;
}

// ---------------------------------------------------------------------------
// AreaChart & LineChart (shared XY continuous renderer)
// ---------------------------------------------------------------------------

export interface AreaChartProps extends CartesianChartBaseProps {
  /** Curve interpolation style. */
  curve?: ChartCurve;
  /** Stack series cumulatively on top of each other. */
  stacked?: boolean;
  /** Fill areas with a vertical token gradient fading into the surface. */
  gradient?: boolean;
  /** Always render point markers along every line (active point markers always appear on hover/focus). */
  showDots?: boolean;
  /** Use Material 3 Expressive shapes or classic circles for point markers. */
  marker?: "dot" | "shape";
  /** Line stroke width in px. */
  strokeWidth?: number;
}

export interface LineChartProps extends CartesianChartBaseProps {
  /** Curve interpolation style. */
  curve?: ChartCurve;
  /** Always render point markers along every line (active point markers always appear on hover/focus). */
  showDots?: boolean;
  /** Use Material 3 Expressive shapes or classic circles for point markers. */
  marker?: "dot" | "shape";
  /** Line stroke width in px. */
  strokeWidth?: number;
}

interface XYInternalProps extends AreaChartProps {
  mode: "area" | "line";
}

function XYChartBase({
  mode,
  data,
  index,
  series: seriesProp,
  height = 260,
  curve = "monotone",
  stacked = false,
  gradient = true,
  showGrid = true,
  showXAxis = true,
  showYAxis = true,
  showDots = false,
  marker = "dot",
  strokeWidth = 2.5,
  showTooltip = true,
  tickCount = 4,
  yAxisFormatter = formatCompact,
  xAxisFormatter,
  valueFormatter: localValueFmt,
  labelFormatter: localLabelFmt,
  renderTooltip,
  onPointClick,
  emptyText = "No data to display",
  "aria-label": ariaLabel,
  motion,
  className,
}: XYInternalProps) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const width = useContainerWidth(containerRef, 600);
  const uid = React.useId().replace(/:/g, "");
  const { all, visible, ctx } = useResolvedSeries(seriesProp);
  const [activeIndex, setActiveIndex] = React.useState<number | null>(null);

  const fmtVal = React.useCallback(
    (v: number, key?: string) => (localValueFmt ? localValueFmt(v, key) : ctx ? ctx.formatValue(v, key) : formatNumber(v)),
    [localValueFmt, ctx],
  );
  const fmtLbl = React.useCallback(
    (l: string) => (localLabelFmt ? localLabelFmt(l) : ctx ? ctx.formatLabel(l) : l),
    [localLabelFmt, ctx],
  );

  // Compute value domain (stacked or overlapping)
  const { seriesRows, scale } = React.useMemo(() => {
    const n = data.length;
    const rows: Record<string, Array<{ raw: number; top: number; base: number }>> = {};
    for (const s of visible) rows[s.key] = [];

    let minV = Infinity;
    let maxV = -Infinity;

    for (let i = 0; i < n; i++) {
      const datum = data[i];
      if (!datum) continue;
      let posAcc = 0;
      let negAcc = 0;
      for (const s of visible) {
        const list = rows[s.key]!;
        const raw = toNumeric(datum[s.key]);
        if (stacked && mode === "area") {
          if (raw >= 0) {
            list.push({ raw, base: posAcc, top: posAcc + raw });
            posAcc += raw;
            maxV = Math.max(maxV, posAcc);
            minV = Math.min(minV, 0);
          } else {
            list.push({ raw, base: negAcc, top: negAcc + raw });
            negAcc += raw;
            minV = Math.min(minV, negAcc);
            maxV = Math.max(maxV, 0);
          }
        } else {
          list.push({ raw, base: 0, top: raw });
          minV = Math.min(minV, raw);
          maxV = Math.max(maxV, raw);
        }
      }
    }

    if (!Number.isFinite(minV)) {
      minV = 0;
      maxV = 10;
    }

    return {
      seriesRows: rows,
      scale: niceDomain(minV, maxV, tickCount, true),
    };
  }, [data, visible, stacked, mode, tickCount]);

  // Dynamic left margin sized for widest Y tick label
  const padTop = 14;
  const padRight = 16;
  const padBottom = showXAxis ? 30 : 12;
  const maxTickChars = Math.max(2, ...scale.ticks.map((t) => yAxisFormatter(t).length));
  const padLeft = showYAxis ? Math.max(36, Math.min(72, maxTickChars * 7.5 + 14)) : 12;

  const plotW = Math.max(40, width - padLeft - padRight);
  const plotH = Math.max(40, height - padTop - padBottom);
  const span = scale.max - scale.min || 1;

  const xAt = React.useCallback(
    (i: number) => {
      if (data.length <= 1) return padLeft + plotW / 2;
      return padLeft + (i / (data.length - 1)) * plotW;
    },
    [data.length, padLeft, plotW],
  );

  const yAt = React.useCallback(
    (v: number) => padTop + plotH - ((v - scale.min) / span) * plotH,
    [padTop, plotH, scale.min, span],
  );

  const zeroY = yAt(Math.max(scale.min, Math.min(scale.max, 0)));

  // Responsive X-axis label thinning based on actual label length so short labels never vanish unnecessarily
  const xTickStep = React.useMemo(() => {
    if (data.length <= 2) return 1;
    const avgChars =
      data.reduce((sum, d) => {
        const raw = String(d[index] ?? "");
        return sum + (xAxisFormatter ? xAxisFormatter(raw) : raw).length;
      }, 0) / data.length;
    const minSlot = Math.max(34, avgChars * 7.5 + 14);
    const maxLabels = Math.max(2, Math.floor(plotW / minSlot));
    return Math.max(1, Math.ceil(data.length / maxLabels));
  }, [data, index, xAxisFormatter, plotW]);

  const handlePointer = (event: React.PointerEvent<HTMLDivElement>) => {
    if (data.length === 0) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const relX = event.clientX - rect.left;
    if (data.length === 1) {
      setActiveIndex(0);
      return;
    }
    const clamped = Math.max(0, Math.min(plotW, relX - padLeft));
    const idx = Math.round((clamped / plotW) * (data.length - 1));
    setActiveIndex(Math.max(0, Math.min(data.length - 1, idx)));
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (data.length === 0) return;
    if (event.key === "ArrowRight" || event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((prev) => (prev === null ? 0 : Math.min(data.length - 1, prev + 1)));
    } else if (event.key === "ArrowLeft" || event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((prev) => (prev === null ? data.length - 1 : Math.max(0, prev - 1)));
    } else if (event.key === "Home") {
      event.preventDefault();
      setActiveIndex(0);
    } else if (event.key === "End") {
      event.preventDefault();
      setActiveIndex(data.length - 1);
    } else if (event.key === "Escape") {
      setActiveIndex(null);
    } else if ((event.key === "Enter" || event.key === " ") && activeIndex !== null && onPointClick) {
      const item = data[activeIndex];
      if (item) {
        event.preventDefault();
        onPointClick(item, activeIndex);
      }
    }
  };

  const activePayload = React.useMemo<ChartTooltipPayload | null>(() => {
    if (activeIndex === null || !data[activeIndex] || visible.length === 0) return null;
    const datum = data[activeIndex];
    const rawLabel = String(datum[index] ?? "");
    const items: ChartTooltipSeriesItem[] = visible.map((s) => {
      const val = toNumeric(datum[s.key]);
      return {
        key: s.key,
        label: s.label,
        value: val,
        formattedValue: fmtVal(val, s.key),
        color: s.color,
        shape: s.shape,
        dashed: s.dashed,
      };
    });
    const total = items.reduce((acc, item) => acc + item.value, 0);
    return {
      label: rawLabel,
      formattedLabel: fmtLbl(rawLabel),
      index: activeIndex,
      datum,
      items,
      total,
    };
  }, [activeIndex, data, index, visible, fmtVal, fmtLbl]);

  if (data.length === 0) {
    return <ChartEmptyState message={emptyText} height={height} />;
  }
  if (visible.length === 0) {
    return (
      <ChartEmptyState
        message="All series are hidden"
        canReset={all.length > 0 && Boolean(ctx)}
        onReset={ctx?.resetSeries}
        height={height}
      />
    );
  }

  const anchorX = activeIndex !== null ? xAt(activeIndex) : 0;
  const anchorY =
    activeIndex !== null
      ? Math.min(
          ...visible.map((s) => {
            const row = seriesRows[s.key]?.[activeIndex];
            return row ? yAt(row.top) : padTop + 16;
          }),
        )
      : padTop;

  const plotLabel = ariaLabel ?? (mode === "area" ? "Area chart" : "Line chart");
  const hoveredKey = ctx?.hoveredSeries ?? null;

  return (
    <div
      ref={containerRef}
      data-slot={mode === "area" ? "area-chart" : "line-chart"}
      data-motion={motion ?? ctx?.motion}
      className={cn("relative w-full select-none", className)}
    >
      <div
        data-slot="chart-plot"
        role="group"
        aria-roledescription="interactive chart"
        aria-label={`${plotLabel}. Use left and right arrow keys to inspect data points.`}
        tabIndex={0}
        onPointerMove={handlePointer}
        onPointerDown={handlePointer}
        onPointerLeave={() => setActiveIndex(null)}
        onClick={() => {
          if (activeIndex !== null && data[activeIndex]) onPointClick?.(data[activeIndex], activeIndex);
        }}
        onKeyDown={handleKeyDown}
        onBlur={() => setActiveIndex(null)}
        className={cn(
          "focus-ring relative w-full touch-pan-y rounded-shape-medium",
          onPointClick && "cursor-pointer",
        )}
        style={{ height }}
      >
        <svg
          width="100%"
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          aria-hidden="true"
          className="block overflow-visible"
        >
          {mode === "area" && gradient && (
            <defs>
              {visible.map((s) => (
                <linearGradient key={s.key} id={`${uid}-grad-${s.key}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={s.color} stopOpacity={stacked ? 0.36 : 0.28} />
                  <stop offset="92%" stopColor={s.color} stopOpacity={stacked ? 0.08 : 0.02} />
                  <stop offset="100%" stopColor={s.color} stopOpacity={0} />
                </linearGradient>
              ))}
            </defs>
          )}

          {/* Horizontal reference gridlines */}
          {showGrid &&
            scale.ticks.map((tick) => {
              const y = r2(yAt(tick));
              const isZero = tick === 0 && scale.min < 0;
              return (
                <line
                  key={tick}
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  className={isZero ? "stroke-outline/60" : "stroke-outline-variant/50"}
                  strokeWidth={1}
                  strokeDasharray={isZero ? undefined : "3 4"}
                />
              );
            })}

          {/* Y-axis labels */}
          {showYAxis &&
            scale.ticks.map((tick) => (
              <text
                key={tick}
                x={padLeft - 10}
                y={r2(yAt(tick))}
                textAnchor="end"
                dominantBaseline="middle"
                className="fill-on-surface-variant text-label-small tabular-nums"
              >
                {yAxisFormatter(tick)}
              </text>
            ))}

          {/* X-axis labels */}
          {showXAxis &&
            data.map((datum, i) => {
              const isLast = i === data.length - 1;
              if (i % xTickStep !== 0 && !isLast) return null;
              const raw = String(datum[index] ?? "");
              const text = xAxisFormatter ? xAxisFormatter(raw) : raw;
              // The last label always shows (it is the latest point); drop the regular tick before it when the two would collide.
              const lastTick = Math.floor((data.length - 1) / xTickStep) * xTickStep;
              if (i === lastTick && i !== 0 && !isLast) {
                const label = (at: number) => {
                  const value = String(data[at]?.[index] ?? "");
                  return (xAxisFormatter ? xAxisFormatter(value) : value).length * 6.5;
                };
                // The last label is end-anchored, this one centered.
                if (xAt(data.length - 1) - label(data.length - 1) < xAt(i) + label(i) / 2 + 8) return null;
              }
              const isActive = activeIndex === i;
              return (
                <text
                  key={`${raw}-${i}`}
                  x={r2(xAt(i))}
                  y={height - 8}
                  textAnchor={data.length === 1 ? "middle" : i === 0 ? "start" : isLast ? "end" : "middle"}
                  className={cn(
                    "text-label-small transition-colors spring-effects-fast",
                    isActive ? "fill-on-surface font-semibold" : "fill-on-surface-variant",
                  )}
                >
                  {text}
                </text>
              );
            })}

          {/* Area fills */}
          {mode === "area" &&
            visible.map((s) => {
              const rows = seriesRows[s.key] ?? [];
              const upper: Pt[] = rows.map((row, i) => ({ x: xAt(i), y: yAt(row.top) }));
              const lower: Pt[] = rows.map((row, i) => ({
                x: xAt(i),
                y: stacked ? yAt(row.base) : zeroY,
              }));
              const dimmed = hoveredKey !== null && hoveredKey !== s.key;
              return (
                <path
                  key={`area-${s.key}`}
                  d={buildAreaPath(upper, lower, curve)}
                  fill={gradient ? `url(#${uid}-grad-${s.key})` : s.color}
                  fillOpacity={gradient ? (dimmed ? 0.25 : 1) : dimmed ? 0.06 : 0.16}
                  className="transition-opacity spring-effects-fast"
                />
              );
            })}

          {/* Active vertical crosshair guide */}
          {activeIndex !== null && (
            <line
              x1={r2(anchorX)}
              y1={padTop}
              x2={r2(anchorX)}
              y2={padTop + plotH}
              className="stroke-outline/70"
              strokeWidth={1}
              strokeDasharray="3 3"
            />
          )}

          {/* Lines & point markers */}
          {visible.map((s) => {
            const rows = seriesRows[s.key] ?? [];
            const pts: Pt[] = rows.map((row, i) => ({ x: xAt(i), y: yAt(row.top) }));
            const dimmed = hoveredKey !== null && hoveredKey !== s.key;
            const pathD = buildLinePath(pts, curve);

            return (
              <g
                key={`line-${s.key}`}
                style={{ opacity: dimmed ? 0.24 : 1 }}
                className="transition-opacity spring-effects-fast"
              >
                {pts.length > 1 && (
                  <path
                    d={pathD}
                    fill="none"
                    stroke={s.color}
                    strokeWidth={hoveredKey === s.key ? strokeWidth + 0.75 : strokeWidth}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeDasharray={s.dashed ? "6 5" : undefined}
                  />
                )}

                {/* Resting dots (or single-point dot) */}
                {(showDots || pts.length === 1) &&
                  pts.map((pt, i) => {
                    if (activeIndex === i) return null;
                    if (marker === "shape") {
                      return (
                        <g key={i} transform={`translate(${r2(pt.x - 5)}, ${r2(pt.y - 5)}) scale(0.1)`}>
                          <path
                            d={shapePaths[s.shape]}
                            fill={s.color}
                            className="stroke-surface"
                            strokeWidth={18}
                            paintOrder="stroke"
                          />
                        </g>
                      );
                    }
                    return (
                      <circle
                        key={i}
                        cx={r2(pt.x)}
                        cy={r2(pt.y)}
                        r={3.5}
                        fill={s.color}
                        className="stroke-surface"
                        strokeWidth={2}
                      />
                    );
                  })}

                {/* Active halo + marker */}
                {activeIndex !== null && pts[activeIndex] && (
                  <g>
                    <circle
                      cx={r2(pts[activeIndex].x)}
                      cy={r2(pts[activeIndex].y)}
                      r={10}
                      fill={s.color}
                      fillOpacity={0.18}
                    />
                    {marker === "shape" ? (
                      <g transform={`translate(${r2(pts[activeIndex].x - 6)}, ${r2(pts[activeIndex].y - 6)}) scale(0.12)`}>
                        <path
                          d={shapePaths[s.shape]}
                          fill={s.color}
                          className="stroke-surface"
                          strokeWidth={18}
                          paintOrder="stroke"
                        />
                      </g>
                    ) : (
                      <circle
                        cx={r2(pts[activeIndex].x)}
                        cy={r2(pts[activeIndex].y)}
                        r={5}
                        fill={s.color}
                        className="stroke-surface"
                        strokeWidth={2.5}
                      />
                    )}
                  </g>
                )}
              </g>
            );
          })}
        </svg>

        {showTooltip && (
          <ChartTooltipOverlay
            payload={activePayload}
            anchorX={anchorX}
            anchorY={anchorY}
            containerWidth={width}
            containerHeight={height}
            showTotal={stacked && mode === "area"}
            formatValue={fmtVal}
            renderTooltip={renderTooltip}
          />
        )}
      </div>

      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {makeLiveAnnouncement(activePayload)}
      </div>

      <ChartDataTable
        caption={plotLabel}
        indexLabel={index}
        columns={visible.map((s) => ({ key: s.key, label: s.label }))}
        rows={data.map((datum) => ({
          label: fmtLbl(String(datum[index] ?? "")),
          values: visible.map((s) => fmtVal(toNumeric(datum[s.key]), s.key)),
        }))}
      />
    </div>
  );
}

export function AreaChart(props: AreaChartProps) {
  return <XYChartBase {...props} mode="area" />;
}

export function LineChart(props: LineChartProps) {
  return <XYChartBase {...props} mode="line" />;
}

// ---------------------------------------------------------------------------
// BarChart (vertical & horizontal, grouped & stacked)
// ---------------------------------------------------------------------------

export interface BarChartProps extends CartesianChartBaseProps {
  /** Bar orientation: vertical columns (`vertical`, default) or horizontal rows (`horizontal`). */
  layout?: "vertical" | "horizontal";
  /** Stack series within each category instead of placing them side by side. */
  stacked?: boolean;
  /** Corner radius in px for expressive rounded bar caps. */
  radius?: number;
  /** Gap in px between grouped bars inside a category. */
  barGap?: number;
  /** Display formatted numeric labels at the end of each bar. */
  showValues?: boolean;
}

export function BarChart({
  data,
  index,
  series: seriesProp,
  layout = "vertical",
  stacked = false,
  height = 260,
  radius = 8,
  barGap = 4,
  showValues = false,
  showGrid = true,
  showXAxis = true,
  showYAxis = true,
  showTooltip = true,
  tickCount = 4,
  yAxisFormatter = formatCompact,
  xAxisFormatter,
  valueFormatter: localValueFmt,
  labelFormatter: localLabelFmt,
  renderTooltip,
  onPointClick,
  emptyText = "No data to display",
  "aria-label": ariaLabel,
  motion,
  className,
}: BarChartProps) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const width = useContainerWidth(containerRef, 600);
  const { all, visible, ctx } = useResolvedSeries(seriesProp);
  const [activeIndex, setActiveIndex] = React.useState<number | null>(null);

  const fmtVal = React.useCallback(
    (v: number, key?: string) => (localValueFmt ? localValueFmt(v, key) : ctx ? ctx.formatValue(v, key) : formatNumber(v)),
    [localValueFmt, ctx],
  );
  const fmtLbl = React.useCallback(
    (l: string) => (localLabelFmt ? localLabelFmt(l) : ctx ? ctx.formatLabel(l) : l),
    [localLabelFmt, ctx],
  );

  const scale = React.useMemo(() => {
    let minV = 0;
    let maxV = 0;
    for (const datum of data) {
      if (stacked) {
        let pos = 0;
        let neg = 0;
        for (const s of visible) {
          const val = toNumeric(datum[s.key]);
          if (val >= 0) pos += val;
          else neg += val;
        }
        maxV = Math.max(maxV, pos);
        minV = Math.min(minV, neg);
      } else {
        for (const s of visible) {
          const val = toNumeric(datum[s.key]);
          maxV = Math.max(maxV, val);
          minV = Math.min(minV, val);
        }
      }
    }
    return niceDomain(minV, maxV, tickCount, true);
  }, [data, visible, stacked, tickCount]);

  const isHorizontal = layout === "horizontal";

  const padTop = showValues && !isHorizontal ? 24 : 12;
  const padRight = showValues && isHorizontal ? 44 : 16;
  const padBottom = showXAxis ? 30 : 12;

  const maxCategoryChars = Math.max(
    3,
    ...data.map((d) => {
      const raw = String(d[index] ?? "");
      return (xAxisFormatter ? xAxisFormatter(raw) : raw).length;
    }),
  );
  const maxTickChars = Math.max(2, ...scale.ticks.map((t) => yAxisFormatter(t).length));
  const padLeft = isHorizontal
    ? showYAxis
      ? Math.max(56, Math.min(116, maxCategoryChars * 7.2 + 16))
      : 12
    : showYAxis
      ? Math.max(36, Math.min(72, maxTickChars * 7.5 + 14))
      : 12;

  const plotW = Math.max(40, width - padLeft - padRight);
  const plotH = Math.max(40, height - padTop - padBottom);
  const span = scale.max - scale.min || 1;

  const valToPos = (v: number) =>
    isHorizontal
      ? padLeft + ((v - scale.min) / span) * plotW
      : padTop + plotH - ((v - scale.min) / span) * plotH;

  const zeroPos = valToPos(Math.max(scale.min, Math.min(scale.max, 0)));
  const categoryCount = Math.max(1, data.length);
  const bandSize = (isHorizontal ? plotH : plotW) / categoryCount;
  const bandInset = Math.min(bandSize * 0.16, 12);
  const usableBand = Math.max(6, bandSize - bandInset * 2);

  const xTickStep = React.useMemo(() => {
    if (isHorizontal || data.length <= 2) return 1;
    const avgChars =
      data.reduce((sum, d) => {
        const raw = String(d[index] ?? "");
        return sum + (xAxisFormatter ? xAxisFormatter(raw) : raw).length;
      }, 0) / data.length;
    const minSlot = Math.max(30, avgChars * 7.5 + 12);
    const maxLabels = Math.max(2, Math.floor(plotW / minSlot));
    return Math.max(1, Math.ceil(data.length / maxLabels));
  }, [isHorizontal, data, index, xAxisFormatter, plotW]);

  const handlePointer = (event: React.PointerEvent<HTMLDivElement>) => {
    if (data.length === 0) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const coord = isHorizontal ? event.clientY - rect.top - padTop : event.clientX - rect.left - padLeft;
    const axisLen = isHorizontal ? plotH : plotW;
    const clamped = Math.max(0, Math.min(axisLen - 0.01, coord));
    const idx = Math.floor((clamped / axisLen) * data.length);
    setActiveIndex(Math.max(0, Math.min(data.length - 1, idx)));
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (data.length === 0) return;
    const nextKey = isHorizontal ? "ArrowDown" : "ArrowRight";
    const prevKey = isHorizontal ? "ArrowUp" : "ArrowLeft";
    if (event.key === nextKey || event.key === "ArrowRight" || event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((prev) => (prev === null ? 0 : Math.min(data.length - 1, prev + 1)));
    } else if (event.key === prevKey || event.key === "ArrowLeft" || event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((prev) => (prev === null ? data.length - 1 : Math.max(0, prev - 1)));
    } else if (event.key === "Home") {
      event.preventDefault();
      setActiveIndex(0);
    } else if (event.key === "End") {
      event.preventDefault();
      setActiveIndex(data.length - 1);
    } else if (event.key === "Escape") {
      setActiveIndex(null);
    } else if ((event.key === "Enter" || event.key === " ") && activeIndex !== null && onPointClick) {
      const item = data[activeIndex];
      if (item) {
        event.preventDefault();
        onPointClick(item, activeIndex);
      }
    }
  };

  const activePayload = React.useMemo<ChartTooltipPayload | null>(() => {
    if (activeIndex === null || !data[activeIndex] || visible.length === 0) return null;
    const datum = data[activeIndex];
    const rawLabel = String(datum[index] ?? "");
    const items: ChartTooltipSeriesItem[] = visible.map((s) => {
      const val = toNumeric(datum[s.key]);
      return {
        key: s.key,
        label: s.label,
        value: val,
        formattedValue: fmtVal(val, s.key),
        color: s.color,
        shape: s.shape,
      };
    });
    const total = items.reduce((acc, item) => acc + item.value, 0);
    return { label: rawLabel, formattedLabel: fmtLbl(rawLabel), index: activeIndex, datum, items, total };
  }, [activeIndex, data, index, visible, fmtVal, fmtLbl]);

  if (data.length === 0) {
    return <ChartEmptyState message={emptyText} height={height} />;
  }
  if (visible.length === 0) {
    return (
      <ChartEmptyState
        message="All series are hidden"
        canReset={all.length > 0 && Boolean(ctx)}
        onReset={ctx?.resetSeries}
        height={height}
      />
    );
  }

  const plotLabel = ariaLabel ?? "Bar chart";
  const hoveredKey = ctx?.hoveredSeries ?? null;

  const anchorX =
    activeIndex !== null
      ? isHorizontal
        ? padLeft + plotW * 0.55
        : padLeft + activeIndex * bandSize + bandSize / 2
      : 0;
  const anchorY =
    activeIndex !== null
      ? isHorizontal
        ? padTop + activeIndex * bandSize + bandSize / 2
        : padTop + 16
      : padTop;

  const segmentGap = stacked ? 2 : 0;

  return (
    <div
      ref={containerRef}
      data-slot="bar-chart"
      data-layout={layout}
      data-motion={motion ?? ctx?.motion}
      className={cn("relative w-full select-none", className)}
    >
      <div
        data-slot="chart-plot"
        role="group"
        aria-roledescription="interactive chart"
        aria-label={`${plotLabel}. Use arrow keys to inspect categories.`}
        tabIndex={0}
        onPointerMove={handlePointer}
        onPointerDown={handlePointer}
        onPointerLeave={() => setActiveIndex(null)}
        onClick={() => {
          if (activeIndex !== null && data[activeIndex]) onPointClick?.(data[activeIndex], activeIndex);
        }}
        onKeyDown={handleKeyDown}
        onBlur={() => setActiveIndex(null)}
        className={cn(
          "focus-ring relative w-full touch-pan-y rounded-shape-medium",
          onPointClick && "cursor-pointer",
        )}
        style={{ height }}
      >
        <svg
          width="100%"
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          aria-hidden="true"
          className="block overflow-visible"
        >
          {/* Gridlines */}
          {showGrid &&
            scale.ticks.map((tick) => {
              const pos = r2(valToPos(tick));
              const isZero = tick === 0 && scale.min < 0;
              return isHorizontal ? (
                <line
                  key={tick}
                  x1={pos}
                  y1={padTop}
                  x2={pos}
                  y2={padTop + plotH}
                  className={isZero ? "stroke-outline/60" : "stroke-outline-variant/50"}
                  strokeWidth={1}
                  strokeDasharray={isZero ? undefined : "3 4"}
                />
              ) : (
                <line
                  key={tick}
                  x1={padLeft}
                  y1={pos}
                  x2={width - padRight}
                  y2={pos}
                  className={isZero ? "stroke-outline/60" : "stroke-outline-variant/50"}
                  strokeWidth={1}
                  strokeDasharray={isZero ? undefined : "3 4"}
                />
              );
            })}

          {/* Value axis tick labels */}
          {!isHorizontal &&
            showYAxis &&
            scale.ticks.map((tick) => (
              <text
                key={tick}
                x={padLeft - 10}
                y={r2(valToPos(tick))}
                textAnchor="end"
                dominantBaseline="middle"
                className="fill-on-surface-variant text-label-small tabular-nums"
              >
                {yAxisFormatter(tick)}
              </text>
            ))}

          {isHorizontal &&
            showXAxis &&
            scale.ticks.map((tick) => (
              <text
                key={tick}
                x={r2(valToPos(tick))}
                y={height - 8}
                textAnchor="middle"
                className="fill-on-surface-variant text-label-small tabular-nums"
              >
                {yAxisFormatter(tick)}
              </text>
            ))}

          {/* Active category highlight band */}
          {activeIndex !== null &&
            (isHorizontal ? (
              <rect
                x={padLeft}
                y={r2(padTop + activeIndex * bandSize + 2)}
                width={plotW}
                height={Math.max(4, bandSize - 4)}
                rx={10}
                className="fill-surface-container-highest/55 transition-opacity spring-effects-fast"
              />
            ) : (
              <rect
                x={r2(padLeft + activeIndex * bandSize + 2)}
                y={padTop}
                width={Math.max(4, bandSize - 4)}
                height={plotH}
                rx={10}
                className="fill-surface-container-highest/55 transition-opacity spring-effects-fast"
              />
            ))}

          {/* Bars */}
          {data.map((datum, catIdx) => {
            const bandStart = (isHorizontal ? padTop : padLeft) + catIdx * bandSize + bandInset;
            const catDimmed = activeIndex !== null && activeIndex !== catIdx;

            const rawLabel = String(datum[index] ?? "");
            const catText = xAxisFormatter ? xAxisFormatter(rawLabel) : rawLabel;
            const clippedCat = isHorizontal && catText.length > 14 ? `${catText.slice(0, 13)}…` : catText;

            if (stacked) {
              let posAcc = 0;
              let negAcc = 0;
              const barThick = Math.min(usableBand, isHorizontal ? 32 : 44);
              const barOffset = (usableBand - barThick) / 2;

              // Find outermost positive & negative segments for expressive outer cap rounding
              let lastPosIdx = -1;
              let lastNegIdx = -1;
              visible.forEach((s, si) => {
                const v = toNumeric(datum[s.key]);
                if (v > 0) lastPosIdx = si;
                if (v < 0) lastNegIdx = si;
              });

              return (
                <g key={`cat-${catIdx}`}>
                  {visible.map((s, si) => {
                    const val = toNumeric(datum[s.key]);
                    if (val === 0) return null;
                    const startVal = val >= 0 ? posAcc : negAcc;
                    const endVal = startVal + val;
                    if (val >= 0) posAcc = endVal;
                    else negAcc = endVal;

                    const seriesDimmed = hoveredKey !== null && hoveredKey !== s.key;
                    const opacity = seriesDimmed ? 0.22 : catDimmed ? 0.45 : 1;
                    const isOuterCap = (val > 0 && si === lastPosIdx) || (val < 0 && si === lastNegIdx);
                    const innerR = Math.min(4, radius);
                    const capR = isOuterCap ? radius : innerR;

                    if (isHorizontal) {
                      const x0 = valToPos(Math.min(startVal, endVal));
                      const x1 = valToPos(Math.max(startVal, endVal));
                      const rawW = x1 - x0;
                      const g = rawW > segmentGap * 3 ? segmentGap / 2 : 0;
                      const rx = x0 + g;
                      const rw = Math.max(1, rawW - g * 2);
                      const ry = bandStart + barOffset;
                      const radii: [number, number, number, number] =
                        val > 0 ? [innerR, capR, capR, innerR] : [capR, innerR, innerR, capR];
                      return (
                        <path
                          key={s.key}
                          d={roundedRectPath(rx, ry, rw, barThick, radii)}
                          fill={s.color}
                          style={{ opacity }}
                          className="transition-opacity spring-effects-fast"
                        />
                      );
                    }

                    const yTop = valToPos(Math.max(startVal, endVal));
                    const yBot = valToPos(Math.min(startVal, endVal));
                    const rawH = yBot - yTop;
                    const g = rawH > segmentGap * 3 ? segmentGap / 2 : 0;
                    const ry = yTop + g;
                    const rh = Math.max(1, rawH - g * 2);
                    const rx = bandStart + barOffset;
                    const radii: [number, number, number, number] =
                      val > 0 ? [capR, capR, innerR, innerR] : [innerR, innerR, capR, capR];
                    return (
                      <path
                        key={s.key}
                        d={roundedRectPath(rx, ry, barThick, rh, radii)}
                        fill={s.color}
                        style={{ opacity }}
                        className="transition-opacity spring-effects-fast"
                      />
                    );
                  })}

                  {/* Optional total label on outer stacked cap */}
                  {showValues && posAcc > 0 && (
                    <text
                      x={r2(isHorizontal ? valToPos(posAcc) + 6 : bandStart + usableBand / 2)}
                      y={r2(isHorizontal ? bandStart + usableBand / 2 : valToPos(posAcc) - 6)}
                      textAnchor={isHorizontal ? "start" : "middle"}
                      dominantBaseline={isHorizontal ? "middle" : undefined}
                      className="fill-on-surface-variant text-label-small tabular-nums"
                    >
                      {yAxisFormatter(posAcc)}
                    </text>
                  )}

                  {/* Category label */}
                  {isHorizontal && showYAxis && (
                    <text
                      x={padLeft - 10}
                      y={r2(bandStart + usableBand / 2)}
                      textAnchor="end"
                      dominantBaseline="middle"
                      className={cn(
                        "text-label-small transition-colors spring-effects-fast",
                        activeIndex === catIdx ? "fill-on-surface font-semibold" : "fill-on-surface-variant",
                      )}
                    >
                      {clippedCat}
                    </text>
                  )}
                  {!isHorizontal && showXAxis && catIdx % xTickStep === 0 && (
                    <text
                      x={r2(bandStart + usableBand / 2)}
                      y={height - 8}
                      textAnchor="middle"
                      className={cn(
                        "text-label-small transition-colors spring-effects-fast",
                        activeIndex === catIdx ? "fill-on-surface font-semibold" : "fill-on-surface-variant",
                      )}
                    >
                      {catText}
                    </text>
                  )}
                </g>
              );
            }

            // Grouped bars
            const count = visible.length;
            const totalGap = barGap * (count - 1);
            const rawEach = Math.max(4, (usableBand - totalGap) / count);
            const eachThick = Math.min(rawEach, isHorizontal ? 26 : 38);
            const groupSpan = eachThick * count + totalGap;
            const groupOffset = (usableBand - groupSpan) / 2;

            return (
              <g key={`cat-${catIdx}`}>
                {visible.map((s, si) => {
                  const val = toNumeric(datum[s.key]);
                  const seriesDimmed = hoveredKey !== null && hoveredKey !== s.key;
                  const opacity = seriesDimmed ? 0.22 : catDimmed ? 0.45 : 1;
                  const offset = bandStart + groupOffset + si * (eachThick + barGap);

                  if (isHorizontal) {
                    const endX = valToPos(val);
                    const rx = Math.min(zeroPos, endX);
                    const rw = Math.max(val === 0 ? 0 : 2, Math.abs(endX - zeroPos));
                    const radii: [number, number, number, number] =
                      val >= 0 ? [2, radius, radius, 2] : [radius, 2, 2, radius];
                    return (
                      <g key={s.key} style={{ opacity }} className="transition-opacity spring-effects-fast">
                        {rw > 0 && <path d={roundedRectPath(rx, offset, rw, eachThick, radii)} fill={s.color} />}
                        {showValues && (
                          <text
                            x={r2(val >= 0 ? rx + rw + 6 : rx - 6)}
                            y={r2(offset + eachThick / 2)}
                            textAnchor={val >= 0 ? "start" : "end"}
                            dominantBaseline="middle"
                            className="fill-on-surface-variant text-label-small tabular-nums"
                          >
                            {yAxisFormatter(val)}
                          </text>
                        )}
                      </g>
                    );
                  }

                  const endY = valToPos(val);
                  const ry = Math.min(zeroPos, endY);
                  const rh = Math.max(val === 0 ? 0 : 2, Math.abs(endY - zeroPos));
                  const radii: [number, number, number, number] =
                    val >= 0 ? [radius, radius, 2, 2] : [2, 2, radius, radius];
                  return (
                    <g key={s.key} style={{ opacity }} className="transition-opacity spring-effects-fast">
                      {rh > 0 && <path d={roundedRectPath(offset, ry, eachThick, rh, radii)} fill={s.color} />}
                      {showValues && (
                        <text
                          x={r2(offset + eachThick / 2)}
                          y={r2(val >= 0 ? ry - 6 : ry + rh + 12)}
                          textAnchor="middle"
                          className="fill-on-surface-variant text-label-small tabular-nums"
                        >
                          {yAxisFormatter(val)}
                        </text>
                      )}
                    </g>
                  );
                })}

                {isHorizontal && showYAxis && (
                  <text
                    x={padLeft - 10}
                    y={r2(bandStart + usableBand / 2)}
                    textAnchor="end"
                    dominantBaseline="middle"
                    className={cn(
                      "text-label-small transition-colors spring-effects-fast",
                      activeIndex === catIdx ? "fill-on-surface font-semibold" : "fill-on-surface-variant",
                    )}
                  >
                    {clippedCat}
                  </text>
                )}
                {!isHorizontal && showXAxis && catIdx % xTickStep === 0 && (
                  <text
                    x={r2(bandStart + usableBand / 2)}
                    y={height - 8}
                    textAnchor="middle"
                    className={cn(
                      "text-label-small transition-colors spring-effects-fast",
                      activeIndex === catIdx ? "fill-on-surface font-semibold" : "fill-on-surface-variant",
                    )}
                  >
                    {catText}
                  </text>
                )}
              </g>
            );
          })}
        </svg>

        {showTooltip && (
          <ChartTooltipOverlay
            payload={activePayload}
            anchorX={anchorX}
            anchorY={anchorY}
            containerWidth={width}
            containerHeight={height}
            showTotal={stacked}
            formatValue={fmtVal}
            renderTooltip={renderTooltip}
          />
        )}
      </div>

      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {makeLiveAnnouncement(activePayload)}
      </div>

      <ChartDataTable
        caption={plotLabel}
        indexLabel={index}
        columns={visible.map((s) => ({ key: s.key, label: s.label }))}
        rows={data.map((datum) => ({
          label: fmtLbl(String(datum[index] ?? "")),
          values: visible.map((s) => fmtVal(toNumeric(datum[s.key]), s.key)),
        }))}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// DonutChart (donut & pie with M3 Expressive gapped rounded segments)
// ---------------------------------------------------------------------------

export interface DonutDatum {
  /** Display name of the segment. */
  name: string;
  /** Positive numeric value. */
  value: number;
  /** Optional key matching an entry in the parent `Chart`'s `config` (enables interactive legend toggling). */
  key?: string;
  /** Optional Expressive color role or CSS color override. */
  color?: ChartColorRole | (string & {});
  /** Optional Material shape swatch override. */
  shape?: MaterialShapeName;
}

export interface DonutChartProps {
  data: DonutDatum[];
  /** Ring (`donut`, default) or full circle (`pie`). */
  variant?: "donut" | "pie";
  /** Outer diameter in px. */
  size?: number;
  /** Ring thickness in px (used when `variant="donut"`). */
  thickness?: number;
  /** Angular gap between slices in degrees. */
  padAngle?: number;
  /** Corner radius of each slice arc in px. */
  cornerRadius?: number;
  /** Primary metric shown inside the donut center at rest. */
  centerValue?: React.ReactNode;
  /** Secondary caption shown beneath `centerValue` at rest. */
  centerLabel?: React.ReactNode;
  /** Keep `centerValue`/`centerLabel` fixed instead of switching to the hovered slice's readout. */
  staticCenter?: boolean;
  /** Show the floating tooltip on slice hover or keyboard focus (defaults to true for `pie` or `staticCenter`, false when the donut center already updates live). */
  showTooltip?: boolean;
  valueFormatter?: (value: number, key?: string) => string;
  renderTooltip?: (payload: ChartTooltipPayload) => React.ReactNode;
  onSliceClick?: (item: DonutDatum, index: number) => void;
  emptyText?: string;
  "aria-label"?: string;
  motion?: MotionProp;
  className?: string;
}

export function DonutChart({
  data,
  variant = "donut",
  size = 220,
  thickness = 28,
  padAngle = 4,
  cornerRadius = 8,
  centerValue,
  centerLabel,
  staticCenter = false,
  showTooltip,
  valueFormatter: localValueFmt,
  renderTooltip,
  onSliceClick,
  emptyText = "No data to display",
  "aria-label": ariaLabel,
  motion,
  className,
}: DonutChartProps) {
  const ctx = useChartContext();
  const [activeIndex, setActiveIndex] = React.useState<number | null>(null);

  const fmtVal = React.useCallback(
    (v: number, key?: string) => (localValueFmt ? localValueFmt(v, key) : ctx ? ctx.formatValue(v, key) : formatNumber(v)),
    [localValueFmt, ctx],
  );

  const configKeys = React.useMemo(() => (ctx ? Object.keys(ctx.config) : []), [ctx]);

  const slices = React.useMemo(() => {
    const resolved = data
      .map((item, idx) => {
        const key = item.key ?? item.name;
        const entry = ctx?.config[key];
        const slotIdx = configKeys.includes(key) ? configKeys.indexOf(key) : idx;
        return {
          raw: item,
          key,
          label: entry?.label ?? item.name,
          value: Math.max(0, Number.isFinite(item.value) ? item.value : 0),
          color: resolveColor(item.color ?? entry?.color, slotIdx),
          shape: resolveShape(item.shape ?? entry?.shape, slotIdx),
          hidden: ctx?.hiddenSeries.has(key) ?? false,
        };
      })
      .filter((s) => !s.hidden && s.value > 0);

    const total = resolved.reduce((acc, s) => acc + s.value, 0);
    const padRad = resolved.length > 1 ? (padAngle * Math.PI) / 180 : 0;
    let cursor = -Math.PI / 2;

    return {
      total,
      items: resolved.map((s) => {
        const share = total > 0 ? s.value / total : 0;
        const rawSweep = share * Math.PI * 2;
        const inset = Math.min(padRad / 2, rawSweep * 0.35);
        const startAngle = cursor + inset;
        const endAngle = cursor + rawSweep - inset;
        const midAngle = cursor + rawSweep / 2;
        cursor += rawSweep;
        return { ...s, share, startAngle, endAngle, midAngle };
      }),
    };
  }, [data, ctx, configKeys, padAngle]);

  const activeSlice = activeIndex !== null ? slices.items[activeIndex] ?? null : null;

  const activePayload = React.useMemo<ChartTooltipPayload | null>(() => {
    if (!activeSlice || activeIndex === null) return null;
    const pct = Math.round(activeSlice.share * 1000) / 10;
    return {
      label: activeSlice.label,
      formattedLabel: `${activeSlice.label} · ${pct}%`,
      index: activeIndex,
      datum: { name: activeSlice.label, value: activeSlice.value },
      items: [
        {
          key: activeSlice.key,
          label: activeSlice.label,
          value: activeSlice.value,
          formattedValue: fmtVal(activeSlice.value, activeSlice.key),
          color: activeSlice.color,
          shape: activeSlice.shape,
        },
      ],
      total: slices.total,
    };
  }, [activeSlice, activeIndex, fmtVal, slices.total]);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const len = slices.items.length;
    if (len === 0) return;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((prev) => (prev === null ? 0 : (prev + 1) % len));
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((prev) => (prev === null ? len - 1 : (prev - 1 + len) % len));
    } else if (event.key === "Home") {
      event.preventDefault();
      setActiveIndex(0);
    } else if (event.key === "End") {
      event.preventDefault();
      setActiveIndex(len - 1);
    } else if (event.key === "Escape") {
      setActiveIndex(null);
    } else if ((event.key === "Enter" || event.key === " ") && activeSlice && activeIndex !== null && onSliceClick) {
      event.preventDefault();
      onSliceClick(activeSlice.raw, activeIndex);
    }
  };

  if (data.length === 0) {
    return <ChartEmptyState message={emptyText} height={size} />;
  }
  if (slices.items.length === 0) {
    return (
      <ChartEmptyState
        message="All slices are hidden"
        canReset={Boolean(ctx)}
        onReset={ctx?.resetSeries}
        height={size}
      />
    );
  }

  const hoverPop = 7;
  const cx = size / 2;
  const cy = size / 2;
  const rOuter = Math.max(24, size / 2 - hoverPop - 2);
  const rInner = variant === "donut" ? Math.max(12, rOuter - thickness) : 0;
  const hoveredKey = ctx?.hoveredSeries ?? null;
  const plotLabel = ariaLabel ?? (variant === "donut" ? "Donut chart" : "Pie chart");

  const tooltipAnchor = activeSlice
    ? polarToCartesian(cx, cy, (rOuter + rInner) / 2, activeSlice.midAngle)
    : { x: cx, y: cy };

  const showDynamicCenter = variant === "donut" && !staticCenter && activeSlice !== null;
  const resolvedCenterVal = showDynamicCenter
    ? fmtVal(activeSlice.value, activeSlice.key)
    : centerValue ?? fmtVal(slices.total);
  const resolvedCenterLbl = showDynamicCenter
    ? `${activeSlice.label} · ${Math.round(activeSlice.share * 100)}%`
    : centerLabel;

  return (
    <div
      data-slot="donut-chart"
      data-variant={variant}
      data-motion={motion ?? ctx?.motion}
      className={cn("relative inline-flex flex-col items-center justify-center select-none", className)}
    >
      <div
        data-slot="chart-plot"
        role="group"
        aria-roledescription="interactive chart"
        aria-label={`${plotLabel}. Use left and right arrow keys to inspect segments.`}
        tabIndex={0}
        onKeyDown={handleKeyDown}
        onBlur={() => setActiveIndex(null)}
        onPointerLeave={() => setActiveIndex(null)}
        className="focus-ring relative flex items-center justify-center rounded-shape-full"
        style={{ width: size, height: size }}
      >
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          aria-hidden="true"
          className="block overflow-visible"
        >
          {slices.items.map((slice, idx) => {
            const isFocused = activeIndex === idx || hoveredKey === slice.key;
            const dimmed =
              (activeIndex !== null && activeIndex !== idx) ||
              (hoveredKey !== null && hoveredKey !== slice.key);
            const offset = isFocused && slices.items.length > 1 ? hoverPop : 0;
            const dx = Math.cos(slice.midAngle) * offset;
            const dy = Math.sin(slice.midAngle) * offset;
            const d = annularSectorPath(cx, cy, rInner, rOuter, slice.startAngle, slice.endAngle, cornerRadius);

            return (
              <path
                key={slice.key}
                d={d}
                fill={slice.color}
                onPointerEnter={() => setActiveIndex(idx)}
                onClick={() => onSliceClick?.(slice.raw, idx)}
                style={{
                  transform: `translate3d(${r2(dx)}px, ${r2(dy)}px, 0)`,
                  opacity: dimmed ? 0.36 : 1,
                }}
                className={cn(
                  "transition-[transform,translate,scale,rotate,opacity] spring-spatial-fast",
                  onSliceClick ? "cursor-pointer" : "cursor-default",
                )}
              />
            );
          })}
        </svg>

        {/* Center readout inside the donut hole */}
        {variant === "donut" && (
          <div
            data-slot="donut-center"
            className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6 text-center"
          >
            <span className="text-headline-small text-on-surface tabular-nums">{resolvedCenterVal}</span>
            {resolvedCenterLbl && (
              <span className="mt-0.5 max-w-full truncate text-label-medium text-on-surface-variant">
                {resolvedCenterLbl}
              </span>
            )}
          </div>
        )}

        {(showTooltip ?? (variant === "pie" || staticCenter)) && (
          <ChartTooltipOverlay
            payload={activePayload}
            anchorX={tooltipAnchor.x}
            anchorY={tooltipAnchor.y}
            containerWidth={size}
            containerHeight={size}
            placement="edge"
            formatValue={fmtVal}
            renderTooltip={renderTooltip}
          />
        )}
      </div>

      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {activeSlice
          ? `${activeSlice.label}: ${fmtVal(activeSlice.value, activeSlice.key)} (${Math.round(activeSlice.share * 100)}%)`
          : ""}
      </div>

      <ChartDataTable
        caption={plotLabel}
        indexLabel="Segment"
        columns={[
          { key: "value", label: "Value" },
          { key: "share", label: "Share" },
        ]}
        rows={slices.items.map((s) => ({
          label: s.label,
          values: [fmtVal(s.value, s.key), `${Math.round(s.share * 1000) / 10}%`],
        }))}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Sparkline (compact inline trendline for metric cards & table cells)
// ---------------------------------------------------------------------------

export interface SparklineProps extends Omit<React.ComponentProps<"div">, "children"> {
  /** Ordered numeric sequence. */
  data: number[];
  /** Optional point labels announced when `interactive` is true. */
  labels?: string[];
  /** Visual style: soft gradient area (`area`, default), crisp `line`, or mini `bar`. */
  variant?: "area" | "line" | "bar";
  /** Expressive color role or CSS color. */
  color?: ChartColorRole | (string & {});
  /** Interpolation curve for `area` and `line`. */
  curve?: ChartCurve;
  /** Height in px. */
  height?: number;
  /** Optional fixed width in px (defaults to filling its container). */
  width?: number;
  /** Enable pointer hover and keyboard scrubbing with a compact floating readout. */
  interactive?: boolean;
  valueFormatter?: (value: number) => string;
  motion?: MotionProp;
}

export function Sparkline({
  data,
  labels,
  variant = "area",
  color = "primary",
  curve = "monotone",
  height = 40,
  width: fixedWidth,
  interactive = false,
  valueFormatter = formatNumber,
  motion,
  className,
  "aria-label": ariaLabel,
  ...props
}: SparklineProps) {
  const ref = React.useRef<HTMLDivElement>(null);
  const measuredWidth = useContainerWidth(ref, fixedWidth ?? 140);
  const width = fixedWidth ?? measuredWidth;
  const uid = React.useId().replace(/:/g, "");
  const [activeIndex, setActiveIndex] = React.useState<number | null>(null);

  const strokeColor = resolveColor(color, 0);
  const clean = data.map((n) => (Number.isFinite(n) ? n : 0));

  const minVal = clean.length ? Math.min(...clean) : 0;
  const maxVal = clean.length ? Math.max(...clean) : 1;
  const isFlat = minVal === maxVal;
  const pad = 4;
  const plotW = Math.max(12, width - pad * 2);
  const plotH = Math.max(8, height - pad * 2);

  const xAt = (i: number) => (clean.length <= 1 ? pad + plotW / 2 : pad + (i / (clean.length - 1)) * plotW);
  const yAt = (v: number) => {
    if (isFlat) return pad + plotH / 2;
    return pad + plotH - ((v - minVal) / (maxVal - minVal)) * plotH;
  };

  const pts: Pt[] = clean.map((v, i) => ({ x: xAt(i), y: yAt(v) }));
  const baselinePts: Pt[] = clean.map((_, i) => ({ x: xAt(i), y: height - pad }));

  const handlePointer = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!interactive || clean.length === 0) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const relX = Math.max(0, Math.min(plotW, event.clientX - rect.left - pad));
    const idx =
      variant === "bar"
        ? Math.min(clean.length - 1, Math.floor((relX / plotW) * clean.length))
        : clean.length <= 1
          ? 0
          : Math.round((relX / plotW) * (clean.length - 1));
    setActiveIndex(Math.max(0, Math.min(clean.length - 1, idx)));
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (!interactive || clean.length === 0) return;
    if (event.key === "ArrowRight") {
      event.preventDefault();
      setActiveIndex((p) => (p === null ? 0 : Math.min(clean.length - 1, p + 1)));
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      setActiveIndex((p) => (p === null ? clean.length - 1 : Math.max(0, p - 1)));
    } else if (event.key === "Escape") {
      setActiveIndex(null);
    }
  };

  const barStep = clean.length ? plotW / clean.length : plotW;
  const barW = Math.max(2, barStep - 2);
  const minBarDomain = Math.min(0, minVal);
  const barSpan = maxVal - minBarDomain || 1;

  const activePt = activeIndex !== null ? pts[activeIndex] ?? null : null;
  const activeBarX = activeIndex !== null ? pad + activeIndex * barStep + barStep / 2 : 0;
  const activeValue = activeIndex !== null ? clean[activeIndex] ?? null : null;
  const activeLabel = activeIndex !== null ? labels?.[activeIndex] : undefined;
  const firstVal = clean[0];
  const lastVal = clean[clean.length - 1];

  return (
    <div
      ref={ref}
      data-slot="sparkline"
      data-variant={variant}
      data-motion={motion}
      role={interactive ? "group" : "img"}
      aria-roledescription={interactive ? "interactive sparkline" : undefined}
      aria-label={
        ariaLabel ??
        (firstVal !== undefined && lastVal !== undefined
          ? `Trend from ${valueFormatter(firstVal)} to ${valueFormatter(lastVal)}`
          : "Empty sparkline")
      }
      tabIndex={interactive ? 0 : undefined}
      onPointerMove={interactive ? handlePointer : undefined}
      onPointerDown={interactive ? handlePointer : undefined}
      onPointerLeave={interactive ? () => setActiveIndex(null) : undefined}
      onKeyDown={interactive ? handleKeyDown : undefined}
      onBlur={interactive ? () => setActiveIndex(null) : undefined}
      className={cn(
        "relative inline-block align-middle select-none",
        !fixedWidth && "w-full",
        interactive && "focus-ring cursor-crosshair rounded-shape-small",
        className,
      )}
      style={{ width: fixedWidth, height }}
      {...props}
    >
      <svg
        width="100%"
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        aria-hidden="true"
        className="block overflow-visible"
      >
        {variant === "area" && (
          <defs>
            <linearGradient id={`${uid}-spark`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={strokeColor} stopOpacity={0.28} />
              <stop offset="100%" stopColor={strokeColor} stopOpacity={0} />
            </linearGradient>
          </defs>
        )}

        {variant === "bar" ? (
          clean.map((val, i) => {
            const h = Math.max(2, ((val - minBarDomain) / barSpan) * plotH);
            const x = pad + i * barStep + 1;
            const y = height - pad - h;
            const dimmed = activeIndex !== null && activeIndex !== i;
            return (
              <path
                key={i}
                d={roundedRectPath(x, y, barW, h, [3, 3, 1, 1])}
                fill={strokeColor}
                style={{ opacity: dimmed ? 0.38 : 1 }}
                className="transition-opacity spring-effects-fast"
              />
            );
          })
        ) : (
          <>
            {variant === "area" && pts.length > 1 && (
              <path d={buildAreaPath(pts, baselinePts, curve)} fill={`url(#${uid}-spark)`} />
            )}
            {pts.length > 1 && (
              <path
                d={buildLinePath(pts, curve)}
                fill="none"
                stroke={strokeColor}
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
            {activePt && (
              <>
                <circle cx={r2(activePt.x)} cy={r2(activePt.y)} r={6} fill={strokeColor} fillOpacity={0.2} />
                <circle
                  cx={r2(activePt.x)}
                  cy={r2(activePt.y)}
                  r={3.25}
                  fill={strokeColor}
                  className="stroke-surface"
                  strokeWidth={1.75}
                />
              </>
            )}
          </>
        )}
      </svg>

      {interactive && activeValue !== null && (
        <span
          data-slot="sparkline-tooltip"
          className="pointer-events-none absolute -top-7 left-0 z-20 -translate-x-1/2 rounded-shape-small border border-outline-variant/60 bg-surface-container-highest px-2 py-0.5 text-label-small whitespace-nowrap text-on-surface shadow-elevation-1 tabular-nums"
          style={{
            left: `${Math.max(24, Math.min(width - 24, variant === "bar" ? activeBarX : (activePt?.x ?? width / 2)))}px`,
          }}
        >
          {activeLabel ? `${activeLabel}: ` : ""}
          {valueFormatter(activeValue)}
        </span>
      )}

      {interactive && (
        <span className="sr-only" aria-live="polite" aria-atomic="true">
          {activeValue !== null ? `${activeLabel ? `${activeLabel} ` : ""}${valueFormatter(activeValue)}` : ""}
        </span>
      )}
    </div>
  );
}
