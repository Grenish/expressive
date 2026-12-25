import type { FluidSpring } from "@/registry/lib/adapters/types";
import { clampStretch, readSoftTokens, shapeSpring, targetStretch } from "@/registry/lib/fluid";
import { type GooBody, GooNeck, type GooStrand, traceGoo } from "@/registry/lib/goo";
import { type GooBox, GooLayer, dropShadow } from "@/registry/lib/goo-travel";
import { type SpringState, stepSpring } from "@/registry/lib/spring";
import type { SoftMotion } from "@/registry/lib/use-fluid";
import { type GooeyTokens, getSpring } from "@/registry/tokens/motion";

const SVG = "http://www.w3.org/2000/svg";

/** Seconds between one item leaving the source and the next. */
const STAGGER = 0.036;
/** Seconds for a neck to let go once its item has arrived. */
const RELEASE = 0.055;
/** Items rise close behind each other, so their necks have to pinch sooner than one stretched across a page. */
const PINCH = 0.4;
/** How far past its place an item may swell once it's free, in px a side. Items are 4px apart. */
const BUMP = 1.4;

const smooth = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

interface Bud {
  item: HTMLElement;
  /** Its resting box, in the popup's coordinates. */
  box: GooBox;
  color: string;
  body: GooBody;
  /** The neck to the next one down, or to the source. */
  neck: GooNeck;
  /** 0 = inside the source, 1 = in its place. */
  rise: SpringState;
  /** 0 = a ball, 1 = its full width. */
  spread: SpringState;
  stretch: SpringState;
  /** How firmly its neck holds. */
  grip: number;
  wait: number;
  spring?: FluidSpring;
  /** What its item's inline styles say now. */
  wrote: Record<string, string>;
  sent: boolean;
  swallowed: boolean;
}

/** Drops that are joined, and what joins them. */
interface Run {
  bodies: GooBody[];
  strands: GooStrand[];
}

let ids = 0;

/** What script sets on an item while goo stands in for it. */
const owned = ["transition", "transform", "translate", "scale", "opacity", "background-color", "box-shadow", "clip-path"];

/**
 * Items that bud off a source, like a FAB's menu. They rise out of it as a
 * string of drops, pinch apart from the top down, and each spreads into its
 * item as it breaks free. Closing runs it backwards: they round up, run
 * together, and the source swallows them one by one.
 */
export class GooBud {
  private readonly popup: HTMLElement;
  private readonly source: HTMLElement;
  private readonly soft: SoftMotion;
  private readonly tokens: GooeyTokens;
  /** Called as the source takes an item back in. */
  private readonly onSwallow: () => void;
  private readonly layer = new GooLayer("-1");
  private readonly gradient = document.createElementNS(SVG, "linearGradient");
  private readonly from: GooBody = { x: 0, y: 0, w: 0, h: 0, r: 0, k: 0 };
  private buds: Bud[] = [];
  private size = 56;
  /** The source's color right now: it changes while it's hovered, pressed or open. */
  private color = "";
  private opening = true;
  private running = false;
  private request = 0;
  private last = 0;
  private done?: () => void;
  private readonly runs: Run[] = [];

  constructor(popup: HTMLElement, source: HTMLElement, soft: SoftMotion, onSwallow: () => void) {
    this.popup = popup;
    this.source = source;
    this.soft = soft;
    this.onSwallow = onSwallow;
    this.tokens = readSoftTokens(source, "gooey");
    this.gradient.id = `ex-goo-${++ids}`;
    this.gradient.setAttribute("gradientUnits", "userSpaceOnUse");
    this.layer.svg.prepend(this.gradient);
    this.layer.path.style.fill = `url(#${this.gradient.id})`;
  }

  /** Items in the popup, waiting inside the source. Call it before the first paint. */
  open(items: HTMLElement[]) {
    this.opening = true;
    this.done = undefined;
    if (this.buds.length === 0) {
      this.buds = items.map((item) => ({
        item,
        box: { x: 0, y: 0, w: 0, h: 0, r: 0 },
        color: "",
        body: { x: 0, y: 0, w: 0, h: 0, r: 0, k: 0 },
        neck: new GooNeck(),
        rise: { value: 0, velocity: 0 },
        spread: { value: 0, velocity: 0 },
        stretch: { value: 1, velocity: 0 },
        grip: 1,
        wait: 0,
        wrote: {},
        sent: false,
        swallowed: false,
      }));
    }
    this.start();
  }

  /** Take everything back in, then call `done`. */
  close(done: () => void) {
    this.opening = false;
    this.done = done;
    this.start();
  }

