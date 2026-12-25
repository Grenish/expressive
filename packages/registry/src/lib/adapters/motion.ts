import { animate, motionValue, spring as springGenerator } from "motion";
import { animate as animateStyles } from "motion/mini";
import type { Spring } from "@/registry/lib/spring";
import { keepStyles } from "./inline-styles";
import type { MotionAdapter } from "./types";

const physics = ({ stiffness, dampingRatio }: Spring) => ({
  stiffness,
  damping: 2 * dampingRatio * Math.sqrt(stiffness),
  mass: 1,
});

/** Motion (formerly Framer Motion) engine using real spring physics. */
export const adapter: MotionAdapter = {
  name: "motion",
  /*
   * Motion's mini `animate`, not the full one. That one remembers every style
   * it has set and writes them again on later frames, so `cancel` couldn't let
   * go of the element, and it reads `transform: none` as `scale(0)`.
   */
  animate(element, keyframes, { spring, delay = 0 }) {
    if (typeof element.animate !== "function") {
      return { finished: Promise.resolve(), cancel() {} };
    }
    const restore = keepStyles(element, Object.keys(keyframes));
    const controls = animateStyles(element, keyframes, { type: springGenerator, ...physics(spring), delay: delay / 1000 });
    // Motion never settles `finished` for an animation that was stopped.
    let resolve!: () => void;
    const cancelled = new Promise<void>((r) => (resolve = r));
    return {
      finished: Promise.race([controls.finished.then(() => undefined), cancelled]),
      cancel() {
        controls.stop();
        restore();
        resolve();
      },
    };
  },
  // Fluid: a motion value animated by Motion's spring; its velocity drives deformation.
  fluid: {
    spring({ from, to, velocity = 0, spring, onUpdate, onComplete }) {
      const value = motionValue(from);
      const unsubscribe = value.on("change", (latest) => onUpdate(latest, value.getVelocity()));
      const controls = animate(value, to, {
        type: "spring",
        ...physics(spring),
        velocity,
        restDelta: Math.max(Math.abs(to - from), 1) * 0.002,
        restSpeed: Math.max(Math.abs(to - from), 1) * 0.02,
        onComplete: () => {
          onUpdate(to, 0);
          onComplete?.();
        },
      });
      return {
        stop() {
          controls.stop();
          unsubscribe();
          value.destroy();
        },
      };
    },
  },
};
