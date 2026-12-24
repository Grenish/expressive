import type { FluidSpring } from "@/registry/lib/adapters/types";
import { clampStretch, readSoftTokens, shapeSpring, targetStretch } from "@/registry/lib/fluid";
import { type GooBody, GooNeck, type GooStrand, anchor, bodyDistance, traceGoo } from "@/registry/lib/goo";
import { type SpringState, springDuration, springToLinear, stepSpring } from "@/registry/lib/spring";
import type { SoftMotion } from "@/registry/lib/use-fluid";
import { type GooeyTokens, type SpringSpeed, getSpring } from "@/registry/tokens/motion";

/** A rounded box in the coordinates of whatever holds the goo. */
export interface GooBox {
  x: number;
  y: number;
  w: number;
  h: number;
  /** Corner radius. */
  r: number;
}

const SVG = "http://www.w3.org/2000/svg";

/** `box-shadow` as computed → the same shadow as `filter`, which follows the liquid's edge. */
export function dropShadow(boxShadow: string): string {
  if (!boxShadow || boxShadow === "none") return "";
  return boxShadow
    .split(/,(?![^(]*\))/)
    .map((shadow) => {
      const color = /[a-z-]+\([^)]*\)|#\w+/i.exec(shadow)?.[0] ?? "";
      const [x = 0, y = 0, blur = 0] = shadow.replace(color, "").match(/-?[\d.]+(?=px)/g)?.map(Number) ?? [];
      const invisible = /[,/]\s*0(?:\.0+)?%?\s*\)$/.test(color) || (!x && !y && !blur) || shadow.includes("inset");
      return invisible ? "" : `drop-shadow(${x}px ${y}px ${blur / 2}px ${color})`;
    })
    .filter(Boolean)
    .join(" ");
}

/**
 * Where goo is drawn: one SVG path that exists only while something moves. The
 * real element is hidden meanwhile and takes over again, to the pixel, at rest.
 */
export class GooLayer {
  readonly svg = document.createElementNS(SVG, "svg");
  readonly path = document.createElementNS(SVG, "path");
  private view = "";

  constructor(zIndex: string) {
    this.svg.setAttribute("aria-hidden", "true");
    this.svg.dataset.slot = "goo-motion";
    this.svg.style.cssText = `position:absolute;overflow:hidden;pointer-events:none;max-width:none;z-index:${zIndex}`;
    this.svg.append(this.path);
  }

  /** The part of the holder it may draw in. Path coordinates are the holder's own. */
  frame(x: number, y: number, w: number, h: number) {
    const view = `${Math.floor(x)} ${Math.floor(y)} ${Math.ceil(w)} ${Math.ceil(h)}`;
    if (view === this.view) return;
    this.view = view;
    const [left, top, width, height] = view.split(" ");
    this.svg.setAttribute("viewBox", view);
    Object.assign(this.svg.style, { left: `${left}px`, top: `${top}px`, width: `${width}px`, height: `${height}px` });
  }

  /** Take an element's color and shadow, blending from the color it had before. */
  paint(from: HTMLElement, before?: string) {
    const { backgroundColor, boxShadow } = getComputedStyle(from);
    this.path.style.fill = backgroundColor;
    this.svg.style.filter = dropShadow(boxShadow);
    if (!before || before === backgroundColor) return;
    const spring = getSpring("gooey", "effects", "default", from);
    this.path.animate?.({ fill: [before, backgroundColor] }, { duration: springDuration(spring), easing: springToLinear(spring) });
  }

  draw(d: string) {
    this.path.setAttribute("d", d);
  }

  hide() {
    this.svg.remove();
    this.path.removeAttribute("d");
  }
}

/** What a shape left behind when it set off: it drains through the neck, lets go, and is swallowed. */
interface Tail {
  body: GooBody;
  neck: GooNeck;
  /** Size and corners when it was left. */
  w: number;
  h: number;
  r: number;
  /** 1 = everything it had, 0 = only the last drop. */
  left: number;
  x: SpringState;
  y: SpringState;
  age: number;
  /** It let go of where it was. */
  loose: boolean;
  /** It has been clear of the lead at least once. */
  parted: boolean;
  /** 1 until it's back inside the lead, then down to 0 as it sinks in. */
  bulk: number;
}

