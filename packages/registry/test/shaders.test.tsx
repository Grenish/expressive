import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act, fireEvent, render, screen } from "@testing-library/react";
import axe from "axe-core";
import { renderToString } from "react-dom/server";
import { hydrateRoot } from "react-dom/client";
import { manifest } from "../registry";
import { AsciiBrain } from "@/registry/components/shaders/ascii-brain";
import { AsciiDonut } from "@/registry/components/shaders/ascii-donut";
import { AsciiHand } from "@/registry/components/shaders/ascii-hand";
import { AsciiKoi } from "@/registry/components/shaders/ascii-koi";
import { AsciiLoong } from "@/registry/components/shaders/ascii-loong";
import { AsciiPeaks } from "@/registry/components/shaders/ascii-peaks";
import { AsciiPhoenix } from "@/registry/components/shaders/ascii-phoenix";
import { AsciiReach } from "@/registry/components/shaders/ascii-reach";
import { AsciiRose } from "@/registry/components/shaders/ascii-rose";
import { AsciiYinYang } from "@/registry/components/shaders/ascii-yin-yang";
import { Aurora } from "@/registry/components/shaders/aurora";
import { Meadow } from "@/registry/components/shaders/meadow";
import { Dither } from "@/registry/components/shaders/dither";
import { Ethereal } from "@/registry/components/shaders/ethereal";
import { Cloudscape } from "@/registry/components/shaders/cloudscape";
import { MilkyWay, type MilkyWayView } from "@/registry/components/shaders/milky-way";
import { Nebula, type NebulaShape } from "@/registry/components/shaders/nebula";
import { Umbra } from "@/registry/components/shaders/umbra";
import { Echo } from "@/registry/components/shaders/echo";
import { NeonScript } from "@/registry/components/shaders/neon-script";
import { Silk } from "@/registry/components/shaders/silk";
import { Hedgerow } from "@/registry/components/shaders/hedgerow";
import { Sunset } from "@/registry/components/shaders/sunset";
import { Chromatic } from "@/registry/components/shaders/chromatic";
import { DotField } from "@/registry/components/shaders/dot-field";
import { Goo, GooBlobs } from "@/registry/components/shaders/goo";
import { Grain } from "@/registry/components/shaders/grain";
import { Guilloche } from "@/registry/components/shaders/guilloche";
import { Halftone, screenCell } from "@/registry/components/shaders/halftone";
import { Liquid } from "@/registry/components/shaders/liquid";
import { MeshGradient } from "@/registry/components/shaders/mesh-gradient";
import { TopoWaves } from "@/registry/components/shaders/topo-waves";
import { WarpGrid } from "@/registry/components/shaders/warp-grid";
import { seededRandom, shaderColor } from "@/registry/lib/shader";

