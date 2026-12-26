import { StrictMode } from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import axe from "axe-core";
import { renderToString } from "react-dom/server";
import { PaperCrane, type PaperCraneProps } from "@/registry/components/shaders/paper-crane";
import { type CraneState, cranePaper, createCrane } from "@/registry/lib/crane";
import { takePicture } from "@/registry/lib/snapshot";

// jsdom can't draw anything, so a picture is only an address here.
vi.mock("@/registry/lib/snapshot", () => ({
  layoutSize: () => ({ width: 320, height: 200 }),
  takePicture: vi.fn(),
  warmUp: vi.fn(),
}));

function mockReducedMotion(reduce: boolean) {
  window.matchMedia = ((query: string) => ({
    matches: reduce && query.includes("reduce"),
    media: query,
    addEventListener() {},
    removeEventListener() {},
  })) as unknown as typeof window.matchMedia;
}

/** The gray that every color comes out as. */
function paint(gray: number) {
  const pixel = { fillRect() {}, getImageData: () => ({ data: [gray, gray, gray, 255] }) } as unknown as CanvasRenderingContext2D;
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(pixel as never);
}

let now = 0;
const frames = new Map<number, FrameRequestCallback>(), dropped = vi.fn();

beforeEach(() => {
  mockReducedMotion(false);
  let id = 0, pictures = 0;
  frames.clear();
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    frames.set(++id, callback);
    return id;
  });
  vi.stubGlobal("cancelAnimationFrame", (frame: number) => frames.delete(frame));
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  vi.mocked(takePicture).mockReset().mockImplementation(async () => `blob:${++pictures}`);
  dropped.mockReset();
  URL.revokeObjectURL = dropped;
  paint(120);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  // @ts-expect-error: jsdom has no matchMedia of its own
  delete window.matchMedia;
  // @ts-expect-error: nor these
  delete URL.revokeObjectURL;
});

/** Plays the animation, and stops early when nothing asks for another frame. */
function play(seconds: number) {
  act(() => {
    for (const end = now + seconds * 1000; now < end && frames.size; ) {
      now += 1000 / 30;
      const due = [...frames.values()];
      frames.clear();
      for (const callback of due) callback(now);
    }
  });
}
const wait = (ms = 0) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));

function setup(props: PaperCraneProps = {}) {
  const settled = vi.fn(), card = (more: PaperCraneProps = {}) => (
    <PaperCrane onSettle={settled} {...props} {...more}>
      {more.children ?? (
        <article>
          <h2>Dinner Friday?</h2>
          <button type="button">Send</button>
        </article>
      )}
    </PaperCrane>
  );
  const { container, rerender, unmount } = render(card()), root = container.firstElementChild as HTMLElement;
  const [content, host] = root.children as unknown as [HTMLElement, HTMLElement], paper = host.shadowRoot!;
  /** Where every triangle is. */
  const places = () => Array.from(paper.querySelectorAll("g[transform^=matrix]"), (facet) => facet.getAttribute("transform")).join();
  const pictures = () => Array.from(paper.querySelectorAll("image"), (image) => image.getAttribute("href"));
  /** Lets the press show on screen, and then the picture be taken and load. */
  const print = async () => {
    play(1 / 30);
    await wait();
    for (const image of paper.querySelectorAll("image")) fireEvent.load(image);
    await wait();
  };
  const become = async (state: CraneState, more: PaperCraneProps = {}) => {
    rerender(card({ state, ...more }));
    await print();
  };
  return { container, root, content, host, paper, settled, places, pictures, print, become, unmount, rerender: (more: PaperCraneProps) => rerender(card(more)) };
}