/** Seconds a tail clings before it lets go, and how fast it drains. */
const CLING = 0.09;
const DRAIN = 0.075;
const MAX_TAILS = 3;
const TAIL_SPRING = { dampingRatio: 0.84, stiffness: 560 };
/** Keeps the lead on a place that moves while it's on its way. */
const FOLLOW_SPRING = { dampingRatio: 1, stiffness: 1600 };

const smooth = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export interface GooPlace {
  box: GooBox;
  /** The element that shows this place at rest. */
  mark: HTMLElement;
  /** Its color, when that can differ from one place to the next. */
  color?: string;
  /** The area goo may cover, in the same coordinates. */
  bounds: { x: number; y: number; w: number; h: number };
  /** Thickness to travel at when the resting shape is thinner, as a tab underline is. */
  bead?: number;
  /** Where the box is now, asked every frame, for a place that moves meanwhile: a label growing in pushes it along. */
  follow?: () => GooBox;
}

type Channel = "x" | "y" | "w" | "h";
const channels: Channel[] = ["x", "y", "w", "h"];
const still = (): Record<Channel, SpringState> => ({
  x: { value: 0, velocity: 0 },
  y: { value: 0, velocity: 0 },
  w: { value: 0, velocity: 0 },
  h: { value: 0, velocity: 0 },
});
const centred = ({ x, y, w, h }: GooBox): Record<Channel, number> => ({ x: x + w / 2, y: y + h / 2, w, h });

/**
 * One piece of goo that rests in one place at a time. Sent somewhere else, a
 * drop pulls out of it and springs there while the rest clings to where it was,
 * joined by a neck that drains it. The neck stretches, snaps if it must, and
 * whatever was left behind is flung after the drop and swallowed.
 *
 * The drop runs on the engine's springs and keeps its speed when it's sent on
 * before it arrives, so quick changes of mind pile up a string of drops.
 */
export class GooTravel {
  running = false;
  private place?: GooPlace;
  private readonly layer: GooLayer;
  private readonly insert: (svg: SVGSVGElement) => void;
  private soft!: SoftMotion;
  private tokens!: GooeyTokens;
  /** Thickness everything is measured in, the size of a drop, and the drawing grid. */
  private size = 1;
  private drop = 1;
  private cell = 1;
  /** How far this trip's necks stretch, how long it is, which way it goes, and how long it's been going. */
  private reach = 1;
  private trip = 1;
  private readonly heading = { x: 0, y: 0 };
  private age = 0;
  private readonly at: Record<Channel, number> = { x: 0, y: 0, w: 0, h: 0 };
  private readonly velocity: Record<Channel, number> = { x: 0, y: 0, w: 0, h: 0 };
  private springs: Partial<Record<Channel, FluidSpring>> = {};
  /**
   * The engine's springs run to where the place was when they started. What it has moved since is added on top,
   * because restarting them every frame would stall them.
   */
  private readonly sprung = still();
  private readonly drift = still();
  private aimed: Record<Channel, number> = { x: 0, y: 0, w: 0, h: 0 };
  private readonly lead: GooBody = { x: 0, y: 0, w: 0, h: 0, r: 0, k: 0 };
  /** How much of the goo has reached the lead. */
  private readonly fill: SpringState = { value: 1, velocity: 0 };
  private readonly stretch: SpringState = { value: 1, velocity: 0 };
  private angle = 0;
  private tails: Tail[] = [];
  private readonly hidden = new Set<HTMLElement>();
  private readonly bodies: GooBody[] = [];
  private readonly strands: GooStrand[] = [];
  private request = 0;
  private last = 0;

  /** `insert` puts the drawing in the page; `zIndex` is where it sits among its neighbours. */
  constructor(insert: (svg: SVGSVGElement) => void, zIndex = "0") {
    this.insert = insert;
    this.layer = new GooLayer(zIndex);
  }

  /** Rest somewhere without moving there. */
  rest(place: GooPlace) {
    this.stop();
    this.place = place;
  }

  /** The same place changed size or moved, e.g. the window resized. Follow it without leaving anything behind. */
  adjust(place: GooPlace) {
    this.place = place;
    if (this.running) this.layer.frame(place.bounds.x, place.bounds.y, place.bounds.w, place.bounds.h);
  }