async function expectNoAxeViolations(container: Element) {
  const result = await axe.run(container, { rules: { "color-contrast": { enabled: false } } });
  expect(result.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
}

/** The filter an element points at, if its `filter: url(#…)` resolves in the document. */
function filterOf(element: HTMLElement) {
  const id = /url\(#([^)]+)\)/.exec(element.style.filter)?.[1];
  return id ? document.getElementById(id) : null;
}

function mockReducedMotion(reduce: boolean) {
  window.matchMedia = ((query: string) => ({
    matches: reduce && query.includes("reduce"),
    media: query,
    addEventListener() {},
    removeEventListener() {},
  })) as unknown as typeof window.matchMedia;
}

let raf: ReturnType<typeof vi.fn>;
beforeEach(() => {
  mockReducedMotion(false);
  raf = vi.fn(() => 1);
  vi.stubGlobal("requestAnimationFrame", raf);
  vi.stubGlobal("cancelAnimationFrame", vi.fn());
});
afterEach(() => {
  vi.unstubAllGlobals();
  // @ts-expect-error: jsdom has no matchMedia of its own
  delete window.matchMedia;
});

describe("shader lib", () => {
  it("maps color roles to theme variables and passes CSS colors through", () => {
    expect(shaderColor("primary")).toBe("var(--ex-color-primary)");
    expect(shaderColor("on-surface-variant")).toBe("var(--ex-color-on-surface-variant)");
    expect(shaderColor("surface-container-high")).toBe("var(--ex-color-surface-container-high)");
    expect(shaderColor("#ff0066")).toBe("#ff0066");
    expect(shaderColor("red")).toBe("red");
    expect(shaderColor("currentColor")).toBe("currentColor");
  });

  it("seeds layouts deterministically", () => {
    const a = seededRandom(42);
    const b = seededRandom(42);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
    expect(seededRandom(1)()).not.toBe(seededRandom(2)());
  });
});

describe("shader wrappers", () => {
  it("keep their content in the accessibility tree and hide their own SVG", async () => {
    const { container } = render(
      <>
        <Liquid>
          <h2>Liquid heading</h2>
        </Liquid>
        <Goo>
          <button type="button">Goo button</button>
        </Goo>
        <Halftone>
          <img src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" alt="Portrait" />
        </Halftone>
        <Chromatic>
          <a href="#x">Chromatic link</a>
        </Chromatic>
      </>,
    );
    expect(screen.getByRole("heading", { name: "Liquid heading" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Goo button" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Portrait" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Chromatic link" })).toBeInTheDocument();
    for (const svg of container.querySelectorAll("svg")) expect(svg).toHaveAttribute("aria-hidden", "true");
    await expectNoAxeViolations(container);
  });

  it("always-on effects point at a filter that exists, with a unique id each", () => {
    const { container } = render(
      <>
        <Liquid data-testid="a">A</Liquid>
        <Liquid data-testid="b">B</Liquid>
        <Goo data-testid="goo">C</Goo>
        <Halftone data-testid="halftone">D</Halftone>
        <Chromatic data-testid="chromatic" trigger="ambient">
          E
        </Chromatic>
      </>,
    );
    const filters = ["a", "b", "goo", "halftone", "chromatic"].map((id) => filterOf(screen.getByTestId(id)));
    for (const filter of filters) expect(filter?.tagName.toLowerCase()).toBe("filter");
    expect(new Set(filters.map((filter) => filter?.id)).size).toBe(filters.length);
    expect(container.querySelectorAll("filter")).toHaveLength(filters.length);
  });

  it("interactive effects leave the content unfiltered until someone interacts", () => {
    render(
      <>
        <Liquid data-testid="hover" trigger="hover">
          Hover
        </Liquid>
        <Liquid data-testid="pointer" trigger="pointer">
          Pointer
        </Liquid>
        <Chromatic data-testid="chromatic">Chromatic</Chromatic>
      </>,
    );
    for (const id of ["hover", "pointer", "chromatic"]) expect(screen.getByTestId(id).style.filter).toBe("");
  });

  it("starts animating on hover, but not with reduced motion", () => {
    const { unmount } = render(<Liquid data-testid="liquid" trigger="hover">Hover</Liquid>);
    expect(raf).not.toHaveBeenCalled();
    fireEvent.pointerEnter(screen.getByTestId("liquid"), { clientX: 10, clientY: 10 });
    expect(raf).toHaveBeenCalled();
    unmount();

    raf.mockClear();
    mockReducedMotion(true);
    render(<Liquid data-testid="still" trigger="hover">Hover</Liquid>);
    fireEvent.pointerEnter(screen.getByTestId("still"), { clientX: 10, clientY: 10 });
    expect(raf).not.toHaveBeenCalled();
    expect(screen.getByTestId("still").style.filter).toBe("");
  });

  it("halftone draws ink from a theme role, or from the content", () => {
    const { container, rerender } = render(<Halftone color="primary">Ink</Halftone>);
    const flood = container.querySelector("feFlood") as SVGElement;
    expect(flood.style.getPropertyValue("flood-color")).toBe("var(--ex-color-primary)");
    rerender(<Halftone color="source">Ink</Halftone>);
    expect(container.querySelector("feFlood")).toBeNull();
    expect(container.querySelector("feComposite[in='SourceGraphic']")).not.toBeNull();
  });

  it("tiles a 45° screen with a cell √2 times the dot pitch", () => {
    expect(screenCell(8, "dots", 0).side).toBe(8);
    expect(screenCell(8, "dots", 45).side).toBeCloseTo(8 * Math.SQRT2, 2);
    expect(decodeURIComponent(screenCell(8, "dots", 45).uri).match(/<polygon/g)).toHaveLength(5);
    expect(decodeURIComponent(screenCell(10, "lines", 0).uri)).toContain("linearGradient");
  });
});

describe("shader backdrops", () => {
  it("render children above a decorative layer", async () => {
    const { container } = render(
      <>
        <MeshGradient grain={0.2}>
          <h2>Mesh</h2>
        </MeshGradient>
        <GooBlobs>
          <h2>Blobs</h2>
        </GooBlobs>
        <div className="relative">
          <Grain />
        </div>
      </>,
    );
    expect(screen.getByRole("heading", { name: "Mesh" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Blobs" })).toBeInTheDocument();
    for (const slot of ["mesh-gradient", "goo-blobs"]) {
      const root = container.querySelector(`[data-slot="${slot}"]`)!;
      expect(root.querySelector('[aria-hidden="true"]')).not.toBeNull();
      expect(root).not.toHaveAttribute("aria-hidden");
    }
    expect(container.querySelector('[data-slot="grain"]')).toHaveAttribute("aria-hidden", "true");
    await expectNoAxeViolations(container);
  });

  it("lay out the same for the same seed, and differently for another", () => {
    const html = (seed: number) =>
      [...render(<MeshGradient seed={seed} />).container.querySelectorAll("ellipse")].map((blob) => blob.getAttribute("transform")).join();
    expect(html(3)).toBe(html(3));
    expect(html(3)).not.toBe(html(4));
  });

  it("draw one blob per color, and one Material shape per blob", () => {
    const { container } = render(
      <>
        <MeshGradient colors={["primary", "tertiary", "#ff0066"]} />
        <GooBlobs count={4} shapes={["flower", "heart"]} />
      </>,
    );
    expect(container.querySelectorAll('[data-slot="mesh-gradient"] ellipse')).toHaveLength(3);
    expect(container.querySelectorAll('[data-slot="goo-blobs"] g path')).toHaveLength(4);
  });

  it("animate, and hold still with reduced motion or playing={false}", () => {
    const { unmount } = render(<MeshGradient />);
    expect(raf).toHaveBeenCalled();
    unmount();

    for (const element of [<MeshGradient key="a" playing={false} />, <GooBlobs key="b" motion="none" />]) {
      raf.mockClear();
      render(element).unmount();
      expect(raf).not.toHaveBeenCalled();
    }

    raf.mockClear();
    mockReducedMotion(true);
    render(<MeshGradient />);
    expect(raf).not.toHaveBeenCalled();
  });

  it("only flickers grain when asked, and never with reduced motion", () => {
    const animate = vi.fn(() => ({ cancel: vi.fn(), play: vi.fn(), pause: vi.fn() }));
    HTMLElement.prototype.animate = animate as unknown as HTMLElement["animate"];
    render(<Grain />);
    expect(animate).not.toHaveBeenCalled();
    act(() => {
      render(<Grain animated />);
    });
    expect(animate).toHaveBeenCalledTimes(1);
    animate.mockClear();
    mockReducedMotion(true);
    render(<Grain animated />);
    expect(animate).not.toHaveBeenCalled();
  });
});

describe("interactive landscapes", () => {
  for (const Scene of [Umbra, Ethereal, Cloudscape, MilkyWay, Nebula, Dither, Hedgerow, Sunset, Aurora, Meadow, Silk, Echo, AsciiPeaks, AsciiBrain, AsciiDonut, AsciiReach, AsciiHand, AsciiRose, AsciiKoi, AsciiLoong, AsciiYinYang, AsciiPhoenix]) {
    it(`${Scene.name} isolates SVG ids and keeps its foreground accessible`, async () => {
      const { container } = render(
        <>
          <Scene><button type="button">Explore</button></Scene>
          <Scene />
        </>,
      );
      expect(screen.getByRole("button", { name: "Explore" })).toBeVisible();
      const ids = Array.from(container.querySelectorAll("svg [id]"), (node) => node.id);
      expect(new Set(ids).size).toBe(ids.length);
      for (const svg of container.querySelectorAll("svg")) expect(svg).toHaveAttribute("aria-hidden", "true");
      for (const use of container.querySelectorAll("use")) expect(document.getElementById(use.getAttribute("href")!.slice(1))).not.toBeNull();
      await expectNoAxeViolations(container);
    });

    it(`${Scene.name} can respond with ambient motion stopped and honors pause and reduced motion`, () => {
      const { rerender } = render(<Scene data-testid="scene" interactive speed={0} />);
      const root = screen.getByTestId("scene");
      vi.spyOn(root, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 600, 300));
      expect(raf).not.toHaveBeenCalled();
      fireEvent.pointerMove(root, { clientX: 80, clientY: 120 });
      expect(raf).toHaveBeenCalled();
      rerender(<Scene data-testid="scene" interactive playing={false} />);
      raf.mockClear();
      fireEvent.pointerMove(root, { clientX: 90, clientY: 90 });
      expect(raf).not.toHaveBeenCalled();
      mockReducedMotion(true);
      rerender(<Scene data-testid="scene" interactive />);
      fireEvent.pointerDown(root, { clientX: 150, clientY: 50 });
      expect(raf).not.toHaveBeenCalled();
    });
  }
});

function frame(ms: number) {
  const callback = raf.mock.lastCall![0] as FrameRequestCallback;
  act(() => callback(ms));
}

describe("ASCII Reach", () => {
  it("sets the hands in repeatable SVG characters and can use a custom message", () => {
    const print = (seed: number) => renderToString(<AsciiReach seed={seed} playing={false} />);
    const art = print(7);
    expect(art).toBe(print(7));
    expect(art).not.toBe(print(8));
    expect(art).not.toMatch(/<(?:canvas|image|foreignObject)\b|NaN|undefined|Infinity/i);
    const { container } = render(<AsciiReach text="ABC" playing={false} />);
    expect(container.querySelector("svg")!.textContent).toMatch(/^[ABC ]+$/);
  });

  it("positions the pair as one drawing along the vertical axis", () => {
    const { container, rerender } = render(<AsciiReach playing={false} />);
    const band = container.querySelector<HTMLElement>("[data-slot=ascii-reach] > [aria-hidden] > div")!;
    const art = band.innerHTML;
    expect(band.style.top).toBe("50%");
    for (const align of ["top", "center", "bottom"] as const) {
      rerender(<AsciiReach align={align} playing={false} />);
      const at = parseFloat(band.style.top);
      expect(Math.sign(at - 50)).toBe(align === "top" ? -1 : align === "bottom" ? 1 : 0);
      expect(band.style.transform).toBe(`translateY(-${at}%)`);
      expect(band.innerHTML).toBe(art);
    }
  });

  it("closes the space between fingertips on a press, even with ambient motion off", () => {
    const { container } = render(<AsciiReach speed={0} interactive />);
    const root = container.firstElementChild!;
    vi.spyOn(root, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 1000, 600));
    // Each hand pivots at its fingertip. Translation and origin are percentages
    // of the same band, so their sum gives the fingertip's horizontal position.
    const tips = () => Array.from(root.querySelectorAll<HTMLElement>("[aria-hidden] > div > div"), (arm) => {
      const origin = parseFloat(arm.style.transformOrigin);
      return origin + parseFloat(arm.style.transform.slice("translate(".length));
    });
    const start = tips();
    expect(start).toHaveLength(2);
    expect(start[1]! - start[0]!).toBeGreaterThan(10);
    fireEvent.pointerDown(root, { clientX: 500, clientY: 300 });
    for (let ms = 1000; ms <= 2000; ms += 100) frame(ms);
    const closed = tips();
    expect(closed[0]).toBeCloseTo(closed[1]!);
    fireEvent.pointerUp(root, { clientX: 500, clientY: 300 });
    fireEvent.pointerLeave(root);
    for (let ms = 2100; ms <= 3400; ms += 100) frame(ms);
    expect(tips()).toEqual(start);
  });

  it("animates at maximum density without rewriting any glyphs or highlights", () => {
    const { container } = render(<AsciiReach rows={96} interactive />);
    const observer = new MutationObserver(() => {});
    observer.observe(container, { subtree: true, attributes: true, characterData: true, childList: true });
    for (let ms = 1000; ms <= 1200; ms += 17) frame(ms);
    const changes = observer.takeRecords();
    observer.disconnect();
    expect(changes.length).toBeGreaterThan(0);
    for (const change of changes) {
      expect(change.attributeName).toBe("style");
      expect((change.target as Element).matches("div, svg")).toBe(true);
    }
  });

  it("coalesces rapid row changes and renders the final density, even while paused", () => {
    vi.useFakeTimers();
    try {
      const { container, rerender } = render(<AsciiReach rows={32} playing={false} />);
      const low = container.textContent!;
      rerender(<AsciiReach rows={56} playing={false} />);
      const medium = container.textContent!;
      expect(medium.length).toBeGreaterThan(low.length);
      rerender(<AsciiReach rows={70} playing={false} />);
      rerender(<AsciiReach rows={96} playing={false} />);
      expect(container.textContent).toBe(medium);
      act(() => vi.advanceTimersByTime(100));
      expect(container.textContent).toBe(render(<AsciiReach rows={96} playing={false} />).container.textContent);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("Umbra", () => {
  const parts = (container: Element) => {
    const svg = container.querySelector('[data-slot="umbra"] svg')!, gradients = Array.from(svg.querySelectorAll("linearGradient"));
    return {
      svg, waves: gradients.map((wave) => wave.getAttribute("gradientTransform")!),
      // A wave covers 1 - e^(-2 * height), and its first stop is its crest.
      shares: gradients.map((wave) => -Math.log(1 - Number(wave.firstElementChild!.getAttribute("stop-opacity"))) / 2),
      tables: Array.from(svg.querySelectorAll("feComponentTransfer > [tableValues]"), (table) => table.getAttribute("tableValues")!.split(" ").map(Number)),
      ripple: svg.querySelector("g[filter] circle")!, light: svg.lastElementChild!,
    };
  };
  /** Runs on for some seconds, 60 frames each. */
  let now = 1000;
  const run = (seconds: number) => { for (let i = 0; i < seconds * 60; i++) frame((now += 1000 / 60)); };
  /** How high the waves stand at a point of the 1000 by 600 page. */
  const height = ({ waves, shares }: ReturnType<typeof parts>, x: number, y: number) => waves.reduce((sum, transform, i) => {
    const [, tx, ty, size, px, py, turn, start, half] = transform.match(/translate\((\S+) (\S+)\) scale\((\S+)\) translate\((\S+) (\S+)\) rotate\((\S+)\) translate\((\S+) 0\) scale\((\S+)\)/)!.map(Number) as number[];
    const dx = (x - tx!) / size! - px!, dy = (y - ty!) / size! - py!, a = (turn! * Math.PI) / 180;
    return sum + shares[i]! * (0.5 + 0.5 * Math.cos((Math.PI * (dx * Math.cos(a) + dy * Math.sin(a) - start!)) / half!));
  }, 0);
  const mixed = (a: number, b: number, t: number) => a + (b - a) * t;

  it("renders the same picture on the server and hydrates without a word", async () => {
    const print = () => renderToString(<Umbra playing={false} />);
    expect(print()).toBe(print());
    const errors = vi.spyOn(console, "error").mockImplementation(() => {}), host = document.createElement("div");
    host.innerHTML = print();
    await act(async () => { hydrateRoot(host, <Umbra playing={false} />); });
    expect(errors).not.toHaveBeenCalled();
    errors.mockRestore();
  });

  it("keeps the light in the gap between two ribbons, and never jumps", () => {
    const { container } = render(<Umbra />);
    let last: number[] | undefined;
    for (let i = 0; i < 60; i++) {
      run(0.5);
      const now = parts(container);
      // The light is at 500, 300. The ink rises on both sides of it along one line and falls away along the other.
      expect(height(now, 500, 300)).toBeCloseTo(0.512 + mixed(-0.1, 0.034, 0.75), 2);
      const around = Array.from({ length: 24 }, (_, k) => height(now, 500 + 150 * Math.cos((k * Math.PI) / 12), 300 + 150 * Math.sin((k * Math.PI) / 12)));
      const sides = around.map((value) => value > height(now, 500, 300));
      expect(sides.filter((side, k) => side !== sides[(k + 1) % 24])).toHaveLength(4);
      if (last) expect(Math.max(...around.map((value, k) => Math.abs(value - last![k]!)))).toBeLessThan(0.04);
      last = around;
    }
  });

  it("closes the ink while it is held and lets the light run out after", () => {
    const { container } = render(<Umbra interactive speed={0} />), root = container.querySelector('[data-slot="umbra"]')!;
    vi.spyOn(root, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 1000, 600));
    const open = height(parts(container), 500, 300);
    fireEvent.pointerDown(root, { clientX: 500, clientY: 300 });
    run(2);
    const held = parts(container);
    expect(height(held, 500, 300)).toBeLessThan(0.4);
    expect(Number(held.light.getAttribute("fill-opacity"))).toBe(0);
    expect(Number(held.ripple.getAttribute("fill-opacity"))).toBe(0);
    fireEvent.pointerUp(root, { clientX: 500, clientY: 300 });
    run(0.5);
    expect(Number(parts(container).ripple.getAttribute("fill-opacity"))).toBeGreaterThan(0.02);
    expect(Number(parts(container).light.getAttribute("fill-opacity"))).toBeGreaterThan(0.5);
    run(6);
    expect(height(parts(container), 500, 300)).toBeCloseTo(open, 2);
    expect(Number(parts(container).ripple.getAttribute("fill-opacity"))).toBe(0);
  });

  it("keeps heights in the alpha channel, since Safari mixes colors inside a filter in linear light", () => {
    const { svg, shares } = parts(render(<Umbra playing={false} />).container);
    expect(shares.reduce((sum, share) => sum + share, 0)).toBeCloseTo(1, 2);
    svg.querySelectorAll("linearGradient stop, g[filter] *").forEach((node) => {
      expect(node.getAttribute("stop-color")).toBeNull();
      expect(node.getAttribute("fill") ?? "url(").toContain("url(");
    });
    // Color comes last: heights to gray, softened, then through the table.
    expect(Array.from(svg.querySelector("filter")!.children, (step) => step.tagName)).toEqual(["feColorMatrix", "feGaussianBlur", "feComponentTransfer"]);
  });

  it("splits light into colors, and takes white ink", () => {
    const { container, rerender } = render(<Umbra playing={false} split={0} grain={0} />);
    const [red, green, blue] = parts(container).tables;
    expect(red).toEqual(green);
    expect(green).toEqual(blue);
    expect(red![0]).toBe(1);
    expect(Math.min(...red!)).toBe(0);
    expect(container.querySelector('[data-slot="grain"]')).toBeNull();
    rerender(<Umbra playing={false} split={1} />);
    expect(parts(container).tables[0]).not.toEqual(parts(container).tables[2]);
    expect(container.querySelector('[data-slot="grain"]')).not.toBeNull();
    rerender(<Umbra playing={false} split={0} ink="white" />);
    expect(parts(container).tables[0]).toEqual(red!.map((value) => Number((1 - value).toFixed(3))));
    expect(container.querySelector<SVGElement>("svg > g:nth-last-of-type(2)")!.style.mixBlendMode).toBe("screen");
  });

  it("takes new settings at once while it stands still, and glides to them while it plays", () => {
    const { container, rerender } = render(<Umbra playing={false} open={1} />);
    const dark = (table: number[]) => table.filter((value) => value < 0.5).length;
    const wide = height(parts(container), 500, 300), ink = dark(parts(container).tables[1]!);
    rerender(<Umbra playing={false} open={0} weight={1} />);
    expect(height(parts(container), 500, 300)).toBeLessThan(wide - 0.1);
    expect(dark(parts(container).tables[1]!)).toBeGreaterThan(ink);
    const playing = render(<Umbra open={1} />);
    const before = height(parts(playing.container), 500, 300);
    playing.rerender(<Umbra open={0} />);
    expect(height(parts(playing.container), 500, 300)).toBeCloseTo(before, 3);
    run(0.2);
    expect(height(parts(playing.container), 500, 300)).toBeLessThan(before);
    expect(height(parts(playing.container), 500, 300)).toBeGreaterThan(before - 0.1);
  });

  it("uses theme colors", () => {
    const { container } = render(<Umbra playing={false} colors={["primary-fixed", "tertiary", "#102030"]} />);
    expect(container.innerHTML).toContain("var(--ex-color-primary-fixed)");
    expect(container.innerHTML).toContain("var(--ex-color-tertiary)");
  });
});

describe("Ethereal", () => {
  it("renders repeatable SVG light without lettering or raster assets", () => {
    const print = () => renderToString(<Ethereal playing={false} />);
    const first = print();
    expect(first).toBe(print());
    expect(first).toContain("feGaussianBlur");
    expect(first).not.toMatch(/<(?:canvas|image|foreignObject|text)\b|NaN|undefined|Infinity/i);
  });

  it("keeps the gradient when the lights and grain are off and does not schedule frames", () => {
    const { container, rerender } = render(<Ethereal intensity={0} grain={0} interactive />);
    expect(container.querySelector("[data-slot=grain], filter")).toBeNull();
    const base = container.querySelector("stop")!;
    const color = base.getAttribute("stop-color");
    expect(raf).not.toHaveBeenCalled();
    rerender(<Ethereal palette="iris" />);
    expect(base.getAttribute("stop-color")).not.toBe(color);
    expect(container.querySelector("[data-slot=grain]")).not.toBeNull();
    expect(raf).toHaveBeenCalled();
  });

  it("moves the light without regenerating the paths or blur filters", () => {
    const { container } = render(<Ethereal />);
    const paint = () => Array.from(container.querySelectorAll("svg"), (layer) => layer.innerHTML);
    const initial = paint();
    frame(1000);
    const start = container.innerHTML;
    frame(1100);
    expect(container.innerHTML).not.toBe(start);
    expect(paint()).toEqual(initial);
  });
});

describe("Cloudscape", () => {
  const banks = (container: Element) => Array.from(container.querySelectorAll<SVGSVGElement>('[data-slot="cloudscape"] > div > div:not([data-slot]) > svg')).filter((svg) => svg.querySelector('use[href*="puff"]'));

  it("draws repeatable clouds in SVG, without images or lettering", () => {
    const print = (seed: number) => renderToString(<Cloudscape seed={seed} playing={false} />);
    const first = print(4);
    expect(first).toBe(print(4));
    expect(first).not.toBe(print(17));
    expect(first).not.toMatch(/<(?:canvas|image|foreignObject|text)\b/i);
    expect(first).not.toMatch(/NaN|undefined|Infinity/);
  });

  it("slides near banks further than far ones without drawing them again, and holds still when paused", () => {
    const { container, rerender } = render(<Cloudscape interactive speed={0} />);
    const root = container.firstElementChild!;
    vi.spyOn(root, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 600, 300));
    const art = () => banks(container).map((bank) => bank.innerHTML);
    const shift = () => banks(container).map((bank) => Number(/translate3d\((-?[\d.]+)%/.exec(bank.style.transform)?.[1] ?? 0));
    const drawn = art();
    expect(drawn).toHaveLength(4);
    fireEvent.pointerMove(root, { clientX: 560, clientY: 100 });
    for (let i = 0; i < 20; i++) frame(1000 + i * 100);
    const [far, , , near] = shift();
    expect(far).toBeLessThan(0);
    expect(near!).toBeLessThan(far! * 2);
    expect(art()).toEqual(drawn);
    const paused = shift();
    rerender(<Cloudscape interactive playing={false} />);
    fireEvent.pointerMove(root, { clientX: 20, clientY: 240 });
    frame(3100);
    expect(shift()).toEqual(paused);
  });

  /** Where every bank is after each frame, sideways and up or down, in percent of its own size. */
  function ride(container: Element, from: number, frames: number, before?: (i: number) => void) {
    return Array.from({ length: frames }, (_, i) => {
      before?.(i);
      frame(from + (i * 1000) / 60);
      return banks(container).map((bank) => /translate3d\((-?[\d.]+)%, (-?[\d.]+)%/.exec(bank.style.transform)!.slice(1).map(Number) as [number, number]);
    });
  }

  it("carries all banks along on one breeze, without bobbing", () => {
    const { container } = render(<Cloudscape />);
    // A minute and a half, one full sway, in the longest frames the loop allows.
    const path = Array.from({ length: 90 }, (_, i) => ride(container, 1000 + i * 1000, 10).at(-1)!);
    for (const spots of path) {
      const [far, , , near] = spots;
      expect(spots.every(([, y]) => y === 0)).toBe(true);
      expect(near![0]).toBeCloseTo(far![0] * 4, 2);
    }
    const sways = path.map(([, , , near]) => near![0]);
    expect(Math.max(...sways)).toBeGreaterThan(0.5);
    // Firefox only draws positions between two pixels when the layer is turned a little.
    expect(banks(container).every((bank) => bank.style.transform.includes("rotate("))).toBe(true);
  });

  it("floats after a restless pointer instead of shaking with it", () => {
    const { container } = render(<Cloudscape interactive speed={0} />);
    const root = container.firstElementChild!;
    vi.spyOn(root, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 600, 300));
    const near = (path: [number, number][][]) => path.map((spots) => spots[3]!);
    const reach = (values: number[]) => Math.max(...values) - Math.min(...values);
    // Shaken from edge to edge about twice a second.
    const shaken = near(ride(container, 1000, 300, (i) => {
      if (i % 15 === 0) fireEvent.pointerMove(root, i % 30 ? { clientX: 20, clientY: 20 } : { clientX: 580, clientY: 280 });
    }));
    expect(reach(shaken.slice(120).map(([x]) => x))).toBeLessThan(0.4);
    expect(reach(shaken.slice(120).map(([, y]) => y))).toBeLessThan(0.15);
    // Held at one edge it glides there, never jolts and never swings past.
    const held = near(ride(container, 6000, 300, () => fireEvent.pointerMove(root, { clientX: 600, clientY: 150 }))).map(([x]) => x);
    const steps = held.slice(1).map((x, i) => x - held[i]!);
    expect(held.at(-1)).toBeCloseTo((-24 / 1320) * 100, 1);
    expect(Math.min(...held)).toBeGreaterThanOrEqual((-24 / 1320) * 100 - 0.001);
    expect(Math.max(...steps.slice(1).map((step, i) => Math.abs(step - steps[i]!)))).toBeLessThan(0.004);
  });

  it("changes the hour and can do without stars and grain", () => {
    const { container, rerender } = render(<Cloudscape />);
    const sky = () => (container.firstElementChild!.firstElementChild as HTMLElement).style.backgroundColor;
    const twilight = sky();
    expect(container.querySelector('use[href$="star"]')).not.toBeNull();
    rerender(<Cloudscape palette="moonlight" stars={0} grain={0} />);
    expect(sky()).not.toBe(twilight);
    expect(container.querySelector('use[href$="star"]')).toBeNull();
    expect(container.querySelector('[data-slot="grain"]')).toBeNull();
  });
});

describe("Hedgerow", () => {
  it("prints a repeatable SVG landscape without images or lettering", () => {
    const print = (seed: number) => renderToString(<Hedgerow seed={seed} playing={false} />);
    const first = print(4);
    expect(first).toBe(print(4));
    expect(first).not.toBe(print(17));
    expect(first).not.toMatch(/<(?:canvas|image|foreignObject|text)\b/i);
    expect(first).not.toMatch(/NaN|Infinity/);
    expect(first).toContain("<feTurbulence");
  });

  it("moves the clouds and tree in the breeze while leaving the print and fields in place", () => {
    const { container, rerender } = render(<Hedgerow interactive speed={0} />);
    const root = container.firstElementChild!;
    vi.spyOn(root, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 600, 300));
    const art = () => root.querySelector("svg")!.innerHTML;
    const field = root.querySelector("svg > g:last-of-type")!;
    const original = field.outerHTML;
    fireEvent.pointerMove(root, { clientX: 560, clientY: 100 });
    frame(1000);
    const still = art();
    frame(1100);
    expect(art()).not.toEqual(still);
    expect(art()).toContain("skewX(-");
    expect(field.outerHTML).toBe(original);
    const paused = art();
    rerender(<Hedgerow interactive playing={false} />);
    fireEvent.pointerMove(root, { clientX: 20, clientY: 240 });
    frame(1200);
    expect(art()).toBe(paused);
  });
});

describe("background shaders", () => {
  it("keeps the ASCII columns aligned and reuses seeded terrain during playback", () => {
    const { container, rerender } = render(<AsciiPeaks rows={64} seed={37} />);
    const lines = Array.from(container.querySelectorAll("text"));
    expect(lines.length).toBeGreaterThan(20);
    for (const line of lines) expect(line.textContent!.length).toBe(Number(line.getAttribute("textLength")));
    const original = container.textContent;
    frame(1000);
    frame(1050);
    const ranges = Array.from(container.querySelectorAll("pattern:has(text)"));
    expect(ranges).toHaveLength(2);
    const layers = ranges.map((tile) => tile.closest("div")!);
    expect(layers.every((node) => node.style.transform.startsWith("translate3d"))).toBe(true);
    expect(layers[0]!.style.transform).not.toBe(layers[1]!.style.transform);
    expect(container.querySelector("text")).toBe(lines[0]);
    rerender(<AsciiPeaks rows={64} seed={31} />);
    expect(container.textContent).not.toEqual(original);
    rerender(<AsciiPeaks rows={64} seed={37} palette="amber" />);
    expect(container.textContent).toEqual(original);
  });

  it("sets ASCII Brain in the given words and keeps every letter on its column", () => {
    const words = "abcdefghijklmnopqrstuvwxyz";
    const { container, rerender } = render(<AsciiBrain rows={36} text={words} />);
    const tones = () => Array.from(container.querySelectorAll("svg g[font-weight]"), (tone) => Array.from(tone.children));
    /** `row:column` to letter, checking that no cell is set twice. */
    const letters = () => {
      const cells = new Map<string, string>();
      for (const rows of tones()) rows.forEach((line, row) => {
        const content = line.textContent!;
        if (content) expect(Number(line.getAttribute("textLength"))).toBe(content.length);
        Array.from(content).forEach((char, i) => {
          if (char === " ") return;
          const cell = `${row}:${Number(line.getAttribute("x")) + i}`;
          expect(cells.has(cell)).toBe(false);
          cells.set(cell, char);
        });
      });
      return cells;
    };
    const before = letters();
    expect(before.size).toBeGreaterThan(600);
    expect(new Set(before.values())).toEqual(new Set(words));

    // The brain turns under the words: the picture changes, the letters stay put.
    const art = container.querySelector("svg")!.innerHTML;
    for (let ms = 1000; ms <= 3000; ms += 100) frame(ms);
    expect(container.querySelector("svg")!.innerHTML).not.toBe(art);
    const after = letters();
    for (const [cell, char] of after) if (before.has(cell)) expect(before.get(cell)).toBe(char);

    // New words replace the drawn ones without resetting the turn.
    rerender(<AsciiBrain rows={36} text="xyz" />);
    const rewritten = letters();
    expect(new Set(rewritten.values())).toEqual(new Set("xyz"));
    expect(rewritten.size).toBeGreaterThan(600);
    rerender(<AsciiBrain rows={36} text={words} />);
    expect(letters()).toEqual(after);
  });

  it("turns ASCII Brain slowly on its own and hesitates before following the pointer", () => {
    const { container, rerender } = render(<AsciiBrain key="idle" rows={40} angle={0} activity={0} />);
    let clock = 1000;
    const run = (seconds: number) => {
      for (let i = 0; i < seconds * 10; i++) frame((clock += 100));
    };
    // Widest from the side and narrowest from the front, so the outline tells how far it has turned.
    const outline = () => {
      const lines = Array.from(container.querySelectorAll("svg text")).filter((line) => line.textContent);
      const left = lines.map((line) => Number(line.getAttribute("x")));
      return Math.max(...lines.map((line, i) => left[i]! + line.textContent!.length)) - Math.min(...left);
    };
    const side = outline();
    run(1);
    expect(side - outline()).toBeLessThan(4);
    run(13);
    const front = outline();
    expect(front).toBeLessThan(side * 0.75);

    rerender(<AsciiBrain key="follow" rows={40} angle={0} activity={0} speed={0} interactive />);
    const root = container.querySelector<HTMLElement>('[data-slot="ascii-brain"]')!;
    vi.spyOn(root, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 1000, 600));
    expect(outline()).toBe(side);
    fireEvent.pointerMove(root, { clientX: 500, clientY: 300 });
    run(0.3);
    expect(side - outline()).toBeLessThan(3);
    run(1.7);
    const midway = outline();
    expect(midway).toBeLessThan(side - 5);
    expect(midway).toBeGreaterThan(front + 5);
    run(7);
    expect(Math.abs(outline() - front)).toBeLessThan(6);
    // With no idle turn, it goes back to the resting angle.
    fireEvent.pointerLeave(root);
    run(9);
    expect(side - outline()).toBeLessThan(3);
  });

  /** Characters set in each tone: faint, regular, bold and knocked out. */
  const tally = (container: HTMLElement) =>
    Array.from(container.querySelectorAll("svg g[font-weight]"), (tone) => tone.textContent!.replace(/ /g, "").length);

  it("shades the ASCII figures with every tone, at rest and in motion", () => {
    for (const element of [<AsciiBrain key="b" />, <AsciiBrain key="g" glow />, <AsciiHand key="h" />, <AsciiHand key="s" shadow={false} glow />, <AsciiDonut key="d" />, <AsciiDonut key="t" icing="#ff8fb8" />, <AsciiDonut key="l" glow bite />, <AsciiRose key="r" />, <AsciiRose key="p" rim="#f99" />, <AsciiKoi key="k" />, <AsciiKoi key="q" body="#fff" patches="#f52" shadow={false} />, <AsciiYinYang key="y" />, <AsciiPhoenix key="x" intro={false} />, <AsciiPhoenix key="c" intro={false} body="#a22" feathers={["#d32", "#f73", "#fb4", "#feb"]} />, <AsciiLoong key="n" />, <AsciiLoong key="i" body="#fff" scales="#dcb" mane="#d22" />]) {
      const { container, unmount } = render(element);
      const balanced = () => {
        const tones = tally(container);
        const total = tones.reduce((sum, count) => sum + count);
        for (const count of tones) {
          expect(count / total).toBeGreaterThan(0.05);
          expect(count / total).toBeLessThan(0.75);
        }
      };
      balanced();
      for (let ms = 1000; ms <= 1500; ms += 100) frame(ms);
      balanced();
      unmount();
    }
  });

  it.each([["hand", "DJMaesen"], ["koi", "nurulaini"]])("keeps the credit that the %s model's license asks for", (model, author) => {
    const source = readFileSync(resolve(__dirname, `../src/lib/${model}-model.ts`), "utf8");
    expect(source).toMatch(new RegExp(`^/\\*! .*${author}.*sketchfab\\.com.*CC BY 4\\.0.*Changed:`));
  });

  it("rotates the ASCII Hand, so its fingers point sideways or up", () => {
    /** Width and height of the hand in characters, and how far the wrist's wide end is from the top. */
    const measure = (rotate: number) => {
      const { container, unmount } = render(<AsciiHand rotate={rotate} rows={60} shadow={false} body="#fff" activity={0} />);
      const runs = Array.from(container.querySelector("svg path")!.getAttribute("d")!.matchAll(/M(\d+) (\d+)h(\d+)/g), (run) => run.slice(1).map(Number));
      unmount();
      const left = Math.min(...runs.map(([x]) => x!)), right = Math.max(...runs.map(([x, , w]) => x! + w!));
      const rows = runs.map(([, y]) => y!), top = Math.min(...rows), bottom = Math.max(...rows);
      const count = (row: number) => runs.filter(([, y]) => y === row).reduce((sum, [, , w]) => sum + w!, 0);
      // A character is 0.6 times as wide as it is high.
      return { width: (right - left) * 0.6, height: bottom - top + 1, top: count(top + 3), bottom: count(bottom - 3) };
    };
    const down = measure(0), side = measure(90), up = measure(180);
    expect(down.height).toBeGreaterThan(down.width * 1.5);
    expect(down.top).toBeGreaterThan(down.bottom);
    expect(side.width).toBeGreaterThan(side.height * 1.3);
    expect(up.height).toBeGreaterThan(up.width * 1.5);
    expect(up.bottom).toBeGreaterThan(up.top);
    expect(measure(360)).toEqual(down);
  });

  it("closes the ASCII Hand, moves its fingers and drops its shadow", () => {
    const bottom = (container: HTMLElement) =>
      Math.max(...Array.from(container.querySelectorAll("svg g[font-weight]"), (tone) =>
        Array.from(tone.children).reduce((last, line, row) => (line.textContent ? row : last), -1)));
    const hand = (props: React.ComponentProps<typeof AsciiHand>) => render(<AsciiHand angle={0} {...props} />).container;
    const open = bottom(hand({ curl: 0, shadow: false }));
    const fist = bottom(hand({ curl: 1, shadow: false }));
    expect(fist).toBeLessThan(open - 8);
    expect(bottom(hand({ curl: 1 }))).toBeGreaterThan(fist + 8);

    // The body follows the outline, and only exists when asked for.
    expect(hand({}).querySelectorAll("svg path")).toHaveLength(1);
    const [body, ink] = hand({ body: "#fff" }).querySelectorAll("svg path");
    expect(body!.getAttribute("style")).toMatch(/#fff|rgb\(255, 255, 255\)/);
    expect(body!.getAttribute("d")).not.toBe(ink!.getAttribute("d"));
  });

  /** Cells covered by a path of row runs. */
  const area = (path: Element | undefined) =>
    Array.from(path!.getAttribute("d")!.matchAll(/M\d+ \d+h(\d+)/g)).reduce((sum, run) => sum + Number(run[1]), 0);

  it("decorates the ASCII Donut: icing, sprinkles and a bite", () => {
    const donut = (props: React.ComponentProps<typeof AsciiDonut>) => {
      const { container, unmount } = render(<AsciiDonut body="#fc9" icing="#f9c" {...props} />);
      const areas = Array.from(container.querySelectorAll("svg path"), area);
      const fills = Array.from(container.querySelectorAll<SVGPathElement>("svg path"), (path) => path.style.fill);
      unmount();
      return { body: areas[0]!, icing: areas[1]!, sprinkles: areas.slice(2, -1), fills };
    };
    const plain = donut({ sprinkles: 0 });
    // The icing covers most of the front, but the dough shows below it.
    expect(plain.icing).toBeGreaterThan(plain.body * 0.5);
    expect(plain.icing).toBeLessThan(plain.body * 0.98);
    expect(donut({ sprinkles: 0, angle: 180 }).icing).toBeLessThan(plain.icing * 0.3);

    const party = donut({ sprinkles: 1, sprinkleColors: ["#fff", "primary"] });
    expect(party.fills.slice(2, 4)).toEqual(["#fff", "var(--ex-color-primary)"]);
    for (const color of party.sprinkles) expect(color).toBeGreaterThan(plain.body * 0.03);
    // They sit on the icing and take its place, standing out a little at the edge.
    const topped = party.icing + party.sprinkles[0]! + party.sprinkles[1]!;
    expect(Math.abs(topped / plain.icing - 1)).toBeLessThan(0.05);
    expect(donut({ sprinkles: 0.2, sprinkleColors: ["#fff"] }).sprinkles[0]).toBeLessThan(party.sprinkles[0]!);

    const bitten = donut({ sprinkles: 0, bite: true });
    expect(bitten.body).toBeLessThan(plain.body * 0.96);
    expect(bitten.body).toBeGreaterThan(plain.body * 0.75);
  });

  it("opens the ASCII Rose from a bud, on its own and by hand", () => {
    const rose = (props: React.ComponentProps<typeof AsciiRose>) => render(<AsciiRose rows={48} body="#e34" rim="#f99" leaves="#696" {...props} />);
    /** Characters in the flower without its leaves, and in the rims and the leaves. */
    const measure = (container: HTMLElement) => {
      const [body, rim, leaves] = Array.from(container.querySelectorAll("svg path"), area);
      return { flower: body! - leaves!, rim: rim!, leaves: leaves! };
    };
    const still = (bloom: number) => {
      const { container, unmount } = rose({ bloom });
      const parts = measure(container);
      unmount();
      return parts;
    };
    const bud = still(0), half = still(0.4), full = still(1);
    expect(half.flower).toBeGreaterThan(bud.flower * 1.5);
    expect(full.flower).toBeGreaterThan(half.flower);
    // The rims only trace the petals, and a bud hides less of the stem.
    for (const { flower, rim, leaves } of [bud, half, full]) {
      expect(rim).toBeGreaterThan(flower * 0.05);
      expect(rim).toBeLessThan(flower * 0.6);
      expect(leaves).toBeGreaterThan(100);
    }
    expect(bud.leaves).toBeGreaterThan(full.leaves);

    // Halfway through its cycle the flower has closed a little. A quarter turn later it is open again.
    const { container } = rose({ activity: 1 });
    const start = measure(container).flower;
    let clock = 1000;
    const run = (seconds: number) => {
      for (let i = 0; i < seconds * 10; i++) frame((clock += 100));
    };
    run(7.5);
    const closed = measure(container).flower;
    expect(closed).toBeLessThan(start * 0.92);
    expect(closed).toBeGreaterThan(bud.flower);
    run(7.5);
    expect(measure(container).flower).toBeGreaterThan(closed);
  });

  /** Middle and outline of a path of row runs, in rows. A character is 0.6 times as wide as it is high. */
  const placed = (path: Element | undefined) => {
    const runs = Array.from(path!.getAttribute("d")!.matchAll(/M(\d+) (\d+)h(\d+)/g), (run) => run.slice(1).map(Number));
    const count = runs.reduce((sum, [, , w]) => sum + w!, 0);
    return {
      x: (runs.reduce((sum, [x, , w]) => sum + (x! + w! / 2) * w!, 0) / count) * 0.6,
      y: runs.reduce((sum, [, y, w]) => sum + y! * w!, 0) / count,
      left: Math.min(...runs.map(([x]) => x!)) * 0.6, right: Math.max(...runs.map(([x, , w]) => x! + w!)) * 0.6,
      top: Math.min(...runs.map(([, y]) => y!)), bottom: Math.max(...runs.map(([, y]) => y!)) + 1,
    };
  };

  it("marks the ASCII Koi, keeps it on the page and trails its tail behind it", () => {
    const ROWS = 60;
    for (let angle = 0; angle < 360; angle += 45) {
      const { container, unmount } = render(<AsciiKoi rows={ROWS} angle={angle} body="#fff" patches="#f52" fins="#fda" />);
      const [body, patches, fins] = container.querySelectorAll("svg path");
      const share = area(patches) / area(body);
      const fish = placed(body), tail = placed(fins);
      unmount();
      expect(share, `${angle}`).toBeGreaterThan(0.1);
      expect(share, `${angle}`).toBeLessThan(0.45);
      expect(fish.left, `${angle}`).toBeGreaterThan(0);
      expect(fish.right, `${angle}`).toBeLessThan((ROWS * 1000) / 600);
      expect(fish.top, `${angle}`).toBeGreaterThan(0);
      expect(fish.bottom, `${angle}`).toBeLessThan(ROWS);
      // Fins and tail sit behind the middle of the fish, whichever way it swims.
      const heading = (angle * Math.PI) / 180;
      expect((tail.x - fish.x) * Math.cos(heading) - (tail.y - fish.y) * Math.sin(heading), `${angle}`).toBeLessThan(-2);
    }
  });

  it("casts the ASCII Koi's shadow and turns the fish to swim at the pointer", () => {
    const letters = (container: HTMLElement) => tally(container).reduce((sum, count) => sum + count);
    const bare = render(<AsciiKoi rows={48} shadow={false} />), pond = render(<AsciiKoi rows={48} />);
    expect(letters(pond.container)).toBeGreaterThan(letters(bare.container) * 1.3);
    bare.unmount();
    pond.unmount();

    const { container } = render(<AsciiKoi rows={48} angle={0} speed={0} body="#fff" patches="#f52" fins="#fda" interactive />);
    /** Where the fish is heading: from its tail to its markings, 0 to the right and 90 up. */
    const heading = () => {
      const [, patches, fins] = Array.from(container.querySelectorAll("svg path"), (path) => path);
      const front = placed(patches), back = placed(fins);
      return (Math.atan2(back.y - front.y, front.x - back.x) * 180) / Math.PI;
    };
    const root = container.querySelector<HTMLElement>('[data-slot="ascii-koi"]')!;
    vi.spyOn(root, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 1000, 600));
    let clock = 1000;
    const run = (seconds: number) => {
      for (let i = 0; i < seconds * 10; i++) frame((clock += 100));
    };
    expect(Math.abs(heading())).toBeLessThan(35);
    fireEvent.pointerMove(root, { clientX: 500, clientY: 20 });
    run(0.3);
    expect(Math.abs(heading())).toBeLessThan(35);
    run(9);
    expect(heading()).toBeGreaterThan(55);
    expect(heading()).toBeLessThan(125);
    // Over its own middle there is no way to go, so it stays as it is.
    const before = heading();
    fireEvent.pointerMove(root, { clientX: 505, clientY: 295 });
    run(3);
    expect(Math.abs(heading() - before)).toBeLessThan(12);
  });

  it("leaves no letter behind while the ASCII figures move", () => {
    const TEXT = "eel ate tee  lee  ";
    /** Every letter by its cell, in whichever tone. Each cell of the figure holds the letter the text puts there, once. */
    const check = (container: HTMLElement) => {
      const found = new Map<string, string>();
      for (const tone of container.querySelectorAll("svg g[font-weight]")) for (const line of tone.querySelectorAll("text")) {
        const row = Math.round(Number(line.getAttribute("y")) * 0.6 - 0.77), x = Number(line.getAttribute("x"));
        Array.from(line.textContent!).forEach((char, i) => {
          if (char === " ") return;
          expect(found.has(`${x + i} ${row}`), `${x + i} ${row} is set twice`).toBe(false);
          found.set(`${x + i} ${row}`, char);
        });
      }
      let letters = 0;
      for (const [, x, y, w] of container.querySelector("svg path")!.getAttribute("d")!.matchAll(/M(\d+) (\d+)h(\d+)/g)) {
        for (let col = Number(x); col < Number(x) + Number(w); col++) {
          const char = TEXT[(Math.floor(Number(y) * 0.618034 * TEXT.length) + col) % TEXT.length]!;
          expect(found.get(`${col} ${y}`) ?? " ").toBe(char);
          if (char !== " ") letters++;
        }
      }
      expect(letters).toBeGreaterThan(100);
    };
    for (const element of [<AsciiKoi key="k" text={TEXT} rows={40} body="#fff" patches="#f52" />, <AsciiLoong key="l" text={TEXT} rows={40} body="#fff" clouds={0} />, <AsciiDonut key="d" text={TEXT} rows={40} body="#fc9" />, <AsciiYinYang key="y" text={TEXT} rows={40} body="#fc9" intro={false} />, <AsciiPhoenix key="p" text={TEXT} rows={40} body="#fc9" intro={false} />]) {
      const { container, unmount } = render(element);
      check(container);
      for (let ms = 1000; ms <= 3000; ms += 100) {
        frame(ms);
        check(container);
      }
      unmount();
    }
  });

  it("flies the ASCII Loong around the page and brings it to the pointer", () => {
    const { container } = render(<AsciiLoong rows={48} body="#fff" belly="#eec" scales="#dcb" mane="#d22" horns="#eb4" pearl="#fe7" fire="#f62" cloud="#247" clouds={0} breath={false} interactive />);
    const root = container.querySelector<HTMLElement>('[data-slot="ascii-loong"]')!;
    vi.spyOn(root, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 1000, 600));
    const loong = () => placed(container.querySelector("svg path")!);
    let clock = 1000;
    const run = (seconds: number) => {
      for (let i = 0; i < seconds * 10; i++) frame((clock += 100));
    };
    const places: number[] = [];
    let lit = 0;
    for (let i = 0; i < 8; i++) {
      run(2);
      const at = loong();
      places.push(at.x);
      expect(at.right - at.left, `${i}`).toBeGreaterThan(20);
      expect(at.x, `${i}`).toBeGreaterThan(8);
      expect(at.x, `${i}`).toBeLessThan(72);
      // Its pearl is in sight or passing behind it, never lost.
      lit += Number(area(container.querySelectorAll("svg path")[5]) > 12);
    }
    expect(Math.max(...places) - Math.min(...places)).toBeGreaterThan(4);
    expect(lit).toBeGreaterThanOrEqual(6);
    // Coiled around the pointer, all of it is on that side of the page.
    for (const [clientX, cell] of [[180, 14.4], [820, 65.6]] as const) {
      fireEvent.pointerMove(root, { clientX, clientY: 300 });
      run(14);
      expect(Math.abs(loong().x - cell), `${clientX}`).toBeLessThan(13);
    }
  });

  it("lets the ASCII Loong breathe fire while pressed, unless breath is off", () => {
    const flames = (breath: boolean) => {
      const { container, unmount } = render(<AsciiLoong rows={48} body="#fff" fire="#f62" pearl="#fe7" clouds={0} breath={breath} interactive />);
      const root = container.querySelector<HTMLElement>('[data-slot="ascii-loong"]')!;
      vi.spyOn(root, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 1000, 600));
      let clock = 1000;
      const run = (seconds: number) => {
        let most = 0;
        for (let i = 0; i < seconds * 10; i++) {
          frame((clock += 100));
          // After the body come the belly, scales, mane, horns, pearl and fire.
          most = Math.max(most, area(container.querySelectorAll("svg path")[6]));
        }
        return most;
      };
      fireEvent.pointerMove(root, { clientX: 500, clientY: 300 });
      const calm = run(3);
      fireEvent.pointerDown(root, { clientX: 500, clientY: 300 });
      const pressed = run(2);
      fireEvent.pointerUp(window, { clientX: 500, clientY: 300 });
      unmount();
      return pressed / calm;
    };
    expect(flames(true)).toBeGreaterThan(1.8);
    expect(flames(false)).toBeLessThan(1.6);
  });

  describe("ASCII Yin Yang", () => {
    const colors = { yang: ["#fe9", "#f83", "#c22"], yin: ["#eff", "#49e", "#149"], ring: "#db6" };
    /** Everything drawn in some of the colors: its middle, and its size in characters. */
    const middle = (container: HTMLElement, fills: string[]) => {
      let x = 0, y = 0, size = 0;
      for (const path of container.querySelectorAll<SVGPathElement>("svg path")) {
        if (!fills.includes(path.style.fill) || !area(path)) continue;
        const at = placed(path), cells = area(path);
        x += at.x * cells; y += at.y * cells; size += cells;
      }
      return { x: x / size, y: y / size, size };
    };
    const show = (props: React.ComponentProps<typeof AsciiYinYang>) => {
      const view = render(<AsciiYinYang rows={48} wild={0} {...colors} {...props} />);
      let clock = 1000;
      return {
        ...view,
        fire: () => middle(view.container, colors.yang), water: () => middle(view.container, colors.yin), ring: () => middle(view.container, [colors.ring]),
        run(seconds: number, each?: () => void) {
          for (let i = 0; i < Math.round(seconds * 10); i++) { frame((clock += 100)); each?.(); }
        },
      };
    };

    it("splits the wheel in two equal halves, each with its own words", () => {
      const { container, fire, water, ring } = show({ yangText: "SUN", yinText: "moon" });
      expect(fire().size / water().size).toBeGreaterThan(0.85);
      expect(fire().size / water().size).toBeLessThan(1.18);
      expect(ring().size).toBeGreaterThan(100);
      const words = Array.from(container.querySelectorAll("text"), (line) => line.textContent).join("");
      const loud = words.match(/[A-Z]/g)!.length, quiet = words.match(/[a-z]/g)!.length;
      expect(words.replace(/[SUNmoon ]/g, "")).toBe("");
      expect(loud / quiet).toBeGreaterThan(0.6);
      expect(loud / quiet).toBeLessThan(1.6);
    });

    it("opens with an intro: into the void, out as two comets, and back into the wheel", () => {
      const { container, fire, water, ring, run } = show({});
      const [size, apart] = [fire().size + water().size, () => Math.hypot(fire().x - water().x, fire().y - water().y)];
      const near = apart(), art = container.querySelector("svg")!.innerHTML;
      const wide = () => {
        const all = Array.from(container.querySelectorAll<SVGPathElement>("svg path")).filter((path) => area(path)).map(placed);
        return Math.max(...all.map(({ right }) => right)) - Math.min(...all.map(({ left }) => left));
      };
      const before = wide();
      run(1.6);
      expect(wide()).toBeLessThan(before * 0.45);
      expect(ring().size || 0).toBe(0);
      let far = 0;
      run(2, () => (far = Math.max(far, apart() || 0)));
      expect(far).toBeGreaterThan(near * 2);
      run(3.4);
      expect((fire().size + water().size) / size).toBeGreaterThan(0.85);
      expect((fire().size + water().size) / size).toBeLessThan(1.15);
      expect(ring().size).toBeGreaterThan(100);
      expect(container.querySelector("svg")!.innerHTML).not.toBe(art);
    });

    it("starts at the wheel without the intro", () => {
      const { fire, water, run } = show({ intro: false });
      const size = fire().size + water().size;
      run(3, () => expect((fire().size + water().size) / size).toBeGreaterThan(0.85));
    });

    it("trades fire and water when pressed, unless trade is off", () => {
      /** How far the fire goes around in three seconds, in radians. */
      const travel = (trade: boolean) => {
        const { container, fire, water, run, unmount } = show({ intro: false, trigrams: false, interactive: true, trade });
        const root = container.querySelector<HTMLElement>('[data-slot="ascii-yin-yang"]')!;
        vi.spyOn(root, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 1000, 600));
        // The page is 80 rows wide and 48 high.
        const angle = () => Math.atan2(fire().y - 24, fire().x - 40);
        run(1);
        fireEvent.pointerDown(root, { clientX: 500, clientY: 300 });
        fireEvent.pointerUp(root, { clientX: 500, clientY: 300 });
        let last = angle(), total = 0;
        run(3, () => {
          const now = angle(), step = now - last;
          total += step - Math.round(step / (Math.PI * 2)) * Math.PI * 2;
          last = now;
          expect(fire().size / water().size).toBeGreaterThan(0.6);
          expect(fire().size / water().size).toBeLessThan(1.7);
        });
        unmount();
        return total;
      };
      const calm = travel(false);
      expect(calm).toBeGreaterThan(0.6);
      expect(calm).toBeLessThan(1.6);
      // The wheel spins faster during a trade, and still the fire falls behind: it moves to the other half.
      expect(travel(true)).toBeLessThan(calm - 0.8);
    });
  });

  describe("ASCII Phoenix", () => {
    const colors = { body: "#a22", feathers: ["#d32", "#f73", "#fb4", "#feb"], fire: ["#ffa", "#fa3"], ash: "#765" };
    type Props = React.ComponentProps<typeof AsciiPhoenix>;
    const show = (props: Props) => {
      const element = (more?: Props) => <AsciiPhoenix rows={48} rebirth={false} {...colors} {...props} {...more} />;
      const view = render(element());
      let clock = 1000;
      const drawn = (...fills: string[]) => Array.from(view.container.querySelectorAll<SVGPathElement>("svg path")).filter((path) => fills.includes(path.style.fill) && area(path));
      const sum = (paths: SVGPathElement[]) => paths.reduce((total, path) => total + area(path), 0);
      return {
        ...view,
        change: (more: Props) => view.rerender(element(more)),
        run(seconds: number, each?: () => void) {
          for (let i = 0; i < Math.round(seconds * 10); i++) { frame((clock += 100)); each?.(); }
        },
        ash: () => sum(drawn(colors.ash)),
        /** The middle of its feathers, their size in characters and how wide they reach. The color of its body runs on under the ashes. */
        bird() {
          const paths = drawn(...colors.feathers), size = sum(paths), at = paths.map((path) => ({ ...placed(path), cells: area(path) }));
          const middle = (key: "x" | "y") => at.reduce((total, one) => total + one[key] * one.cells, 0) / size;
          return { x: middle("x"), y: middle("y"), size, wide: size ? Math.max(...at.map(({ right }) => right)) - Math.min(...at.map(({ left }) => left)) : 0 };
        },
      };
    };

    it("opens by burning to ash and rising from it", () => {
      const { bird, ash, run } = show({});
      const [size, logs] = [bird().size, ash()];
      expect(size).toBeGreaterThan(250);
      run(2.4);
      expect(bird().size).toBeLessThan(size * 0.05);
      expect(ash()).toBeGreaterThan(logs * 1.1);
      run(5.6);
      expect(bird().size).toBeGreaterThan(size * 0.6);
      expect(ash()).toBeLessThan(logs * 1.1);
    });

    it("starts in the air without the intro", () => {
      const { bird, run } = show({ intro: false });
      const { size } = bird();
      run(4, () => expect(bird().size).toBeGreaterThan(size * 0.5));
    });

    it("lands and sits when idle, and leaps off when flying again", () => {
      const { bird, run, change } = show({ intro: false });
      run(2);
      const flying = bird();
      change({ state: "idle" });
      // It takes the way there through the air, instead of blinking over.
      run(0.1);
      expect(Math.hypot(bird().x - flying.x, bird().y - flying.y)).toBeLessThan(6);
      run(9);
      const seat = bird(), widths: number[] = [];
      expect(seat.y).toBeGreaterThan(flying.y + 2);
      expect(seat.wide).toBeLessThan(flying.wide * 0.8);
      const arts = new Set<number>();
      run(12, () => {
        const now = bird();
        expect(Math.abs(now.x - seat.x)).toBeLessThan(8);
        expect(Math.abs(now.y - seat.y)).toBeLessThan(8);
        widths.push(now.wide);
        arts.add(now.size);
      });
      // It keeps itself busy, and opens its wings now and then.
      expect(arts.size).toBeGreaterThan(20);
      expect(Math.max(...widths)).toBeGreaterThan(Math.min(...widths) * 1.3);

      change({ state: "flying" });
      let high = 99, wide = 0;
      run(3, () => ({ y: high, wide } = { y: Math.min(high, bird().y), wide: Math.max(wide, bird().wide) }));
      expect(high).toBeLessThan(seat.y - 5);
      expect(wide).toBeGreaterThan(seat.wide * 1.4);
    });

    it("draws the state it starts in, before anything moves", () => {
      const air = show({}).bird(), seat = show({ state: "idle" }).bird();
      expect(seat.y).toBeGreaterThan(air.y + 3);
      expect(seat.wide).toBeLessThan(air.wide * 0.8);
    });

    it("burns when pressed, unless rebirth is off", () => {
      const left = (rebirth: boolean, state: Props["state"]) => {
        const { container, bird, run, unmount } = show({ intro: false, interactive: true, rebirth, state });
        const root = container.querySelector<HTMLElement>('[data-slot="ascii-phoenix"]')!;
        vi.spyOn(root, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 1000, 600));
        run(1);
        const { size } = bird();
        fireEvent.pointerDown(root, { clientX: 500, clientY: 300 });
        fireEvent.pointerUp(root, { clientX: 500, clientY: 300 });
        run(2.4);
        const rest = bird().size / size;
        unmount();
        return rest;
      };
      expect(left(true, "flying")).toBeLessThan(0.05);
      expect(left(true, "idle")).toBeLessThan(0.05);
      expect(left(false, "flying")).toBeGreaterThan(0.5);
    });

    it("leaves the logs out without a pyre", () => {
      expect(show({}).ash()).toBeGreaterThan(20);
      expect(show({ pyre: false }).ash()).toBe(0);
    });
  });

  it("tumbles the ASCII Donut, and turns its icing to the pointer however far it has rolled", () => {
    const icing = (container: HTMLElement) => {
      const [body, iced] = container.querySelectorAll("svg path");
      return area(iced) / area(body);
    };
    let clock = 1000;
    const run = (seconds: number) => {
      for (let i = 0; i < seconds * 10; i++) frame((clock += 100));
    };
    const donut = (tumble: number) => <AsciiDonut key={tumble} rows={28} speed={3} body="#fc9" icing="#f9c" sprinkles={0} tumble={tumble} interactive />;
    const { container, rerender } = render(donut(0));
    const still = icing(container);
    const art = container.querySelector("svg")!.innerHTML;
    // Without the tumble it still spins in place, with the icing in view.
    run(4);
    expect(container.querySelector("svg")!.innerHTML).not.toBe(art);
    expect(Math.abs(icing(container) - still)).toBeLessThan(0.1);

    rerender(donut(1));
    let least = 1;
    for (let i = 0; i < 20; i++) {
      run(0.5);
      least = Math.min(least, icing(container));
    }
    expect(least).toBeLessThan(0.2);
    const root = container.querySelector<HTMLElement>('[data-slot="ascii-donut"]')!;
    vi.spyOn(root, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 1000, 600));
    fireEvent.pointerMove(root, { clientX: 500, clientY: 300 });
    run(7);
    expect(icing(container)).toBeGreaterThan(0.9);
    // It holds that pose for as long as the pointer stays.
    run(4);
    expect(icing(container)).toBeGreaterThan(0.9);
    fireEvent.pointerLeave(root);
    run(7);
    expect(icing(container)).toBeLessThan(0.7);
  });

  it("draws a complete ASCII Brain with reduced motion and falls back to sample notes", () => {
    mockReducedMotion(true);
    const { container } = render(<AsciiBrain text="   " align="right" glow />);
    expect(raf).not.toHaveBeenCalled();
    expect(container.textContent!.trim().length).toBeGreaterThan(1000);
    expect(container.querySelector("path")!.getAttribute("d")).toMatch(/^M/);
  });

  it("moves ASCII Peaks with transforms only and releases its layer hints on pause", () => {
    const { container, rerender } = render(<AsciiPeaks interactive />);
    const artwork = () => Array.from(container.querySelectorAll("svg"), (svg) => svg.outerHTML);
    const original = artwork();
    const layers = Array.from(container.querySelectorAll<HTMLElement>('div[style*="will-change"]'));
    expect(layers).toHaveLength(4);
    frame(1000);
    const first = layers.map((layer) => layer.style.transform);
    frame(1050);
    expect(layers.filter((layer, i) => layer.style.transform !== first[i])).toHaveLength(3);
    expect(artwork()).toEqual(original);
    rerender(<AsciiPeaks interactive playing={false} />);
    expect(layers.every((layer) => !layer.style.willChange)).toBe(true);
    mockReducedMotion(true);
    rerender(<AsciiPeaks motion="none" interactive />);
    expect(layers.every((layer) => !layer.style.willChange)).toBe(true);
  });

  it("skips Silk's textures and frame loop at zero intensity", () => {
    const { container, rerender } = render(<Silk intensity={0} grain={0} interactive />);
    const root = container.querySelector('[data-slot="silk"]')!;
    fireEvent.pointerMove(root, { clientX: 100, clientY: 30 });
    expect(raf).not.toHaveBeenCalled();
    expect(root.querySelector('[style*="transform-origin"]')).toBeNull();
    rerender(<Silk intensity={1} grain={0} interactive />);
    expect(raf).toHaveBeenCalled();
    expect(root.querySelector('[style*="transform-origin"]')).not.toBeNull();
  });

  it.each([
    [1920, 1080, 1, 34],
    [2560, 1440, 1, 50],
    [1920, 1080, 2, 67],
  ])("limits Silk animation work at %d × %d with pixel ratio %d", (width, height, dpr, interval) => {
    vi.stubGlobal("devicePixelRatio", dpr);
    const box = vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, width, height));
    try {
      const { container } = render(<Silk grain={0} />);
      const fold = container.querySelector<HTMLElement>('[data-slot="silk"] [style*="transform-origin"]')!;
      frame(100);
      const first = fold.style.transform;
      frame(100 + interval - 6);
      expect(fold.style.transform).toBe(first);
      frame(100 + interval);
      expect(fold.style.transform).not.toBe(first);
    } finally {
      box.mockRestore();
    }
  });

  it("changes Silk palettes without moving the foreground or intercepting input", () => {
    const click = vi.fn();
    const scene = (palette: "opal" | "pearl") => (
      <Silk palette={palette} focus="right" grain={0}>
        <button type="button" onClick={click}>Continue</button>
      </Silk>
    );
    const { container, rerender } = render(scene("opal"));
    const artwork = container.querySelector('[data-slot="silk"] > [aria-hidden]')!;
    const before = artwork.getAttribute("style");
    const button = screen.getByRole("button", { name: "Continue" });
    expect(artwork).toHaveClass("pointer-events-none");
    expect(artwork.querySelector('[data-slot="grain"]')).toBeNull();
    rerender(scene("pearl"));
    expect(artwork.getAttribute("style")).not.toBe(before);
    expect(screen.getByRole("button", { name: "Continue" })).toBe(button);
    fireEvent.click(button);
    expect(click).toHaveBeenCalledOnce();
  });

  it("render foreground children above an aria-hidden SVG layer with unique ids", async () => {
    const { container } = render(
      <>
        <TopoWaves interactive>
          <h2>Topo</h2>
        </TopoWaves>
        <DotField interactive>
          <h2>Dots</h2>
        </DotField>
        <WarpGrid interactive>
          <h2>Warp</h2>
        </WarpGrid>
      </>,
    );
    expect(screen.getByRole("heading", { name: "Topo" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Dots" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Warp" })).toBeInTheDocument();

    for (const slot of ["topo-waves", "dot-field", "warp-grid"]) {
      const root = container.querySelector(`[data-slot="${slot}"]`)!;
      expect(root.querySelector('[aria-hidden="true"]')).not.toBeNull();
      expect(root).not.toHaveAttribute("aria-hidden");
    }
    const ids = Array.from(container.querySelectorAll("svg [id]"), (node) => node.id);
    expect(new Set(ids).size).toBe(ids.length);
    await expectNoAxeViolations(container);
  });

  it("seed topo waves deterministically", () => {
    const topoHtml = (seed: number) =>
      [...render(<TopoWaves seed={seed} variant="lines" />).container.querySelectorAll("path")].map((el) => el.getAttribute("d")).join();
    expect(topoHtml(2)).toBe(topoHtml(2));
    expect(topoHtml(2)).not.toBe(topoHtml(5));
  });

  it("trace topo contours as closed loops that never end mid-frame", () => {
    const { container } = render(<TopoWaves variant="lines" lines={10} />);
    const paths = [...container.querySelectorAll("defs path")].map((el) => el.getAttribute("d") ?? "");
    expect(paths).toHaveLength(10);
    for (const d of paths.filter(Boolean)) {
      const loops = d.split("M").filter(Boolean);
      for (const loop of loops) expect(loop.trim().endsWith("Z")).toBe(true);
    }
  });

  it("honor playing={false} and prefers-reduced-motion", () => {
    for (const element of [
      <TopoWaves key="t" playing={false} />,
      <DotField key="d" playing={false} />,
      <WarpGrid key="w" playing={false} />,
    ]) {
      raf.mockClear();
      render(element).unmount();
      expect(raf).not.toHaveBeenCalled();
    }

    mockReducedMotion(true);
    for (const element of [
      <TopoWaves key="tr" interactive />,
      <DotField key="dr" interactive />,
      <WarpGrid key="wr" interactive />,
    ]) {
      raf.mockClear();
      render(element).unmount();
      expect(raf).not.toHaveBeenCalled();
    }
  });
});

describe("Nebula", () => {
  const all: NebulaShape[] = ["halo", "horizon", "dunes", "river"];
  const root = (container: Element) => container.querySelector<HTMLElement>('[data-slot="nebula"]')!;
  /** Its red, green and blue pictures: `[transform, opacity]` of every light. */
  const lights = (container: Element) =>
    Array.from(container.querySelectorAll('g[style*="mix-blend-mode"]'), (color) => Array.from(color.children, (light) => [light.getAttribute("transform")!, Number(light.getAttribute("opacity"))] as const));
  /** The same for the lights that show. One that is out waits wherever it was. */
  const lit = (container: Element) => lights(container).map((color) => color.map((light) => (light[1] > 0.004 ? light : null)));
  const places = (container: Element) =>
    lights(container).map((color) => color.map(([transform]) => (transform ? transform.match(/-?[\d.]+/g)!.map(Number) : null)));
  /** How far apart red and blue are, over all lights that are lit. */
  const spread = (container: Element) => {
    const [red, , blue] = places(container), shown = lights(container)[0]!;
    return red!.reduce((sum, at, i) => sum + (at && blue![i] && shown[i]![1] > 0.05 ? Math.hypot(at[4]! - blue![i]![4]!, at[5]! - blue![i]![5]!) + Math.abs(at[0]! - blue![i]![0]!) : 0), 0);
  };
  /** Play frames 1/60 s apart until nothing asks for another one, or for `seconds`. */
  let clock = 0;
  const run = (seconds: number, each?: () => void) => {
    for (const end = clock + seconds * 1000; clock < end; ) {
      const asked = raf.mock.calls.length;
      frame((clock += 1000 / 60));
      each?.();
      if (raf.mock.calls.length === asked) return false;
    }
    return true;
  };
  beforeEach(() => {
    clock = 1000;
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 1000, 600));
  });

  it("draws every shape in light that adds up from red, green and blue", () => {
    const seen = new Set<string>();
    for (const shape of all) {
      const { container, unmount } = render(<Nebula shape={shape} />);
      const drawn = lights(container);
      expect(drawn).toHaveLength(3);
      for (const color of drawn) {
        expect(color.filter(([, opacity]) => opacity > 0).length).toBeGreaterThan(2);
        for (const [transform, opacity] of color) {
          expect(transform ?? "").not.toMatch(/NaN|Infinity|e-/);
          expect(opacity).toBeGreaterThanOrEqual(0);
          expect(opacity).toBeLessThanOrEqual(1);
        }
      }
      expect(root(container).innerHTML).not.toMatch(/NaN|undefined/);
      // One picture only ever holds one channel, so nothing is counted twice when they are added up.
      const stops = (color: number) => Array.from(container.querySelectorAll(`radialGradient[id$="${color}"] stop`), (stop) => stop.getAttribute("stop-color")!.match(/\d+(\.\d+)?/g)!.map(Number));
      for (const color of [0, 1, 2]) {
        expect(stops(color).length).toBeGreaterThan(30);
        for (const stop of stops(color)) [0, 1, 2].forEach((channel) => channel !== color && expect(stop[channel]).toBe(0));
      }
      seen.add(JSON.stringify(drawn));
      unmount();
    }
    expect(seen.size).toBe(4);
  });

  it("splits white light by the amount it is given", () => {
    const { container, rerender } = render(<Nebula speed={0} split={0} stars={0} grain={0} />);
    expect(places(container)[0]).toEqual(places(container)[2]);
    const wide = [0.3, 0.6, 1].map((split) => {
      rerender(<Nebula speed={0} split={split} stars={0} grain={0} />);
      return spread(container);
    });
    expect(wide[0]).toBeGreaterThan(1);
    expect(wide[1]).toBeGreaterThan(wide[0]!);
    expect(wide[2]).toBeGreaterThan(wide[1]!);
  });

  it("flows from one shape into another without a jump, and can turn back halfway", () => {
    const { container, rerender } = render(<Nebula shape="halo" />);
    const hills = () => Array.from(container.querySelectorAll('circle[fill*="hill"], circle[fill*="slope"]')).filter((hill) => Number(hill.getAttribute("opacity")) > 0).length;
    run(0.5);
    expect(hills()).toBe(0);
    let before = lights(container), dimmed = 0, moved = 0;
    const steady = () => {
      const now = lights(container);
      now.forEach((color, c) => color.forEach(([transform, opacity], i) => {
        const [last, was] = before[c]![i]!;
        if (!transform) return;
        const [a, b] = [last ?? transform, transform].map((place) => place.match(/-?[\d.]+/g)!.map(Number));
        // Only a light at the very bottom of the page, on its way in or out, may switch at once.
        if (b![5]! - Math.hypot(b![1]!, b![3]!) < 590) dimmed = Math.max(dimmed, Math.abs(opacity - was));
        if (opacity > 0.05 && was > 0.05) moved = Math.max(moved, Math.hypot(a![4]! - b![4]!, a![5]! - b![5]!));
      }));
      before = now;
    };
    for (const [shape, seconds] of [["horizon", 0.6], ["dunes", 0.6], ["halo", 0.3], ["river", 5]] as const) {
      rerender(<Nebula shape={shape} />);
      steady();
      run(seconds, steady);
      if (shape === "dunes") expect(hills()).toBeGreaterThanOrEqual(3);
    }
    // Per frame, on a page 1000 wide.
    expect(moved).toBeGreaterThan(1);
    expect(moved).toBeLessThan(26);
    expect(dimmed).toBeLessThan(0.05);
    expect(hills()).toBe(0);
  });

  it("pulls the light toward the pointer with blue ahead of red, and lets it go again", () => {
    const { container } = render(<Nebula interactive speed={0} split={0} stars={0} grain={0} />);
    const x = (color: number) => places(container)[color]!.find((at, i) => at && lights(container)[color]![i]![1] > 0.3)![4]!;
    const home = x(0);
    fireEvent.pointerMove(root(container), { clientX: 950, clientY: 300 });
    run(0.25);
    expect(x(0)).toBeGreaterThan(home);
    expect(x(2)).toBeGreaterThan(x(0));
    fireEvent.pointerLeave(root(container));
    expect(run(12)).toBe(false);
    expect(x(0)).toBeCloseTo(home, 0);
    expect(x(2)).toBeCloseTo(x(0), 0);
  });

  it("breaks into colors on a press, then comes back together", () => {
    const { container } = render(<Nebula interactive speed={0} stars={0} grain={0} />);
    const calm = spread(container);
    let most = 0;
    for (let i = 0; i < 12; i++) fireEvent.pointerDown(root(container), { clientX: 500, clientY: 300 });
    fireEvent.pointerUp(root(container));
    fireEvent.pointerLeave(root(container));
    expect(run(12, () => { most = Math.max(most, spread(container)); })).toBe(false);
    expect(most).toBeGreaterThan(calm * 1.5);
    expect(most).toBeLessThan(calm * 8);
    expect(spread(container)).toBeCloseTo(calm, 0);
  });

  it("keeps its place through a pause and shows a new shape at once without motion", () => {
    const { container, rerender } = render(<Nebula shape="halo" />);
    run(0.4);
    rerender(<Nebula shape="dunes" />);
    run(0.3);
    const halfway = lights(container);
    rerender(<Nebula shape="dunes" playing={false} />);
    expect(lights(container)).toEqual(halfway);
    mockReducedMotion(true);
    const still = render(<Nebula shape="halo" />), direct = render(<Nebula shape="river" />);
    raf.mockClear();
    still.rerender(<Nebula shape="river" />);
    expect(lit(still.container)).toEqual(lit(direct.container));
    expect(raf).not.toHaveBeenCalled();
    expect(still.container.innerHTML).not.toContain("transition: stop-color");
  });

  it("takes theme colors, scatters stars by seed and can do without stars and grain", () => {
    const { container, rerender } = render(<Nebula colors={["primary-fixed", "rgb(120 90 255)"]} background="scrim" seed={2} />);
    expect(container.querySelector('radialGradient[id$="glow00"] stop')).toHaveAttribute("stop-color", expect.stringMatching(/^rgb\(from var\(--ex-color-primary-fixed\) 255 0 0 \/ calc\(r /));
    const stars = () => Array.from(container.querySelectorAll("path"), (path) => path.getAttribute("d")).join("");
    const first = stars();
    expect(first.length).toBeGreaterThan(500);
    rerender(<Nebula seed={3} />);
    expect(stars()).not.toBe(first);
    rerender(<Nebula seed={2} />);
    expect(stars()).toBe(first);
    rerender(<Nebula stars={0} grain={0} />);
    expect(stars()).toBe("");
    expect(container.querySelector("filter")).toBeNull();
  });
});

describe("Milky Way", () => {
  const all: MilkyWayView[] = ["sky", "edge", "spiral"];
  const root = (container: Element) => container.querySelector<HTMLElement>('[data-slot="milky-way"]')!;
  const layers = (container: Element) => Array.from(container.querySelectorAll<SVGSVGElement>("svg[style]"));
  /** The layer that holds an SVG definition, such as `clouds-torn` for the band. */
  const layer = (container: Element, name: string) => container.querySelector(`[id$="-${name}"]`)?.closest("svg") as SVGSVGElement | undefined;
  /** The single stars, as one path for each color. */
  const starPaths = (container: Element) => Array.from(container.querySelectorAll('svg > g:first-of-type > path[fill^="#"]'), (path) => path.getAttribute("d")!);
  /** Middle of every star, from its first and fourth corners. */
  const middles = (container: Element) => starPaths(container).flatMap((d) => d.split("M").slice(1).map((star) => {
    const n = star.match(/-?[\d.]+/g)!.map(Number), half = n.length / 2;
    return [(n[0]! + n[half]!) / 2, (n[1]! + n[half + 1]!) / 2] as const;
  }));
  /** Shooting stars and exploding stars that show right now. */
  const bursts = (container: Element) => Array.from(container.querySelectorAll('path[d^="M-1 0L"]'), (path) => path.parentElement!.parentElement!).filter((slot) => slot.getAttribute("opacity") === "1");
  let clock = 0;
  const run = (seconds: number, each?: () => void) => {
    for (const end = clock + seconds * 1000; clock < end; ) {
      const asked = raf.mock.calls.length;
      frame((clock += 1000 / 60));
      each?.();
      if (raf.mock.calls.length === asked) return false;
    }
    return true;
  };
  beforeEach(() => {
    clock = 1000;
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 1000, 600));
  });

  it("draws each view on the server exactly as in the browser, with only the layers it needs", () => {
    for (const view of all) {
      const html = renderToString(<MilkyWay view={view} />);
      expect(html).toBe(renderToString(<MilkyWay view={view} />));
      expect(html).not.toMatch(/NaN|undefined|Infinity/);
      const { container, unmount } = render(<MilkyWay view={view} />);
      expect(Boolean(layer(container, "clouds-torn"))).toBe(view !== "spiral");
      expect(Boolean(layer(container, "disk-torn"))).toBe(view === "spiral");
      expect(middles(container).length).toBeGreaterThan(150);
      for (const [x, y] of middles(container)) {
        expect(x).toBeGreaterThan(-60);
        expect(x).toBeLessThan(1060);
        expect(y).toBeGreaterThan(-60);
        expect(y).toBeLessThan(660);
      }
      unmount();
    }
  });

  it("points every filter, mask and fill at something that exists", () => {
    const { container, rerender } = render(<MilkyWay view="sky" />);
    rerender(<MilkyWay view="spiral" />);
    const used = [...container.innerHTML.matchAll(/url\((?:&quot;)?#([^)&]+)/g)].map((match) => match[1]!);
    expect(used.length).toBeGreaterThan(40);
    for (const name of new Set(used)) expect(document.getElementById(name), name).not.toBeNull();
  });

  it("flies out of the galaxy without a jump, streaking its stars, and can turn back halfway", () => {
    const { container, rerender } = render(<MilkyWay view="sky" meteors={false} />);
    const lit = (name: string) => Number(layer(container, name)?.style.opacity ?? 0);
    const longest = () => Math.max(...starPaths(container).flatMap((d) => d.split("M").slice(1).map((star) => { const n = star.match(/-?[\d.]+/g)!.map(Number), half = n.length / 2; return Math.hypot(n[0]! - n[half]!, n[1]! - n[half + 1]!); })));
    run(0.5);
    const calm = longest();
    expect([lit("clouds-torn"), lit("disk-torn")]).toEqual([0.98, 0]);
    const band = layer(container, "clouds-torn");
    let before = layers(container).map((svg) => Number(svg.style.opacity)), step = 0, dark = 2, streak = 0;
    const steady = () => {
      const now = layers(container).map((svg) => Number(svg.style.opacity));
      if (now.length === before.length) now.forEach((value, i) => { step = Math.max(step, Math.abs(value - before[i]!)); });
      before = now;
      // Something always shines: the band and the disk trade places, with no black between them.
      dark = Math.min(dark, lit("clouds-torn") + lit("disk-torn"));
      streak = Math.max(streak, longest());
    };
    for (const [view, seconds] of [["spiral", 0.7], ["sky", 0.5], ["edge", 0.6], ["spiral", 7]] as const) {
      rerender(<MilkyWay view={view} meteors={false} />);
      run(seconds, steady);
    }
    expect(step).toBeLessThan(0.16);
    expect(dark).toBeGreaterThan(0.6);
    expect(streak).toBeGreaterThan(calm * 3);
    expect(longest()).toBeLessThan(calm * 1.5);
    // Out of sight, but never hidden: browsers throw hidden layers away, and drawing one again stops the flight.
    expect(lit("disk-torn")).toBe(0.98);
    expect(lit("clouds-torn")).toBeGreaterThan(0);
    expect(lit("clouds-torn")).toBeLessThan(0.01);
    expect(layer(container, "clouds-torn")).toBe(band);
  });

  it("gives browsers no reason to draw its filters again", () => {
    const { container, rerender } = render(<MilkyWay view="sky" stars={0.05} dust={1} meteors={false} interactive />);
    const heavy = () => ["clouds-torn", "dust", "disk-torn"].flatMap((name) => layer(container, name) ?? []);
    for (const view of ["sky", "spiral", "edge", "spiral"] as const) {
      rerender(<MilkyWay view={view} stars={0.05} dust={1} meteors={false} interactive />);
      // Firefox runs the filters of a layer for every frame when it is solid, and it calls 0.99 solid.
      run(9, () => heavy().forEach((svg) => expect(Number(svg.style.opacity)).toBeLessThan(0.985)));
      // What is out of sight holds still, whatever else moves.
      const waiting = heavy().filter((svg) => Number(svg.style.opacity) < 0.01), before = waiting.map((svg) => svg.style.transform);
      fireEvent.pointerMove(root(container), { clientX: view === "edge" ? 100 : 900, clientY: 200 });
      run(1);
      expect(waiting.map((svg) => svg.style.transform)).toEqual(before);
      expect(waiting).toHaveLength(view === "spiral" ? 2 : view === "edge" ? 1 : 0);
    }
  });

  it("keeps each layer with noise a single drawing, so that Chrome runs its filter only once", () => {
    const { container } = render(<MilkyWay view="sky" />);
    for (const name of ["clouds-torn", "dust", "wisps"]) {
      const svg = layer(container, name)!, groups = Array.from(svg.querySelectorAll("g[filter]"));
      expect(groups.length).toBeGreaterThan(0);
      // Company for the filter, and no shape inside that Chrome would have to blend by itself.
      expect(Array.from(svg.children).filter(({ tagName }) => tagName !== "defs").length, name).toBeGreaterThan(1);
      for (const group of groups) if (name !== "clouds-torn") expect(group.querySelectorAll("[opacity]").length, name).toBe(0);
    }
  });

  it("leaves only once the layers of the new view have been drawn", () => {
    const { container, rerender } = render(<MilkyWay view="sky" meteors={false} />);
    const size = () => Number(/scale\(calc\(([\d.]+)/.exec(layer(container, "b-core")!.style.transform)![1]);
    run(9);
    const home = size();
    rerender(<MilkyWay view="spiral" meteors={false} />);
    expect(layer(container, "disk-torn")).toBeDefined();
    run(2 / 60);
    expect(size()).toBeCloseTo(home, 3);
    run(1.2);
    expect(size()).toBeLessThan(home * 0.9);
  });

  it("flies in one smooth move, and trades the band for the disk while both are the same thin line", () => {
    const { container, rerender } = render(<MilkyWay view="sky" stars={0.05} meteors={false} />);
    const scales = () => [...layer(container, "clouds-torn")!.style.transform.matchAll(/calc\(([\d.]+)/g)].map((match) => Number(match[1])) as [number, number];
    const tilt = () => Number(/rotateX\(([\d.]+)deg\) rotate/.exec(layer(container, "disk-torn")!.style.transform)![1]);
    run(9);
    // Pull back, change your mind twice on the way, and look at how the speed changes from one frame to the next.
    const sizes: number[] = [];
    for (const [view, seconds] of [["edge", 0.9], ["sky", 0.7], ["edge", 5]] as const) {
      rerender(<MilkyWay view={view} stars={0.05} meteors={false} />);
      run(seconds, () => sizes.push(Math.log(scales()[0])));
    }
    const speeds = sizes.slice(1).map((size, i) => size - sizes[i]!), fastest = Math.max(...speeds.map(Math.abs));
    expect(fastest).toBeGreaterThan(0.002);
    expect(Math.max(...speeds.slice(1).map((speed, i) => Math.abs(speed - speeds[i]!)))).toBeLessThan(fastest * 0.12);

    rerender(<MilkyWay view="sky" stars={0.05} meteors={false} />);
    run(9);
    rerender(<MilkyWay view="spiral" stars={0.05} meteors={false} />);
    const tilts: number[] = [];
    let met: { flat: number; tilt: number } | undefined;
    run(7, () => {
      const [across, tall] = scales(), shown = Number(layer(container, "disk-torn")!.style.opacity);
      if (shown > 0.5) met ??= { flat: tall / across, tilt: tilt() };
      if (met) tilts.push(tilt());
    });
    expect(met!.flat).toBeLessThan(0.6);
    expect(met!.tilt).toBeGreaterThan(76);
    // From there it only opens, and comes to rest without swinging back.
    expect(tilts.at(-1)).toBeLessThan(44);
    tilts.slice(1).forEach((now, i) => expect(now).toBeLessThan(tilts[i]! + 0.02));
  });

  it("glides into place when it opens, unless it stands still", () => {
    const size = (container: Element) => Number(/calc\(([\d.]+)/.exec(layer(container, "clouds-torn")!.style.transform)![1]);
    const { container } = render(<MilkyWay stars={0.05} meteors={false} />), still = render(<MilkyWay stars={0.05} playing={false} />);
    expect(size(container)).toBeGreaterThan(size(still.container) * 1.08);
    let before = size(container);
    run(9, () => { expect(size(container)).toBeLessThanOrEqual(before); before = size(container); });
    expect(size(container)).toBeCloseTo(size(still.container), 2);
  });

  it("moves near stars more than far ones when you look around, and settles again", () => {
    const { container } = render(<MilkyWay interactive speed={0} meteors={false} />);
    // The stars with rays are close by. The glow of the core is as far as it gets.
    const near = () => Array.from(container.querySelectorAll('g[fill$="-flare)"] > g[transform]'), (star) => Number(/-?[\d.]+/.exec(star.getAttribute("transform")!)![0]));
    const core = () => Number(/translate\((-?[\d.]+)cqh/.exec(layer(container, "b-core")!.style.transform)![1]) * 6;
    const home = near(), center = core(), all = middles(container);
    fireEvent.pointerMove(root(container), { clientX: 950, clientY: 300 });
    run(1.5);
    const far = Math.abs(core() - center), shifts = near().map((x, i) => Math.abs(x - home[i]!));
    expect(far).toBeGreaterThan(5);
    expect(Math.max(...shifts)).toBeGreaterThan(far * 1.5);
    fireEvent.pointerLeave(root(container));
    expect(run(14)).toBe(false);
    near().forEach((x, i) => expect(x).toBeCloseTo(home[i]!, 0));
    // A star right at the edge of the page may come or go.
    const after = middles(container), lost = all.filter(([x, y]) => !after.some(([a, b]) => Math.hypot(a - x, b - y) < 0.6));
    expect(lost.length).toBeLessThan(4);
  });

  it("answers a press with a shooting star at night and an exploding star outside", () => {
    for (const [view, child] of [["sky", 0], ["spiral", 1]] as const) {
      const { container, unmount } = render(<MilkyWay view={view} interactive speed={0} meteors={false} />);
      expect(bursts(container)).toHaveLength(0);
      fireEvent.pointerDown(root(container), { clientX: 400, clientY: 200 });
      fireEvent.pointerUp(root(container));
      fireEvent.pointerLeave(root(container));
      run(0.3);
      expect(bursts(container)).toHaveLength(1);
      const kinds = Array.from(bursts(container)[0]!.children, (kind) => Number(kind.getAttribute("opacity")));
      expect(kinds[child]).toBeGreaterThan(0.5);
      expect(kinds[1 - child]).toBe(0);
      expect(bursts(container)[0]!.innerHTML).not.toMatch(/NaN|e-/);
      expect(run(14)).toBe(false);
      expect(bursts(container)).toHaveLength(0);
      unmount();
    }
  });

  it("sends shooting stars by itself, but only at night and only when asked", () => {
    const count = (node: React.ReactElement) => {
      const { container, unmount } = render(node);
      let seen = 0, on = false;
      if (raf.mock.calls.length) run(24, () => { const now = bursts(container).length > 0; if (now && !on) seen++; on = now; });
      unmount();
      return seen;
    };
    expect(count(<MilkyWay stars={0.1} />)).toBeGreaterThan(1);
    expect(count(<MilkyWay stars={0.1} meteors={false} />)).toBe(0);
    expect(count(<MilkyWay stars={0.1} view="spiral" />)).toBe(0);
    expect(count(<MilkyWay stars={0.1} interactive speed={0} />)).toBe(0);
  });

  it("shows a new view at once with reduced motion, and keeps its place through a pause", () => {
    const { container, rerender } = render(<MilkyWay view="sky" meteors={false} />);
    rerender(<MilkyWay view="spiral" meteors={false} />);
    run(0.6);
    const halfway = layers(container).map((svg) => svg.style.transform);
    rerender(<MilkyWay view="spiral" meteors={false} playing={false} />);
    expect(layers(container).map((svg) => svg.style.transform)).toEqual(halfway);
    mockReducedMotion(true);
    const still = render(<MilkyWay view="sky" interactive />), direct = render(<MilkyWay view="edge" />);
    raf.mockClear();
    still.rerender(<MilkyWay view="edge" interactive />);
    expect(starPaths(still.container)).toEqual(starPaths(direct.container));
    fireEvent.pointerDown(root(still.container), { clientX: 400, clientY: 200 });
    expect(bursts(still.container)).toHaveLength(0);
    expect(raf).not.toHaveBeenCalled();
  });

  it("takes theme colors, arranges stars by seed and can do without stars, dust and grain", () => {
    const { container, rerender } = render(<MilkyWay colors={["primary-fixed", "rgb(120 90 255)"]} background="scrim" seed={2} />);
    expect(container.querySelector('radialGradient[id$="-core"] stop')).toHaveAttribute("stop-color", "var(--ex-color-primary-fixed)");
    // The last color given stands in for the ones left out.
    expect(container.querySelector('radialGradient[id$="-arms"] stop')).toHaveAttribute("stop-color", "rgb(120 90 255)");
    const first = starPaths(container).join("");
    rerender(<MilkyWay seed={3} />);
    expect(starPaths(container).join("")).not.toBe(first);
    rerender(<MilkyWay seed={2} />);
    expect(starPaths(container).join("")).toBe(first);
    rerender(<MilkyWay stars={0} dust={0} grain={0} />);
    expect(starPaths(container).join("")).toBe("");
    expect(Number(layer(container, "dust")!.style.opacity)).toBeLessThan(0.01);
    expect(container.querySelector('[data-slot="grain"]')).toBeNull();
  });
});

describe("Dither", () => {
  /** Pixels painted in each color above the background. */
  const painted = (container: Element) =>
    Array.from(container.querySelectorAll("svg g > g"), (color) =>
      Array.from(color.querySelectorAll("path"), (path) => [...(path.getAttribute("d") ?? "").matchAll(/h(\d+)v1/g)].reduce((sum, run) => sum + Number(run[1]), 0)).reduce((a, b) => a + b, 0),
    );
  const drawing = (container: Element) => Array.from(container.querySelectorAll("path"), (path) => path.getAttribute("d")).join("");

  it("blends with only the colors it is given, on whole pixels", () => {
    for (const pattern of ["dunes", "clouds", "planet"] as const) {
      const { container, unmount } = render(<Dither pattern={pattern} colors={["#111", "primary", "#fff"]} />);
      const colors = Array.from(container.querySelectorAll<SVGGElement>("svg g > g"), (color) => color.style.fill);
      expect(colors).toEqual(["var(--ex-color-primary)", "#fff"]);
      const [middle, bright] = painted(container);
      expect(bright).toBeGreaterThan(0);
      expect(middle).toBeGreaterThan(bright!);
      expect(drawing(container)).toMatch(/^[Mhv\d -]+$/);
      unmount();
    }
  });

  it("covers more as the light goes up, from nothing to everything", () => {
    const { container, rerender } = render(<Dither colors={["#111", "#fff"]} intensity={0} />);
    const covered = [0.4, 1, 1.6].map((intensity) => {
      rerender(<Dither colors={["#111", "#fff"]} intensity={intensity} />);
      return painted(container)[0]!;
    });
    expect([...covered].sort((a, b) => a - b)).toEqual(covered);
    expect(covered[0]).toBeLessThan(covered[2]! / 2);
    rerender(<Dither colors={["#111", "#fff"]} intensity={0} />);
    expect(painted(container)).toEqual([0]);
  });

  it("repeats a seed and redraws when a setting changes", () => {
    const { container, rerender } = render(<Dither seed={4} />);
    const first = drawing(container);
    for (const props of [{ seed: 5 }, { seed: 4, matrix: 8 as const }, { seed: 4, scale: 1.5 }, { seed: 4, pattern: "clouds" as const }]) {
      rerender(<Dither {...props} />);
      expect(drawing(container)).not.toBe(first);
    }
    rerender(<Dither seed={4} />);
    expect(drawing(container)).toBe(first);
  });

  it("grows its pixels on huge screens instead of drawing more of them", () => {
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 3840, 2160));
    const { container } = render(<Dither pixel={4} />);
    const [, , columns, rows] = container.querySelector("svg")!.getAttribute("viewBox")!.split(" ").map(Number);
    expect(columns! * rows!).toBeLessThan(46_000);
    expect(columns! / rows!).toBeCloseTo(16 / 9, 1);
  });

  it("sends a ring out from a press, then comes to rest", () => {
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 600, 300));
    const { container } = render(<Dither interactive speed={0} colors={["#111", "#fff"]} intensity={0} />);
    const root = container.querySelector<HTMLElement>('[data-slot="dither"]')!;
    expect(painted(container)).toEqual([0]);
    fireEvent.pointerDown(root, { clientX: 300, clientY: 150 });
    fireEvent.pointerUp(root);
    fireEvent.pointerLeave(root);
    let now = 1000;
    const seen: number[] = [];
    for (; now < 6000; now += 90) {
      const asked = raf.mock.calls.length;
      frame(now);
      seen.push(painted(container)[0]!);
      if (raf.mock.calls.length === asked) break;
    }
    expect(Math.max(...seen)).toBeGreaterThan(50);
    expect(seen.at(-1)).toBe(0);
    expect(now).toBeLessThan(5000);
  });
});

describe("Guilloché", () => {
  it("renders complete, independent SVG engravings on the server", () => {
    const pair = <><Guilloche /><Guilloche text="Gold 24" palette="paper" /></>;
    const html = renderToString(pair);
    expect(html).toBe(renderToString(pair));
    const root = document.createElement("div");
    root.innerHTML = html;
    expect(root.querySelector("canvas, text")).toBeNull();
    expect(root.querySelectorAll("mask")).toHaveLength(2);
    const ids = Array.from(root.querySelectorAll("[id]"), (el) => el.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const use of root.querySelectorAll("use")) {
      expect(ids).toContain(use.getAttribute("href")?.slice(1));
    }
  });

  it("turns the engraving and opens its petals without changing the lettering", () => {
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 1000, 600));
    const { container, rerender } = render(<Guilloche interactive speed={0} />);
    const root = container.firstElementChild!;
    const word = screen.getByRole("img", { name: "MINT" }).querySelector('g[id$="word"]')!;
    const rose = root.querySelector('path[id$="outer"]')!;
    const mesh = root.querySelector('pattern[id$="mesh"]')!;
    const outline = word.innerHTML, shape = rose.getAttribute("d");
    expect(raf).not.toHaveBeenCalled();
    fireEvent.pointerMove(root, { clientX: 930, clientY: 30 });
    frame(1000);
    frame(1100);
    expect(rose.getAttribute("d")).not.toBe(shape);
    expect(mesh.getAttribute("patternTransform")).not.toBe("rotate(32)");
    expect(word.innerHTML).toBe(outline);
    rerender(<Guilloche text="MINT" interactive playing={false} />);
    const frozen = rose.getAttribute("d");
    fireEvent.pointerMove(root, { clientX: 80, clientY: 590 });
    frame(1200);
    expect(rose.getAttribute("d")).toBe(frozen);
  });

  it("keeps a still, named word with reduced motion, including non-Latin text", async () => {
    mockReducedMotion(true);
    const { container, rerender } = render(<Guilloche interactive text="星" flourishes={false} />);
    expect(screen.getByRole("img", { name: "星" }).querySelector("text")).toHaveTextContent("星");
    expect(container.querySelector('[id$="flourish"]')).toBeNull();
    fireEvent.pointerDown(container.firstElementChild!);
    expect(raf).not.toHaveBeenCalled();
    rerender(<Guilloche text="  " petals={18} density={20} />);
    expect(screen.getByRole("img", { name: "MINT" }).querySelector("text")).toBeNull();
    expect(container.querySelector('[id$="flourish"]')).not.toBeNull();
    await expectNoAxeViolations(container);
  });
});

describe("server rendering", () => {
  // `**`, Math.sin and the like may end in a different digit in Node than in the browser.
  it.each([
    ["aurora", <Aurora />, /<use [^>]*?opacity="([^"]+)"/g, 49],
    ["meadow", <Meadow />, /<use [^>]*?color="[^>]*?transform="([^"]+)"/g, 82],
    ["neon-script", <NeonScript text="Hello" />, /viewBox="([^"]+)"/g, 1],
    ["echo's waves", <Echo />, /style="(transform:translate3d[^"]+)"/g, 8],
    ["echo's arches", <Echo />, /viewBox%3D%22(.+?)%22/g, 14],
  ])("rounds what %s computes with inexact math, so hydration matches", (_, shader, pattern, count) => {
    const values = [...renderToString(shader).matchAll(pattern)].map((match) => match[1]!);
    expect(values).toHaveLength(count);
    expect(values.filter((value) => /\.\d{7}/.test(value))).toEqual([]);
  });
});

