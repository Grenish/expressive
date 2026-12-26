import { contours } from "@/registry/lib/contour";
import {
  type Mask, type MorphLetter, type Part, type Placed, type Shape,
  bump, clamp, createPool, findParts, land, letterOwners, measure, mix, sample, smooth, wordMorph,
} from "@/registry/lib/word-morph";

/**
 * One word that turns into another (pure, no DOM).
 *
 * In two words much like each other, such as Save and Saved, the letters that both have
 * stay whole and glide to their new place. New ones are squeezed out of the letter beside
 * them as drops, and old ones are drawn back in. Where both words have something of their
 * own, it melts across the way an icon does. With little in common, all of it does.
 */

/** A word as ink, and its letters from left to right, whichever way it reads. */
export interface Lettering {
  ink: Mask;
  letters: readonly string[];
  /** Where each letter starts, in mask pixels. */
  starts: readonly number[];
}

/** Letters at rest, and where they start. Written as text they're crisper than any outline. */
export interface Still {
  text: string;
  x: number;
}

export interface LetterMorph {
  /**
   * Calls `visit` with each closed loop of the liquid at `progress`, once the line is `go` of the way
   * to its new place. Returns the letters that aren't part of it.
   */
  flow(progress: number, go: number, visit: (x: Float32Array, y: Float32Array, length: number) => void): readonly Still[];
}

export interface LetterMorphOptions {
  from: Lettering;
  to: Lettering;
  rtl: boolean;
  /** Font size in mask pixels. */
  em: number;
  /** How springy it moves, 0 to 1. */
  bounce?: number;
}

/**
 * How far the line has moved over at `t`: the letters that stay, and the box around them, as one.
 * A longer word makes room first, and a shorter one waits for its letters to go.
 */
export function glide(t: number, grows: boolean, bounce: number): number {
  const c = clamp((t - (grows ? 0.05 : 0.36)) / 0.57);
  // A little too far, and back.
  return smooth(c * 1.35) + Math.sin(Math.PI * clamp((c - 0.45) / 0.55)) * 0.07 * bounce;
}

/**
 * The letters two words can share, as pairs of indexes: a start, an end, or a few in a row.
 * A single letter somewhere in the middle is only a coincidence.
 */
export function sharedLetters(a: readonly string[], b: readonly string[]): [number, number][] {
  const row = () => new Int32Array(b.length + 1);
  /** The most that can be shared from letter `i` and `j` on, and how: letters to take, or 0 to skip one in `a` and -1 in `b`. */
  const score = Array.from({ length: a.length + 1 }, row);
  const take = Array.from({ length: a.length + 1 }, row);
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      let best = score[i + 1]![j]!;
      if (score[i]![j + 1]! > best) {
        best = score[i]![j + 1]!;
        take[i]![j] = -1;
      }
      for (let n = 1, inked = 0; i + n <= a.length && j + n <= b.length && a[i + n - 1] === b[j + n - 1]; n++) {
        if (a[i + n - 1]!.trim()) inked++;
        const end = (i === 0 && j === 0) || (i + n === a.length && j + n === b.length);
        // One long run is better than several short ones, and the sooner the better: Added is Add and then "ed".
        const sum = inked * 10 - 1 + score[i + n]![j + n]!;
        if (inked < (end ? 1 : 2) || sum < best) continue;
        best = sum;
        take[i]![j] = n;
      }
      score[i]![j] = best;
    }
  }
  const pairs: [number, number][] = [];
  for (let i = 0, j = 0; i < a.length && j < b.length;) {
    let n = take[i]![j]!;
    if (n === 0) i++;
    else if (n < 0) j++;
    else for (; n > 0; n--, i++, j++) if (a[i]!.trim()) pairs.push([i, j]);
  }
  return pairs;
}

/** A letter, or a few that run together. */
interface Glyph {
  text: string;
  start: number;
  /** Where to write it in this frame, or null while it's liquid. */
  written: number | null;
}

/** A glyph and its ink, or null for a space. */
type Inked = Glyph & { part: Part | null };

/** A letter that both words have. */
interface Kept {
  from: number;
  to: number;
  part: Part;
  /** Only measured when it's part of the change. */
  shape: Shape | null;
  /** How far it is from its new place at first. */
  away: number;
  at: Placed;
  liquid: boolean;
}

