import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { type GooBody, GooNeck, anchor, bodyDistance, smoothMin, traceGoo } from "@/registry/lib/goo";
import { type GooBox, type GooPlace, GooTravel, dropShadow } from "@/registry/lib/goo-travel";
import { stepSpring } from "@/registry/lib/spring";
import { MotionAdapterContext } from "@/registry/lib/use-motion";
import { adapter as cssAdapter } from "@/registry/lib/adapters/css";
import type { MotionAdapter } from "@/registry/lib/adapters/types";
import { createTheme, themeToCss } from "@/registry/tokens/theme";
import { FabMenu, FabMenuItem } from "@/registry/components/fab-menu";
import { NavigationBar, NavigationBarItem } from "@/registry/components/navigation-bar";
import { Tab, Tabs, TabsList, type TabsVariant } from "@/registry/components/tabs";

const pill = (x: number, w = 80, k = 16): GooBody => ({ x, y: 20, w, h: 40, r: 20, k });
/** Every point the outline passes through. */
const points = (path: string) => [...path.matchAll(/(-?[\d.]+) (-?[\d.]+)(?=[QZ])/g)].map(([, x, y]) => [Number(x), Number(y)] as const);
const shapes = (path: string) => (path.match(/M/g) ?? []).length;
const right = (path: string) => Math.max(...points(path).map(([x]) => x));

describe("goo outline", () => {
  it("follows a single shape to a fraction of a pixel", () => {
    for (const body of [pill(60), { x: 40, y: 30, w: 56, h: 56, r: 28, k: 20 }, { x: 80, y: 40, w: 120, h: 56, r: 16, k: 20 }]) {
      const outline = points(traceGoo([body], [], 2.5));
      expect(outline.length).toBeGreaterThan(20);
      for (const [x, y] of outline) expect(Math.abs(bodyDistance(body, x, y))).toBeLessThan(0.2);
    }
  });

  it("joins shapes that are close and leaves far ones apart", () => {
    // 6px apart, then 60px.
    expect(shapes(traceGoo([pill(40), pill(126)], [], 2.5))).toBe(1);
    expect(shapes(traceGoo([pill(40), pill(180)], [], 2.5))).toBe(2);
    expect(shapes(traceGoo([pill(40, 80, 0.01), pill(126, 80, 0.01)], [], 2.5))).toBe(2);
  });

  it("draws nothing for nothing", () => {
    expect(traceGoo([], [], 2)).toBe("");
    expect(traceGoo([{ ...pill(10), w: 0, h: 0, k: 0 }], [], 2)).toBe("");
  });

  it("only blends values closer than k", () => {
    expect(smoothMin(3, 20, 4)).toBe(3);
    expect(smoothMin(3, 4, 4)).toBeLessThan(3);
    expect(smoothMin(3, 4, 4)).toBe(smoothMin(4, 3, 4));
  });

  it("necks leave a long shape by the end that faces the other", () => {
    expect(anchor(pill(100, 200), 500, 20)).toEqual([180, 20, 20]);
    expect(anchor(pill(100, 200), 110, 200)).toEqual([110, 20, 20]);
  });
});

describe("goo neck", () => {
  it("thins as the shapes part, snaps once, leaves a bead, and can mend", () => {
    const neck = new GooNeck();
    const [a, b] = [pill(40), pill(40)];
    const waists: number[] = [];
    let snaps = 0;
    for (let i = 0; i < 60; i++) {
      b.x += 6;
      if (neck.update(a, b, 1 / 60, 90, 2.5)) snaps++;
      else if (!neck.broken && neck.strands[0]) waists.push(neck.strands[0].waist);
    }
    expect(waists.length).toBeGreaterThan(5);
    expect(waists.at(-1)!).toBeLessThan(waists[0]!);
    expect(snaps).toBe(1);
    expect(neck.broken).toBe(true);

    // The bead drifts home and is gone.
    for (let i = 0; i < 60; i++) neck.update(a, b, 1 / 60, 90, 2.5);
    expect(neck.idle).toBe(true);

    neck.mend();
    b.x = 130;
    neck.update(a, b, 1 / 60, 90, 2.5);
    expect(neck.broken).toBe(false);
    expect(neck.strands).toHaveLength(1);
  });
});

