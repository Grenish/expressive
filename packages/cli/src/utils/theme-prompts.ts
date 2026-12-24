import { type SchemeVariant, schemeVariants } from "@/registry/tokens/colors";
import { type MotionScheme, isSoftScheme } from "@/registry/tokens/motion";
import { type Config, HEX, type MotionEngine, type ShapeScale } from "./config";
import { select, text } from "./prompt";
import type { ThemeFlags } from "./theme-flags";

const contrastLevels = [
  { value: "0", label: "Standard" },
  { value: "0.5", label: "Medium" },
  { value: "1", label: "High" },
  { value: "-1", label: "Reduced" },
];

export const askSeed = (initial: string) =>
  text({
    message: "Seed color",
    initial,
    validate: (value) => (HEX.test(value.trim()) ? undefined : "Enter a hex color like #6750A4"),
  });

export const askVariant = (initial: SchemeVariant) =>
  select({
    message: "Color scheme",
    options: (Object.keys(schemeVariants) as SchemeVariant[]).map((value) => ({ value, label: value })),
    initial,
  });

export const askFont = (message: string, initial: string) =>
  text({ message, initial, validate: (value) => (value.trim() ? undefined : "Enter a font family") });

export const askScheme = (initial: MotionScheme) =>
  select<MotionScheme>({
    message: "Motion scheme",
    options: [
      { value: "expressive", label: "Expressive", hint: "springy, Material default" },
      { value: "standard", label: "Standard", hint: "calmer" },
      { value: "tactile", label: "Tactile", hint: "quick and crisp, like a good key" },
      { value: "fluid", label: "Fluid", hint: "soft, stretches and wobbles; needs Motion or GSAP" },
      { value: "gooey", label: "Gooey", hint: "shapes melt together and pull apart; needs Motion or GSAP" },
    ],
    initial,
  });

export const askEngine = (scheme: MotionScheme, initial: MotionEngine) =>
  select<MotionEngine>({
    message: "Motion engine",
    options: [
      // Fluid and gooey need per-frame velocity, so CSS isn't offered for them.
      ...(isSoftScheme(scheme) ? [] : [{ value: "css" as const, label: "CSS", hint: "no dependency" }]),
      { value: "motion", label: "Motion", hint: "formerly Framer Motion" },
      { value: "gsap", label: "GSAP" },
    ],
    initial: isSoftScheme(scheme) && initial === "css" ? "motion" : initial,
  });

export const askShape = (initial: ShapeScale) =>
  select<ShapeScale>({
    message: "Corner scale",
    options: [
      { value: "expressive", label: "Expressive", hint: "Material default" },
      { value: "soft", label: "Soft", hint: "rounder" },
      { value: "sharp", label: "Sharp", hint: "tighter" },
    ],
    initial,
  });

/** Go through every setting, starting from the current ones. */
export async function editTheme(theme: Config["theme"], motion: MotionEngine): Promise<ThemeFlags> {
  const seed = await askSeed(theme.seed);
  const variant = await askVariant(theme.variant);
  const contrast = String(theme.contrast);
  const known = contrastLevels.some((level) => level.value === contrast);
  const flags: ThemeFlags = {
    seed: seed.trim(),
    variant,
    contrast: await select({
      message: "Contrast",
      options: known ? contrastLevels : [{ value: contrast, label: `Current (${contrast})` }, ...contrastLevels],
      initial: contrast,
    }),
    brandFont: await askFont("Brand font (display, headline and title text)", theme.font.brand),
    plainFont: await askFont("Plain font (body and label text)", theme.font.plain),
    shape: await askShape(theme.shape),
    scheme: await askScheme(theme.motionScheme ?? "expressive"),
  };
  flags.motion = await askEngine(flags.scheme!, motion);
  return flags;
}