  stop() {
    cancelAnimationFrame(this.request);
    this.running = false;
    for (const bud of this.buds) bud.spring?.stop();
    this.layer.hide();
    this.release();
  }

  private start() {
    if (!this.running) this.take();
    this.buds.forEach((bud, index) => {
      // The one with furthest to go leaves first, so the rest follow it out like beads on a string.
      bud.wait = (this.opening ? this.buds.length - 1 - index : index) * STAGGER;
      bud.sent = false;
      if (this.opening) bud.swallowed = false;
    });
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    this.request = requestAnimationFrame(this.tick);
  }

  /** Goo stands in for the items: their backgrounds go, and their labels wait for it to spread. */
  private take() {
    for (const bud of this.buds) {
      const { style } = bud.item;
      style.transition = "none";
      style.transform = style.translate = style.scale = "none";
      const { backgroundColor, boxShadow } = getComputedStyle(bud.item);
      bud.color = backgroundColor;
      this.layer.svg.style.filter ||= dropShadow(boxShadow);
      style.backgroundColor = "transparent";
      style.boxShadow = "none";
      if (this.opening) style.opacity = "0";
    }
    this.gradient.replaceChildren();
  }

  /** The source's color, then a flat band of its own for each item, nearest first. */
  private tint() {
    const stop = (color: string) => {
      const element = document.createElementNS(SVG, "stop");
      element.style.stopColor = color;
      return element;
    };
    this.gradient.replaceChildren(stop(this.color), ...this.buds.flatMap((bud) => [stop(bud.color), stop(bud.color)]));
  }

  /** Give the items back their own look, without animating to it. */
  private release() {
    for (const { item, wrote } of this.buds) {
      for (const property in wrote) delete wrote[property];
      for (const property of owned) if (property !== "transition") item.style.removeProperty(property);
    }
    void this.popup.offsetWidth;
    for (const { item } of this.buds) item.style.removeProperty("transition");
  }

  /** Every read of the page, at the top of the frame: one after a write would make the browser lay out twice. */
  private measure() {
    const outer = this.popup.getBoundingClientRect();
    const source = this.source.getBoundingClientRect();
    const { from } = this;
    from.w = source.width;
    from.h = source.height;
    from.x = source.left + source.width / 2 - outer.left;
    from.y = source.top + source.height / 2 - outer.top;
    const { borderTopLeftRadius, backgroundColor } = getComputedStyle(this.source);
    from.r = Math.min(Number.parseFloat(borderTopLeftRadius) || 0, from.w / 2, from.h / 2);
    this.color = backgroundColor;
    if (this.buds[0]?.box.w) return;
    for (const bud of this.buds) {
      const box = bud.item.getBoundingClientRect();
      const radius = Number.parseFloat(getComputedStyle(bud.item).borderTopLeftRadius) || 0;
      bud.box = { x: box.left - outer.left, y: box.top - outer.top, w: box.width, h: box.height, r: Math.min(radius, box.height / 2) };
    }
    this.size = this.buds[0]?.box.h || 56;
    // Nearest the source first, whichever side the menu opened on.
    const away = (bud: Bud) => Math.abs(bud.box.y + bud.box.h / 2 - from.y);
    this.buds.sort((a, b) => away(a) - away(b));
    this.buds.forEach((bud, index) => (bud.wait = (this.buds.length - 1 - index) * STAGGER));
  }

  private tick = (now: number) => {
    const dt = Math.min(Math.max((now - this.last) / 1000, 0), 0.04);
    this.last = now;
    this.measure();
    for (let i = 0; i < this.buds.length; i++) this.stepBud(this.buds[i]!, i === 0 ? this.from : this.buds[i - 1]!.body, dt);
    const settled = this.opening
      ? this.buds.every((bud) => bud.sent && !bud.spring && bud.neck.idle && bud.grip < 0.05 && this.still(bud.spread) && this.still(bud.stretch))
      : this.buds.every((bud) => bud.swallowed);
    if (!settled) {
      this.draw();
      this.request = requestAnimationFrame(this.tick);
      return;
    }
    this.running = false;
    this.layer.hide();
    if (this.opening) this.release();
    else this.done?.();
  };

  private still(state: SpringState) {
    return Math.abs(state.value - 1) * this.size < 0.35 && Math.abs(state.velocity) * this.size < 8;
  }