describe("the sheet", () => {
  const { sheet, triangles, steps, corners } = cranePaper();
  const sides = [...new Set(Array.from(triangles, (corner, k) => [corner, triangles[k - (k % 3) + ((k + 1) % 3)]!].sort((a, b) => a - b).join()))].map((side) => side.split(",").map(Number) as [number, number]);

  it("is one square, cut into triangles that leave no gap", () => {
    let area = 0;
    for (let k = 0; k < triangles.length; k += 3) {
      const [a, b, c] = [triangles[k]! * 2, triangles[k + 1]! * 2, triangles[k + 2]! * 2] as [number, number, number];
      const piece = ((sheet[b]! - sheet[a]!) * (sheet[c + 1]! - sheet[a + 1]!) - (sheet[b + 1]! - sheet[a + 1]!) * (sheet[c]! - sheet[a]!)) / 2;
      expect(piece).toBeGreaterThan(0);
      area += piece;
    }
    expect(area).toBeCloseTo(1, 6);
    expect(sheet).toHaveLength(corners * 2);
  });

  it("folds like paper, without stretching", () => {
    const stretched = steps.flatMap((step) => sides.map(([a, b]) => {
      const flat = Math.hypot(sheet[a * 2]! - sheet[b * 2]!, sheet[a * 2 + 1]! - sheet[b * 2 + 1]!);
      return Math.abs(Math.hypot(step[a * 3]! - step[b * 3]!, step[a * 3 + 1]! - step[b * 3 + 1]!, step[a * 3 + 2]! - step[b * 3 + 2]!) - flat);
    })).sort((a, b) => a - b);
    expect(stretched[stretched.length >> 1]).toBeLessThan(0.003);
    expect(stretched.at(-1)).toBeLessThan(0.05);
  });
});

describe("the flight", () => {
  /** Lets it go on until it is there, and says how long that took. */
  function reach(bird: ReturnType<typeof createCrane>, state: CraneState, watch = () => {}) {
    bird.go(state);
    let time = 0;
    while (bird.settled !== state) {
      if (time > 30) throw new Error(`never ${state}`);
      bird.step(1 / 60);
      watch();
      time += 1 / 60;
    }
    return time;
  }

  it("folds, flies, lands and lies flat again", () => {
    const bird = createCrane(), { steps } = cranePaper(), flat = Array.from(steps[0]!), folded = Array.from(steps.at(-1)!);
    const off = (from: number[]) => Math.max(...from.map((value, i) => Math.abs(value - bird.view.pose[i]!)));
    expect(bird.settled).toBe("card");
    expect(reach(bird, "crane")).toBeLessThan(2);
    expect(off(folded)).toBeLessThan(0.01);
    expect(bird.step(1 / 60)).toBe(false);
    reach(bird, "flying");
    const from = [...bird.view.at];
    for (let k = 0; k < 90; k++) expect(bird.step(1 / 60)).toBe(true);
    expect(Math.hypot(...bird.view.at.map((value, i) => value - from[i]!))).toBeGreaterThan(0.2);
    reach(bird, "card");
    expect(off(flat)).toBeLessThan(0.002);
    expect(bird.view).toMatchObject({ at: [0, expect.closeTo(0, 6), expect.closeTo(0, 6)], turn: [1, 0, 0, 0], round: 1, shadow: 0, opacity: 1 });
  });

  it("comes home from anywhere in a few seconds, without a jump", () => {
    for (let k = 0; k < 24; k++) {
      const bird = createCrane();
      bird.go("flying");
      for (let time = 0; time < 1.7 + k * 0.53; time += 1 / 60) {
        // Every third one is chasing the pointer.
        bird.options.lead = k % 3 || time < 3 ? null : { x: Math.sin(k) * 1.6, y: Math.cos(k) * 0.8 };
        bird.step(1 / 60);
      }
      let last = [...bird.view.at], fastest = 0;
      const time = reach(bird, "crane", () => {
        fastest = Math.max(fastest, Math.hypot(...bird.view.at.map((value, i) => value - last[i]!)) * 60);
        last = [...bird.view.at];
      });
      expect(time).toBeLessThan(3.2);
      expect(fastest).toBeLessThan(4);
    }
  });

  it("stays in front of you and near the card, however long it flies", () => {
    const bird = createCrane();
    bird.go("flying");
    for (let k = 0; k < 60 * 90; k++) {
      bird.step(1 / 60);
      const [x, y, z] = bird.view.at;
      expect(Math.abs(x)).toBeLessThan(1.6);
      expect(Math.abs(y)).toBeLessThan(1.2);
      expect(z).toBeLessThan(1.5);
    }
  });

  it("leaves for good, and finds its way back", () => {
    const bird = createCrane();
    reach(bird, "away");
    expect(bird.view.opacity).toBeLessThan(0.002);
    expect(bird.step(1 / 60)).toBe(false);
    expect(reach(bird, "card")).toBeLessThan(8);
    expect(bird.view.opacity).toBe(1);
  });
});