/** An engine with real springs on the page's animation frames, so time can be faked. */
function realEngine() {
  const speeds: number[] = [];
  const engine: MotionAdapter = {
    ...cssAdapter,
    name: "test",
    fluid: {
      spring({ from, to, velocity, spring, onUpdate, onComplete }) {
        const state = { value: from, velocity: velocity ?? 0 };
        speeds.push(state.velocity);
        const tick = () => {
          stepSpring(state, to, spring, 1 / 60);
          const settled = Math.abs(state.value - to) < 0.05 && Math.abs(state.velocity) < 1;
          onUpdate(settled ? to : state.value, settled ? 0 : state.velocity);
          if (settled) onComplete?.();
          else frame = requestAnimationFrame(tick);
        };
        let frame = requestAnimationFrame(tick);
        return { stop: () => cancelAnimationFrame(frame) };
      },
    },
  };
  return { engine, speeds };
}

const drawing = () => document.querySelector<SVGSVGElement>("[data-slot=goo-motion]");
const drawn = () => drawing()?.querySelector("path")?.getAttribute("d") ?? "";
const frames = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame", "performance", "setTimeout", "clearTimeout", "Date"] });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  document.body.innerHTML = "";
});

describe("goo travel", () => {
  const box = (x: number, w = 80): GooBox => ({ x, y: 0, w, h: 40, r: 20 });
  const setup = () => {
    const { engine, speeds } = realEngine();
    const marks = [0, 1, 2, 3, 4].map(() => document.body.appendChild(document.createElement("span")));
    const place = (index: number, at = box(index * 100)): GooPlace => ({ box: at, mark: marks[index]!, bounds: { x: 0, y: 0, w: 500, h: 40 } });
    const travel = new GooTravel((svg) => document.body.append(svg));
    return { travel, marks, place, speeds, soft: { driver: engine.fluid!, scheme: "gooey" as const } };
  };

  it("stands in for the element while it moves, then hands back and leaves nothing behind", async () => {
    const { travel, marks, place, soft } = setup();
    travel.rest(place(0));
    expect(drawing()).toBeNull();

    travel.to(place(3), soft);
    expect([marks[0]!.style.visibility, marks[3]!.style.visibility]).toEqual(["hidden", "hidden"]);
    expect(shapes(drawn())).toBe(1);
    let furthest = 0;
    let most = 1;
    for (let i = 0; i < 90 && travel.running; i++) {
      await frames(16);
      if (!travel.running) break;
      expect(drawn()).not.toContain("NaN");
      furthest = Math.max(furthest, right(drawn()));
      most = Math.max(most, shapes(drawn()));
    }
    // The neck snapped on the way, and the front never went past the place by more than a hair.
    expect(most).toBeGreaterThan(1);
    expect(furthest).toBeGreaterThan(379);
    expect(furthest).toBeLessThan(384);

    expect(travel.running).toBe(false);
    expect(drawing()).toBeNull();
    expect(marks.map((mark) => mark.style.visibility).join("")).toBe("");
  });

  it("ends exactly where the real element is", async () => {
    const { travel, place, soft } = setup();
    travel.rest(place(0));
    travel.to(place(2, box(200, 120)), soft);
    let last = "";
    while (travel.running) {
      last = drawn();
      await frames(16);
    }
    const body: GooBody = { x: 260, y: 20, w: 120, h: 40, r: 20, k: 0 };
    for (const [x, y] of points(last)) expect(Math.abs(bodyDistance(body, x, y))).toBeLessThan(0.8);
  });

  it("keeps its speed when it's sent on early, and still settles", async () => {
    const { travel, place, speeds, soft } = setup();
    travel.rest(place(0));
    travel.to(place(4), soft);
    await frames(80);
    speeds.length = 0;
    travel.to(place(1), soft);
    expect(Math.max(...speeds)).toBeGreaterThan(100);
    for (const next of [3, 0, 4, 2]) {
      await frames(48);
      travel.to(place(next), soft);
    }
    expect(drawn()).not.toContain("NaN");
    await frames(1500);
    expect(travel.running).toBe(false);
    expect(drawing()).toBeNull();
  });

  it("follows a place that moves meanwhile without stalling", async () => {
    const { travel, place, speeds, soft } = setup();
    let grown = 0;
    travel.rest(place(0));
    travel.to({ ...place(2), follow: () => box(200 + grown, 80 + grown) }, soft);
    const started = speeds.length;
    let last = "";
    for (let i = 0; i < 120 && travel.running; i++) {
      grown = Math.min(30, i * 3);
      last = drawn();
      await frames(16);
    }
    expect(travel.running).toBe(false);
    expect(speeds.length).toBe(started);
    expect(right(last)).toBeCloseTo(340, 0);
  });

  it("goes straight there in a hidden part of the page", () => {
    const { travel, marks, place, soft } = setup();
    travel.rest(place(0, { x: 0, y: 0, w: 0, h: 0, r: 0 }));
    travel.to(place(1, { x: 0, y: 0, w: 0, h: 0, r: 0 }), soft);
    expect(travel.running).toBe(false);
    expect(marks[1]!.style.visibility).toBe("");
  });

  it("turns a box shadow into one that follows the outline", () => {
    expect(dropShadow("none")).toBe("");
    expect(dropShadow("rgba(0, 0, 0, 0.3) 0px 1px 2px 0px, rgba(0, 0, 0, 0.15) 0px 1px 3px 1px")).toBe(
      "drop-shadow(0px 1px 1px rgba(0, 0, 0, 0.3)) drop-shadow(0px 1px 1.5px rgba(0, 0, 0, 0.15))",
    );
    expect(dropShadow("rgba(0, 0, 0, 0) 0px 0px 0px 0px")).toBe("");
  });
});

