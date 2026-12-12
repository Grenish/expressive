import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act, fireEvent, render, screen } from "@testing-library/react";
import axe from "axe-core";
import { manifest } from "../registry";
import { AsciiPeaks } from "@/registry/components/shaders/ascii-peaks";
import { Aurora } from "@/registry/components/shaders/aurora";
import { Meadow } from "@/registry/components/shaders/meadow";
import { Echo } from "@/registry/components/shaders/echo";
import { NeonScript } from "@/registry/components/shaders/neon-script";
import { Silk } from "@/registry/components/shaders/silk";
import { Sunset } from "@/registry/components/shaders/sunset";
import { Chromatic } from "@/registry/components/shaders/chromatic";
import { DotField } from "@/registry/components/shaders/dot-field";
import { Goo, GooBlobs } from "@/registry/components/shaders/goo";
import { Grain } from "@/registry/components/shaders/grain";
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
  for (const Scene of [Sunset, Aurora, Meadow, Silk, Echo, AsciiPeaks]) {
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
    "ascii-peaks",
    "echo",
    "neon-script",
    "silk",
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
