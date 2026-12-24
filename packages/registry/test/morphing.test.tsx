import * as React from "react";
import { render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { Morphing } from "@/registry/components/morphing";
import { contours } from "@/registry/lib/contour";
import { type Mask, type WordMorph, distances, wordMorph } from "@/registry/lib/word-morph";
import { shapePaths } from "@/registry/tokens/material-shapes";

const Heart = React.forwardRef<SVGSVGElement, React.ComponentPropsWithoutRef<"svg">>((props, ref) => (
  <svg ref={ref} viewBox="0 0 24 24" fill="none" stroke="currentColor" {...props}>
    <title>Heart</title>
    <path d="M12 21 3 12C-2 4 7 0 12 6 17 0 26 4 21 12Z" />
  </svg>
));

describe("Morphing", () => {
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

  it("falls back when either side has no ink", () => {
    const blank = mask(() => false);
    expect(wordMorph({ ...options, icon: blank })).toBeNull();
    expect(wordMorph({ ...options, word: blank })).toBeNull();
  });
});
