import * as React from "react";
import axe from "axe-core";
import { act, cleanup, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { TextMarker, type TextMarkerProps } from "@/registry/components/text-marker";
import { type MarkName, markNames, markPath } from "@/registry/lib/ink";

/* jsdom has no layout. This is one with a typewriter's letters: 10px wide and 20px high, on lines 40px apart. */
const page = { perLine: 100, rtl: false };
function letterBoxes(range: Range) {
  const boxes: { left: number; line: number }[] = [];
  const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let count = 0;
  for (let text = texts.nextNode() as Text | null; text; text = texts.nextNode() as Text | null) {
    for (let at = 0; at < text.length; at++, count++) {
      if (range.comparePoint(text, at) !== 0 || range.comparePoint(text, at + 1) !== 0) continue;
      const column = count % page.perLine;
      boxes.push({ left: (page.rtl ? page.perLine - 1 - column : column) * 10, line: Math.floor(count / page.perLine) });
    }
  }
  return boxes;
}
function rows(range: Range) {
  const lines = new Map<number, DOMRect>();
  for (const { left, line } of letterBoxes(range)) {
    const [from, to] = [Math.min(left, lines.get(line)?.left ?? left), Math.max(left + 10, lines.get(line)?.right ?? 0)];
    lines.set(line, { left: from, right: to, width: to - from, top: line * 40, bottom: line * 40 + 20, height: 20 } as DOMRect);
  }
  return [...lines.values()];
}

/** The marker stands in "Water it [on Sundays].", so it begins 90px in and ends at 190. */
const sentence = (props?: TextMarkerProps, after = ".") => (
  <p>
    Water it <TextMarker {...props}>on Sundays</TextMarker>
    {after}
  </p>
);
const mark = () => document.querySelector<HTMLElement>("[data-slot=text-marker]")!;
const layers = () => Array.from(mark().querySelectorAll("[data-slot=text-marker-ink] path"), (path) => path.getAttribute("d") ?? "");
const ink = () => layers().join("");
const points = (d: string) => Array.from(d.matchAll(/(-?[\d.]+) (-?[\d.]+)/g), ([, x, y]) => [Number(x), Number(y)] as const);
/** How far the ink goes, from side to side, on the line that begins at `top`. */
function extent(top = 0) {
  const xs = points(ink()).filter(([, y]) => y > top - 5 && y < top + 25).map(([x]) => x);
  return xs.length ? { left: Math.min(...xs), right: Math.max(...xs) } : null;
}
const frames = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));

let inView: ((seen: boolean) => void) | undefined;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame", "performance", "setTimeout", "clearTimeout", "Date"] });
  Object.assign(page, { perLine: 100, rtl: false });
  Object.assign(Range.prototype, {
    getClientRects(this: Range) {
      return rows(this);
    },
    getBoundingClientRect(this: Range) {
      return rows(this)[0] ?? new DOMRect();
    },
  });
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
        inView = (seen) => act(() => callback([{ isIntersecting: seen }]));
      }
      observe() {}
      disconnect() {
        inView = undefined;
      }
    },
  );
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  delete (Range.prototype as Partial<Range>).getClientRects;
  delete (Range.prototype as Partial<Range>).getBoundingClientRect;
});

describe("the text", () => {
  it("is still text: a mark in the sentence, with nothing extra to read out", async () => {
    const { container } = render(sentence({ drawn: true, className: "font-bold", id: "when" }));
    expect(container.querySelector("p")).toHaveTextContent(/^Water it on Sundays\.$/);
    expect(mark().tagName).toBe("MARK");
    expect(mark()).toHaveAttribute("id", "when");
    expect(mark()).toHaveClass("font-bold");
    for (const svg of mark().querySelectorAll("svg")) expect(svg).toHaveAttribute("aria-hidden", "true");
    vi.useRealTimers();
    const result = await axe.run(container, { rules: { "color-contrast": { enabled: false }, region: { enabled: false } } });
    expect(result.violations.map((v) => v.id)).toEqual([]);
  });

  it("can be another element, and hands out its ref", () => {
    const ref = React.createRef<HTMLElement>();
    render(<TextMarker variant="strike" drawn ref={ref} render={<s />}>$48</TextMarker>);
    expect(ref.current).toBe(mark());
    expect(mark().tagName).toBe("S");
    expect(mark()).toHaveTextContent("$48");
  });

  it("is there without JavaScript", () => {
    expect(renderToString(sentence({ drawn: true }))).toContain("on Sundays");
  });
});

