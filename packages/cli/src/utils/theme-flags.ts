import { resolve } from "node:path";
import type { Command } from "commander";
import { type SchemeVariant, schemeVariants } from "@/registry/tokens/colors";
import type { FluidTokens, MotionScheme } from "@/registry/tokens/motion";
import { type Config, FLUID_RANGES, type MotionEngine, type ShapeScale } from "./config";
import { CliError } from "./logger";
import { presetNames, presets } from "./presets";

/** Flags that describe a theme, shared by `init` and `theme`. Values are checked by `validateTheme`. */
export interface ThemeFlags {
  seed?: string;
  variant?: SchemeVariant;
  contrast?: string;
  font?: string;
  brandFont?: string;
  plainFont?: string;
  shape?: ShapeScale;
  scheme?: MotionScheme;
  motion?: MotionEngine;
  darkSelector?: string;
  fluid?: string;
}

export interface ThemeSources {
  preset?: string;
  from?: string;
  fromImage?: string;
}

export function addThemeFlags(command: Command) {
  return command
    .option("--seed <hex>", "seed color")
    .option("--from-image <path>", "take the seed color from a PNG, JPEG or SVG, such as a logo")
    .option("--preset <name>", `start from a preset (${presetNames.join(", ")})`)
    .option("--from <link>", "start from a theme link copied from the docs site")
    .option("--variant <scheme>", `color scheme (${Object.keys(schemeVariants).join(", ")})`)
    .option("--contrast <level>", "contrast level from -1 to 1")
    .option("--font <family>", "font family")
    .option("--brand-font <family>", "font for display, headline and title text")
    .option("--plain-font <family>", "font for body and label text")
    .option("--shape <scale>", "corner scale (expressive, soft, sharp)")
    .option("--scheme <scheme>", "motion scheme (expressive, standard, tactile, fluid, gooey)")
    .option("--motion <engine>", "motion engine (css, motion, gsap)")
    .option("--fluid <overrides>", 'fluid motion overrides, e.g. "wobble=0.2,squash=0.1", or "default"')
    .option("--dark-selector <selector>", 'selector for the dark theme (default ".dark")');
}

/** Link parameters have the names of the flags. The docs site writes them in `apps/www/lib/theme-link.ts`. */
const LINK_PARAMS = {
  seed: "seed", variant: "variant", contrast: "contrast", font: "font", "brand-font": "brandFont", "plain-font": "plainFont",
  shape: "shape", scheme: "scheme", motion: "motion",
} as const satisfies Record<string, keyof ThemeFlags>;

export function themeFromLink(link: string): ThemeFlags {
  let params;
  try {
    params = new URL(link).searchParams;
  } catch {
    throw new CliError(`--from needs a theme link, like https://expressive.grenishrai.pro/?seed=0B57D0. Got "${link}".`);
  }
  const entries = Object.entries(LINK_PARAMS).flatMap(([param, flag]) => (params.has(param) ? [[flag, params.get(param)]] : []));
  if (!entries.length) throw new CliError(`There is no theme in ${link}. Copy the link from "Customize" on the docs site.`);
  return Object.fromEntries(entries);
}

/** Fill in what `--preset`, `--from` and `--from-image` stand for. Flags given next to them win. */
export async function expandFlags<T extends ThemeFlags & ThemeSources>(flags: T, cwd: string): Promise<T> {
  if (flags.preset !== undefined && flags.from !== undefined) throw new CliError("Use either --preset or --from.");
  if (flags.seed !== undefined && flags.fromImage !== undefined) throw new CliError("Use either --seed or --from-image.");
  let start: ThemeFlags = {};
  if (flags.preset !== undefined) {
    if (!Object.hasOwn(presets, flags.preset)) throw new CliError(`Unknown preset "${flags.preset}". Use one of: ${presetNames.join(", ")}`);
    start = { ...presets[flags.preset as keyof typeof presets] };
  } else if (flags.from !== undefined) start = themeFromLink(flags.from);
  if (flags.font !== undefined) {
    delete start.brandFont;
    delete start.plainFont;
  }
  if (flags.fromImage !== undefined) {
    // Loaded on demand: the image decoders are only needed here.
    const { seedFromImage } = await import("./image");
    start.seed = seedFromImage(resolve(cwd, flags.fromImage));
  }
  return { ...start, ...flags };
}

function parseFluid(value: string): Partial<FluidTokens> | undefined {
  if (value.trim() === "default") return undefined;
  const fluid: Partial<FluidTokens> = {};
  for (const part of value.split(",")) {
    const [name = "", number = ""] = part.split("=").map((text) => text.trim());
    const key = name.replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase());
    if (!Object.hasOwn(FLUID_RANGES, key)) {
      throw new CliError(`Unknown fluid setting "${name}". Use ${Object.keys(FLUID_RANGES).join(", ")}, like wobble=0.2.`);
    }
    fluid[key as keyof FluidTokens] = number ? Number(number) : NaN;
  }
  return fluid;
}

/** `theme` with the flags applied. Settings without a flag stay as they are. */
export function applyFlags(theme: Config["theme"], flags: ThemeFlags): Config["theme"] {
  const next = { ...theme };
  if (flags.seed !== undefined) next.seed = flags.seed.replace(/^#?/, "#");
  if (flags.variant !== undefined) next.variant = flags.variant;
  if (flags.contrast !== undefined) next.contrast = flags.contrast.trim() ? Number(flags.contrast) : NaN;
  next.font = {
    brand: flags.brandFont ?? flags.font ?? theme.font.brand,
    plain: flags.plainFont ?? flags.font ?? theme.font.plain,
  };
  if (flags.shape !== undefined) next.shape = flags.shape;
  if (flags.scheme !== undefined) next.motionScheme = flags.scheme;
  if (flags.fluid !== undefined) {
    const fluid = parseFluid(flags.fluid);
    next.fluid = fluid && { ...theme.fluid, ...fluid };
  }
  if (flags.darkSelector !== undefined) next.darkSelector = flags.darkSelector.trim();
  return next;
}
