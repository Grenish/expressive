import type { ThemeFlags } from "./theme-flags";

/** Starting points for `--preset`. Settings a preset leaves out keep their current value. */
export const presets = {
  material: { seed: "#6750A4", variant: "tonal-spot", shape: "expressive", scheme: "expressive" },
  ocean: { seed: "#0B57D0", variant: "expressive", shape: "expressive", scheme: "expressive" },
  forest: { seed: "#146C2E", variant: "vibrant", shape: "expressive", scheme: "expressive" },
  lagoon: { seed: "#0097A7", variant: "vibrant", shape: "soft", scheme: "expressive" },
  orchid: { seed: "#9C2C77", variant: "vibrant", shape: "soft", scheme: "expressive" },
  graphite: { seed: "#5F6368", variant: "monochrome", shape: "sharp", scheme: "standard" },
} as const satisfies Record<string, ThemeFlags>;

export const presetNames = Object.keys(presets);