describe("PaperCrane", () => {
  it("is only the card on the server, and out of sight if it should be folded already", () => {
    const html = (state?: CraneState) => renderToString(<PaperCrane state={state}><p>Hello</p></PaperCrane>);
    expect(html()).toBe(html());
    expect(html()).toContain("<p>Hello</p>");
    expect(html()).not.toMatch(/<svg|opacity:0/);
    expect(html("away")).toMatch(/opacity:0[^>]*><p>Hello/);
  });

  it("leaves the card alone until it folds", async () => {
    const { container, host, paper, settled } = setup();
    expect(host).not.toBeVisible();
    expect(host).toHaveAttribute("aria-hidden", "true");
    expect(paper.querySelector("image, g[clip-path] use + path")).toBeNull();
    expect(takePicture).not.toHaveBeenCalled();
    expect(frames.size).toBe(0);
    expect(settled).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Send" })).toBeEnabled();
    vi.useRealTimers();
    expect((await axe.run(container, { rules: { "color-contrast": { enabled: false } } })).violations).toEqual([]);
  });

  it("folds a picture of the card, and brings the card back", async () => {
    const { content, host, paper, settled, pictures, become } = setup();
    screen.getByRole("button").focus();
    await become("crane");
    expect(takePicture).toHaveBeenCalledTimes(1);
    expect(pictures()).toEqual(["blob:1"]);
    expect(host).toBeVisible();
    expect(content.inert).toBe(true);
    play(0.6);
    expect(settled).not.toHaveBeenCalled();
    expect(content).toHaveStyle({ opacity: "0" });
    // Every triangle shows the one picture, cut out by a clip path of its own.
    const facets = Array.from(paper.querySelectorAll("g[clip-path][transform^=matrix]")), clips = facets.map((facet) => facet.getAttribute("clip-path"));
    expect(facets.length).toBeGreaterThan(100);
    expect(new Set(clips).size).toBe(clips.length);
    for (const clip of clips) expect(paper.getElementById(clip!.slice(5, -1))?.tagName).toBe("clipPath");
    play(3);
    expect(settled.mock.calls).toEqual([["crane"]]);
    expect(frames.size).toBe(0);

    act(() => (document.activeElement as HTMLElement | null)?.blur());
    await become("card");
    play(3);
    expect(settled.mock.calls).toEqual([["crane"], ["card"]]);
    expect(content.inert).toBe(false);
    expect(content.style.opacity).toBe("");
    expect(content.style.transform).toBe("");
    expect(screen.getByRole("button")).toHaveFocus();
    await wait(200);
    expect(host).not.toBeVisible();
    expect(paper.querySelector("g[transform^=matrix]")).toBeNull();
    expect(dropped.mock.calls).toEqual([["blob:1"]]);
    expect(frames.size).toBe(0);
  });

  it("shows that it was pressed before it takes the picture", async () => {
    const { rerender, print } = setup();
    rerender({ state: "crane" });
    await wait(50);
    expect(takePicture).not.toHaveBeenCalled();
    await print();
    expect(takePicture).toHaveBeenCalledTimes(1);
  });

  it("can change its mind before the picture is ready", async () => {
    const { content, host, settled, pictures, print, rerender } = setup();
    // Right away, so there is nothing to take a picture for.
    rerender({ state: "flying" });
    rerender({ state: "card" });
    await print();
    play(1);
    expect(takePicture).not.toHaveBeenCalled();
    expect(settled.mock.calls).toEqual([["card"]]);
    // And while it is being taken.
    let ready!: (address: string) => void;
    vi.mocked(takePicture).mockImplementation(() => new Promise((done) => (ready = done)));
    rerender({ state: "flying" });
    await print();
    expect(takePicture).toHaveBeenCalledTimes(1);
    rerender({ state: "card" });
    ready("blob:1");
    await print();
    play(1);
    expect(settled.mock.calls).toEqual([["card"], ["card"]]);
    expect(pictures()).toEqual([]);
    expect(dropped).toHaveBeenCalledWith("blob:1");
    expect(host).not.toBeVisible();
    expect(content.inert).toBeFalsy();
    expect(content.style.transform).toBe("");
    expect(frames.size).toBe(0);
  });

  it("can change its mind in the middle of a fold", async () => {
    const { content, settled, become } = setup();
    await become("flying");
    play(0.8);
    await become("card");
    play(0.3);
    await become("crane");
    play(0.4);
    await become("card");
    play(3);
    expect(settled.mock.calls).toEqual([["card"]]);
    expect(takePicture).toHaveBeenCalledTimes(1);
    expect(content.inert).toBe(false);
  });

  it("flies until it is called back, and rests once it is gone", async () => {
    const { root, host, settled, become } = setup();
    await become("flying");
    expect(root).toHaveClass("pointer-events-none");
    play(4);
    expect(settled.mock.calls).toEqual([["flying"]]);
    expect(frames.size).toBe(1);
    await become("away");
    play(8);
    expect(settled.mock.calls).toEqual([["flying"], ["away"]]);
    expect(Number(host.style.opacity)).toBe(0);
    expect(frames.size).toBe(0);
    await become("crane");
    play(8);
    expect(settled).toHaveBeenLastCalledWith("crane");
    expect(Number(host.style.opacity)).toBe(1);
    expect(root).not.toHaveClass("pointer-events-none");
    // It ruffles its wings now and then.
    expect(frames.size).toBe(0);
    await wait(9000);
    expect(frames.size).toBe(1);
    play(2);
    expect(frames.size).toBe(0);
  });

  it("prints new words while it is folded", async () => {
    const { pictures, become, print } = setup();
    await become("crane");
    play(3);
    await become("crane", { children: <article>Lunch instead?</article> });
    expect(takePicture).toHaveBeenCalledTimes(1);
    await wait(100);
    // The old print stays until the new one can be seen.
    expect(pictures()).toEqual(["blob:1", "blob:2"]);
    await print();
    expect(pictures()).toEqual(["blob:2"]);
    expect(dropped.mock.calls).toEqual([["blob:1"]]);
  });

  it("lights dark paper and shades white paper, so they show on a page of the same color", async () => {
    /** How much light (above 0) or shade is on the triangles you can see. */
    const tones = async (gray: number) => {
      paint(gray);
      const { paper, become, unmount } = setup();
      await become("crane");
      play(3);
      const shown = Array.from(paper.querySelectorAll<SVGGElement>("g[transform^=matrix]")).filter((facet) => facet.style.display !== "none" && facet.parentElement!.style.display !== "none");
      const all = shown.map((facet) => {
        const shade = facet.querySelector<SVGPathElement>("[fill-opacity]")!, under = Math.max(...Array.from(facet.children, (part) => 1 - Number((part as SVGElement).style.opacity || 1)));
        return (shade.getAttribute("fill") === "var(--paper-light)" ? 1 : -1) * (under || Number(shade.getAttribute("fill-opacity")));
      });
      unmount();
      expect(all.length).toBeGreaterThan(40);
      return all.sort((a, b) => a - b);
    };
    const black = await tones(12), colored = await tones(120), white = await tones(250), middle = (all: number[]) => all[all.length >> 1]!;
    // The side that faces the light keeps the color of the card, and the other one gets dark.
    expect(colored.at(-1)).toBeCloseTo(0.04);
    expect(middle(colored)).toBeLessThan(-0.3);
    // On black paper that side would be gone, and on white paper the bright one.
    expect(black[0]).toBeGreaterThan(-0.15);
    expect(middle(black)).toBeGreaterThan(0.1);
    expect(white.at(-1)).toBeLessThan(-0.1);
  });

  it("folds a blank sheet when no picture can be taken", async () => {
    vi.mocked(takePicture).mockRejectedValue(new Error("tainted"));
    const { settled, become, pictures } = setup();
    await become("crane");
    play(3);
    expect(settled.mock.calls).toEqual([["crane"]]);
    expect(pictures()).toEqual([]);
  });

  it("shows where things are without moving when motion is reduced", async () => {
    mockReducedMotion(true);
    const { content, host, settled, places, become } = setup();
    expect(settled).not.toHaveBeenCalled();
    await become("flying");
    expect(settled.mock.calls).toEqual([["flying"]]);
    expect(host).toBeVisible();
    // It sits in the place of the card.
    const before = places();
    await wait(9000);
    expect(places()).toBe(before);
    await become("away");
    expect(Number(host.style.opacity)).toBe(0);
    await become("card");
    expect(settled.mock.calls).toEqual([["flying"], ["away"], ["card"]]);
    expect(content.inert).toBe(false);
    expect(frames.size).toBe(0);
  });

  it.each(["none", undefined] as const)("can start out folded (motion %s)", async (motion) => {
    const { content, settled, print } = setup({ state: "crane", motion });
    expect(content).toHaveStyle({ opacity: "0" });
    await print();
    play(1);
    expect(settled.mock.calls).toEqual([["crane"]]);
    expect(frames.size).toBe(0);
  });

  it("survives strict mode", async () => {
    const settled = vi.fn(), { container } = render(<StrictMode><PaperCrane state="crane" onSettle={settled}><p>Hello</p></PaperCrane></StrictMode>);
    await wait();
    const paper = container.querySelector("[aria-hidden]")!.shadowRoot!;
    // One for the shadow and one for the paper.
    expect(paper.querySelectorAll("svg")).toHaveLength(2);
    for (const image of paper.querySelectorAll("image")) fireEvent.load(image);
    await wait();
    play(1);
    expect(settled.mock.calls).toEqual([["crane"]]);
  });

  it("holds still while it is paused", async () => {
    const { places, become, settled } = setup();
    await become("flying");
    play(2);
    await become("flying", { playing: false });
    play(0.1);
    expect(frames.size).toBe(0);
    const before = places();
    await become("flying");
    play(0.5);
    expect(places()).not.toBe(before);
    expect(settled).not.toHaveBeenCalledWith("crane");
  });

  it("turns around when you drag it, and only then", async () => {
    const pressed = vi.fn(), { root, places, become } = setup({ onClick: pressed, interactive: true });
    root.setPointerCapture = vi.fn();
    await become("crane");
    play(3);
    const before = places();
    fireEvent.pointerDown(root, { clientX: 100, pointerId: 1 });
    fireEvent.pointerMove(window, { clientX: 102, pointerId: 1 });
    expect(root.setPointerCapture).not.toHaveBeenCalled();
    fireEvent.pointerMove(window, { clientX: 220, pointerId: 1 });
    play(1);
    expect(places()).not.toBe(before);
    fireEvent.pointerUp(window, { pointerId: 1 });
    // Letting go is not a click, but the next press is.
    fireEvent.click(root);
    expect(pressed).not.toHaveBeenCalled();
    fireEvent.pointerDown(root, { clientX: 100, pointerId: 1 });
    fireEvent.pointerUp(window, { pointerId: 1 });
    fireEvent.click(root);
    expect(pressed).toHaveBeenCalledTimes(1);
  });

  it("cleans up after itself", async () => {
    const { become, unmount } = setup();
    await become("crane");
    play(3);
    unmount();
    expect(dropped.mock.calls).toEqual([["blob:1"]]);
    expect(frames.size).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("takes no picture of a card that is gone", async () => {
    const { rerender, print, unmount } = setup();
    rerender({ state: "crane" });
    unmount();
    await print();
    expect(takePicture).not.toHaveBeenCalled();
    expect(frames.size).toBe(0);
  });
});