  /** Travel to `place` from wherever it is now. */
  to(place: GooPlace, soft: SoftMotion, speed: SpringSpeed = "fast") {
    const from = this.place;
    // Nothing to draw in a hidden part of the page, where everything measures zero.
    if (!from || !(place.box.w > 0 && place.box.h > 0) || !(from.box.w > 0 && from.box.h > 0)) return this.rest(place);
    this.place = place;
    this.soft = soft;
    this.tokens = readSoftTokens(place.mark, "gooey");
    const { lead, at, velocity } = this;
    const thick = Math.min(place.box.w, place.box.h);
    const size = (this.size = Math.max(thick, place.bead ?? 0));
    this.drop = size > thick ? size : size * 0.6;
    this.cell = Math.max(1.2, Math.min(3.5, size / 15));
    if (!this.running) {
      const { x, y, w, h, r } = from.box;
      Object.assign(at, { x: x + w / 2, y: y + h / 2, w, h });
      Object.assign(velocity, { x: 0, y: 0, w: 0, h: 0 });
      Object.assign(lead, { x: at.x, y: at.y, w, h, r });
      Object.assign(this.stretch, { value: 1, velocity: 0 });
      Object.assign(this.fill, { value: 1, velocity: 0 });
      this.hide(from.mark);
    }
    const goalX = place.box.x + place.box.w / 2;
    const goalY = place.box.y + place.box.h / 2;
    // A long trip pulls a longer neck, up to twice the usual.
    this.trip = Math.max(size, Math.hypot(goalX - lead.x, goalY - lead.y));
    this.reach = this.tokens.reach * size * Math.max(1, Math.min(2, this.trip / (size * 5)));
    // What's here now stays, exactly as it's drawn; the lead starts over as a drop inside it, at the end it leaves by.
    if (this.tails.length < MAX_TAILS && this.fill.value > 0.3) {
      this.tails.push({
        body: { ...lead },
        neck: new GooNeck(),
        w: lead.w,
        h: lead.h,
        r: lead.r,
        left: 1,
        x: { value: lead.x, velocity: velocity.x * 0.5 },
        y: { value: lead.y, velocity: velocity.y * 0.5 },
        age: 0,
        loose: false,
        parted: false,
        bulk: 1,
      });
      [at.x, at.y] = anchor(lead, goalX, goalY);
      Object.assign(this.fill, { value: 0, velocity: 0 });
      Object.assign(this.stretch, { value: 1, velocity: 0 });
      this.age = 0;
    }
    this.heading.x = Math.sign(goalX - at.x);
    this.heading.y = Math.sign(goalY - at.y);
    this.hide(place.mark);
    this.layer.frame(place.bounds.x, place.bounds.y, place.bounds.w, place.bounds.h);
    this.layer.paint(place.mark, from.color);
    this.aim(speed);
    if (!this.running) {
      this.running = true;
      this.draw();
      this.insert(this.layer.svg);
      this.last = performance.now();
      this.request = requestAnimationFrame(this.tick);
    }
  }

  /** Drop everything and show the real element. */
  stop() {
    if (!this.running) return;
    this.running = false;
    cancelAnimationFrame(this.request);
    for (const channel of channels) this.springs[channel]?.stop();
    this.springs = {};
    this.tails = [];
    for (const mark of this.hidden) mark.style.visibility = "";
    this.hidden.clear();
    this.layer.hide();
  }

  private hide(mark: HTMLElement) {
    mark.style.visibility = "hidden";
    this.hidden.add(mark);
  }

  private aim(speed: SpringSpeed) {
    const target = (this.aimed = centred(this.place!.box));
    const spring = getSpring("gooey", "spatial", speed, this.place!.mark);
    for (const channel of channels) {
      this.springs[channel]?.stop();
      delete this.springs[channel];
      const sprung = this.sprung[channel];
      Object.assign(this.drift[channel], { value: 0, velocity: 0 });
      if (Math.abs(target[channel] - this.at[channel]) < 0.05 && Math.abs(this.velocity[channel]) < 1) {
        Object.assign(sprung, { value: target[channel], velocity: 0 });
        continue;
      }
      Object.assign(sprung, { value: this.at[channel], velocity: this.velocity[channel] });
      let done = false;
      const running = this.soft.driver.spring({
        from: this.at[channel],
        to: target[channel],
        velocity: this.velocity[channel],
        spring,
        onUpdate: (value, velocity) => {
          sprung.value = value;
          sprung.velocity = velocity;
        },
        onComplete: () => {
          done = true;
          sprung.velocity = 0;
          delete this.springs[channel];
        },
      });
      if (!done) this.springs[channel] = running;
    }
  }

