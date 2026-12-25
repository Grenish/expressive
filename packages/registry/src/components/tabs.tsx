"use client";

import * as React from "react";
import { Tabs as BaseTabs } from "@base-ui/react/tabs";
import { type MaterialShapeName, shapeMask } from "@/registry/tokens/material-shapes";
import { cn } from "@/registry/lib/utils";
import type { MotionProp } from "@/registry/lib/use-motion";
import { type SoftMotion, resolveScheme, useComposedRef, useFluidPress, useSoftMotion } from "@/registry/lib/use-fluid";
import { type GooPlace, GooTravel } from "@/registry/lib/goo-travel";
import { boundsOf, cornerOf } from "@/registry/lib/use-goo";
import { useReducedMotion } from "@/registry/lib/use-reduced-motion";

/*
 * Tabs organize content into views at the same level.
 *
 * Variants:
 *   primary    M3 primary tabs under a top app bar; short rounded bar hugs the label
 *   secondary  M3 secondary tabs dividing one area; thin bar spans the full tab
 *   pill       borderless row with a gliding tonal capsule behind the active tab
 *   segmented  recessed capsule track with a lifted surface thumb sliding inside
 *   floating   elevated floating island with a bold primary active pill
 *   morph      connected tiles whose corners morph from rounded-rect to full pill on selection
 *   folder     sculpted index tabs with concave bottom fillets that merge into the panel below
 *   wavy       M3 Expressive sculpted sine-wave indicator gliding under the active label
 *   shape      borderless editorial tabs anchored by a rolling Material shape emblem
 *
 * All variants adapt to Base UI's `orientation="vertical"` and `scrollable`.
 */

export const Tabs = BaseTabs.Root;

export type TabsVariant = "primary" | "secondary" | "pill" | "segmented" | "floating" | "morph" | "folder" | "wavy" | "shape";

interface TabsContextValue {
  variant: TabsVariant;
  motion?: MotionProp;
}

const TabsContext = React.createContext<TabsContextValue>({ variant: "primary" });

const SURFACE_VARIANTS = new Set<TabsVariant>(["pill", "segmented", "floating", "folder"]);
/** Indicators that are one solid shape, so gooey motion can pull them apart. */
const GOO_VARIANTS = new Set<TabsVariant>(["primary", "secondary", "pill", "segmented", "floating"]);
/** How fat a bead a thin underline gathers into while it travels. */
const UNDERLINE_BEAD = 18;
const HUG_VARIANTS = new Set<TabsVariant>(["pill", "floating", "folder"]);

// M3 Expressive sine-wave masks for the `wavy` indicator (horizontal and vertical).
const WAVE_LENGTH = 22;
const WAVE_HEIGHT = 7;
const WAVE_STROKE = 2.5;

const horizontalWaveMask = `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns='http://www.w3.org/2000/svg' width='${WAVE_LENGTH}' height='${WAVE_HEIGHT}' viewBox='0 0 ${WAVE_LENGTH} ${WAVE_HEIGHT}'><path d='M0 ${WAVE_HEIGHT / 2} Q ${WAVE_LENGTH / 4} 0 ${WAVE_LENGTH / 2} ${WAVE_HEIGHT / 2} T ${WAVE_LENGTH} ${WAVE_HEIGHT / 2}' fill='none' stroke='black' stroke-width='${WAVE_STROKE}' stroke-linecap='round'/></svg>`,
)}")`;

const verticalWaveMask = `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns='http://www.w3.org/2000/svg' width='${WAVE_HEIGHT}' height='${WAVE_LENGTH}' viewBox='0 0 ${WAVE_HEIGHT} ${WAVE_LENGTH}'><path d='M${WAVE_HEIGHT / 2} 0 Q 0 ${WAVE_LENGTH / 4} ${WAVE_HEIGHT / 2} ${WAVE_LENGTH / 2} T ${WAVE_HEIGHT / 2} ${WAVE_LENGTH}' fill='none' stroke='black' stroke-width='${WAVE_STROKE}' stroke-linecap='round'/></svg>`,
)}")`;

