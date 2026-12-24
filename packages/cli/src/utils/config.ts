import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { schemeVariants, type SchemeVariant } from "@/registry/tokens/colors";
import { type FluidTokens, type MotionScheme, isSoftScheme } from "@/registry/tokens/motion";
import { patchConfig, readJsonc } from "./jsonc";
import { checkedPath, namespacePattern } from "./safety";
import { CliError } from "./logger";

export const CONFIG_FILE = "expressive.json";
export const DEFAULT_REGISTRY = "https://expressive.grenishrai.pro/r";

export type MotionEngine = "css" | "motion" | "gsap";
export const MOTION_SCHEMES: MotionScheme[] = ["expressive", "standard", "tactile", "fluid", "gooey"];

/** `fluid` and `gooey` read velocity every frame, which only the Motion and GSAP engines can do. */
export function assertSchemeEngine(scheme: MotionScheme, engine: MotionEngine) {
  if (isSoftScheme(scheme) && engine === "css") {
    throw new CliError(`The "${scheme}" motion scheme needs the Motion or GSAP engine. Add --motion motion (or --motion gsap).`);
  }
}
export type ShapeScale = "expressive" | "soft" | "sharp";
export type Target = "components" | "lib" | "tokens" | "styles";

export type Registries = Record<string, string | { url: string; headers?: Record<string, string> }>;

export function validateRegistries(registries: Registries) {
  if (!registries || typeof registries !== "object" || Array.isArray(registries)) throw new CliError("Invalid registries.");
  for (const [name, entry] of Object.entries(registries)) {
    const { url, headers = {} } = typeof entry === "string" ? { url: entry } : entry ?? {};
    if (!namespacePattern.test(name) || !url || typeof url !== "string" || !headers || typeof headers !== "object"
      || Array.isArray(headers) || Object.values(headers).some((value) => typeof value !== "string")) {
      throw new CliError("Invalid registry configuration.");
    }
  }
}

export interface Config {
  $schema?: string;
  registry: string;
  registries?: Registries;
  shadcn?: boolean;
  framework: string;
  /** Keep `"use client"` directives (React Server Components). */
  rsc: boolean;
  /** Global CSS entry that imports Tailwind. */
  css: string;
  motion: MotionEngine;
  theme: {
    seed: string;
    variant: SchemeVariant;
    contrast: number;
    font: { brand: string; plain: string };
    shape: ShapeScale;
    /** Default motion scheme. Older configs may not have it (→ "expressive"). */
    motionScheme?: MotionScheme;
    /** Changes to the fluid scheme's stretch, squash and wobble. Missing settings keep their default. */
    fluid?: Partial<FluidTokens>;
    /** Selector the dark theme applies to. Default: `.dark`. */
    darkSelector?: string;
  };
  /** Where each kind of file is written, relative to the project root. */
  dirs: Record<Target, string>;
  /** Import prefixes for those dirs (from tsconfig paths). Missing → relative imports. */
  aliases: Partial<Record<Exclude<Target, "styles">, string>>;
}

export const DARK_SELECTOR = ".dark";
/** Allowed values for `theme.fluid`. A wobble of 0 would never settle. */
export const FLUID_RANGES: Record<keyof FluidTokens, [min: number, max: number]> = {
  viscosity: [0, 1],
  maxStretch: [0, 1],
  squash: [0, 0.5],
  wobble: [0.05, 1],
};

/** Fonts and selectors go into the CSS as written, and a theme link can come from anyone: don't let them end the rule. */
const UNSAFE_CSS = /[{};@\n\\]|\/\*|\*\//;
export const HEX = /^#?[0-9a-f]{6}$/i;
const engines: MotionEngine[] = ["css", "motion", "gsap"];
const shapes: ShapeScale[] = ["expressive", "soft", "sharp"];

