"use client";

import * as React from "react";
import { GooBud } from "@/registry/lib/goo-bud";
import { type GooBox, type GooPlace, GooTravel } from "@/registry/lib/goo-travel";
import { type FluidPopOptions, type SoftMotion, useFluidPop, useSoftMotion } from "@/registry/lib/use-fluid";
import type { MotionProp } from "@/registry/lib/use-motion";

/*
 * Goo: shapes that melt into each other. Only the "gooey" scheme uses it, on an
 * engine that reports velocity (Motion or GSAP); elsewhere every hook here
 * leaves the element to its usual motion. goo.ts has the geometry and
 * goo-travel.ts the physics.
 */

/** Where `element` rests inside `holder`, from its layout box, so scaling it doesn't count. */
export function placeIn(holder: HTMLElement, element: HTMLElement): GooPlace {
  const r = cornerOf(element, element.offsetWidth, element.offsetHeight);
  return { box: boxIn(holder, element, r), mark: element, bounds: boundsOf(holder) };
}

function boxIn(holder: HTMLElement, element: HTMLElement, r: number): GooBox {
  const outer = holder.getBoundingClientRect();
  const inner = element.getBoundingClientRect();
  const w = element.offsetWidth;
  const h = element.offsetHeight;
  const x = inner.left + inner.width / 2 - w / 2 - outer.left - holder.clientLeft + holder.scrollLeft;
  const y = inner.top + inner.height / 2 - h / 2 - outer.top - holder.clientTop + holder.scrollTop;
  return { x, y, w, h, r };
}

/** An element's corner radius as drawn: CSS shrinks one that's more than half the box. */
export function cornerOf(element: HTMLElement, w: number, h: number): number {
  const radius = getComputedStyle(element).borderTopLeftRadius;
  const value = Number.parseFloat(radius) || 0;
  return Math.min(radius.includes("%") ? (value / 100) * Math.min(w, h) : value, Math.min(w, h) / 2);
}

/** The area goo may cover: a little more than the holder, unless it scrolls, where that would add to its length. */
export function boundsOf(holder: HTMLElement): GooPlace["bounds"] {
  const scrolls = getComputedStyle(holder).overflowX !== "visible" || getComputedStyle(holder).overflowY !== "visible";
  const spare = scrolls ? 0 : 16;
  const w = Math.max(holder.scrollWidth, holder.clientWidth);
  const h = Math.max(holder.scrollHeight, holder.clientHeight);
  return { x: -spare, y: -spare, w: w + spare * 2, h: h + spare * 2 };
}

/** The indicator goo of each navigation, shared by its items. */
const groups = new WeakMap<Element, { travel: GooTravel; mark?: HTMLElement }>();

/**
 * `useFluidPop` for one of several items that take turns being active, like
 * navigation destinations. In the gooey scheme the indicator doesn't pop in
 * place: it pulls off the old item and travels to the new one.
 *
 * Put `data-goo` and the `relative isolate` classes on the element that holds
 * the items.
 */
