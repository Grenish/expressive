"use client";

import * as React from "react";
import { type ShaderColor, shaderColor, useElementSize, useShaderId, useShaderLoop } from "@/registry/lib/shader";
import type { MotionProp } from "@/registry/lib/use-motion";
import { cn } from "@/registry/lib/utils";

export interface DotFieldProps extends React.ComponentProps<"div"> {
  /** Glyph repeated across the matrix. */
  shape?: "dots" | "diamonds" | "crosses";
  /** Resting dot color: theme color role or CSS color. */
  color?: ShaderColor;
  /** Highlight color inside wave crests and the pointer spotlight. */
  accent?: ShaderColor;
  /** Backdrop color behind the matrix. */
  background?: ShaderColor;
  /** Target spacing between grid points, in CSS pixels (18 to 56). */
  spacing?: number;
  /** Ambient wave intensity, 0 to 1. */
  wave?: number;
  /** Radius of the interactive pointer spotlight, in CSS pixels. */
  radius?: number;
  /** Wave travel speed; 0 holds still. */
  speed?: number;
  /** Swell, shift and tint nodes around the pointer. */
  interactive?: boolean;
  /** Pause playback without unmounting. */
  playing?: boolean;
  motion?: MotionProp;
}

interface NodePoint {
  x: number;
  y: number;
  col: number;
  row: number;
}

const MAX_NODES = 680;

function buildGrid(width: number, height: number, spacing: number): { nodes: NodePoint[]; step: number } {
  const safeGap = Math.max(18, Math.min(64, spacing));
  const area = Math.max(1, width * height);
  // Keep large 4K displays silky smooth by capping total SVG nodes.
  const minStep = Math.sqrt(area / MAX_NODES);
  const step = Math.max(safeGap, minStep);

  const cols = Math.max(2, Math.floor(width / step));
  const rows = Math.max(2, Math.floor(height / step));
  const offsetX = (width - (cols - 1) * step) * 0.5;
  const offsetY = (height - (rows - 1) * step) * 0.5;

  const nodes: NodePoint[] = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      nodes.push({ x: offsetX + col * step, y: offsetY + row * step, col, row });
    }
  }
  return { nodes, step };
}

/*
 * Kinetic dot, diamond or cross matrix in pure SVG. An ambient wave ripples
 * across the lattice and an interactive spotlight swells and tints nearby
 * nodes around your pointer via a live userSpaceOnUse radial gradient.
 *   <DotField interactive shape="dots" className="rounded-shape-extra-large p-10">
 *     <h1 className="text-display-medium text-on-surface">Precision</h1>
 *   </DotField>
 */
