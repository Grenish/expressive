"use client";

import * as React from "react";
import { type CraneState, cranePaper, createCrane } from "@/registry/lib/crane";
import { EYE, type Sheet, createSheet, node, smooth } from "@/registry/lib/paper";
import { type ShaderColor, isStill, shaderColor, useShaderId, useShaderLoop } from "@/registry/lib/shader";
import { layoutSize, takePicture, warmUp } from "@/registry/lib/snapshot";
import type { MotionProp } from "@/registry/lib/use-motion";
import { cn } from "@/registry/lib/utils";

export type { CraneState };

interface Stage {
  root: HTMLElement;
  content: HTMLElement;
  /** Lies over the card and holds the paper. */
  host: HTMLElement;
  id: string;
  wake: () => void;
  settle: (state: CraneState) => void;
}

/** How light a color is, 0 to 1. A canvas understands every way to write one. */
function lightness(color: string): number {
  const pixel = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  if (!pixel) return 0.5;
  pixel.fillStyle = "gray";
  pixel.fillStyle = color;
  pixel.fillRect(0, 0, 1, 1);
  const [r = 0, g = 0, b = 0] = pixel.getImageData(0, 0, 1, 1).data;
  return (0.3 * r + 0.59 * g + 0.11 * b) / 255;
}

/** Lets the browser show the last changes first. */
const painted = () => new Promise<void>((done) => requestAnimationFrame(() => window.setTimeout(done)));