export function useGooPop(ref: React.RefObject<HTMLElement | null>, options: Omit<FluidPopOptions, "takeOver">) {
  const target = options.target ?? ref;

  const groupOf = (mark: HTMLElement) => {
    const holder = mark.closest<HTMLElement>("[data-goo]");
    if (!holder) return undefined;
    let group = groups.get(holder);
    // Under the items (z-index -1), so their icons and labels stay on top.
    if (!group) groups.set(holder, (group = { travel: new GooTravel((svg) => holder.append(svg), "-1") }));
    return { holder, group };
  };

  useFluidPop(ref, {
    ...options,
    takeOver(on, soft) {
      const mark = target.current;
      const found = mark && soft.scheme === "gooey" ? groupOf(mark) : undefined;
      if (!mark || !found) return false;
      const { holder, group } = found;
      // The old item's turn ends here too, but only the new one knows where the goo goes.
      if (!on) return true;
      const from = group.mark;
      group.mark = mark;
      if (!from?.isConnected || from === mark || !holder.contains(from)) return false;
      if (!group.travel.running) group.travel.rest(placeIn(holder, from));
      const place = placeIn(holder, mark);
      // Its label may still be growing in, which moves and widens the place it's going to.
      group.travel.to({ ...place, follow: () => boxIn(holder, mark, place.box.r) }, soft);
      return true;
    },
  });

  React.useEffect(() => {
    const mark = target.current;
    if (!mark || !options.attributes.some((name) => ref.current?.hasAttribute(name))) return;
    const found = groupOf(mark);
    if (found) found.group.mark = mark;
    return () => {
      if (found?.group.mark !== mark) return;
      found.group.travel.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}

/**
 * Layout for a plain filled shape, like `useFluidLayout`: when one of
 * `attributes` changes, it goes from its old place to its new one as goo.
 */
export function useGooLayout(ref: React.RefObject<HTMLElement | null>, { attributes, motion }: { attributes: string[]; motion?: MotionProp }) {
  const softFor = useSoftMotion(motion);
  const latest = React.useRef(softFor);
  latest.current = softFor;
  const key = attributes.join(" ");
  React.useEffect(() => {
    const element = ref.current;
    if (!element || typeof MutationObserver === "undefined") return;
    const holder = () => (element.offsetParent as HTMLElement | null) ?? element.parentElement!;
    const travel = new GooTravel((svg) => element.after(svg), getComputedStyle(element).zIndex);
    const here = (): GooPlace => ({ ...placeIn(holder(), element), color: getComputedStyle(element).backgroundColor });
    travel.rest(here());
    latest.current(element);
    const observer = new MutationObserver(() => {
      const soft = latest.current(element);
      if (soft?.scheme === "gooey") travel.to(here(), soft, "default");
      else travel.rest(here());
    });
    observer.observe(element, { attributes: true, attributeFilter: key.split(" ") });
    // The next trip starts from where it is by then, which the page may have moved.
    const resize = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(() => travel.adjust(here()));
    resize?.observe(holder());
    return () => {
      observer.disconnect();
      resize?.disconnect();
      travel.stop();
    };
  }, [ref, key]);
}

/**
 * For a popup whose items bud off the element that opens it, like a FAB menu.
 * Returns a callback ref for the popup, which needs the `relative isolate`
 * classes. `onSwallow` runs each time the source takes an item back in.
 */
export function useGooBuds(
  source: React.RefObject<HTMLElement | null>,
  { items, motion, onSwallow }: { items: string; motion?: MotionProp; onSwallow?: () => void },
) {
  const softFor = useSoftMotion(motion);
  const swallow = React.useRef(onSwallow);
  swallow.current = onSwallow;
  const stop = React.useRef<(() => void) | undefined>(undefined);
  return React.useCallback(
    (popup: HTMLElement | null) => {
      stop.current?.();
      stop.current = undefined;
      const from = source.current;
      // The source's scheme, not the popup's: a popup is usually portaled out of the part of the page that sets it.
      const soft = popup && from ? softFor(from) : undefined;
      if (!popup || !from || soft?.scheme !== "gooey") return;

      const goo = new GooBud(popup, from, soft, () => swallow.current?.());
      const inside = () => [...popup.querySelectorAll<HTMLElement>(items)];
      popup.style.transition = "none";
      popup.style.opacity = "1";
      goo.open(inside());

      let hold: Animation | undefined;
      let open = true;
      const observer = new MutationObserver(() => {
        const now = popup.hasAttribute("data-open");
        if (now === open) return;
        open = now;
        hold?.cancel();
        hold = undefined;
        if (open) return goo.open(inside());
        // Base UI takes the popup away when its animations end, so this one keeps it there for as long as the goo needs.
        hold = popup.animate?.({ opacity: [1, 1] }, 1500);
        goo.close(() => hold?.finish());
      });
      observer.observe(popup, { attributes: true, attributeFilter: ["data-open"] });
      stop.current = () => {
        observer.disconnect();
        goo.stop();
      };
    },
    [source, softFor, items],
  );
}

export type { SoftMotion };
