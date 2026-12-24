import gsap from "gsap";
import { springDuration, springEasing, springSettled, stepSpring } from "@/registry/lib/spring";
import type { MotionAdapter } from "./types";

/** Sizes can't be negative. CSS ignores such a value, so a spring overshooting 0 would stall at the last size above it. */
const SIZE = /^(min|max|width|height|inlineSize|blockSize|padding|border|gap|rowGap|columnGap|flexBasis)/;
const atLeastZero = (value: string | number) => (Number.parseFloat(String(value)) < 0 ? 0 : value);

/** GSAP engine. GSAP has no spring ease, so we pass the solved spring curve. */
export const adapter: MotionAdapter = {
  name: "gsap",
  animate(element, keyframes, { spring, delay = 0 }) {
    const from: gsap.TweenVars = {};
    const to: gsap.TweenVars = {};
    for (const [property, values] of Object.entries(keyframes)) {
      from[property] = values[0];
      to[property] = values[values.length - 1];
    }
    const sizes = Object.keys(keyframes).filter((property) => SIZE.test(property));
    let resolve!: () => void;
    const finished = new Promise<void>((r) => (resolve = r));
    const tween = gsap.fromTo(element, from, {
      ...to,
      ...(sizes.length > 0 && { modifiers: Object.fromEntries(sizes.map((property) => [property, atLeastZero])) }),
      duration: springDuration(spring) / 1000,
      ease: springEasing(spring),
      delay: delay / 1000,
      onComplete: resolve,
      onInterrupt: resolve,
    });
    return {
      finished,
      cancel() {
        tween.revert();
        resolve(); // `onInterrupt` doesn't fire once the tween is done
      },
    };
  },
  // Fluid: a spring simulated on GSAP's ticker, so velocity is exact every frame.
  fluid: {
    spring({ from, to, velocity = 0, spring, onUpdate, onComplete }) {
      const state = { value: from, velocity };
      // An impulse (from = to, only a velocity) has no travel, so it settles on a scale of 1, like Motion's.
      const travel = Math.max(Math.abs(to - from), 1);
      const tick = (_time: number, deltaMs: number) => {
        stepSpring(state, to, spring, Math.min(deltaMs, 64) / 1000);
        if (springSettled(state, to, travel)) {
          gsap.ticker.remove(tick);
          onUpdate(to, 0);
          onComplete?.();
        } else {
          onUpdate(state.value, state.velocity);
        }
      };
      gsap.ticker.add(tick);
      return { stop: () => gsap.ticker.remove(tick) };
    },
  },
};