/** The letters of a word. Ones that run together, as in a ligature or a joined script, count as one. */
function read({ ink, letters, starts }: Lettering, rtl: boolean, em: number) {
  const { owner, joined } = letterOwners(ink, starts.slice(1), em);
  let last = 0;
  const index = letters.map((_, i) => (i && !joined[i - 1] ? ++last : last));
  for (let i = 0; i < owner.length; i++) if (owner[i]! >= 0) owner[i] = index[owner[i]!]!;
  const glyphs = findParts(ink, owner, last + 1).map((part, i): Inked => {
    const own = letters.filter((_, letter) => index[letter] === i);
    return { text: (rtl ? own.reverse() : own).join(""), start: starts[index.indexOf(i)]!, part, written: null };
  });
  return { owner, glyphs };
}

/** Write the letters that have landed, `shift` further along than they're set. */
function settle(glyphs: readonly Glyph[], letters: readonly MorphLetter[], shift: number) {
  for (const { index, landed, now, word } of letters) glyphs[index]!.written = landed ? glyphs[index]!.start + now.x - word.x - word.w / 2 + shift : null;
}

/** What to write. Letters that rest side by side go in one run, which keeps their kerning and ligatures. */
function runs(glyphs: readonly Glyph[], rtl: boolean, em: number): Still[] {
  const still: Still[] = [];
  let run: Still | null = null;
  let [moved, space] = [0, ""];
  for (const { text, start, written } of glyphs) {
    if (!text.trim()) {
      space += text;
      continue;
    }
    if (written === null) run = null;
    else if (run && Math.abs(written - start - moved) < em * 0.002) run.text = rtl ? text + space + run.text : run.text + space + text;
    else {
      run = { text, x: written };
      moved = written - start;
      still.push(run);
    }
    space = "";
  }
  return still;
}

/** Where a letter lets go of a drop: halfway down the longest stretch of its outer edge, or of a lower one nearly as long. */
function tipOf(shape: Shape, side: 1 | -1, em: number): number {
  const { box } = shape;
  const edge = side > 0 ? box.x + box.w : box.x;
  let [length, middle, run] = [0, box.y + box.h / 2, 0];
  for (let y = Math.floor(box.y) + 0.5; y < box.y + box.h + 2; y++) {
    let ink = false;
    for (let d = 0.5; d < em * 0.05 && !ink; d++) ink = sample(shape, edge - side * d, y) < 0;
    if (ink) run++;
    else {
      if (run && run > length * 0.8) {
        middle = y - run / 2 - 0.5;
        length = Math.max(length, run);
      }
      run = 0;
    }
  }
  return (middle - box.y) / box.h - 0.5;
}