const listVariants: Record<TabsVariant, string> = {
  primary: "border-b border-outline-variant data-[orientation=vertical]:border-b-0 data-[orientation=vertical]:border-e",
  secondary: "border-b border-outline-variant data-[orientation=vertical]:border-b-0 data-[orientation=vertical]:border-e",
  pill: "items-center gap-1",
  segmented:
    "items-center gap-0.5 rounded-shape-full border border-outline-variant/40 bg-surface-container-high p-1 dark:bg-surface-container-low data-[orientation=vertical]:rounded-shape-extra-large",
  floating:
    "inline-flex w-fit max-w-full items-center gap-1 rounded-shape-full border border-outline-variant/40 bg-surface-container p-1.5 shadow-elevation-2 data-[orientation=vertical]:rounded-shape-extra-large",
  morph: "items-center gap-0.5",
  folder:
    "items-end rounded-t-shape-large bg-surface-container-high px-3 pt-2 [--ex-folder-bg:var(--ex-color-surface)] data-[orientation=vertical]:items-stretch data-[orientation=vertical]:rounded-t-shape-none data-[orientation=vertical]:rounded-s-shape-large data-[orientation=vertical]:px-0 data-[orientation=vertical]:py-3 data-[orientation=vertical]:ps-2",
  wavy: "border-b border-outline-variant/50 data-[orientation=vertical]:border-b-0 data-[orientation=vertical]:border-e",
  shape: "items-center",
};

const indicatorVariants: Record<Exclude<TabsVariant, "morph">, string> = {
  primary: [
    "bottom-0 left-0 h-0.75 rounded-t-shape-full bg-primary transition-[transform,translate,scale,rotate,width,height] spring-spatial-fast",
    "group-data-[orientation=vertical]/tabs-list:top-0 group-data-[orientation=vertical]/tabs-list:bottom-auto group-data-[orientation=vertical]/tabs-list:left-auto group-data-[orientation=vertical]/tabs-list:right-0",
    "group-data-[orientation=vertical]/tabs-list:h-auto group-data-[orientation=vertical]/tabs-list:w-0.75 group-data-[orientation=vertical]/tabs-list:rounded-t-shape-none group-data-[orientation=vertical]/tabs-list:rounded-s-shape-full",
  ].join(" "),
  secondary: [
    "bottom-0 left-0 h-0.5 bg-primary transition-[transform,translate,scale,rotate,width,height] spring-spatial-fast",
    "group-data-[orientation=vertical]/tabs-list:top-0 group-data-[orientation=vertical]/tabs-list:bottom-auto group-data-[orientation=vertical]/tabs-list:left-auto group-data-[orientation=vertical]/tabs-list:right-0",
    "group-data-[orientation=vertical]/tabs-list:h-auto group-data-[orientation=vertical]/tabs-list:w-0.5",
  ].join(" "),
  pill: "top-0 left-0 z-0 rounded-shape-full bg-secondary-container transition-[transform,translate,scale,rotate,width,height] spring-spatial-fast group-data-[orientation=vertical]/tabs-list:rounded-shape-large",
  segmented:
    "top-0 left-0 z-0 rounded-shape-full bg-surface-container-lowest shadow-elevation-1 transition-[transform,translate,scale,rotate,width,height] spring-spatial-fast dark:bg-surface-container-highest group-data-[orientation=vertical]/tabs-list:rounded-shape-large",
  floating:
    "top-0 left-0 z-0 rounded-shape-full bg-primary transition-[transform,translate,scale,rotate,width,height] spring-spatial-fast group-data-[orientation=vertical]/tabs-list:rounded-shape-large",
  folder: [
    "top-0 left-0 z-0 bg-(--ex-folder-bg) rounded-t-shape-medium transition-[transform,translate,scale,rotate,width,height] spring-spatial-fast",
    // Concave outer fillets that seamlessly merge the rising folder tab into the panel below.
    "before:pointer-events-none before:absolute before:bottom-0 before:-left-3 before:size-3 before:content-[''] before:bg-[radial-gradient(circle_at_0_0,transparent_11.5px,var(--ex-folder-bg)_12.25px)]",
    "after:pointer-events-none after:absolute after:bottom-0 after:-right-3 after:size-3 after:content-[''] after:bg-[radial-gradient(circle_at_100%_0,transparent_11.5px,var(--ex-folder-bg)_12.25px)]",
    // Vertical orientation: tab rises to the end edge with top/bottom concave fillets.
    "group-data-[orientation=vertical]/tabs-list:rounded-t-shape-none group-data-[orientation=vertical]/tabs-list:rounded-s-shape-medium",
    "group-data-[orientation=vertical]/tabs-list:before:bottom-auto group-data-[orientation=vertical]/tabs-list:before:left-auto group-data-[orientation=vertical]/tabs-list:before:right-0 group-data-[orientation=vertical]/tabs-list:before:-top-3",
    "group-data-[orientation=vertical]/tabs-list:after:right-0 group-data-[orientation=vertical]/tabs-list:after:-bottom-3 group-data-[orientation=vertical]/tabs-list:after:bg-[radial-gradient(circle_at_0_100%,transparent_11.5px,var(--ex-folder-bg)_12.25px)]",
  ].join(" "),
  wavy: [
    "bottom-px left-0 h-[7px] rounded-shape-full bg-primary transition-[transform,translate,scale,rotate,width,height] spring-spatial-fast",
    "group-data-[orientation=vertical]/tabs-list:top-0 group-data-[orientation=vertical]/tabs-list:bottom-auto group-data-[orientation=vertical]/tabs-list:left-auto group-data-[orientation=vertical]/tabs-list:right-px",
    "group-data-[orientation=vertical]/tabs-list:h-auto group-data-[orientation=vertical]/tabs-list:w-[7px]",
  ].join(" "),
  shape: [
    "bottom-0.5 left-0 z-0 size-3 bg-primary transition-transform spring-spatial-default",
    "group-data-[orientation=vertical]/tabs-list:top-0 group-data-[orientation=vertical]/tabs-list:bottom-auto group-data-[orientation=vertical]/tabs-list:left-2",
  ].join(" "),
};