describe("shader entrances", () => {
  it("brings Echo up one wave at a time and continues after the intro", () => {
    const { container } = render(<Echo />);
    const layers = Array.from(container.querySelectorAll<HTMLElement>(".origin-top"));
    const visible = () => layers.filter((layer) => Number(layer.style.opacity) > 0);
    frame(100);
    frame(200);
    expect(visible()).toHaveLength(1);
    const first = visible()[0]!;
    const start = first.style.transform;
    frame(300);
    frame(400);
    expect(first.style.transform).not.toBe(start);
    expect(visible()).toHaveLength(2);
    for (let ms = 500; ms <= 6100; ms += 100) frame(ms);
    expect(visible().length).toBeGreaterThan(5);
    const running = first.style.transform;
    frame(6200);
    expect(first.style.transform).not.toBe(running);
  });

  it("shows completed lettering and waves with reduced motion", () => {
    mockReducedMotion(true);
    const { container } = render(<><Echo /><NeonScript text="Night 24" write /></>);
    expect(raf).not.toHaveBeenCalled();
    const sign = screen.getByRole("img", { name: "Night 24" });
    expect(sign.querySelector("path")).not.toBeNull();
    expect(sign.querySelector("[visibility=hidden]")).toBeNull();
    expect(container.querySelectorAll('.origin-top[style*="opacity: 1"]').length).toBeGreaterThan(4);
  });

  it("writes a neon sign, finishes the underline and supports other scripts", () => {
    const { rerender } = render(<NeonScript text="Hello!" write />);
    frame(100);
    frame(200);
    const sign = screen.getByRole("img", { name: "Hello!" });
    expect(sign.querySelector("path[visibility=hidden]")).not.toBeNull();
    for (let ms = 300; ms <= 2300; ms += 100) frame(ms);
    expect(sign.querySelector("[visibility=hidden]")).toBeNull();
    const length = sign.querySelectorAll("path").length;
    rerender(<NeonScript text="Hello!" underline={false} />);
    expect(sign.querySelectorAll("path")).toHaveLength(length - 1);
    rerender(<NeonScript text="Café" write />);
    expect(sign.querySelector("text")).toHaveTextContent("Café");
    const clip = sign.querySelector("clipPath rect")!;
    expect(clip).toHaveAttribute("width", "0");
    frame(2400);
    expect(Number(clip.getAttribute("width"))).toBeGreaterThan(0);
  });
});