export function DotField({
  shape = "dots",
  color = "outline-variant",
  accent = "primary",
  background = "surface-container-low",
  spacing = 28,
  wave = 0.65,
  radius = 160,
  speed = 1,
  interactive = false,
  playing = true,
  motion,
  className,
  children,
  onPointerMove,
  onPointerLeave,
  ...props
}: DotFieldProps) {
  const id = useShaderId("dots");
  const ref = React.useRef<HTMLDivElement>(null);
  const size = useElementSize(ref);
  const width = size?.width ?? 960;
  const height = size?.height ?? 540;

  const { nodes, step } = React.useMemo(() => buildGrid(width, height, spacing), [width, height, spacing]);
  const nodeRefs = React.useRef<Array<SVGElement | null>>([]);
  const spotRef = React.useRef<SVGRadialGradientElement>(null);
  const ambientGlowRef = React.useRef<SVGEllipseElement>(null);

  const clock = React.useRef(0);
  const target = React.useRef<{ x: number; y: number } | null>(null);
  const smooth = React.useRef({ x: width * 0.5, y: height * 0.5, weight: 0 });

  const baseRadius = Math.max(1.5, Math.min(3.4, step * 0.085));

  const renderFrame = React.useCallback(
    (time: number) => {
      const p = smooth.current;
      // When pointer isn't active, let the spotlight drift softly along a figure-eight wave crest.
      const autoX = width * (0.5 + 0.28 * Math.sin(time * 0.42));
      const autoY = height * (0.5 + 0.22 * Math.cos(time * 0.34));
      const spotX = autoX + (p.x - autoX) * p.weight;
      const spotY = autoY + (p.y - autoY) * p.weight;
      const spotR = radius * (0.85 + 0.35 * p.weight);

      if (spotRef.current) {
        spotRef.current.setAttribute("cx", spotX.toFixed(1));
        spotRef.current.setAttribute("cy", spotY.toFixed(1));
        spotRef.current.setAttribute("r", spotR.toFixed(1));
      }
      if (ambientGlowRef.current) {
        ambientGlowRef.current.setAttribute("cx", spotX.toFixed(1));
        ambientGlowRef.current.setAttribute("cy", spotY.toFixed(1));
        ambientGlowRef.current.setAttribute("opacity", (0.12 + 0.14 * p.weight).toFixed(3));
      }

      const invR = 1 / Math.max(40, radius);
      nodes.forEach((node, i) => {
        const el = nodeRefs.current[i];
        if (!el) return;

        const ripple =
          wave > 0
            ? (Math.sin(node.col * 0.36 - time * 1.45 + node.row * 0.22) * 0.5 +
                Math.cos(node.row * 0.32 + time * 1.05 - node.col * 0.16) * 0.5) *
              wave
            : 0;

        let dx = 0;
        let dy = 0;
        let prox = 0;
        if (p.weight > 0.002) {
          const vx = node.x - p.x;
          const vy = node.y - p.y;
          const dist = Math.hypot(vx, vy);
          if (dist < radius) {
            const norm = 1 - dist * invR;
            prox = norm * norm * p.weight;
            const push = prox * Math.min(12, step * 0.32);
            const len = dist || 1;
            dx = (vx / len) * push;
            dy = (vy / len) * push;
          }
        }

        const scale = Math.max(0.45, 1 + ripple * 0.42 + prox * 1.35);
        const opacity = Math.min(1, Math.max(0.22, 0.46 + ripple * 0.24 + prox * 0.54));

        if (shape === "dots") {
          el.setAttribute("cx", (node.x + dx).toFixed(1));
          el.setAttribute("cy", (node.y + dy).toFixed(1));
          el.setAttribute("r", (baseRadius * scale).toFixed(2));
          el.setAttribute("opacity", opacity.toFixed(2));
        } else {
          const rot = shape === "crosses" ? prox * 45 : 45 + prox * 45;
          el.setAttribute(
            "transform",
            `translate(${(node.x + dx).toFixed(1)} ${(node.y + dy).toFixed(1)}) rotate(${rot.toFixed(1)}) scale(${scale.toFixed(2)})`,
          );
          el.setAttribute("opacity", opacity.toFixed(2));
        }
      });
    },
    [baseRadius, height, nodes, radius, shape, step, wave, width],
  );

  React.useLayoutEffect(() => {
    renderFrame(clock.current);
  }, [renderFrame]);

  const { wake } = useShaderLoop(
    ref,
    (_, delta) => {
      if (playing) clock.current += delta * speed;
      const ease = 1 - Math.exp(-delta * 9);
      const p = smooth.current;
      const goal = interactive ? target.current : null;
      if (goal) {
        p.x += (goal.x - p.x) * (p.weight > 0.01 ? ease : 1);
        p.y += (goal.y - p.y) * (p.weight > 0.01 ? ease : 1);
      }
      p.weight += ((goal ? 1 : 0) - p.weight) * ease;
      if (p.weight < 0.002) p.weight = 0;

      renderFrame(clock.current);
      return goal ? p.weight < 0.998 || Math.abs(p.x - goal.x) + Math.abs(p.y - goal.y) > 0.4 : p.weight > 0;
    },
    { playing: playing && speed > 0 && wave > 0, motion, fps: 45 },
  );

  return (
    <div
      ref={ref}
      data-slot="dot-field"
      className={cn("relative isolate overflow-hidden", className)}
      onPointerMove={(event) => {
        onPointerMove?.(event);
        if (!interactive) return;
        const box = event.currentTarget.getBoundingClientRect();
        if (!box.width || !box.height) return;
        target.current = { x: event.clientX - box.left, y: event.clientY - box.top };
        wake();
      }}
      onPointerLeave={(event) => {
        onPointerLeave?.(event);
        target.current = null;
        if (interactive) wake();
      }}
      {...props}
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <svg aria-hidden="true" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" className="absolute inset-0 size-full">
          <defs>
            <radialGradient id={`${id}-spot`} ref={spotRef} gradientUnits="userSpaceOnUse" cx={width * 0.5} cy={height * 0.5} r={radius}>
              <stop offset="0" style={{ stopColor: shaderColor(accent) }} />
              <stop offset="0.58" style={{ stopColor: shaderColor(accent), stopOpacity: 0.85 }} />
              <stop offset="1" style={{ stopColor: shaderColor(color) }} />
            </radialGradient>
            <radialGradient id={`${id}-aura`}>
              <stop offset="0" style={{ stopColor: shaderColor(accent), stopOpacity: 0.45 }} />
              <stop offset="1" style={{ stopColor: shaderColor(accent), stopOpacity: 0 }} />
            </radialGradient>
            {shape === "diamonds" && (
              <rect id={`${id}-glyph`} x={-baseRadius} y={-baseRadius} width={baseRadius * 2} height={baseRadius * 2} rx={baseRadius * 0.25} />
            )}
            {shape === "crosses" && (
              <path
                id={`${id}-glyph`}
                d={`M${(-baseRadius * 1.45).toFixed(2)} 0H${(baseRadius * 1.45).toFixed(2)}M0 ${(-baseRadius * 1.45).toFixed(2)}V${(baseRadius * 1.45).toFixed(2)}`}
                strokeWidth={Math.max(1.2, baseRadius * 0.55)}
                strokeLinecap="round"
              />
            )}
          </defs>

          <rect width={width} height={height} style={{ fill: shaderColor(background) }} />
          <ellipse ref={ambientGlowRef} cx={width * 0.5} cy={height * 0.5} rx={radius * 1.35} ry={radius * 1.1} fill={`url(#${id}-aura)`} opacity={0.12} />

          <g
            fill={shape === "crosses" ? "none" : `url(#${id}-spot)`}
            stroke={shape === "crosses" ? `url(#${id}-spot)` : undefined}
          >
            {nodes.map((node, i) =>
              shape === "dots" ? (
                <circle
                  key={`${node.col}-${node.row}`}
                  ref={(el) => {
                    nodeRefs.current[i] = el;
                  }}
                  cx={node.x}
                  cy={node.y}
                  r={baseRadius}
                  opacity={0.48}
                />
              ) : (
                <use
                  key={`${node.col}-${node.row}`}
                  ref={(el) => {
                    nodeRefs.current[i] = el;
                  }}
                  href={`#${id}-glyph`}
                  transform={`translate(${node.x.toFixed(1)} ${node.y.toFixed(1)}) rotate(${shape === "diamonds" ? 45 : 0})`}
                  opacity={0.48}
                />
              ),
            )}
          </g>
        </svg>
      </div>
      {children}
    </div>
  );
}
