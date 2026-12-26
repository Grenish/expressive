import { act, render } from "@testing-library/react";
import { Morphing, type MorphingProps } from "@/registry/components/morphing";

/** jsdom has no canvas, so these stand in for it. They write down what they're asked to paint. */
const { melts, icon, browser } = vi.hoisted(() => ({
  melts: [] as { from: string; to: string; frames: number[]; released: boolean }[], icon: { frames: [] as number[] }, browser: { old: false },
}));
vi.mock("@/registry/lib/morph-canvas", () => ({
  meltWords: (_root: unknown, _canvas: unknown, _text: unknown, from: string, to: string) => {
    if (browser.old) throw new TypeError("Intl.Segmenter is not a constructor");
    const melt = { from, to, frames: [] as number[], released: false };
    melts.push(melt);
    return { draw: (t: number) => void melt.frames.push(t), release: () => { melt.released = true; } };
  },
  meltIcon: async () => (t: number) => void icon.frames.push(t),
}));

const names = () => melts.map(({ from, to }) => `${from} > ${to}`);
const state = () => document.querySelector("[data-slot=morphing]")!.getAttribute("data-state");
/** In steps, because React only renders in between them. */
async function wait(ms: number) {
  for (let left = ms; left >= 0; left -= 20) await act(() => vi.advanceTimersByTimeAsync(Math.min(20, left)));
}

/** Renders a Morphing that takes a second to melt, and returns how to change it. */
function play(props: MorphingProps) {
  const element = (more: Partial<MorphingProps>) => <Morphing {...({ duration: 1000, hold: 500, ...props, ...more } as MorphingProps)} />;
  const { rerender, unmount } = render(element({}));
  return { set: (more: Partial<MorphingProps>) => rerender(element(more)), unmount };
}