  private tick = (now: number) => {
    const dt = Math.min(Math.max((now - this.last) / 1000, 0), 0.04);
    this.last = now;
    this.step(dt);
    if (this.settled()) this.stop();
    else {
      this.draw();
      this.request = requestAnimationFrame(this.tick);
    }
  };

  private step(dt: number) {
    const { velocity, tokens, size, fill, stretch } = this;
    this.age += dt;
    const place = this.place!;
    if (place.follow) place.box = place.follow();
    const target = centred(place.box);
    for (const channel of channels) {
      const sprung = this.sprung[channel];
      const drift = this.drift[channel];
      stepSpring(drift, target[channel] - this.aimed[channel], FOLLOW_SPRING, dt);
      this.at[channel] = sprung.value + drift.value;
      velocity[channel] = sprung.velocity + drift.velocity;
    }
    const speed = Math.hypot(velocity.x, velocity.y);
    if (speed > size) this.angle = Math.atan2(velocity.y, velocity.x);
    stepSpring(stretch, targetStretch(velocity.x, velocity.y, size * 2, tokens), { ...shapeSpring(tokens), stiffness: 560 }, dt);

    let behind = 0;
    for (const tail of this.tails) behind = Math.max(behind, 0.16 + 0.84 * tail.left);
    stepSpring(fill, 1 - behind, { dampingRatio: tokens.wobble + 0.14, stiffness: 560 }, dt);
    this.shapeLead();

    for (const tail of this.tails) this.stepTail(tail, dt);
    this.tails = this.tails.filter((tail) => tail.bulk > 0.25);
  }

  /** The lead grows from a drop into the full shape as goo reaches it, stretching with its speed. */
  private shapeLead() {
    const { at, tokens, size, lead, heading } = this;
    const { box } = this.place!;
    const full = Math.max(0, this.fill.value);
    const goalX = box.x + box.w / 2;
    const goalY = box.y + box.h / 2;
    // It stays a drop in flight and spreads out where it lands.
    const landed = smooth((1 - Math.hypot(goalX - at.x, goalY - at.y) / this.trip - 0.3) / 0.6);
    const grown = smooth(full / 0.92) * mix(0.25, 1, landed);
    // The jiggle is measured in thicknesses: a share of the width would throw wide shapes about.
    const jiggle = Math.max(-0.12, Math.min(0.12, full - 1)) * size * smooth((full - 0.8) / 0.2);
    const swell = this.drop > at.h || this.drop > at.w ? smooth(this.age / 0.06) : 1;
    const dropW = this.drop > at.w ? mix(at.w, this.drop, swell) : this.drop;
    const dropH = this.drop > at.h ? mix(at.h, this.drop, swell) : this.drop;
    let w = mix(dropW, at.w, grown) + jiggle * 0.6;
    let h = mix(dropH, at.h, dropH < at.h ? Math.sqrt(grown) : grown) + jiggle * 0.25;
    // A splat is held to less than a stretch: it lands in a row that has little room above and below.
    const bend = size * (Math.max(clampStretch(this.stretch.value, tokens), 0.86) - 1);
    const along = Math.cos(2 * this.angle);
    const area = w * h;
    const across = size * 0.18;
    if (along >= 0) {
      const longer = Math.max(1, w + bend * along);
      h = Math.max(h - across, Math.min(h + across, area / longer));
      w = longer;
    } else {
      const longer = Math.max(1, h - bend * along);
      w = Math.max(w - across, Math.min(w + across, area / longer));
      h = longer;
    }
    // Whatever is past the mark is a wall, or another tab, so its front flattens there and the rest piles up behind.
    const give = size * 0.08;
    const hold = (value: number, half: number, goal: number, way: number) => {
      const over = (value - goal) * way + half;
      return over > 0 ? value + way * (give * Math.tanh(over / give) - over) : value;
    };
    lead.x = hold(at.x, w / 2, goalX + (heading.x * box.w) / 2, heading.x);
    lead.y = hold(at.y, h / 2, goalY + (heading.y * box.h) / 2, heading.y);
    lead.w = w;
    lead.h = h;
    // Round while it's a drop; its own corners once it's the shape again.
    lead.r = mix(Math.min(w, h) / 2, Math.min(box.r, w / 2, h / 2), smooth((full - 0.5) * 2));
    lead.k = tokens.stick * size;
  }