/** jsdom has no layout: items sit in a row (or a column), 100 × 40 each. */
function layout(item: string, vertical = false) {
  const size = (element: HTMLElement, side: "width" | "height") =>
    element.matches(item) || element.closest(item) || element.style[side] ? (side === "width" ? 100 : 40) : side === "width" ? 500 : 300;
  const at = (element: HTMLElement) => {
    const own = element.closest(item);
    return own ? [...document.querySelectorAll(item)].indexOf(own) : 0;
  };
  vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockImplementation(function (this: HTMLElement) {
    return size(this, "width");
  });
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(function (this: HTMLElement) {
    return size(this, "height");
  });
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    const index = at(this);
    return new DOMRect(vertical ? 0 : index * 110, vertical ? index * 44 : 0, size(this, "width"), size(this, "height"));
  });
}

const tabs = (motion: "gooey" | "fluid", variant: TabsVariant = "pill") => (
  <Tabs defaultValue="a">
    <TabsList variant={variant} motion={motion} aria-label="Filter">
      <Tab value="a">A</Tab>
      <Tab value="b">B</Tab>
      <Tab value="c">C</Tab>
    </TabsList>
  </Tabs>
);

describe("gooey components", () => {
  beforeAll(() => {
    // Not in jsdom.
    window.DOMRect ??= function (x: number, y: number, width: number, height: number) {
      return { x, y, width, height, left: x, top: y, right: x + width, bottom: y + height };
    } as unknown as typeof DOMRect;
  });

  const run = (ui: React.ReactNode, engine = realEngine().engine) => render(<MotionAdapterContext value={engine}>{ui}</MotionAdapterContext>);

  it.each(["primary", "secondary", "pill", "segmented", "floating"] as const)("%s tabs send the indicator over as goo", async (variant) => {
    layout("[role=tab]");
    const { container } = run(tabs("gooey", variant));
    await frames(50);
    expect(drawing()).toBeNull();
    fireEvent.click(screen.getByRole("tab", { name: "C" }));
    await frames(50);
    const bar = container.querySelector<HTMLElement>("[data-slot=tabs-indicator]")!;
    expect(drawn()).toMatch(/^M/);
    expect(drawing()).toHaveAttribute("aria-hidden", "true");
    expect(bar.style.visibility).toBe("hidden");
    await frames(1500);
    expect(drawing()).toBeNull();
    expect(bar.style.visibility).toBe("");
  });

  it("other schemes and other tab styles don't use goo", async () => {
    layout("[role=tab]");
    run(tabs("fluid"));
    fireEvent.click(screen.getByRole("tab", { name: "C" }));
    await frames(32);
    expect(drawing()).toBeNull();
    cleanup();
    run(tabs("gooey", "wavy"));
    fireEvent.click(screen.getByRole("tab", { name: "C" }));
    await frames(32);
    expect(drawing()).toBeNull();
  });

  it("removes everything when it unmounts mid-flight", async () => {
    layout("[role=tab]");
    const { unmount } = run(tabs("gooey"));
    fireEvent.click(screen.getByRole("tab", { name: "C" }));
    await frames(50);
    expect(drawing()).not.toBeNull();
    unmount();
    await frames(50);
    expect(drawing()).toBeNull();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("falls back on an engine that can't report velocity", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    layout("[role=tab]");
    run(tabs("gooey"), cssAdapter);
    fireEvent.click(screen.getByRole("tab", { name: "C" }));
    await frames(32);
    expect(drawing()).toBeNull();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('The "gooey" motion scheme needs the Motion or GSAP engine'));
  });

  it("stays off under reduced motion", async () => {
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: query.includes("reduce"), media: query, addEventListener() {}, removeEventListener() {} }));
    layout("[role=tab]");
    run(tabs("gooey"));
    await frames(16);
    fireEvent.click(screen.getByRole("tab", { name: "C" }));
    await frames(32);
    expect(drawing()).toBeNull();
    vi.unstubAllGlobals();
  });

  it("navigation passes its indicator from item to item", async () => {
    layout("[data-slot=navigation-bar-item]");
    const bar = (active: number) => (
      <MotionAdapterContext value={engine}>
        {/* Navigation takes its scheme from the page, and jsdom doesn't inherit custom properties. */}
        <style>{"* { --ex-motion-scheme: gooey; }"}</style>
        <NavigationBar aria-label="Main">
          {["Home", "Search", "You"].map((label, index) => (
            <NavigationBarItem key={label} icon={<svg />} label={label} active={index === active} href={`#${label}`} />
          ))}
        </NavigationBar>
      </MotionAdapterContext>
    );
    const { engine } = realEngine();
    const { rerender } = render(bar(0));
    await frames(50);
    rerender(bar(2));
    await frames(50);
    expect(drawing()?.parentElement).toBe(screen.getByRole("navigation"));
    expect(document.querySelectorAll("[style*='visibility: hidden']")).toHaveLength(2);
    await frames(1500);
    expect(drawing()).toBeNull();
    expect(document.querySelectorAll("[style*='visibility: hidden']")).toHaveLength(0);
  });

  it("a FAB menu's items bud off it, and get their own look back", async () => {
    layout("[data-slot=fab-menu-item]", true);
    run(
      <FabMenu icon={<svg />} aria-label="Create" motion="gooey">
        <FabMenuItem>Message</FabMenuItem>
        <FabMenuItem>Event</FabMenuItem>
      </FabMenu>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Create" }));
    await frames(80);
    const items = screen.getAllByRole("menuitem");
    expect(drawing()?.closest("[data-slot=fab-menu-list]")).not.toBeNull();
    expect(drawn()).toMatch(/^M/);
    expect(items[0]!.style.backgroundColor).toBe("transparent");
    // Drawn for the eye only: the menu is there for everyone else from the start.
    expect(items.map((item) => item.textContent)).toEqual(["Message", "Event"]);
    await frames(2000);
    expect(drawing()).toBeNull();
    for (const item of items) expect(item.getAttribute("style") ?? "").toBe("");
  });
});

it("the theme carries gooey's settings as variables", () => {
  const css = themeToCss(createTheme({ motion: { scheme: "gooey", gooey: { reach: 3 } } }));
  expect(css).toContain("--ex-motion-scheme: gooey;");
  expect(css).toContain("--ex-gooey-reach: 3;");
  expect(css).toMatch(/--ex-gooey-stick: 0\.42;/);
  expect(css).toMatch(/--ex-gooey-max-stretch: /);
});