/*
 * `morph` drives each tab's four corners from CSS variables so pill outer ends
 * never fight press and active states (see button-group.tsx). Using a concrete
 * pill radius (`--ex-control-height / 2`) keeps spring corner animations smooth.
 */
const morphTabClasses = [
  "h-(--ex-control-height) px-4 text-label-large [--ex-control-height:2.75rem]",
  "[--ex-corner-pill:calc(var(--ex-control-height)/2)]",
  "[--ex-corner-inner:var(--ex-shape-corner-small)] [--ex-corner-pressed:var(--ex-shape-corner-extra-small)]",
  "[--ex-corner-start:var(--ex-corner-inner)] [--ex-corner-end:var(--ex-corner-inner)]",
  "first:[--ex-corner-start:var(--ex-corner-pill)] last:[--ex-corner-end:var(--ex-corner-pill)]",
  "[border-start-start-radius:var(--ex-corner-start)] [border-end-start-radius:var(--ex-corner-start)]",
  "[border-start-end-radius:var(--ex-corner-end)] [border-end-end-radius:var(--ex-corner-end)]",
  "data-[orientation=vertical]:[border-start-start-radius:var(--ex-corner-start)] data-[orientation=vertical]:[border-start-end-radius:var(--ex-corner-start)]",
  "data-[orientation=vertical]:[border-end-start-radius:var(--ex-corner-end)] data-[orientation=vertical]:[border-end-end-radius:var(--ex-corner-end)]",
  "active:[--ex-corner-inner:var(--ex-corner-pressed)] data-active:[--ex-corner-inner:var(--ex-corner-pill)]",
  "bg-surface-container text-on-surface-variant",
  "data-active:bg-primary data-active:text-on-primary",
  "transition-[border-radius,background-color,color] spring-spatial-fast",
  "[&_svg]:size-5",
].join(" ");

const tabVariants: Record<TabsVariant, string> = {
  primary: "h-12 px-4 text-title-small transition-colors spring-effects-fast data-active:text-primary [&_svg]:size-6",
  secondary: "h-12 px-4 text-title-small transition-colors spring-effects-fast data-active:text-on-surface [&_svg]:size-6",
  pill: "h-10 rounded-shape-full px-4 text-label-large transition-colors spring-effects-fast data-active:text-on-secondary-container data-[orientation=vertical]:rounded-shape-large [&_svg]:size-5",
  segmented:
    "h-9 rounded-shape-full px-4 text-label-large transition-colors spring-effects-fast data-active:text-on-surface data-[orientation=vertical]:h-10 data-[orientation=vertical]:rounded-shape-large [&_svg]:size-5",
  floating:
    "h-10 rounded-shape-full px-4 text-label-large transition-colors spring-effects-fast data-active:text-on-primary data-[orientation=vertical]:rounded-shape-large [&_svg]:size-5",
  morph: morphTabClasses,
  folder: [
    "h-10 rounded-t-shape-medium px-4 text-label-large transition-colors spring-effects-fast data-active:text-on-surface",
    "[&[data-active]_[data-slot=tab-icon]]:text-primary",
    "data-[orientation=vertical]:rounded-t-shape-none data-[orientation=vertical]:rounded-s-shape-medium [&_svg]:size-5",
  ].join(" "),
  wavy: "h-12 px-4 pb-1.5 text-title-small transition-colors spring-effects-fast data-active:text-primary data-[orientation=vertical]:pe-5 data-[orientation=vertical]:pb-0 [&_svg]:size-5",
  shape: [
    "h-12 rounded-shape-medium px-4 pt-1 pb-3 text-title-small transition-colors spring-effects-fast",
    "data-active:text-on-surface data-active:text-title-small-emphasized",
    "data-[orientation=vertical]:h-11 data-[orientation=vertical]:justify-start data-[orientation=vertical]:py-0 data-[orientation=vertical]:ps-7 [&_svg]:size-5",
  ].join(" "),
};