  private send(bud: Bud) {
    bud.sent = true;
    bud.spring?.stop();
    let done = false;
    const spring = this.soft.driver.spring({
      from: bud.rise.value,
      to: this.opening ? 1 : 0,
      velocity: bud.rise.velocity,
      spring: getSpring("gooey", "spatial", "fast", this.source),
      onUpdate: (value, velocity) => {
        bud.rise.value = value;
        bud.rise.velocity = velocity;
      },
      onComplete: () => {
        done = true;
        bud.rise.velocity = 0;
        bud.spring = undefined;
      },
    });
    if (!done) bud.spring = spring;
  }

  private stepBud(bud: Bud, below: GooBody, dt: number) {
    const { from, tokens, size, opening } = this;
    const { box, body, rise, spread, stretch, neck } = bud;
    bud.wait -= dt;
    // Going back, it rounds up before it sets off.
    if (!bud.sent && bud.wait <= 0 && (opening || spread.value < 0.5)) this.send(bud);

    const cy = box.y + box.h / 2;
    // The ball sits at the end of the item that's over the source, and spreads from there.
    const ballX = Math.min(Math.max(from.x, box.x + box.h / 2), box.x + box.w - box.h / 2);
    const distance = cy - from.y;
    const arrived = opening && rise.value > 0.88;
    bud.grip += ((arrived ? 0 : 1) - bud.grip) * (1 - Math.exp(-dt / RELEASE));
    const free = arrived && bud.grip < 0.5;
    stepSpring(spread, free ? 1 : 0, { dampingRatio: opening ? tokens.wobble + 0.3 : 1, stiffness: opening ? 420 : 1100 }, dt);
    stepSpring(stretch, targetStretch(0, rise.velocity * distance, size * 2.4, tokens), { ...shapeSpring(tokens), stiffness: 560 }, dt);

    const ball = box.h * mix(0.6, 1, smooth(rise.value / 0.75));
    const width = Math.min(1, Math.max(0, spread.value));
    const pull = Math.max(clampStretch(stretch.value, tokens), 0.86);
    const jiggle = Math.max(-0.1, Math.min(0.1, spread.value - 1)) * size * smooth((spread.value - 0.7) / 0.3);
    // Drawn out on the way up; only its height bends once it's as wide as the item.
    body.w = mix(ball / pull, box.w, width) + jiggle * 0.7;
    body.h = ball + size * (pull - 1) * (1 - width * 0.95);
    body.x = mix(mix(from.x, ballX, smooth(rise.value)), box.x + box.w / 2, width);
    body.y = mix(from.y, cy, rise.value);
    // Past the mark is the next item, so its front flattens there; its back does too once it has let go.
    const way = Math.sign(distance);
    const hold = (over: number, by: number) => (over > 0 ? (over - BUMP * Math.tanh(over / BUMP)) * by : 0);
    const front = hold((body.y - cy) * way + (body.h - box.h) / 2, 1);
    const back = hold((cy - body.y) * way + (body.h - box.h) / 2, arrived ? 1 - bud.grip : 0);
    body.h -= front + back;
    body.y += (way * (back - front)) / 2;
    body.r = mix(Math.min(body.w, body.h) / 2, box.r, width);
    body.k = tokens.stick * size * 0.7 * bud.grip * smooth(Math.abs(body.y - below.y) / (size * 0.7));

    // Close enough to touch again, and holding on: two drops this near run together.
    if (!opening && neck.broken && bud.grip > 0.3) neck.mend();
    neck.update(body, below, dt, tokens.reach * size * PINCH, this.cell, bud.grip);
    // On the way back everything ends up in the source, so nothing is left hanging in the air.
    if (!opening) neck.bead.w = neck.bead.h = 0;

    if (!opening && !bud.swallowed && bud.sent && Math.abs(rise.value * distance) <= from.h * 0.3) {
      bud.swallowed = true;
      bud.spring?.stop();
      bud.spring = undefined;
      Object.assign(rise, { value: 0, velocity: 0 });
      this.onSwallow();
    }

    // The label rides on the goo, and shows as far as it has spread.
    const shown = smooth((width - 0.3) / 0.45);
    this.write(bud, "opacity", shown.toFixed(3));
    // Nothing to see, so nothing to lay out or paint.
    if (shown === 0) return;
    const left = body.x - body.w / 2 - box.x;
    const right = box.x + box.w - body.x - body.w / 2;
    this.write(bud, "translate", opening ? `0 ${(body.y - cy).toFixed(2)}px` : "none");
    // Cut to the goo's own outline, or the corners of its hover color would stick out.
    const edge = (box.h - body.h) / 2;
    this.write(bud, "clip-path", `inset(${[edge, right, edge, left].map((side) => `${side.toFixed(1)}px`).join(" ")} round ${body.r.toFixed(1)}px)`);
  }

