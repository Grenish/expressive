"use client";

import * as React from "react";
import { Grain } from "@/registry/components/shaders/grain";
import { type SceneryProps, useScenery } from "@/registry/lib/scenery";
import { useReducedMotion } from "@/registry/lib/use-reduced-motion";
import { isStill, round, svgDataUri } from "@/registry/lib/shader";

const palettes = {
  iris: ["#110e16", "#221a45", "#4c3a99", "#a5c7f8", "#829c45", "#e1f8fa", "#f9d995"],
  solar: ["#130a12", "#381549", "#a83363", "#ff7659", "#ffb242", "#fff2d3", "#fff9ef"],
  ice: ["#060e1c", "#102552", "#166798", "#36dbdf", "#3d76e4", "#c5fbff", "#ffffff"],
};

export interface EchoProps extends Omit<SceneryProps, "seed"> {
  palette?: keyof typeof palettes;
  /** Distance from the top of the surface to the vanishing point, 0–1. */
  horizon?: number;
  /** How much the arches bend at the edges. */
  curvature?: number;
  grain?: number;
  /** Fill the scene one wave at a time on mount. */
  intro?: boolean;
}

// Bend the two halves of an ellipse around a parabola. Each smaller contour
// follows the same curve, so the colors converge at the tips of the arch.
function lens(w: number, h: number, bend: number) {
  const points = Array.from({ length: 80 }, (_, i) => {
    const angle = (i * Math.PI) / 40;
    const x = Math.sin(angle);
    return `${(x * w).toFixed(1)} ${(bend * x * x - h * Math.cos(angle)).toFixed(1)}`;
  });
  return `M${points.join("L")}Z`;
}