describe("shader distribution", () => {
  const shaders = [
    "paper-crane",
    "crane",
    "snapshot",
    "umbra",
    "ethereal",
    "cloudscape",
    "milky-way",
    "guilloche",
    "nebula",
    "dither",
    "ascii-brain",
    "ascii-donut",
    "ascii-figure",
    "ascii-reach",
    "reach",
    "ascii-hand",
    "ascii-koi",
    "ascii-loong",
    "ascii-mesh",
    "ascii-peaks",
    "ascii-phoenix",
    "ascii-rose",
    "ascii-yin-yang",
    "hand-model",
    "koi-model",
    "loong",
    "phoenix",
    "echo",
    "neon-script",
    "silk",
    "hedgerow",
    "sunset",
    "aurora",
    "meadow",
    "scenery",
    "mesh-gradient",
    "topo-waves",
    "dot-field",
    "warp-grid",
    "grain",
    "liquid",
    "goo",
    "halftone",
    "chromatic",
    "shader",
  ];

  it("are CLI-only items in the manifest", () => {
    for (const name of shaders) expect(manifest.find((item) => item.name === name)?.cliOnly, name).toBe(true);
  });

  it("stay out of the shadcn registry", () => {
    const file = resolve(process.cwd(), "../../apps/www/public/r/shadcn/registry.json");
    const names = (JSON.parse(readFileSync(file, "utf8")) as { items: Array<{ name: string }> }).items.map((item) => item.name);
    expect(names).toContain("button");
    for (const name of shaders) expect(names).not.toContain(name);
  });
});