export function validateTheme(theme: Config["theme"], motion: MotionEngine) {
  if (typeof theme.seed !== "string" || !HEX.test(theme.seed)) throw new CliError("theme.seed must be a hex color like #6750A4.");
  if (typeof theme.variant !== "string" || !Object.hasOwn(schemeVariants, theme.variant)) {
    throw new CliError("theme.variant must be one of " + Object.keys(schemeVariants).join(", "));
  }
  if (!Number.isFinite(theme.contrast) || Math.abs(theme.contrast) > 1) throw new CliError("theme.contrast must be between -1 and 1.");
  if (!shapes.includes(theme.shape)) throw new CliError("theme.shape must be one of " + shapes.join(", "));
  if (!engines.includes(motion)) throw new CliError("motion must be one of " + engines.join(", "));
  if (theme.motionScheme !== undefined && !MOTION_SCHEMES.includes(theme.motionScheme)) {
    throw new CliError("theme.motionScheme must be one of " + MOTION_SCHEMES.join(", "));
  }
  assertSchemeEngine(theme.motionScheme ?? "expressive", motion);
  const { darkSelector, fluid } = theme;
  for (const key of ["brand", "plain"] as const) {
    if (!theme.font[key].trim() || UNSAFE_CSS.test(theme.font[key])) throw new CliError(`theme.font.${key} must be a font family, like Inter or "Roboto Flex", sans-serif.`);
  }
  if (darkSelector !== undefined && (typeof darkSelector !== "string" || !darkSelector.trim() || UNSAFE_CSS.test(darkSelector))) {
    throw new CliError('theme.darkSelector must be a CSS selector, like .dark or [data-theme="dark"].');
  }
  if (fluid !== undefined && (!fluid || typeof fluid !== "object" || Array.isArray(fluid))) throw new CliError("theme.fluid must be an object.");
  for (const [name, value] of Object.entries(fluid ?? {})) {
    const range = Object.hasOwn(FLUID_RANGES, name) && FLUID_RANGES[name as keyof FluidTokens];
    if (!range) throw new CliError(`theme.fluid.${name} is unknown. Use ${Object.keys(FLUID_RANGES).join(", ")}.`);
    if (typeof value !== "number" || !(value >= range[0] && value <= range[1])) {
      throw new CliError(`theme.fluid.${name} must be between ${range[0]} and ${range[1]}.`);
    }
  }
}

function validateConfig(config: Config) {
  function object(value: unknown, field: string) {
    if (!value || typeof value !== "object" || Array.isArray(value)) throw new CliError(field + " must be an object.");
  }
  function string(value: unknown, field: string) {
    if (typeof value !== "string") throw new CliError(field + " must be a string.");
  }
  object(config, CONFIG_FILE);
  if (config.$schema !== undefined) string(config.$schema, "$schema");
  for (const field of ["registry", "framework", "css"] as const) string(config[field], field);
  if (typeof config.rsc !== "boolean") throw new CliError("rsc must be a boolean.");
  if (config.registries !== undefined) validateRegistries(config.registries);
  if (config.shadcn !== undefined && typeof config.shadcn !== "boolean") throw new CliError("shadcn must be a boolean.");
  object(config.dirs, "dirs");
  object(config.aliases, "aliases");
  for (const key of ["components", "lib", "tokens", "styles"] as const) {
    string(config.dirs[key], "dirs." + key);
    if (key !== "styles" && config.aliases[key] !== undefined) string(config.aliases[key], "aliases." + key);
  }
  object(config.theme, "theme");
  object(config.theme.font, "theme.font");
  string(config.theme.font.brand, "theme.font.brand");
  string(config.theme.font.plain, "theme.font.plain");
  validateTheme(config.theme, config.motion);
}

export function readConfig(cwd: string): Config {
  const file = join(cwd, CONFIG_FILE);
  if (!existsSync(file)) throw new CliError(`No ${CONFIG_FILE} found. Run \`npx @grenishrai/expressive init\` first.`);
  try {
    const config = readJsonc(readFileSync(file, "utf8"));
    validateConfig(config);
    return config;
  } catch (error) {
    const message = error instanceof SyntaxError ? "Invalid JSON. " + error.message : (error as Error).message;
    throw new CliError(CONFIG_FILE + ": " + message);
  }
}

export function writeConfig(cwd: string, config: Config) {
  patchConfig(checkedPath(cwd, CONFIG_FILE), config, true);
}