export interface TabsListProps extends Omit<BaseTabs.List.Props, "className"> {
  variant?: TabsVariant;
  /** Material shape for `variant="shape"`. Defaults to `"clover-4"`. */
  shape?: MaterialShapeName;
  /** Let the row scroll sideways, with tabs sized to their labels. Use for more than four or five tabs. */
  scrollable?: boolean;
  motion?: MotionProp;
  className?: string;
}

/** Positions the active indicator for horizontal and vertical tabs across all indicator-driven variants. */
function useIndicator(
  list: React.RefObject<HTMLDivElement | null>,
  indicator: React.RefObject<HTMLSpanElement | null>,
  variant: TabsVariant,
  motion?: MotionProp,
) {
  const reducedMotion = useReducedMotion();
  const softFor = useSoftMotion(motion);

  React.useLayoutEffect(() => {
    if (variant === "morph") return;
    const root = list.current;
    const bar = indicator.current;
    if (!root || !bar) return;

    let first = true;
    let lastTab: HTMLElement | null = null;
    let lastCenter = 0;
    let angle = 0;

    // Gooey: the bar is put in its new place at once, hidden, while goo travels there.
    const travel = new GooTravel((svg) => bar.after(svg), getComputedStyle(bar).zIndex);
    let resting: HTMLElement | null = null;
    const offset = { x: 0, y: 0 };
    const gooPlace = (vertical: boolean): GooPlace => {
      const bounds = boundsOf(root);
      const w = bar.offsetWidth;
      const h = bar.offsetHeight;
      const box = { x: offset.x + bar.offsetLeft, y: offset.y + bar.offsetTop, w, h, r: cornerOf(bar, w, h) };
      if (SURFACE_VARIANTS.has(variant)) return { box, mark: bar, bounds };
      // An underline is the top half of a shape that sits on the edge, so it travels as beads along it.
      const corner = Number.parseFloat(getComputedStyle(bar).borderTopLeftRadius) || 0;
      if (vertical) {
        return { box: { ...box, w: w * 2, r: Math.min(corner, w) }, mark: bar, bounds: { ...bounds, w: box.x + w - bounds.x }, bead: UNDERLINE_BEAD };
      }
      return { box: { ...box, h: h * 2, r: Math.min(corner, h) }, mark: bar, bounds: { ...bounds, h: box.y + h - bounds.y }, bead: UNDERLINE_BEAD };
    };
    const goo = (tab: HTMLElement, vertical: boolean, soft: SoftMotion) => {
      const next = gooPlace(vertical);
      if (resting && resting !== tab) travel.to(next, soft);
      else travel.adjust(next);
      resting = tab;
    };

    const place = () => {
      const tab = root.querySelector<HTMLElement>('[data-slot="tab"][data-active]');
      const found = tab && GOO_VARIANTS.has(variant) ? softFor(bar) : undefined;
      const soft = found?.scheme === "gooey" ? found : undefined;
      if (!soft) {
        travel.stop();
        resting = null;
      }
      if (!tab) {
        bar.style.opacity = "0";
        return;
      }

      const vertical = root.dataset.orientation === "vertical";
      const hugsContent = variant === "primary" || variant === "wavy" || variant === "shape";
      const target = hugsContent ? (tab.querySelector<HTMLElement>('[data-slot="tab-content"]') ?? tab) : tab;
      const rootBox = root.getBoundingClientRect();
      const box = target.getBoundingClientRect();
      // Account for border width (clientLeft/Top) because absolute children anchor to the padding box.
      const x = box.left - rootBox.left - root.clientLeft + root.scrollLeft;
      const y = box.top - rootBox.top - root.clientTop + root.scrollTop;

      // The first placement shouldn't animate in from the start of the row.
      if (first || soft) bar.style.transition = "none";
      bar.style.opacity = "1";

      if (variant === "shape") {
        const size = bar.offsetWidth || 12;
        const center = vertical ? y + box.height / 2 : x + box.width / 2;
        if (lastTab && lastTab !== tab && !reducedMotion && resolveScheme(root, motion) !== "none") {
          angle += center >= lastCenter ? 90 : -90;
        }
        lastTab = tab;
        lastCenter = center;
        bar.style.width = "";
        bar.style.height = "";
        bar.style.transform = vertical
          ? `translate3d(0, ${center - size / 2}px, 0) rotate(${angle}deg)`
          : `translate3d(${center - size / 2}px, 0, 0) rotate(${angle}deg)`;
      } else if (SURFACE_VARIANTS.has(variant)) {
        bar.style.width = `${box.width}px`;
        bar.style.height = `${box.height}px`;
        bar.style.transform = `translate3d(${x}px, ${y}px, 0)`;
        Object.assign(offset, { x, y });
      } else {
        const min = variant === "primary" ? 24 : variant === "wavy" ? 36 : 0;
        if (variant === "wavy") {
          const mask = vertical ? verticalWaveMask : horizontalWaveMask;
          const maskSize = vertical ? `${WAVE_HEIGHT}px ${WAVE_LENGTH}px` : `${WAVE_LENGTH}px ${WAVE_HEIGHT}px`;
          const maskRepeat = vertical ? "repeat-y" : "repeat-x";
          bar.style.maskImage = mask;
          bar.style.setProperty("-webkit-mask-image", mask);
          bar.style.maskSize = maskSize;
          bar.style.setProperty("-webkit-mask-size", maskSize);
          bar.style.maskRepeat = maskRepeat;
          bar.style.setProperty("-webkit-mask-repeat", maskRepeat);
          bar.style.maskPosition = "center";
          bar.style.setProperty("-webkit-mask-position", "center");
        }
        if (vertical) {
          const height = Math.max(box.height, min);
          const top = y - Math.max(0, min - box.height) / 2;
          bar.style.width = "";
          bar.style.height = `${height}px`;
          bar.style.transform = `translate3d(0, ${top}px, 0)`;
          Object.assign(offset, { x: 0, y: top });
        } else {
          const width = Math.max(box.width, min);
          const left = x - Math.max(0, min - box.width) / 2;
          bar.style.height = "";
          bar.style.width = `${width}px`;
          bar.style.transform = `translate3d(${left}px, 0, 0)`;
          Object.assign(offset, { x: left, y: 0 });
        }
      }

      if (soft) goo(tab, vertical, soft);
      else if (first || bar.style.transition) {
        void bar.offsetWidth;
        bar.style.transition = "";
      }
      first = false;
    };

    place();
    const resize = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(place);
    resize?.observe(root);
    const observeTabs = () => {
      for (const tab of root.querySelectorAll('[data-slot="tab"]')) resize?.observe(tab);
    };
    observeTabs();

    const mutations = new MutationObserver((records) => {
      if (records.some((r) => r.type === "childList")) observeTabs();
      place();
    });
    mutations.observe(root, { attributes: true, attributeFilter: ["data-active", "data-orientation"], subtree: true, childList: true });

    return () => {
      mutations.disconnect();
      resize?.disconnect();
      travel.stop();
      bar.style.transition = "";
      bar.style.width = "";
      bar.style.height = "";
      bar.style.transform = "";
      if (variant === "wavy") {
        bar.style.maskImage = "";
        bar.style.removeProperty("-webkit-mask-image");
        bar.style.maskSize = "";
        bar.style.removeProperty("-webkit-mask-size");
        bar.style.maskRepeat = "";
        bar.style.removeProperty("-webkit-mask-repeat");
        bar.style.maskPosition = "";
        bar.style.removeProperty("-webkit-mask-position");
      }
    };
  }, [list, indicator, variant, motion, reducedMotion, softFor]);
}