function arch(scale: number, colors: string[], curvature: number) {
  const w = 598 * scale;
  const h = round(75 * scale ** 0.72);
  const bend = round(160 * scale ** 1.35 * Math.max(0, curvature));
  const blur = 3.3 + 3.2 * scale;
  const pad = blur * 3;
  const stops = [1, 0.92, 0.805, 0.645, 0.477, 0.334];
  const paths = stops.map((radius, index) => {
    const loss = (1 - scale) * (1 - radius) * 0.74;
    const ratio = Math.sqrt(Math.max(0, radius ** 2 - loss));
    if (ratio === 0) return "";
    return `<path fill="${colors[index + 1]}" d="${lens(w * ratio, h * ratio * (index === 4 ? 0.81 : 0.94), bend * ratio ** 2)}"/>`;
  }).join("");
  const width = (w + pad) * 2;
  const height = h * 2 + bend + pad * 2;
  const [x, y, across, down] = [-width / 2, -h - pad, width, height].map((value) => round(value));
  const image = svgDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${across} ${down}" preserveAspectRatio="none">
    <filter id="b" filterUnits="userSpaceOnUse" x="${x}" y="${y}" width="${across}" height="${down}" color-interpolation-filters="sRGB">
      <feGaussianBlur stdDeviation="${blur}"/>
    </filter><g filter="url(#b)">${paths}</g></svg>`);
  return { image, width, height, offset: h + pad };
}

// One unit of travel carries a wave to its neighbor. Sample the same curve
// on either side of the handoff so its position and velocity stay continuous.
const intervals = 8;
const depthAt = (step: number) => round((step / 6) ** 1.7, 6);

// A critically damped start lets the front spread before its center lifts.
// Both approach the running wave continuously, without a stop at the top.
function rise(age: number) {
  if (age >= 5) return 1;
  const t = Math.max(0, age) * 2.45;
  return 1 - (1 + t) * Math.exp(-t);
}

function waveStyle(step: number, dx: number, dy: number, age = 10) {
  const depth = depthAt(step);
  const lift = rise(age);
  const spread = rise(age * 1.2);
  const parallax = depth * (1 - depth * 0.6);
  const drift = Math.sin(age * 3 + step) * lift * (1 - lift);
  const x = dx * parallax * 32 + drift * 4;
  const y = dy * parallax * 16 - depth * 438 / 5.4;
  return {
    transform: `translate3d(${round(x * lift)}%, ${round(y * lift)}%, 0) scale(${round(depth * spread, 6)}, ${round(depth ** 0.82 * lift, 6)}) skewY(${drift * 3}deg)`,
    opacity: round(Math.min(1, depth / 0.13) ** 1.6 * Math.min(1, lift * 2)),
  };
}

function draw(stack: HTMLDivElement, time: number, dx: number, dy: number, intro: boolean) {
  const travel = time * 0.64;
  const progress = travel % 1;
  const fade = progress * progress * (3 - 2 * progress);
  for (let i = 0; i < intervals; i++) {
    const layer = stack.children[i] as HTMLDivElement;
    // Follow the same wave across texture boundaries. Stagger only the
    // opening waves. New arrivals already start at zero size in the loop.
    const order = 5 + Math.floor(travel) - i;
    if (intro && order < 0) {
      layer.style.opacity = "0";
      continue;
    }
    const age = intro && order <= 5 ? time - order * 0.29 : undefined;
    const { transform, opacity } = waveStyle(i + progress, dx, dy, age);
    layer.style.transform = transform;
    layer.style.opacity = String(opacity);
    // Keep the lower texture opaque until the brighter one covers it.
    // The last wave fades directly into the sky.
    const outgoing = i === intervals - 1 ? fade : fade ** 8;
    (layer.children[0] as HTMLElement).style.opacity = String(1 - outgoing);
    (layer.children[1] as HTMLElement).style.opacity = String(fade);
  }
  stack.style.visibility = "visible";
  stack.parentElement!.style.setProperty("--echo-glow", intro ? String(rise(time - 0.7)) : "1");
}

export function Echo({ palette = "iris", horizon = 0.91, curvature = 1, grain = 0.36, intro = true, children, ...props }: EchoProps) {
  const colors = palettes[palette];
  const bands = React.useMemo(() => Array.from({ length: intervals + 1 }, (_, i) => {
    if (i === 0 || i === intervals) return undefined;
    const depth = depthAt(i);
    const { image, width, height, offset } = arch(depth, colors, curvature);
    const vertical = round(depth ** 0.82, 6);
    return {
      backgroundImage: `url("${image}")`, backgroundSize: "100% 100%",
      width: `${width / depth / 9.8}%`, height: `${height / vertical / 5.4}%`,
      left: `${50 - width / depth / 19.6}%`, top: `${-offset / vertical / 5.4}%`,
    };
  }), [colors, curvature]);

  const stack = React.useRef<HTMLDivElement>(null);
  const [enter] = React.useState(() => intro && props.playing !== false && (props.speed ?? 1) > 0 && props.motion !== "none");
  const { width, root } = useScenery("echo", props, ({ time, x, y, weight }) => {
    if (!stack.current) return;
    draw(stack.current, time, (x / width - 0.5) * weight, (y / 600 - 0.5) * weight, enter);
  }, 60);

  const reduced = useReducedMotion();
  React.useLayoutEffect(() => {
    if (stack.current && isStill(root.ref.current, props.motion, reduced)) draw(stack.current, 0, 0, 0, false);
  }, [props.motion, reduced, root.ref]);

  return (
    <div {...root}>
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10" style={{ background: colors[0] }}>
        <div className={enter ? "absolute inset-0 motion-safe:opacity-[var(--echo-glow,0)]" : "absolute inset-0"} style={{
          background: `linear-gradient(${colors[2]}, ${colors[1]} 20%, ${colors[0]} 51%)`,
        }} />
        <div ref={stack} className={enter ? "absolute size-full motion-safe:invisible" : "absolute size-full"} style={{ top: `${horizon * 100}%` }}>
          {bands.slice(0, -1).map((band, i) => (
            <div key={i} className="absolute inset-0 origin-top will-change-transform" style={waveStyle(i, 0, 0)}>
              <div className="absolute will-change-[opacity]" style={band} />
              <div className="absolute opacity-0 will-change-[opacity]" style={bands[i + 1]} />
            </div>
          ))}
        </div>
        {grain > 0 && (
          <Grain size={1.15} blend="normal" className="will-change-transform" style={{
            opacity: `calc(${grain * 0.55} * var(--echo-glow, ${enter ? 0 : 1}))`,
            maskImage: "radial-gradient(ellipse 72% 97% at 50% 0%, black 40%, #000c 78%, transparent 93%)",
          }} />
        )}
      </div>
      {children}
    </div>
  );
}