describe("Morphing playback", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    melts.length = icon.frames.length = 0;
  });
  afterEach(() => { vi.useRealTimers(); });

  it("melts the old word into the new one, and then lets go of it", async () => {
    const { set } = play({ word: "Save" });
    await wait(2000);
    expect(melts).toEqual([]);
    set({ word: "Saved" });
    // From the very first moment, or the new word would flash.
    expect(state()).toBe("morphing");
    expect(melts[0]!.frames).toEqual([0]);
    await wait(500);
    expect(melts[0]!.frames.at(-1)).toBeCloseTo(0.5, 1);
    await wait(600);
    expect(names()).toEqual(["Save > Saved"]);
    expect(melts[0]!.frames).toEqual([...melts[0]!.frames].sort((a, b) => a - b));
    expect(melts[0]!.released).toBe(true);
    expect(state()).toBe("word");
  });

  it("goes back the way it came when the old word returns", async () => {
    const { set } = play({ word: "Save" });
    set({ word: "Saved" });
    await wait(400);
    set({ word: "Save" });
    const [{ frames }] = melts as [(typeof melts)[0]];
    const furthest = frames.at(-1)!;
    await wait(300);
    expect(state()).toBe("morphing");
    await wait(200);
    expect(names()).toEqual(["Save > Saved"]);
    expect(Math.max(...frames)).toBe(furthest);
    expect(state()).toBe("word");
    expect(melts[0]!.released).toBe(true);
  });

  it("hurries on when a third word comes in halfway", async () => {
    const { set } = play({ word: "Design" });
    set({ word: "Build" });
    await wait(400);
    set({ word: "Ship" });
    // What's left of the first melt takes a quarter of the time.
    await wait(200);
    expect(names()).toEqual(["Design > Build", "Build > Ship"]);
    expect(melts[0]!.released).toBe(true);
    await wait(1100);
    expect(state()).toBe("word");
    expect(melts).toHaveLength(2);
  });

  it("stays where it is while it's paused", async () => {
    const { set } = play({ word: "Save" });
    set({ word: "Saved" });
    await wait(400);
    set({ word: "Saved", paused: true });
    const at = melts[0]!.frames.at(-1)!;
    await wait(3000);
    expect(state()).toBe("morphing");
    expect(melts[0]!.frames.at(-1)).toBe(at);
    set({ word: "Saved" });
    await wait(700);
    expect(state()).toBe("word");
    // A word that changes meanwhile is just there.
    set({ word: "Save", paused: true });
    expect(state()).toBe("word");
    expect(melts).toHaveLength(1);
  });

  it("takes a list from the icon to the last word and back", async () => {
    const seen: number[] = [];
    play({ shape: "heart", word: ["Like", "Love"], onProgressChange: (progress) => seen.push(progress) });
    await wait(0);
    expect(state()).toBe("icon");
    await wait(500 + 1100 + 500 + 1100);
    expect(names()).toEqual(["Like > Love"]);
    expect(state()).toBe("word");
    expect(Math.max(...seen)).toBe(2);
    await wait(500 + 1100);
    // The icon comes back out of the last word, not out of the first.
    expect(names()).toEqual(["Like > Love"]);
    expect(state()).toBe("icon");
    expect(icon.frames.at(-1)).toBeLessThan(0.05);
  });

  it("seeks to a frame between two words, and keeps the melt while it's between the same ones", () => {
    const { set } = play({ word: ["Design", "Build", "Ship"], progress: 0 });
    for (const progress of [0.2, 0.7, 0.4]) set({ progress });
    expect(names()).toEqual(["Design > Build"]);
    expect([...new Set(melts[0]!.frames)]).toEqual([0.2, 0.7, 0.4]);
    set({ progress: 1 });
    expect(state()).toBe("word");
    expect(melts[0]!.released).toBe(true);
    set({ progress: 1.5 });
    expect(names()).toEqual(["Design > Build", "Build > Ship"]);
    expect(melts[1]!.frames).toEqual([0.5]);
  });

  it("goes on the way it was going after a seek between the icon and the word", async () => {
    let at = 0;
    const { set } = play({ shape: "heart", word: "Love", progress: 0, onProgressChange: (progress) => { at = progress; } });
    await wait(0);
    const letGo = async (...progress: number[]) => {
      for (const seek of progress) set({ progress: seek });
      set({ progress: undefined });
      await wait(300);
    };
    await letGo(0, 0.4);
    expect(at).toBeGreaterThan(0.6);
    await letGo(1, 0.6);
    expect(at).toBeLessThan(0.4);
  });

  it("goes on to the next word after a seek in a list", async () => {
    let at = 0;
    const { set } = play({ word: ["Design", "Build", "Ship"], onProgressChange: (progress) => { at = progress; } });
    // Off to the last word by itself, and then back between the first two.
    await wait(500 + 1100 + 500 + 1100);
    expect(at).toBe(2);
    set({ progress: 0.5 });
    set({ progress: undefined });
    await wait(700);
    expect(at).toBe(1);
    await wait(300 + 1100);
    expect(at).toBe(2);
  });

  it("swaps words at once in a browser that can't melt them", () => {
    browser.old = true;
    try {
      const { set } = play({ word: "Save" });
      set({ word: "Saved" });
      expect(state()).toBe("word");
      expect(document.querySelector("[data-slot=morphing]")).toHaveTextContent("Saved");
    } finally {
      browser.old = false;
    }
  });

  it("swaps words at once without motion, and stops when it's taken off the page", async () => {
    const { set, unmount } = play({ word: "Save", motion: "none" });
    set({ word: "Saved" });
    expect(state()).toBe("word");
    expect(melts).toEqual([]);
    set({ word: "Save", motion: "expressive" });
    expect(names()).toEqual(["Saved > Save"]);
    await wait(100);
    const { length } = melts[0]!.frames;
    unmount();
    await wait(1000);
    expect(melts[0]!.frames).toHaveLength(length);
  });
});
