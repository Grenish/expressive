import * as React from "react";
import { render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { Morphing } from "@/registry/components/morphing";
import { wordMorph } from "@/registry/lib/word-morph";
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
const width = 120, height = 64;
function mask(inside: (x: number, y: number) => boolean, red = 0) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (inside(x, y)) data.set([red, 64, 128, 255], (y * width + x) * 4);
    }
  }
  return { width, height, data, colorSpace: "srgb" } as ImageData;
}
const icon = mask((x, y) => x >= 40 && x < 80 && y >= 12 && y < 52, 255);
// Two identical square O's on either side of the icon.
const word = mask((x, y) => {
  const d = Math.abs((x < 60 ? 24.5 : 94.5) - x);
  return d < 10 && y >= 12 && y < 52 && (d > 5 || y < 20 || y >= 44);
});
const blank = () => mask(() => false);
const alpha = (frame: ImageData) => frame.data.filter((_, i) => i % 4 === 3);

describe("word morph paths", () => {
  it("reconstructs both masks exactly and retraces the same frame after reversing", () => {
    const paint = wordMorph(icon, word, [60], false)!;
    const output = blank();
    paint(output, 0);
    expect(alpha(output)).toEqual(alpha(icon));
    paint(output, 0.36);
    const halfway = output.data.slice();
    paint(output, 1);
    expect(alpha(output)).toEqual(alpha(word));
    paint(output, 0.36);
    expect(output.data).toEqual(halfway);
  });

  it.each([false, true])("opens the first counter while the rest keeps the icon's ink and color (rtl=%s)", (rtl) => {
    const output = blank();
    wordMorph(icon, word, [60], rtl)!(output, 0.5);
    const row = (y: number) => output.data.slice(y * width * 4, (y + 1) * width * 4);
    const visible = row(15).filter((_, i) => i % 4 === 3);
    const left = visible.findIndex((v) => v > 128) + 10;
    const right = width - 1 - visible.reverse().findIndex((v) => v > 128) - 10;
    const [first, last] = rtl ? [right, left] : [left, right];
    expect(row(32)[first * 4 + 3]).toBe(0);
    expect(row(32)[last * 4 + 3]).toBe(255);
    expect(row(15)[first * 4]).toBe(0);
    expect(row(15)[last * 4]).toBe(255);
  });

  it("falls back when either side has no ink", () => {
    expect(wordMorph(blank(), word, [], false)).toBeNull();
    expect(wordMorph(icon, blank(), [], false)).toBeNull();
  });

  it("carries translucent fills into the letters along with the outline", () => {
    const duotone = mask((x, y) => x >= 40 && x < 80 && y >= 12 && y < 52);
    for (let y = 20; y < 44; y++) {
      for (let x = 48; x < 72; x++) duotone.data[(y * width + x) * 4 + 3] = 51;
    }
    const paint = wordMorph(duotone, word, [60], false)!;
    const output = blank();
    paint(output, 0);
    expect(alpha(output)).toEqual(alpha(duotone));
    paint(output, 0.5);
    expect(alpha(output)).toContain(51);
    paint(output, 1);
    expect(alpha(output)).toEqual(alpha(word));
  });
});