  private stepTail(tail: Tail, dt: number) {
    const { lead, size, tokens } = this;
    const { body } = tail;
    tail.age += dt;
    const away = Math.hypot(lead.x - body.x, lead.y - body.y) / size;
    if (away > 0.6) tail.parted = true;
    tail.left *= Math.exp((-dt * Math.min(1, away * 1.6 + tail.age * 4)) / DRAIN);

    if (tail.neck.update(body, lead, dt, this.reach, this.cell) || tail.age > CLING) tail.loose = true;
    if (tail.loose) {
      stepSpring(tail.x, lead.x, TAIL_SPRING, dt);
      stepSpring(tail.y, lead.y, TAIL_SPRING, dt);
    } else {
      const drag = Math.exp(-dt / 0.03);
      tail.x.velocity *= drag;
      tail.y.velocity *= drag;
      tail.x.value += tail.x.velocity * dt;
      tail.y.value += tail.y.velocity * dt;
    }
    if ((tail.parted || tail.age > 0.2) && tail.left < 0.3 && bodyDistance(lead, tail.x.value, tail.y.value) < Math.min(0, size * 0.1 - this.drop * 0.2)) {
      // Swallowed: the lead gulps, swelling with what it took in, and the lump sinks.
      if (tail.bulk === 1) {
        this.fill.velocity += 2;
        this.stretch.velocity += 2.4;
      }
      tail.bulk *= Math.exp(-dt / 0.045);
    }
    if (tail.age > 1) tail.bulk = 0;
    const drop = this.drop * 0.62;
    body.x = tail.x.value;
    body.y = tail.y.value;
    // It drains from the sides first, so it's round again before it's small.
    const sides = tail.left * Math.sqrt(tail.left);
    const wide = tail.w >= tail.h;
    const short = Math.min(tail.w, tail.h);
    const thick = short < drop ? mix(drop, short, tail.left) : mix(drop, short, Math.sqrt(tail.left));
    const long = Math.max(thick, mix(drop, Math.max(tail.w, tail.h), sides));
    // Flung after the lead, it's drawn out by its own speed.
    const vx = tail.loose ? tail.x.velocity : 0;
    const vy = tail.loose ? tail.y.velocity : 0;
    const speed = Math.hypot(vx, vy);
    const pull = 1 + Math.min(tokens.maxStretch, (speed / size) * 0.012);
    const lean = speed > 1 ? pull ** ((vx * vx - vy * vy) / (speed * speed)) : 1;
    body.w = (wide ? long : thick) * lean * tail.bulk;
    body.h = ((wide ? thick : long) / lean) * tail.bulk;
    body.r = mix(Math.min(body.w, body.h) / 2, tail.r, tail.left);
    // Two shapes in the same spot would swell each other, so the pull fades in as they part.
    body.k = tokens.stick * size * smooth(away / 0.9);
  }

  private draw() {
    const { bodies, strands, lead } = this;
    bodies.length = strands.length = 0;
    bodies.push(lead);
    for (const { body, neck } of this.tails) {
      bodies.push(body);
      if (neck.bead.w > 0) bodies.push(neck.bead);
      if (body.k > 0.5) strands.push(...neck.strands);
    }
    this.layer.draw(traceGoo(bodies, strands, this.cell));
  }

  private settled() {
    const { fill, stretch, size } = this;
    if (this.tails.length > 0 || channels.some((channel) => this.springs[channel])) return false;
    const target = centred(this.place!.box);
    if (channels.some((channel) => Math.abs(target[channel] - this.at[channel]) > 0.35 || Math.abs(this.velocity[channel]) > 8)) return false;
    // A third of a pixel from rest, and not on its way through.
    const near = (state: SpringState) => Math.abs(state.value - 1) * size < 0.35 && Math.abs(state.velocity) * size < 8;
    return near(fill) && near(stretch);
  }
}