/** Everything that happens between the real card and the paper one. It draws straight into the SVG, past React. */
function createScene({ root, content, host, id, wake, settle }: Stage) {
  const bird = createCrane();
  // In a shadow root, since the paper is redrawn every frame: the browser doesn't have to check it
  // against the styles of the page each time, and those can't get at it either.
  const [ground, svg] = [0, 1].map(() => node("svg", { style: "position:absolute;width:100%;height:100%;overflow:visible" })) as [SVGSVGElement, SVGSVGElement];
  (host.shadowRoot ?? host.attachShadow({ mode: "open" })).replaceChildren(ground, svg);
  const defs = node("defs", {}, svg), print = node("g", { id: `${id}-print` }, defs), blank = node("rect", { fill: "var(--paper)" }, print);
  const corners = node("rect", {}, node("clipPath", { id: `${id}-corners` }, defs)), cuts = node("g", {}, defs);
  const shadow = node("path", { fill: "color-mix(in oklab, var(--paper) 10%, black)" }, ground), flat = node("g", {}, svg), folds = node("g", {}, svg);
  node("use", { href: `#${id}-print` }, node("g", { "clip-path": `url(#${id}-corners)` }, flat));

  let goal: CraneState = "card", told: CraneState | null = "card", still = false, sheet: Sheet | null = null;
  let width = 0, height = 0, radius = 0, press = 0, latest = 0, took = 0, focused: HTMLElement | null = null;
  let retake = 0, closing = 0, idle = 0;

  const discard = (image: SVGImageElement) => {
    URL.revokeObjectURL(image.getAttribute("href")!);
    image.remove();
  };
  const intents = new AbortController();
  for (const intent of ["pointerenter", "focusin"]) root.addEventListener(intent, warmUp, { once: true, signal: intents.signal });

  /** The card is the one element in there, or all of it. */
  const card = () => (content.childElementCount === 1 ? content.firstElementChild : content) as HTMLElement;
  const scale = () => EYE / (EYE + 0.1 * press);

  function measure() {
    const element = card(), style = getComputedStyle(element), box = element.getBoundingClientRect(), outer = root.getBoundingClientRect();
    ({ width, height } = layoutSize(element));
    const zoom = box.width / (width * (sheet ? 1 : scale())) || 1, x = (box.left + box.width / 2 - outer.left) / zoom, y = (box.top + box.height / 2 - outer.top) / zoom;
    Object.assign(host.style, { left: `${x - width / 2 - root.clientLeft}px`, top: `${y - height / 2 - root.clientTop}px`, width: `${width}px`, height: `${height}px` });
    const inner = content.getBoundingClientRect();
    content.style.transformOrigin = `${x - (inner.left - outer.left) / zoom}px ${y - (inner.top - outer.top) / zoom}px`;
    const round = parseFloat(style.borderTopLeftRadius) || 0;
    radius = Math.min(style.borderTopLeftRadius.endsWith("%") ? (round / 100) * width : round, width / 2, height / 2);
    // See-through cards are printed on something solid.
    host.style.setProperty("--paper", /^rgba|\/|transparent/.test(style.backgroundColor) ? "var(--ex-color-surface-container-high)" : style.backgroundColor);
    for (const rect of [corners, blank]) {
      rect.setAttribute("width", `${width}`);
      rect.setAttribute("height", `${height}`);
    }
    bird.options.wide = Math.abs(width - height) > 1;
    // Paper in the color of the page would get lost on it, so white gets some shade and black a lot of light.
    const light = lightness(getComputedStyle(blank).fill);
    bird.options.ambient = 0.5 * (1 - smooth(0.1, 0.34, light)) - 0.2 * smooth(0.8, 0.95, light);
    sheet?.fit(width, height);
  }

  /** Prints the card as it looks now. False when that is no longer wanted. */
  async function shoot(): Promise<boolean> {
    const mine = ++latest, began = performance.now();
    measure();
    let address = "";
    try {
      address = await takePicture(card(), {
        background: getComputedStyle(blank).fill,
        style: { opacity: "1", transform: "none", translate: "none", scale: "none", rotate: "none", borderRadius: "0", boxShadow: "none", transition: "none" },
      });
    } catch {
      // Then it folds a blank sheet in the color of the card.
    }
    took = performance.now() - began;
    if (mine !== latest) URL.revokeObjectURL(address);
    if (mine !== latest || !address) return mine === latest;
    const image = node("image", { width: `${width}`, height: `${height}`, preserveAspectRatio: "none", href: address }), old = print.querySelectorAll("image");
    // The new print goes over the old one, which stays until the new one can be seen.
    await new Promise((done) => {
      image.onload = image.onerror = done;
      print.append(image);
    });
    old.forEach(discard);
    // Two layers in a facet would show as a line along its edges, so there is only ever one.
    blank.style.display = "none";
    return mine === latest;
  }

  // The card can change while it is folded, and so does the print. New text goes on right away.
  // Styles have to hold still first, or an animation in the card would never let it rest.
  let words = false;
  const watcher = new MutationObserver((records) => {
    const seen = records.filter(({ target, type }) => target !== content || type !== "attributes");
    if (!seen.length || (retake && words)) return;
    words = seen.some(({ type }) => type !== "attributes");
    window.clearTimeout(retake);
    retake = window.setTimeout(() => {
      retake = 0;
      words = false;
      if (sheet) void shoot();
    }, words ? Math.max(60, took * 4) : 200);
  });

  async function open(atOnce: boolean) {
    if (!atOnce) {
      // Copying the card holds up the page for a moment, so whatever was pressed gets to react before that.
      wake();
      await painted();
      if (goal === "card") return;
    }
    if (!(await shoot()) || goal === "card") return;
    atOnce ||= still;
    window.clearTimeout(closing);
    sheet ??= createSheet(cranePaper(), id, `${id}-print`, cuts, folds, shadow);
    sheet.fit(width, height);
    focused = content.contains(document.activeElement) ? (document.activeElement as HTMLElement) : null;
    content.inert = true;
    root.style.zIndex ||= "10";
    Object.assign(host.style, { display: "", transition: atOnce ? "opacity 160ms" : "none" });
    watcher.observe(content, { subtree: true, childList: true, characterData: true, attributes: true });
    watcher.observe(document.documentElement, { attributes: true });
    bird.go(still && goal === "flying" ? "crane" : goal, atOnce);
    update();
    if (!still) wake();
  }

  /** The real card is back under the picture of it. */
  function close() {
    watcher.disconnect();
    sheet?.remove();
    sheet = null;
    Object.assign(content.style, { opacity: "", transform: "" });
    content.inert = false;
    // Unless you have moved on to something else in the meantime.
    if (!document.activeElement || document.activeElement === document.body) focused?.focus({ preventScroll: true });
    focused = null;
    root.style.zIndex = "";
    // They may differ by a hair, so it fades.
    Object.assign(host.style, { opacity: "0", transition: "opacity 120ms" });
    closing = window.setTimeout(() => {
      host.style.display = "none";
      blank.style.display = "";
      print.querySelectorAll("image").forEach(discard);
    }, 140);
  }

  function draw() {
    const { view } = bird, middle = `${width / 2} ${height / 2}`;
    flat.style.display = view.round > 0 ? "" : "none";
    if (view.round > 0) {
      sheet!.hide();
      corners.setAttribute("rx", (radius * view.round).toFixed(2));
      flat.setAttribute("transform", `translate(${middle}) scale(${(EYE / (EYE - view.at[2])).toFixed(5)}) translate(${-width / 2} ${-height / 2})`);
    } else {
      const side = Math.min(width, height);
      sheet!.draw(view);
      sheet!.tuck(view.tuck, view.at[0] * side, view.at[1] * side, EYE / (EYE - view.at[2]));
    }
    host.style.opacity = view.opacity.toFixed(3);
    // The real card is still there under the flat sheet, so its shadow doesn't blink.
    content.style.opacity = view.round.toFixed(3);
    content.style.transform = view.round > 0 && press > 0.002 ? `scale(${scale().toFixed(5)})` : "";
  }

  function update() {
    draw();
    const { settled } = bird;
    if (!settled || settled === told) return;
    told = settled;
    if (settled === "card") close();
    window.clearTimeout(idle);
    if (settled === "crane" && !still) rest();
    settle(still ? goal : settled);
  }

  /** It ruffles its wings every few seconds, so you can tell it is alive. */
  function rest() {
    idle = window.setTimeout(() => {
      bird.ruffle();
      wake();
      if (sheet && goal === "crane") rest();
    }, 3500 + 5000 * Math.random());
  }

  return {
    bird,
    show(next: CraneState, quiet: boolean) {
      const first = told === "card" && !sheet && content.style.opacity === "0", same = next === goal;
      if (same && quiet === still) return;
      [goal, still] = [next, quiet];
      // Only the motion setting is new, and there is nothing folded or it is on its way.
      if (same && !sheet) return;
      if (!same) told = null;
      if (next !== "flying") bird.options.lead = null;
      if (next !== "crane") bird.options.spin = 0;
      if (sheet) {
        bird.go(quiet && next === "flying" ? "crane" : next, quiet);
        if (quiet) update();
        else wake();
      } else if (next !== "card") void open(quiet || first);
      else {
        // It changed its mind before the picture was ready.
        latest++;
        told = next;
        wake();
        settle(next);
      }
    },
    tick(delta: number, speed: number): boolean {
      press += ((goal !== "card" && bird.view.round > 0 ? 1 : 0) - press) * (1 - Math.exp(-16 * delta));
      if (!sheet) {
        content.style.transform = press > 0.002 ? `scale(${scale().toFixed(5)})` : "";
        return goal === "card" ? press > 0.002 : press < 0.99;
      }
      bird.options.press = press;
      const more = bird.step(delta * speed);
      update();
      return more;
    },
    /** Whether it is more than a card right now. */
    folded: () => goal !== "card" || !!sheet,
    /** A place on the screen, in sheets from the middle of the card. */
    locate(x: number, y: number) {
      const box = host.getBoundingClientRect(), side = Math.min(box.width, box.height) || 1;
      return { x: (x - box.left - box.width / 2) / side, y: (y - box.top - box.height / 2) / side };
    },
    resize() {
      if (sheet) {
        measure();
        update();
        void shoot();
      }
    },
    remove() {
      goal = "card";
      latest++;
      watcher.disconnect();
      for (const timer of [retake, closing, idle]) window.clearTimeout(timer);
      sheet?.remove();
      sheet = null;
      print.querySelectorAll("image").forEach(discard);
      intents.abort();
    },
  };
}