describe("drawing", () => {
  it("doesn't perform a mark that's there from the start", () => {
    render(sentence({ variant: "underline", drawn: true }));
    expect(extent()!.left).toBeCloseTo(90, -1);
    expect(extent()!.right).toBeCloseTo(190, -1);
    expect(mark()).toHaveAttribute("data-drawn");
  });

  it("goes along the text, and back the way it came", async () => {
    const { rerender } = render(sentence({ variant: "underline", drawn: false }));
    expect(ink()).toBe("");
    rerender(sentence({ variant: "underline", drawn: true }));
    const way: number[] = [];
    for (let i = 0; i < 5; i++) {
      await frames(64);
      way.push(extent()!.right);
    }
    expect(way).toEqual([...way].sort((a, b) => a - b));
    expect(way[0]).toBeLessThan(150);
    await frames(3000);
    expect(extent()!.right).toBeCloseTo(190, -1);

    rerender(sentence({ variant: "underline", drawn: false }));
    await frames(120);
    expect(extent()!.left).toBeCloseTo(90, -1);
    expect(extent()!.right).toBeLessThan(185);
    await frames(3000);
    expect(ink()).toBe("");
  });

  it("turns round halfway when it's told to", async () => {
    const { rerender } = render(sentence({ variant: "underline", drawn: false }));
    rerender(sentence({ variant: "underline", drawn: true }));
    await frames(160);
    const { right } = extent()!;
    rerender(sentence({ variant: "underline", drawn: false }));
    await frames(16);
    expect(Math.abs(extent()!.right - right)).toBeLessThan(25); // goes on from there
    await frames(3000);
    expect(ink()).toBe("");
  });

  it("waits until it's in view, and then stays", async () => {
    render(sentence());
    await frames(1000);
    expect(ink()).toBe("");
    inView!(false);
    await frames(1000);
    expect(ink()).toBe("");
    inView!(true);
    await frames(3000);
    expect(ink()).not.toBe("");
    expect(inView).toBeUndefined(); // it has stopped looking
  });

  it("waits for its turn", async () => {
    const { rerender } = render(sentence({ drawn: false, delay: 500 }));
    rerender(sentence({ drawn: true, delay: 500 }));
    await frames(480);
    expect(ink()).toBe("");
    await frames(200);
    expect(ink()).not.toBe("");
  });

  it.each(["motion none", "reduced motion"])("is there at once with %s", async (why) => {
    if (why === "reduced motion") vi.stubGlobal("matchMedia", (query: string) => ({ matches: query.includes("reduce"), media: query, addEventListener() {}, removeEventListener() {} }));
    const motion = why === "motion none" ? "none" : undefined;
    const { rerender } = render(sentence({ variant: "underline", drawn: false, motion }));
    rerender(sentence({ variant: "underline", drawn: true, motion }));
    expect(extent()!.right).toBeCloseTo(190, -1);
    rerender(sentence({ variant: "underline", drawn: false, motion }));
    expect(ink()).toBe("");
  });

  it("stops when it's gone", async () => {
    const { rerender, unmount } = render(sentence({ drawn: false }));
    rerender(sentence({ drawn: true }));
    await frames(60);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe("text that wraps", () => {
  // "Water it on S" / "undays."
  beforeEach(() => void (page.perLine = 13));

  it("is marked line by line, in reading order", async () => {
    const { rerender } = render(sentence({ variant: "underline", drawn: false }));
    rerender(sentence({ variant: "underline", drawn: true }));
    await frames(64);
    expect(extent(0)).not.toBeNull();
    expect(extent(40)).toBeNull();
    await frames(3000);
    expect(extent(0)!.left).toBeCloseTo(90, -1);
    expect(extent(0)!.right).toBeCloseTo(130, -1);
    expect(extent(40)!.left).toBeCloseTo(0, -1);
    expect(extent(40)!.right).toBeCloseTo(60, -1);
  });

  it("gets its brackets at the very start and the very end", () => {
    render(sentence({ variant: "brackets", drawn: true }));
    expect(extent(0)!.right).toBeLessThan(110);
    expect(extent(40)!.left).toBeGreaterThan(40);
  });

  it("is marked again when its lines break elsewhere", () => {
    const { rerender } = render(sentence({ variant: "underline", drawn: true }));
    page.perLine = 100;
    rerender(sentence({ variant: "underline", drawn: true }));
    expect(extent(40)).toBeNull();
    expect(extent(0)!.right).toBeCloseTo(190, -1);
  });
});

it("starts on the right in right-to-left text", async () => {
  Object.assign(page, { perLine: 20, rtl: true });
  // jsdom doesn't hand `direction` down, so it's on the marker itself.
  const text = (drawn: boolean) => sentence({ variant: "underline", drawn, style: { direction: "rtl" } });
  const { rerender } = render(text(false));
  rerender(text(true));
  await frames(130);
  expect(extent()!.right).toBeCloseTo(110, -1);
  expect(extent()!.left).toBeGreaterThan(40);
  await frames(3000);
  expect(extent()!.left).toBeCloseTo(10, -1);
});

describe("what's right next to it", () => {
  it("isn't hidden by a highlight", () => {
    const { rerender } = render(sentence({ drawn: true }, " and"));
    expect(extent()!.right).toBeGreaterThan(191);
    rerender(sentence({ drawn: true }, "."));
    expect(extent()!.right).toBeLessThan(191);
    expect(extent()!.left).toBeLessThan(89); // a space
  });

  it("is taken in by a box, and left out by brackets", () => {
    const { rerender } = render(sentence({ variant: "box", drawn: true, motion: "none" }, " and"));
    const roomy = extent()!.right;
    rerender(sentence({ variant: "box", drawn: true, motion: "none" }, "."));
    expect(extent()!.right).toBeGreaterThan(roomy);
    rerender(sentence({ variant: "brackets", drawn: true, motion: "none" }, "."));
    expect(extent()!.right).toBeLessThan(roomy);
  });
});

describe("another mark", () => {
  it("is what the ink melts into", async () => {
    const { rerender } = render(sentence({ variant: "underline", drawn: true }));
    const before = ink();
    rerender(sentence({ variant: "circle", drawn: true }));
    expect(ink()).not.toBe("");
    await frames(80);
    const between = ink();
    await frames(3000);
    expect(new Set([before, between, ink()]).size).toBe(3);
    expect(mark()).toHaveAttribute("data-variant", "circle");
  });

  // Firefox paints wrapped text line by line. Ink that comes after the text would hide every line but the last.
  it.each<[MarkName, number]>([
    ["highlight", 0],
    ["underline", 0],
    ["circle", 0],
    ["strike", 1],
    ["scribble", 1],
  ])("%s goes in the right layer, and leaves the other empty", (variant, layer) => {
    const { rerender } = render(sentence({ variant: variant === "strike" ? "highlight" : "strike", drawn: true, motion: "none" }));
    rerender(sentence({ variant, drawn: true, motion: "none" }));
    expect(layers()[layer]).not.toBe("");
    expect(layers()[1 - layer]).toBe("");
    expect(mark().firstElementChild).toHaveAttribute("data-slot", "text-marker-ink");
    expect(mark().lastElementChild).not.toBe(mark().firstElementChild);
    expect(mark().firstChild).toBe(mark().firstElementChild); // the text is between the two
    expect(mark().lastChild).toBe(mark().lastElementChild);
  });
});

describe("the letters of a highlight", () => {
  const waiting = () => Array.from(highlights.get("text-marker-waiting") ?? [], String).join("|");
  let highlights: Map<string, Set<Range>>;
  beforeEach(() => {
    highlights = new Map();
    vi.stubGlobal("Highlight", class extends Set<Range> {});
    vi.stubGlobal("CSS", { highlights });
  });

  it("keep their color until the ink is there", async () => {
    const { rerender } = render(sentence({ drawn: false }));
    rerender(sentence({ drawn: true }));
    expect(waiting()).toBe("on Sundays");
    await frames(160);
    expect(waiting().length).toBeLessThan("on Sundays".length);
    expect("on Sundays".endsWith(waiting())).toBe(true);
    await frames(3000);
    expect(waiting()).toBe("");
  });

  it("change back as the ink leaves them", async () => {
    const { rerender } = render(sentence({ drawn: true }));
    rerender(sentence({ drawn: false }));
    expect(waiting()).toBe("on Sundays");
    await frames(130);
    expect(waiting().length).toBeLessThan("on Sundays".length);
    expect("on Sundays".startsWith(waiting())).toBe(true);
    await frames(3000);
    expect(waiting()).toBe("");
  });

  it("aren't left behind when the marker goes", async () => {
    const { rerender, unmount } = render(sentence({ drawn: false }));
    rerender(sentence({ drawn: true }));
    unmount();
    expect(highlights.get("text-marker-waiting")!.size).toBe(0);
  });

  it("don't wait under a mark that leaves their color alone", () => {
    const { rerender } = render(sentence({ variant: "underline", drawn: false }));
    rerender(sentence({ variant: "underline", drawn: true }));
    expect(waiting()).toBe("");
  });
});

describe.each(markNames)("%s", (name) => {
  it("fits text of any length and size", () => {
    for (const em of [11, 16, 57])
      for (const letters of [1, 4, 40, 200]) {
        const width = letters * em * 0.5;
        const d = markPath(name, { width, em }, letters);
        expect(d).not.toMatch(/NaN|Infinity|undefined/);
        for (const [x, y] of points(d)) {
          expect(x).toBeGreaterThan(-em);
          expect(x).toBeLessThan(width + em);
          expect(Math.abs(y)).toBeLessThan(1.6 * em);
        }
      }
  });

  it("is the same every time, but not everywhere", () => {
    const line = { width: 120, em: 16 };
    expect(markPath(name, line, 7)).toBe(markPath(name, line, 7));
    if (name !== "dotted") expect(markPath(name, line, 7)).not.toBe(markPath(name, line, 8));
  });
});

it("says which mark it is on the element", () => {
  render(<TextMarker variant="burst">New</TextMarker>);
  expect(screen.getByText("New")).toHaveAttribute("data-variant", "burst");
  expect(screen.getByText("New")).not.toHaveAttribute("data-drawn");
});