  /** Set a style only when it's news, so an item that's done costs nothing. */
  private write(bud: Bud, property: string, value: string) {
    if (bud.wrote[property] === value) return;
    bud.wrote[property] = value;
    bud.item.style.setProperty(property, value);
  }

  private get cell() {
    return Math.max(1.5, Math.min(3.5, this.size / 15));
  }

  private draw() {
    const { runs, from, buds, layer } = this;
    // Drops that have let go are traced apart: the gap between two items is thinner than the grid can show.
    let count = 0;
    const start = () => {
      const run = (runs[count++] ??= { bodies: [], strands: [] });
      run.bodies.length = run.strands.length = 0;
      return run;
    };
    let run = start();
    let below = from;
    run.bodies.push(from);
    for (const { body, neck, swallowed } of buds) {
      if (swallowed) continue;
      const last = run;
      const gap = Math.abs(body.y - below.y) - (body.h + below.h) / 2;
      if (neck.broken && gap > body.k) run = start();
      neck.collect(run.strands, last.strands);
      if (neck.bead.w > 0) last.bodies.push(neck.bead);
      run.bodies.push(body);
      below = body;
    }
    let left = from.x - from.w / 2;
    let top = from.y - from.h / 2;
    let right = from.x + from.w / 2;
    let bottom = from.y + from.h / 2;
    for (const { box } of buds) {
      left = Math.min(left, box.x);
      top = Math.min(top, box.y);
      right = Math.max(right, box.x + box.w);
      bottom = Math.max(bottom, box.y + box.h);
    }
    const spare = 32;
    const vx = Math.floor(left) - spare;
    const vy = Math.floor(top) - spare;
    const vw = Math.ceil(right - left) + spare * 2 + 1;
    const vh = Math.ceil(bottom - top) + spare * 2 + 1;
    layer.frame(vx, vy, vw, vh);

    // The source draws itself, icon and all, so the goo leaves a hole for it (less a hair, to hide the seam).
    const inset = 1.5;
    const x = from.x - from.w / 2 + inset - vx;
    const y = from.y - from.h / 2 + inset - vy;
    const w = Math.max(0, from.w - inset * 2);
    const h = Math.max(0, from.h - inset * 2);
    const r = Math.max(0, from.r - inset);
    const arc = (dx: number, dy: number) => `a${r} ${r} 0 0 1 ${dx} ${dy}`;
    layer.svg.style.clipPath =
      `path(evenodd, "M-99-99H${vw + 99}V${vh + 99}H-99Z` +
      `M${x + r} ${y}h${w - 2 * r}${arc(r, r)}v${h - 2 * r}${arc(-r, r)}h${2 * r - w}${arc(-r, -r)}v${2 * r - h}${arc(r, -r)}Z")`;

    this.blend();
    let outline = "";
    for (let i = 0; i < count; i++) outline += traceGoo(runs[i]!.bodies, runs[i]!.strands, this.cell);
    layer.draw(outline);
    if (!layer.svg.isConnected) this.popup.append(layer.svg);
  }

  /** The source's color runs into the items' while they're joined, and draws back into the gap between them. */
  private blend() {
    const { gradient, from, buds } = this;
    const near = buds[0];
    if (!near) return;
    const up = near.box.y < from.y ? -1 : 1;
    const edge = from.y + (up * from.h) / 2;
    const end = up < 0 ? Math.min(...buds.map((bud) => bud.box.y)) : Math.max(...buds.map((bud) => bud.box.y + bud.box.h));
    const length = Math.abs(end - edge) || 1;
    const set = (name: string, value: number, on: Element = gradient) => {
      const text = value.toFixed(3);
      if (on.getAttribute(name) !== text) on.setAttribute(name, text);
    };
    set("x1", 0);
    set("x2", 0);
    set("y1", edge);
    set("y2", end);
    if (!gradient.firstChild) this.tint();
    const stops = gradient.children as unknown as SVGStopElement[];
    if (stops[0]!.style.stopColor !== this.color) stops[0]!.style.stopColor = this.color;
    buds.forEach((bud, index) => {
      const close = Math.abs((up < 0 ? bud.box.y + bud.box.h : bud.box.y) - edge);
      const start = index === 0 ? close + near.grip * this.size * 0.9 : close;
      set("offset", start / length, stops[index * 2 + 1]!);
      set("offset", (close + bud.box.h) / length, stops[index * 2 + 2]!);
    });
  }
}
