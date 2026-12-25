import { type ColorRole, type ColorRoles, colorRoles, toKebab } from "@/registry/tokens/colors";
import type { Theme } from "@/registry/tokens/theme";
import type { Config } from "./config";
import { buildTheme, buildThemeCss } from "./theme";

export const EXPORT_FORMATS = ["dtcg", "json", "css"] as const;
export type ExportFormat = (typeof EXPORT_FORMATS)[number];
export type Mode = "light" | "dark";

type Group = Record<string, unknown>;

const px = (value: number) => ({ value, unit: "px" });
const mapValues = <T>(values: Record<string, T>, token: (value: T, name: string) => unknown): Group =>
  Object.fromEntries(Object.entries(values).map(([name, value]) => [name, token(value, name)]));

function color(hex: string, alpha?: number) {
  const channel = (start: number) => Number((Number.parseInt(hex.slice(start, start + 2), 16) / 255).toFixed(4));
  return { colorSpace: "srgb", components: [channel(1), channel(3), channel(5)], ...(alpha !== undefined && { alpha }), hex };
}

function roles(colors: ColorRoles) {
  return Object.fromEntries(colorRoles.map((role: ColorRole) => [toKebab(role), { $value: color(colors[role]) }]));
}

const families = (stack: string) => stack.split(",").map((name) => name.trim().replace(/^["']|["']$/g, ""));

/** `0 1px 2px 0 rgb(from var(--ex-color-shadow) r g b / 0.3), …` as shadow objects. */
function shadows(css: string, shadow: string) {
  const layers = [...css.matchAll(/(\S+) (\S+) (\S+) (\S+) rgb\([^/]*\/ ([\d.]+)\)/g)].map(([, x, y, blur, spread, alpha]) => ({
    color: color(shadow, Number(alpha)),
    offsetX: px(Number.parseFloat(x!)),
    offsetY: px(Number.parseFloat(y!)),
    blur: px(Number.parseFloat(blur!)),
    spread: px(Number.parseFloat(spread!)),
  }));
  return layers.length ? layers : { color: color(shadow, 0), offsetX: px(0), offsetY: px(0), blur: px(0), spread: px(0) };
}

/**
 * W3C design tokens (Design Tokens Format Module 2025.10). The format has no
 * light and dark modes, so both are groups, unless `mode` picks one: Figma
 * wants a file per mode, with the same names in each.
 */
function toDtcg({ colors, typography, motion, shape, spacing, elevation }: Theme, mode?: Mode) {
  const shadow = colors[mode ?? "light"].shadow;
  return {
    $description: `Expressive theme from seed ${colors.seed} (${colors.variant}).`,
    color: { $type: "color", ...(mode ? roles(colors[mode]) : { light: roles(colors.light), dark: roles(colors.dark) }) },
    palette: {
      $type: "color",
      ...mapValues(colors.palettes, (tones) => mapValues(tones, (hex) => ({ $value: color(hex) }))),
    },
    font: { $type: "fontFamily", ...mapValues({ ...typography.fonts }, (stack) => ({ $value: families(stack) })) },
    type: {
      $type: "typography",
      ...mapValues(typography.scale, (style) => ({
        $value: {
          fontFamily: `{font.${style.family}}`,
          fontSize: px(style.size),
          fontWeight: style.weight,
          letterSpacing: px(style.tracking),
          lineHeight: Number((style.lineHeight / style.size).toFixed(4)),
        },
      })),
    },
    corner: { $type: "dimension", ...mapValues(shape.corners, (value) => ({ $value: px(value) })) },
    space: { $type: "dimension", ...mapValues(spacing, (value) => ({ $value: px(value) })) },
    elevation: { $type: "shadow", ...mapValues(elevation, ({ shadow: css }) => ({ $value: shadows(css, shadow) })) },
    // Seconds, because Figma doesn't read milliseconds.
    duration: { $type: "duration", ...mapValues(motion.durations, (ms) => ({ $value: { value: ms / 1000, unit: "s" } })) },
    easing: {
      $type: "cubicBezier",
      // The format only has cubic Béziers. For the emphasized curve, which isn't one, Material falls back to standard.
      ...mapValues(motion.easings, (css) => ({
        $value: css.startsWith("cubic-bezier(") ? css.match(/-?[\d.]+/g)!.map(Number) : "{easing.standard}",
      })),
    },
    // The format has no type for springs, so their numbers are kept as they are.
    spring: {
      $type: "number",
      ...mapValues(motion.springs, (types) =>
        mapValues(types, (speeds) =>
          mapValues(speeds, ({ dampingRatio, stiffness }) => ({
            "damping-ratio": { $value: dampingRatio },
            stiffness: { $value: stiffness },
          })),
        ),
      ),
    },
  };
}

export function exportTheme(theme: Config["theme"], format: ExportFormat, mode?: Mode) {
  if (format === "css") return `${buildThemeCss(theme)}\n`;
  const tokens = buildTheme(theme);
  return `${JSON.stringify(format === "dtcg" ? toDtcg(tokens, mode) : tokens, null, 2)}\n`;
}
