import * as React from "react";
import { act, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { Morphing } from "@/registry/components/morphing";
import { contours } from "@/registry/lib/contour";
import { type LetterMorph, glide, letterMorph, sharedLetters } from "@/registry/lib/letter-morph";
import { type Mask, type WordMorph, distances, wordMorph } from "@/registry/lib/word-morph";
import { shapePaths } from "@/registry/tokens/material-shapes";

const Heart = React.forwardRef<SVGSVGElement, React.ComponentPropsWithoutRef<"svg">>((props, ref) => (
  <svg ref={ref} viewBox="0 0 24 24" fill="none" stroke="currentColor" {...props}>
    <title>Heart</title>
    <path d="M12 21 3 12C-2 4 7 0 12 6 17 0 26 4 21 12Z" />
  </svg>
));

describe("Morphing", () => {
  // jsdom has no canvas to melt on.
  beforeEach(() => { vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null); });
  afterEach(() => { vi.restoreAllMocks(); });

  it("accepts an icon component, its configured element, and inline SVG under one stable accessible name", () => {
    const { rerender } = render(<Morphing icon={Heart} word="Love" motion="none" />);
    const mark = screen.getByRole("img", { name: "Love" });
    expect(screen.getAllByRole("img")).toHaveLength(1);
    expect(mark.querySelector("svg")).toHaveAttribute("viewBox", "0 0 24 24");
    rerender(<Morphing icon={<Heart strokeWidth={3} />} word="Love" show="word" motion="none" />);
    expect(mark.querySelector("svg")).toHaveAttribute("stroke-width", "3");
    expect(mark).toHaveAttribute("data-state", "word");
    rerender(<Morphing icon={<svg><circle r="4" /></svg>} word="Dot" aria-label="Open" show="icon" motion="none" />);
    expect(screen.getByRole("img", { name: "Open" })).toBe(mark);
    expect(mark.querySelector("circle")).toBeInTheDocument();
    expect(mark).toHaveAttribute("data-state", "icon");
  });

  it("renders a Material shape without canvas support and can start on the word", () => {
    const { rerender } = render(<Morphing shape="flower" word="Bloom" start="word" motion="none" />);
    const mark = screen.getByRole("img", { name: "Bloom" });
    expect(mark.querySelector("path")).toHaveAttribute("d", shapePaths.flower);
    expect(mark).toHaveAttribute("data-state", "word");
    rerender(<Morphing shape="heart" word="Like" aria-hidden motion="none" />);
    expect(mark.querySelector("path")).toHaveAttribute("d", shapePaths.heart);
    expect(screen.queryByRole("img")).toBeNull();
    expect(renderToString(<Morphing icon={Heart} word="Like" />)).toContain("Like");
  });

  it("clamps manual seeking and keeps a blank edit on the icon", () => {
    const change = vi.fn();
    const { rerender } = render(<Morphing shape="sunny" word="Sun" progress={-1} onProgressChange={change} motion="none" />);
    expect(change).toHaveBeenLastCalledWith(0);
    rerender(<Morphing shape="sunny" word="Sun" progress={3} onProgressChange={change} motion="none" />);
    expect(change).toHaveBeenLastCalledWith(1);
    rerender(<Morphing shape="sunny" word="" progress={1} onProgressChange={change} motion="none" />);
    expect(change).toHaveBeenLastCalledWith(0);
    expect(screen.queryByRole("img")).toBeNull();
  });

  it("honours the OS reduced motion preference even when the component asks for expressive motion", () => {
    vi.stubGlobal("matchMedia", () => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
    try {
      const { rerender } = render(<Morphing icon={Heart} word="Love" show="icon" motion="expressive" />);
      const mark = screen.getByRole("img");
      rerender(<Morphing icon={Heart} word="Love" show="word" motion="expressive" />);
      expect(mark).toHaveAttribute("data-state", "word");
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("is plain live text without an icon, so a button around it is named after the word", () => {
    const { rerender } = render(<button><Morphing word="Save" /></button>);
    expect(screen.getByRole("button", { name: "Save" })).toBeInTheDocument();
    expect(screen.queryByRole("img")).toBeNull();
    // Without a canvas there's nothing to melt with, and the new word is simply there.
    rerender(<button><Morphing word="Saved" /></button>);
    expect(screen.getByRole("button", { name: "Saved" })).toBeInTheDocument();
    expect(document.querySelector("[data-slot=morphing]")).toHaveAttribute("data-state", "word");
    rerender(<button><Morphing word="Saved" aria-label="Saved to your list" /></button>);
    expect(screen.getByRole("img", { name: "Saved to your list" })).toBeInTheDocument();
    expect(renderToString(<Morphing word="Save" />)).toContain("Save");
  });

  it("takes turns through a list, and reads all of it out just once", () => {
    vi.useFakeTimers();
    try {
      const change = vi.fn();
      const words = () => ["Design", " ", "Build", "Ship"];
      const props = { hold: 1000, onProgressChange: change };
      const { rerender } = render(<Morphing word={words()} {...props} />);
      const root = document.querySelector("[data-slot=morphing]")!;
      const shown = () => root.querySelector("[aria-hidden]:not(canvas)")!.textContent;
      const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));
      expect(root.querySelector(".sr-only")).toHaveTextContent("Design, Build, Ship");
      expect(shown()).toBe("Design");
      wait(999);
      // The same words in a new array don't start over.
      rerender(<Morphing word={words()} {...props} />);
      expect(shown()).toBe("Design");
      wait(1);
      expect(shown()).toBe("Build");
      expect(change).toHaveBeenLastCalledWith(1);
      rerender(<Morphing word={words()} {...props} paused />);
      wait(5000);
      expect(shown()).toBe("Build");
      rerender(<Morphing word={words()} {...props} />);
      wait(1000);
      expect(shown()).toBe("Ship");
      wait(1000);
      expect(shown()).toBe("Design");
      expect(root.querySelector(".sr-only")).toHaveTextContent("Design, Build, Ship");
    } finally {
      vi.useRealTimers();
    }
  });

  it("seeks through a list, one step for each word, after the icon if there is one", () => {
    const change = vi.fn();
    const words = ["Design", "Build", "Ship"];
    const { rerender } = render(<Morphing word={words} progress={0} onProgressChange={change} />);
    const root = document.querySelector("[data-slot=morphing]")!;
    const shown = () => [...root.querySelectorAll<HTMLElement>("[aria-hidden]:not(canvas)")].at(-1)!.textContent;
    for (const [progress, word, clamped] of [[0, "Design", 0], [1, "Build", 1], [1.6, "Ship", 2], [9, "Ship", 2], [NaN, "Design", 0]] as const) {
      rerender(<Morphing word={words} progress={progress} onProgressChange={change} />);
      expect(shown()).toBe(word);
      expect(change).toHaveBeenLastCalledWith(clamped);
    }
    rerender(<Morphing icon={Heart} word={words} progress={0} onProgressChange={change} motion="none" />);
    expect(screen.getByRole("img", { name: "Design, Build, Ship" })).toHaveAttribute("data-state", "icon");
    rerender(<Morphing icon={Heart} word={words} progress={3} onProgressChange={change} motion="none" />);
    expect(shown()).toBe("Ship");
    expect(change).toHaveBeenLastCalledWith(3);
  });
});

// Small synthetic masks let us inspect real intermediate frames in jsdom.
const width = 160, height = 90;
const mask = (inside: (x: number, y: number) => boolean): Mask => ({
  width, height, data: Float32Array.from({ length: width * height }, (_, i) => inside(i % width, Math.floor(i / width)) ? 1 : 0),
});
const total = ({ data }: Mask) => data.reduce((sum, ink) => sum + ink, 0);
const icon = mask((x, y) => x >= 60 && x < 100 && y >= 25 && y < 65);
// Two identical square O's on either side of the icon.
const word = mask((x, y) => {
  const d = Math.abs((x < 80 ? 44.5 : 114.5) - x);
  return d < 12 && y >= 25 && y < 65 && (d > 5 || y < 33 || y >= 57);
});
const options = { icon, word, breaks: [80], rtl: false, em: 50 };

/** Every loop of a frame: its box, and its area, negative for a hole. */
function trace(morph: WordMorph, progress: number) {
  const loops: { area: number; left: number; right: number; top: number; bottom: number }[] = [];
  const letters = morph.outline(progress, (x, y, length) => {
    let area = 0;
    for (let i = 0, j = length - 1; i < length; j = i++) area += (x[j]! * y[i]! - x[i]! * y[j]!) / 2;
    const [xs, ys] = [x.slice(0, length), y.slice(0, length)];
    loops.push({ area, left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) });
  }).map((letter) => ({ ...letter, now: { ...letter.now } }));
  const shapes = loops.filter(({ area }) => area > 0), holes = loops.filter(({ area }) => area < 0);
  return { shapes, holes, letters, area: loops.reduce((sum, loop) => sum + loop.area, 0) };
}

describe("contours", () => {
  it("follows an edge between grid points and turns the other way around a hole", () => {
    const size = 40;
    const ring = Float32Array.from({ length: size * size }, (_, i) => Math.abs(Math.hypot((i % size) - 19.3, Math.floor(i / size) - 20.6) - 10) - 3);
    const areas: number[] = [];
    contours(ring, size, size, (x, y, length) => {
      let area = 0;
      for (let i = 0, j = length - 1; i < length; j = i++) {
        area += (x[j]! * y[i]! - x[i]! * y[j]!) / 2;
        const r = Math.hypot(x[i]! - 19.3, y[i]! - 20.6);
        expect(Math.min(Math.abs(r - 13), Math.abs(r - 7))).toBeLessThan(0.05);
      }
      areas.push(area);
    });
    areas.sort((a, b) => a - b);
    expect(areas).toHaveLength(2);
    expect(areas[0]).toBeCloseTo(-Math.PI * 49, -1);
    expect(areas[1]).toBeCloseTo(Math.PI * 169, -1);
  });
});

describe("word morph", () => {
  it("measures to the edge inside a partly covered pixel", () => {
    // A bar from 2.25 to 5.
    const bar = distances({ width: 8, height: 1, data: Float32Array.of(0, 0, 0.75, 1, 1, 0, 0, 0) });
    expect(bar[2]).toBeCloseTo(-0.25);
    expect(bar[0]).toBeCloseTo(1.75);
    expect(bar[6]).toBeCloseTo(1.5);
  });

  it("starts exactly on the icon and ends exactly on the word", () => {
    const morph = wordMorph(options)!;
    const start = trace(morph, 0), end = trace(morph, 1);
    expect(start.shapes).toHaveLength(1);
    expect(start.holes).toHaveLength(0);
    // Outline points are at pixel centers, half a pixel from pixel edges.
    expect(start.shapes[0]!.left).toBeCloseTo(59.5, 1);
    expect(start.shapes[0]!.right).toBeCloseTo(99.5, 1);
    expect(start.shapes[0]!.bottom).toBeCloseTo(64.5, 1);
    expect(Math.abs(start.area - total(icon))).toBeLessThan(4);
    expect(end.shapes).toHaveLength(2);
    expect(end.holes).toHaveLength(2);
    expect(Math.abs(end.area - total(word))).toBeLessThan(12);
    expect(end.letters.every(({ done }) => done === 1)).toBe(true);
  });

  it("retraces the same frames backwards", () => {
    const morph = wordMorph(options)!;
    const steps = [0.1, 0.3, 0.5, 0.7, 0.9];
    const there = steps.map((t) => trace(morph, t));
    const back = [...steps].reverse().map((t) => trace(morph, t));
    expect(back.reverse()).toEqual(there);
  });

  it("melts in one piece, then parts into letters without a jump", () => {
    const morph = wordMorph(options)!;
    for (let t = 0; t <= 0.36; t += 0.02) expect(trace(morph, t).shapes).toHaveLength(1);
    expect(trace(morph, 0.6).shapes).toHaveLength(2);
    let last = trace(morph, 0).area;
    for (let t = 0.01; t <= 1; t += 0.01) {
      const { area } = trace(morph, t);
      expect(Math.abs(area - last) / last).toBeLessThan(0.12);
      last = area;
    }
  });

  it.each([false, true])("opens the first letter's counter first (rtl=%s)", (rtl) => {
    const morph = wordMorph({ ...options, rtl })!;
    let t = 0.3;
    while (!trace(morph, t).holes.length) t += 0.01;
    const { holes, letters } = trace(morph, t);
    expect(holes.every(({ left }) => left > 80 === rtl)).toBe(true);
    expect(letters[rtl ? 1 : 0]!.done).toBeGreaterThan(letters[rtl ? 0 : 1]!.done);
  });

  it("only hops as far as the motion scheme is springy", () => {
    const top = (bounce: number) => {
      const morph = wordMorph({ ...options, bounce })!;
      return Math.min(...[0.55, 0.6, 0.65].flatMap((t) => trace(morph, t).shapes.map((shape) => shape.top)));
    };
    expect(top(0)).toBeGreaterThan(top(1) + 3);
  });

  it("keeps letters whole when they lean over each other", () => {
    // The first bar reaches 6 pixels past the break, under the second.
    const kerned = mask((x, y) => (y >= 30 && y < 38 && x >= 86 && x < 120) || (y >= 50 && y < 58 && x >= 40 && x < 86));
    const { letters } = trace(wordMorph({ ...options, word: kerned })!, 1);
    expect(letters.map(({ word: { x, w } }) => [x, x + w])).toEqual([[40, 86], [86, 120]]);
  });

  it("holds on to its left or right side when a neighbour stays there", () => {
    const edges = (hold: number, t: number) => {
      const [shape] = trace(wordMorph({ ...options, hold })!, t).shapes;
      return [shape!.left, shape!.right];
    };
    // Crouched it's wider, on the side that's free.
    const [left, right] = [edges(0, 0.11), edges(1, 0.11)];
    expect(left[0]).toBeCloseTo(edges(0, 0)[0]!, 0);
    expect(left[1]).toBeGreaterThan(edges(0, 0)[1]! + 3);
    expect(right[1]).toBeCloseTo(edges(1, 0)[1]!, 0);
    expect(right[0]).toBeLessThan(edges(1, 0)[0]! - 3);
  });

  it("leaves out crisp letters once they've landed, unless they run together", () => {
    const landed = (morph: WordMorph, t: number) => trace(morph, t).letters.map((letter) => letter.landed);
    const crisp = wordMorph({ ...options, crisp: true })!;
    expect(landed(crisp, 0.6)).toEqual([false, false]);
    expect(landed(crisp, 0.9)).toEqual([true, false]);
    expect(trace(crisp, 0.9).shapes).toHaveLength(1);
    expect(trace(crisp, 1).shapes).toHaveLength(0);
    // One bar through both letters.
    const joined = wordMorph({ ...options, crisp: true, word: mask((x, y) => x >= 30 && x < 130 && y >= 40 && y < 50) })!;
    expect(landed(joined, 1)).toEqual([false, false]);
    expect(trace(joined, 1).shapes).toHaveLength(1);
  });

  it("falls back when either side has no ink", () => {
    const blank = mask(() => false);
    expect(wordMorph({ ...options, icon: blank })).toBeNull();
    expect(wordMorph({ ...options, word: blank })).toBeNull();
  });
});

describe("letters that two words share", () => {
  it.each([
    ["Save", "Saved", "Save"],
    ["Following", "Follow", "Follow"],
    ["Monday", "Tuesday", "day"],
    ["Follow", "Unfollow", "ollow"],
    ["2 items", "1 item", "item"],
    // The longest start they share, not a "d" from further on.
    ["Add to cart", "Added", "Add"],
    // One letter at the start is a start. One in the middle is a coincidence.
    ["On", "Off", "O"],
    ["Design", "Build", ""],
  ])("%s and %s share \"%s\"", (a, b, shared) => {
    const pairs = sharedLetters([...a], [...b]);
    expect(pairs.map(([i]) => a[i]).join("")).toBe(shared);
    expect(pairs.every(([i, j]) => a[i] === b[j])).toBe(true);
    expect(sharedLetters([...b], [...a]).map(([i]) => b[i]).join("")).toBe(shared);
  });
});

describe("letter morph", () => {
  /** A word of bars, one for each letter, at the same distance from its start. */
  const lettering = (letters: string, starts: number[]) => ({
    ink: mask((x, y) => y >= 30 && y < 60 && starts.some((start) => x >= start + 2 && x < start + 11)), letters: [...letters], starts,
  });
  const frame = (morph: LetterMorph, progress: number, go = progress) => {
    const loops: { left: number; right: number }[] = [];
    const still = morph.flow(progress, go, (x, _, length) => loops.push({ left: Math.min(...x.slice(0, length)), right: Math.max(...x.slice(0, length)) }));
    return { loops, still: still.map(({ text, x }) => [text, Math.round(x * 100) / 100]) };
  };
  const [ab, abc] = [lettering("ab", [40, 60]), lettering("abc", [30, 50, 70])];

  it("moves the letters that stay as text, and squeezes the new one out of the last", () => {
    const morph = letterMorph({ from: ab, to: abc, rtl: false, em: 50 })!;
    expect(frame(morph, 0)).toEqual({ loops: [], still: [["ab", 40]] });
    expect(frame(morph, 1)).toEqual({ loops: [], still: [["abc", 30]] });
    // Halfway there "a" is still text, and only "b" and "c" are liquid.
    const { loops, still } = frame(morph, 0.4, 0.5);
    expect(still).toEqual([["a", 35]]);
    expect(loops.length).toBeGreaterThan(0);
    expect(loops.every(({ left }) => left > 50)).toBe(true);
  });

  it("draws an old letter back in", () => {
    const morph = letterMorph({ from: abc, to: ab, rtl: false, em: 50 })!;
    expect(frame(morph, 0)).toEqual({ loops: [], still: [["ab", 30], ["c", 70]] });
    expect(frame(morph, 1)).toEqual({ loops: [], still: [["ab", 40]] });
    const right = (t: number) => Math.max(...frame(morph, t, 0).loops.map((loop) => loop.right));
    expect(right(0.3)).toBeGreaterThan(right(0.6));
    expect(right(0.6)).toBeGreaterThan(right(0.8));
  });

  it("drips to the left when the word reads that way", () => {
    // Letters go from left to right, so the new one is the first.
    const morph = letterMorph({ from: lettering("ba", [50, 70]), to: lettering("cba", [30, 50, 70]), rtl: true, em: 50 })!;
    expect(frame(morph, 0).still).toEqual([["ab", 50]]);
    expect(frame(morph, 1).still).toEqual([["abc", 30]]);
    const { loops, still } = frame(morph, 0.4);
    expect(still).toEqual([["a", 70]]);
    expect(loops.every(({ right }) => right < 70)).toBe(true);
  });

  it("melts all of it when there's too little in common, and writes each letter once it lands", () => {
    const morph = letterMorph({ from: lettering("xy", [40, 60]), to: abc, rtl: false, em: 50 })!;
    expect(frame(morph, 0)).toMatchObject({ loops: [{}, {}], still: [] });
    expect(frame(morph, 0.9).still).toEqual([["ab", expect.closeTo(30, 0)]]);
    expect(frame(morph, 1)).toEqual({ loops: [], still: [["abc", 30]] });
  });

  it("has nothing to do without ink", () => {
    expect(letterMorph({ from: lettering("", []), to: abc, rtl: false, em: 50 })).toBeNull();
  });
});

describe("glide", () => {
  it("makes room before a longer word needs it, and waits for a shorter one", () => {
    for (const grows of [true, false]) {
      expect(glide(0, grows, 1)).toBe(0);
      expect(glide(1, grows, 1)).toBeCloseTo(1, 10);
    }
    expect(glide(0.3, true, 1)).toBeGreaterThan(0.2);
    expect(glide(0.3, false, 1)).toBe(0);
  });

  it("only goes too far when the motion scheme is springy", () => {
    const furthest = (bounce: number) => Math.max(...Array.from({ length: 101 }, (_, i) => glide(i / 100, true, bounce)));
    expect(furthest(0)).toBe(1);
    expect(furthest(1)).toBeGreaterThan(1.03);
  });
});
