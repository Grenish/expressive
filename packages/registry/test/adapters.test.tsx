import { act, render, screen } from "@testing-library/react";
import { adapter as cssAdapter } from "@/registry/lib/adapters/css";
import { adapter as gsapAdapter } from "@/registry/lib/adapters/gsap";
import { adapter as motionAdapter } from "@/registry/lib/adapters/motion";
import type { FluidSpringOptions } from "@/registry/lib/adapters/types";
import { MotionAdapterContext } from "@/registry/lib/use-motion";
import { getSpring, springs } from "@/registry/tokens/motion";
import { createTheme, themeToCss } from "@/registry/tokens/theme";
import { Alert } from "@/registry/components/alert";

const engines = [cssAdapter, motionAdapter, gsapAdapter];
const spring = { dampingRatio: 1, stiffness: 3800 };
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** jsdom has no Web Animations. This one ends after `length` ms, and like the real one it never touches inline styles. */
function fakeWebAnimations(length = 60) {
  const animate = vi.fn((_keyframes: unknown, _options: unknown) => {
    let end!: () => void;
    let fail!: (reason: Error) => void;
    const animation = {
      playState: "running",
      currentTime: 0,
      onfinish: null as null | (() => void),
      finished: new Promise<void>((resolve, reject) => ([end, fail] = [resolve, reject])),
      commitStyles() {},
      cancel() {
        clearTimeout(timer);
        animation.playState = "idle";
        fail(new Error("cancelled"));
      },
    };
    animation.finished.catch(() => {});
    const timer = setTimeout(() => {
      animation.playState = "finished";
      end();
      animation.onfinish?.();
    }, length);
    return animation;
  });
  Object.defineProperty(Element.prototype, "animate", { value: animate, configurable: true });
  return animate;
}

afterEach(() => {
  delete (Element.prototype as { animate?: unknown }).animate;
  document.body.innerHTML = "";
});

function box(style = "") {
  const element = document.createElement("div");
  element.style.cssText = style;
  document.body.append(element);
  return element;
}

describe.each(engines)("the $name engine", (engine) => {
  it("keeps the final keyframe until it is cancelled, then gives the element its own styles back", async () => {
    fakeWebAnimations();
    const element = box("height: 12px; color: red;");
    const run = engine.animate(element, { height: ["0px", "50px"], opacity: [0, 1] }, { spring });
    await run.finished;
    run.cancel();
    await wait(50); // engines may still have a frame to draw
    expect(element.style.height).toBe("12px");
    expect(element.style.opacity).toBe("");
    expect(element.style.color).toBe("red");
  });

  it("settles `finished` when it is cancelled midway", async () => {
    fakeWebAnimations(5000);
    const element = box();
    const run = engine.animate(element, { height: ["0px", "50px"] }, { spring: { dampingRatio: 1, stiffness: 10 } });
    await wait(40);
    run.cancel();
    await expect(Promise.race([run.finished.then(() => "settled"), wait(500).then(() => "hung")])).resolves.toBe("settled");
    await wait(50);
    expect(element.style.height).toBe("");
  });

  it("lets an alert that opened reflow with its container", async () => {
    fakeWebAnimations();
    // Mounted after hydration, so it opens with motion.
    const { rerender } = render(<MotionAdapterContext value={engine}>{null}</MotionAdapterContext>);
    rerender(
      <MotionAdapterContext value={engine}>
        <Alert title="Saved" motion="standard" />
      </MotionAdapterContext>,
    );
    await act(() => wait(900));
    const alert = screen.getByText("Saved").closest<HTMLElement>("[data-slot=alert]")!;
    expect(alert.style.height).toBe("");
    expect(alert.style.transform).toBe("");
  });
});

it("an alert without motion doesn't keep a fixed height either", async () => {
  const { rerender } = render(<div />);
  rerender(<Alert title="Saved" motion="none" />);
  await act(() => wait(20));
  const alert = screen.getByText("Saved").closest<HTMLElement>("[data-slot=alert]")!;
  expect(alert.getAttribute("style") ?? "").toBe("");
});

it("Motion gets `none` as written, so the browser reads it as no transform", async () => {
  const animate = fakeWebAnimations();
  await motionAdapter.animate(box(), { transform: ["scale(0.98)", "none"] }, { spring }).finished;
  expect(animate.mock.calls[0]![0]).toEqual({ transform: ["scale(0.98)", "none"] });
});

it("a size that overshoots zero on GSAP rests at zero, and doesn't stall above it", async () => {
  const element = box();
  const heights: number[] = [];
  // Below zero from about 200 to 530 ms. A negative height is invalid, so the browser keeps the last one it got.
  const run = gsapAdapter.animate(element, { height: ["1000px", "0px"] }, { spring: { dampingRatio: 0.3, stiffness: 100 } });
  const watch = setInterval(() => heights.push(Number.parseFloat(element.style.height)), 8);
  await wait(700);
  clearInterval(watch);
  run.cancel();
  // Passing through 0 takes a frame, two samples or so. Resting there takes the whole overshoot.
  expect(heights.filter((height) => height === 0).length).toBeGreaterThan(8);
});

it("an impulse settles about as fast on Motion as on GSAP", async () => {
  const settle = (engine: typeof motionAdapter) =>
    new Promise<number>((resolve) => {
      const start = performance.now();
      const options: FluidSpringOptions = {
        from: 0, to: 0, velocity: 1.4, spring: { dampingRatio: 0.3, stiffness: 420 },
        onUpdate() {},
        onComplete: () => resolve(performance.now() - start),
      };
      engine.fluid!.spring(options);
    });
  const [motion, gsap] = await Promise.all([settle(motionAdapter), settle(gsapAdapter)]);
  expect(Math.abs(motion - gsap)).toBeLessThan(400);
});

describe("springs changed by a theme", () => {
  const apply = (css: string) => {
    const style = document.createElement("style");
    style.textContent = css;
    document.head.append(style);
    return () => style.remove();
  };

  it("reach script-driven motion", () => {
    const remove = apply(themeToCss(createTheme({ motion: { springs: { expressive: { spatial: { fast: { stiffness: 100 } } } } } })));
    const element = document.documentElement; // jsdom doesn't inherit variables from :root
    expect(getSpring("expressive", "spatial", "fast", element)).toEqual({ dampingRatio: 0.6, stiffness: 100 });
    expect(getSpring("expressive", "spatial", "slow", element)).toEqual(springs.expressive.spatial.slow);
    remove();
    expect(getSpring("expressive", "spatial", "fast", element)).toEqual(springs.expressive.spatial.fast);
  });

  it("add nothing to a theme that leaves them alone, so edits to tokens/motion.ts still count", () => {
    expect(themeToCss(createTheme())).not.toMatch(/-(damping|stiffness):/);
  });
});