export function TabsList({
  className,
  variant = "primary",
  shape = "clover-4",
  scrollable = false,
  motion,
  children,
  ref,
  ...props
}: TabsListProps) {
  const list = React.useRef<HTMLDivElement>(null);
  const indicator = React.useRef<HTMLSpanElement>(null);
  useIndicator(list, indicator, variant, motion);

  const hugsTabs = scrollable || HUG_VARIANTS.has(variant);
  const indicatorStyle: React.CSSProperties | undefined =
    variant === "shape"
      ? (() => {
          const mask = shapeMask(shape);
          return { mask, WebkitMask: mask };
        })()
      : variant === "wavy"
        ? {
            maskImage: horizontalWaveMask,
            WebkitMaskImage: horizontalWaveMask,
            maskSize: `${WAVE_LENGTH}px ${WAVE_HEIGHT}px`,
            maskRepeat: "repeat-x",
            maskPosition: "center",
          }
        : undefined;

  return (
    <TabsContext value={{ variant, motion }}>
      <BaseTabs.List
        ref={useComposedRef(list, ref)}
        data-slot="tabs-list"
        data-variant={variant}
        data-shape={variant === "shape" ? shape : undefined}
        data-scrollable={scrollable ? "" : undefined}
        data-motion={motion}
        className={cn(
          "group/tabs-list relative isolate flex shrink-0",
          "data-[orientation=vertical]:flex-col data-[orientation=vertical]:items-stretch",
          listVariants[variant],
          // Scrollable and pill-like rows hug their labels; other fixed horizontal tabs share width equally.
          scrollable &&
            "overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden data-[orientation=vertical]:overflow-x-visible data-[orientation=vertical]:overflow-y-auto [&>[data-slot=tab]]:focus-visible:-outline-offset-2",
          scrollable && variant === "folder" && "after:w-3 after:shrink-0 after:content-[''] data-[orientation=vertical]:after:h-3 data-[orientation=vertical]:after:w-auto",
          hugsTabs ? "[&>[data-slot=tab]]:shrink-0" : "not-data-[orientation=vertical]:[&>[data-slot=tab]]:flex-1",
          className,
        )}
        {...props}
      >
        {children}
        {variant !== "morph" && (
          <span
            ref={indicator}
            aria-hidden="true"
            data-slot="tabs-indicator"
            style={indicatorStyle}
            className={cn("pointer-events-none absolute opacity-0", indicatorVariants[variant])}
          />
        )}
      </BaseTabs.List>
    </TabsContext>
  );
}