/** Null when there's nothing to see. */
export function letterMorph({ from, to, rtl, em, bounce = 1 }: LetterMorphOptions): LetterMorph | null {
  const [a, b] = [read(from, rtl, em), read(to, rtl, em)];
  const kept: Kept[] = [];
  for (const [i, j] of sharedLetters(a.glyphs.map(({ text }) => text), b.glyphs.map(({ text }) => text))) {
    const [old, part] = [a.glyphs[i]!.part, b.glyphs[j]!.part];
    // The same letter can still be drawn differently, next to another one.
    if (!old || !part || Math.abs(old.box.w - part.box.w) + Math.abs(old.box.h - part.box.h) > em * 0.06 || Math.abs(old.fill - part.fill) > 0.1) continue;
    kept.push({ from: i, to: j, part, shape: null, away: a.glyphs[i]!.start - b.glyphs[j]!.start, at: { x: 0, y: 0, w: 0, h: 0, angle: 0, bloom: 1 }, liquid: false });
  }

  const sizes = [a, b].map(({ glyphs }) => glyphs.filter(({ part }) => part).length);
  if (!kept.length || kept.length * 2 < Math.min(...sizes) || kept.length * 4 < Math.max(...sizes)) {
    const whole = wordMorph({ icon: from.ink, word: to.ink, breaks: to.starts.slice(1), rtl, em, bounce, crisp: true });
    const glyphs = to.letters.map((text, i): Glyph => ({ text, start: to.starts[i]!, written: null }));
    return whole && {
      flow(progress, _, visit) {
        settle(glyphs, whole.outline(progress, visit), 0);
        return runs(glyphs, rtl, em);
      },
    };
  }

  const soft = em * 0.12;
  const { width, height } = to.ink;
  const { field, join, pour } = createPool(width, height, soft);
  /** What melts across on a grid of its own, which moves along with the letter before it. */
  const melts: { morph: NonNullable<ReturnType<typeof wordMorph>>; left: number; cols: number; anchor: Kept; beside: Kept[]; fresh: Glyph[] }[] = [];
  /** Letters that come out of a neighbour, nearest first, or that go `back` into it. */
  const drips: { anchor: Kept; side: 1 | -1; tip: number; back: boolean; letters: { glyph: Glyph; shape: Shape; x: number; start: number; size: number; at: Placed }[] }[] = [];
  /** Get a letter that stays ready to be poured. */
  const liquefy = (letter: Kept) => (letter.shape ??= measure(to.ink, letter.part, soft));
  for (let gap = 0; gap <= kept.length; gap++) {
    const [left, right] = [kept[gap - 1], kept[gap]];
    const between = (glyphs: Inked[], first = -1, last = glyphs.length) => glyphs.map((glyph, index) => ({ glyph, index, part: glyph.part! })).slice(first + 1, last).filter(({ part }) => part);
    const gone = between(a.glyphs, left?.from, right?.from);
    const fresh = between(b.glyphs, left?.to, right?.to);
    if (!gone.length && !fresh.length) continue;
    // It belongs to the letter before it, or to the one after it at the start of the word.
    const anchor = (rtl ? right ?? left : left ?? right)!;

    if (gone.length && fresh.length) {
      const shift = Math.round(anchor.away);
      const pad = Math.ceil(em * 0.7);
      const edges = [...gone.map(({ part: { box } }) => [box.x - shift, box.x + box.w - shift]), ...fresh.map(({ part: { box } }) => [box.x, box.x + box.w])].flat();
      const x0 = Math.floor(Math.min(...edges)) - pad;
      const cols = Math.ceil(Math.max(...edges)) + pad - x0;
      const cut = (ink: Mask, owner: Int16Array, letters: typeof gone, x1: number): Mask => {
        const data = new Float32Array(cols * height);
        const [first, last] = [letters[0]!.index, letters.at(-1)!.index];
        for (let y = 0; y < height; y++) {
          for (let x = Math.max(0, -x1); x < Math.min(cols, width - x1); x++) {
            const i = y * width + x + x1;
            if (owner[i]! >= first && owner[i]! <= last) data[y * cols + x] = ink.data[i]!;
          }
        }
        return { width: cols, height, data };
      };
      const morph = wordMorph({
        icon: cut(from.ink, a.owner, gone, x0 + shift), word: cut(to.ink, b.owner, fresh, x0), breaks: fresh.slice(1).map(({ glyph }) => glyph.start - x0),
        rtl, em, bounce, hold: anchor === left ? 0 : 1, crisp: true,
      });
      const beside = [left, right].filter((letter) => letter !== undefined);
      beside.forEach(liquefy);
      if (morph) melts.push({ morph, left: x0, cols, anchor, beside, fresh: fresh.map(({ glyph }) => glyph) });
      continue;
    }

    const back = !fresh.length;
    const side = anchor === left ? 1 : -1;
    const letters = (back ? gone : fresh).map(({ glyph, part }) => {
      // Old letters are placed as if they were still there, next to where their neighbour ends up.
      const shift = back ? anchor.away : 0;
      const { box, fill } = part;
      return {
        glyph, shape: measure((back ? from : to).ink, part, soft), x: box.x + box.w / 2 - shift, start: glyph.start - shift,
        size: Math.sqrt((4 / Math.PI) * box.w * box.h * fill), at: { x: 0, y: 0, w: 0, h: 0, angle: 0, bloom: 0 },
      };
    });
    drips.push({ anchor, side, tip: tipOf(liquefy(anchor), side, em), back, letters: side > 0 ? letters : letters.reverse() });
  }

  /** How far a drop has come at `t`. One that goes back does it all in reverse, but quicker off the mark. */
  const reach = (t: number, back: boolean) => (back ? 1 - t ** 0.8 : t);

  return {
    flow(progress, go, visit) {
      const t = clamp(progress);
      const rest = 1 - go;
      field.fill(em * 4);

      // Where the shared letters are. One that's part of the change is liquid while it lasts.
      for (const letter of kept) {
        const { box } = letter.part;
        Object.assign(letter.at, { x: box.x + box.w / 2 + letter.away * rest, y: box.y + box.h / 2, w: box.w, h: box.h });
        letter.liquid = false;
      }
      const touch = em * 0.1 * Math.sin(Math.PI * t) ** 2;
      for (const { beside } of melts) for (const letter of beside) letter.liquid = touch > em * 0.002;
      for (const { anchor, side, back, letters } of drips) {
        const s = reach(t, back);
        const { at, part: { box } } = anchor;
        // It swells towards the drop and is pressed flat as that leaves. The other side stays put, or it would run into the next letter.
        const swell = bump(s, 0.02, 0.4) * bounce;
        const push = bump(s, 0.3, 0.7) * bounce;
        const wider = box.w * 0.1 * swell - Math.min(box.w * 0.14, em * 0.04 * Math.min(2, letters.length)) * push;
        const taller = box.h * (0.04 * push - 0.07 * swell);
        at.x += (side * wider) / 2;
        at.w += wider;
        at.y -= taller / 2;
        at.h += taller;
        if (s > 0.02 && s < 0.7) anchor.liquid = true;
      }
      for (const { to, shape, at, away, liquid } of kept) {
        if (liquid) pour(at, shape!, 0, soft * 0.5 + em * 0.34);
        b.glyphs[to]!.written = liquid ? null : b.glyphs[to]!.start + away * rest;
      }

      for (const { anchor, side, tip, back, letters } of drips) {
        const s = reach(t, back);
        const shift = anchor.away * rest;
        const edge = { x: anchor.at.x + (side * anchor.at.w) / 2, y: anchor.at.y + tip * anchor.at.h };
        let held = 1;
        for (const [k, { glyph, shape, x, start, size: full, at }] of letters.entries()) {
          const order = letters.length > 1 ? k / (letters.length - 1) : 0;
          const time = clamp((s - 0.28 - order * 0.22) / 0.5);
          glyph.written = time === 1 ? start + shift : null;
          at.bloom = smooth(time / 0.7);
          const neck = em * 0.26 * Math.sqrt((1 - at.bloom) * held) * smooth((s - 0.03) / 0.12);
          held = 1 - at.bloom * 0.9;
          if (time === 1 || s <= 0.03) continue;
          // They squeeze out as one bead, which draws out into several. Each hops into place and blooms.
          const { box } = shape;
          const travel = smooth((s - 0.08 - (1 - order) * 0.05) / 0.5);
          const size = full * mix(0.12, 1, smooth((s - 0.03) / 0.4));
          at.w = mix(size, box.w, at.bloom);
          at.h = mix(size, box.h, at.bloom);
          at.x = mix(edge.x + side * size * (0.3 + k * 0.32 * smooth((s - 0.03) / 0.2)), x + shift, travel);
          at.y = mix(edge.y, box.y + box.h / 2, travel);
          land(at, time, em, bounce, side * -0.14);
          pour(at, shape, neck, soft * 0.5 + neck * 1.25);
        }
      }

      for (const { morph, left, cols, anchor, fresh } of melts) {
        settle(fresh, morph.outline(t), anchor.away * rest);
        const shift = left + anchor.away * rest;
        const whole = Math.floor(shift);
        for (let y = 1; y < height - 1; y++) {
          for (let x = Math.max(1, whole + 1); x < Math.min(width - 1, whole + cols); x++) {
            const i = y * cols + x - whole;
            join(y * width + x, mix(morph.field[i]!, morph.field[i - 1]!, shift - whole), touch);
          }
        }
      }

      contours(field, width, height, visit);
      return [...runs(b.glyphs, rtl, em), ...runs(a.glyphs, rtl, em)];
    },
  };
}