export interface PaperCraneProps extends React.ComponentProps<"div"> {
  /**
   * What the content is: the `card` itself, a folded paper `crane` in its place, a crane
   * `flying` around it, or gone `away`. When it changes, the card acts out the way there.
   */
  state?: CraneState;
  /** Called when it is done folding, taking off, landing, unfolding or leaving. */
  onSettle?: (state: CraneState) => void;
  /** The back of the paper. By default a pale tint of the card. */
  back?: ShaderColor;
  /** How far around the card it flies, 1 is about the size of the card in every direction. */
  reach?: number;
  /** 1 folds in about a second and a half. */
  speed?: number;
  /** In the air it follows the pointer. While it sits you can turn it around by dragging. */
  interactive?: boolean;
  /** Pauses it, wherever it is. */
  playing?: boolean;
  motion?: MotionProp;
}

/*
 * Folds a card from your page into a paper crane that can fly off, and unfolds it again:
 *   <PaperCrane state={sent ? "away" : "card"}><Card>…</Card></PaperCrane>
 * The square in the middle of the card is the sheet. It is creased like a real one, and
 * every triangle between the creases shows its part of a picture of the live card.
 */
export function PaperCrane({
  state = "card", onSettle, back, reach = 1, speed = 1, interactive = false, playing = true, motion,
  className, style, children, onPointerDown, ...props
}: PaperCraneProps) {
  const id = useShaderId("paper-crane"), root = React.useRef<HTMLDivElement>(null), content = React.useRef<HTMLDivElement>(null), host = React.useRef<HTMLDivElement>(null);
  const scene = React.useRef<ReturnType<typeof createScene> | null>(null), settle = React.useRef(onSettle);
  // Folded from the start: the card stays out of sight until the crane is there.
  const [hidden] = React.useState(state !== "card");
  React.useLayoutEffect(() => {
    settle.current = onSettle;
  });

  const { wake, reducedMotion } = useShaderLoop(root, (_, delta) => (playing && scene.current?.tick(delta, speed)) || false, { motion, margin: "60%" });

  React.useEffect(() => {
    const stage = { root: root.current!, content: content.current!, host: host.current!, id, wake, settle: (now: CraneState) => settle.current?.(now) };
    const current = createScene(stage), observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(() => current.resize());
    scene.current = current;
    observer?.observe(stage.content);
    return () => {
      observer?.disconnect();
      current.remove();
      scene.current = null;
    };
  }, [id, wake]);

  React.useEffect(() => scene.current?.show(state, isStill(root.current, motion, reducedMotion)), [state, motion, reducedMotion]);

  React.useEffect(() => {
    if (!scene.current) return;
    scene.current.bird.options.reach = Math.max(0.3, reach);
    if (playing && scene.current.folded()) wake();
  }, [reach, playing, wake]);

  // In the air: it goes where the pointer is, and back to its rounds when that stays still.
  React.useEffect(() => {
    if (!interactive || state !== "flying") return;
    let timer = 0;
    const leave = () => {
      if (scene.current) scene.current.bird.options.lead = null;
    };
    const lead = (event: PointerEvent) => {
      if (!scene.current) return;
      scene.current.bird.options.lead = scene.current.locate(event.clientX, event.clientY);
      window.clearTimeout(timer);
      timer = window.setTimeout(leave, 4000);
    };
    window.addEventListener("pointermove", lead, { passive: true });
    document.documentElement.addEventListener("pointerleave", leave);
    return () => {
      window.clearTimeout(timer);
      leave();
      window.removeEventListener("pointermove", lead);
      document.documentElement.removeEventListener("pointerleave", leave);
    };
  }, [interactive, state]);

  // On the page: a drag turns it around.
  const turn = (event: React.PointerEvent<HTMLDivElement>) => {
    onPointerDown?.(event);
    const bird = scene.current?.bird, { clientX: from, pointerId, currentTarget } = event;
    if (event.defaultPrevented || !interactive || event.button || bird?.settled !== "crane") return;
    const spin = bird.options.spin, side = Math.min(currentTarget.offsetWidth, currentTarget.offsetHeight) || 1, done = new AbortController();
    let moved = false;
    const drag = (move: PointerEvent) => {
      if (move.pointerId !== pointerId) return;
      if (!moved && Math.abs(move.clientX - from) < 4) return;
      if (!moved) currentTarget.setPointerCapture(pointerId);
      moved = true;
      bird.options.spin = spin + ((move.clientX - from) / side) * 2.4;
      wake();
    };
    const drop = () => {
      done.abort();
      // Letting go is not a click.
      if (moved) window.addEventListener("click", (click) => click.stopPropagation(), { capture: true, once: true, signal: AbortSignal.timeout(50) });
    };
    window.addEventListener("pointermove", drag, { signal: done.signal });
    for (const end of ["pointerup", "pointercancel"]) window.addEventListener(end, drop, { signal: done.signal });
  };

  const pale = back ? shaderColor(back) : "color-mix(in oklab, var(--paper) 16%, white)";
  const tints = {
    "--paper-back": pale,
    "--paper-light": "color-mix(in oklab, var(--paper) 12%, white)",
    "--paper-shade": "color-mix(in oklab, var(--paper) 28%, black)",
    "--paper-back-shade": back ? "color-mix(in oklab, var(--paper-back) 45%, black)" : "color-mix(in oklab, var(--paper) 62%, black)",
  } as React.CSSProperties;

  return (
    <div
      ref={root}
      data-slot="paper-crane"
      data-state={state}
      className={cn(
        "relative",
        interactive && state === "crane" && "cursor-grab touch-pan-y active:cursor-grabbing",
        // Nothing is left there, so what is behind it can be pressed.
        (state === "flying" || state === "away") && "pointer-events-none",
        className,
      )}
      style={style}
      onPointerDown={turn}
      {...props}
    >
      <div ref={content} style={hidden ? { opacity: 0 } : undefined}>
        {children}
      </div>
      <div ref={host} aria-hidden className="pointer-events-none absolute" style={{ display: "none", ...tints }} />
    </div>
  );
}