export interface TabProps extends Omit<BaseTabs.Tab.Props, "className"> {
  /** Icon above the label (`primary`) or before it (all other variants). */
  icon?: React.ReactNode;
  /** A <Badge>: pinned to the icon, or after the label when there's no icon. */
  badge?: React.ReactNode;
  className?: string;
}

export function Tab({ className, icon, badge, children, disabled, ref, ...props }: TabProps) {
  const { variant, motion } = React.useContext(TabsContext);
  const local = React.useRef<HTMLElement>(null);
  useFluidPress(local, motion, !disabled && variant === "morph");
  const stacked = variant === "primary" && icon && children;
  return (
    <BaseTabs.Tab
      ref={useComposedRef(local, ref)}
      data-slot="tab"
      disabled={disabled}
      className={cn(
        "state-layer focus-ring relative z-1 flex min-w-0 cursor-pointer select-none items-center justify-center text-on-surface-variant not-data-active:not-data-disabled:hover:text-on-surface focus-visible:z-2",
        "data-disabled:cursor-default data-disabled:opacity-(--ex-disabled-content)",
        tabVariants[variant],
        stacked && "h-16",
        "[&_svg]:pointer-events-none [&_svg]:shrink-0",
        // A badge on the icon pins to its top-right corner, like <BadgeAnchor>.
        "[&_[data-slot=tab-icon]>[data-slot=badge]]:absolute [&_[data-slot=tab-icon]>[data-slot=badge]]:-top-0.5 [&_[data-slot=tab-icon]>[data-slot=badge]]:left-[calc(100%-10px)]",
        "[&_[data-slot=tab-icon]>[data-slot=badge][data-dot]]:top-0.5 [&_[data-slot=tab-icon]>[data-slot=badge][data-dot]]:left-[calc(100%-6px)]",
        className,
      )}
      {...props}
    >
      <span
        data-slot="tab-content"
        className={cn(
          "relative flex items-center gap-2 whitespace-nowrap",
          !stacked && icon && badge && "gap-3",
          stacked && "flex-col gap-0.5",
        )}
      >
        {icon && (
          <span data-slot="tab-icon" className="relative flex">
            {icon}
            {badge}
          </span>
        )}
        {children && <span>{children}</span>}
        {!icon && badge}
      </span>
    </BaseTabs.Tab>
  );
}

export interface TabsPanelProps extends Omit<BaseTabs.Panel.Props, "className"> {
  className?: string;
}

export function TabsPanel({ className, ...props }: TabsPanelProps) {
  return <BaseTabs.Panel data-slot="tabs-panel" className={cn("focus-ring outline-none", className)} {...props} />;
}
