import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import type { Command } from "commander";
import prompts from "prompts";
import { type SchemeVariant, schemeVariants } from "@/registry/tokens/colors";
import { DEFAULT_SEED } from "@/registry/tokens/theme";
import type { MotionScheme } from "@/registry/tokens/motion";
import {
  CONFIG_FILE,
  type Config,
  DEFAULT_REGISTRY,
  HEX,
  type MotionEngine,
  type ShapeScale,
  validateTheme,
  writeConfig,
} from "../utils/config";
import { setupSkills } from "./skills";
import { prepareItems, readLock, saveLock } from "../utils/lock";
import { isInteractive } from "../utils/prompt";
import { result } from "../utils/output";
import { shadcnMode } from "../utils/shadcn";
import { checkedPath } from "../utils/safety";
import { installDependencies } from "../utils/install";
import { CliError, logger } from "../utils/logger";
import { detectProject } from "../utils/project";
import { resolveTree } from "../utils/registry";
import { writeThemeToCss } from "../utils/theme";
import { writeItem } from "../utils/write";

export interface InitOptions {
  cwd: string;
  yes?: boolean;
  shadcn?: string;
  skills?: boolean;
  install?: boolean;
  registry?: string;
  css?: string;
  seed?: string;
  variant?: SchemeVariant;
  font?: string;
  motion?: MotionEngine;
  scheme?: MotionScheme;
  shape?: ShapeScale;
}

export async function init(options: InitOptions) {
  const { cwd } = options;
  if (!existsSync(join(cwd, "package.json"))) throw new CliError("No package.json found. Run this inside your project.");

  const mode = await shadcnMode(cwd, options.shadcn, options.yes);
  if (mode === "register") {
    result({ shadcn: mode, skills: await setupSkills(options) });
    return;
  }
  const project = detectProject(cwd);
  const css = options.css ?? project.css;
  if (!css) {
    throw new CliError(
      'Could not find a CSS file with `@import "tailwindcss"`. Expressive needs Tailwind CSS v4 — set it up (https://tailwindcss.com/docs/installation) or pass --css <file>.',
    );
  }
  checkedPath(cwd, css);
  logger.step(`Detected ${project.framework} · ${project.packageManager} · ${css}`);

  const answers: prompts.Answers<string> = options.yes || !isInteractive()
    ? {}
    : await prompts(
        [
          {
            type: options.seed ? null : "text",
            name: "seed",
            message: "Seed color",
            initial: DEFAULT_SEED,
            validate: (value: string) => HEX.test(value) || "Enter a hex color like #6750A4",
          },
          {
            type: options.variant ? null : "select",
            name: "variant",
            message: "Color scheme",
            choices: Object.keys(schemeVariants).map((value) => ({ title: value, value })),
            initial: Object.keys(schemeVariants).indexOf("expressive"),
          },
          {
            type: options.font ? null : "text",
            name: "font",
            message: "Font family (any variable font, e.g. Geist, Inter, Roboto Flex)",
            initial: "Roboto Flex",
          },
          {
            type: options.scheme ? null : "select",
            name: "scheme",
            message: "Motion scheme",
            choices: [
              { title: "Expressive (springy, Material default)", value: "expressive" },
              { title: "Standard (calmer)", value: "standard" },
              { title: "Fluid (soft and gooey; needs Motion or GSAP)", value: "fluid" },
            ],
          },
          {
            type: options.motion ? null : "select",
            name: "motion",
            message: "Motion engine",
            // Fluid needs per-frame velocity, so CSS isn't offered for it.
            choices: (_prev: unknown, values: { scheme?: MotionScheme }) =>
              [
                { title: "CSS (no dependency)", value: "css" },
                { title: "Motion (formerly Framer Motion)", value: "motion" },
                { title: "GSAP", value: "gsap" },
              ].filter((choice) => !((values.scheme ?? options.scheme) === "fluid" && choice.value === "css")),
          },
          {
            type: options.shape ? null : "select",
            name: "shape",
            message: "Corner scale",
            choices: [
              { title: "Expressive (Material default)", value: "expressive" },
              { title: "Soft (rounder)", value: "soft" },
              { title: "Sharp (tighter)", value: "sharp" },
            ],
          },
        ],
        { onCancel() { throw new CliError("Cancelled."); } },
      );

  const seed = (options.seed ?? answers.seed ?? DEFAULT_SEED).replace(/^#?/, "#");
  const scheme: MotionScheme = options.scheme ?? answers.scheme ?? "expressive";
  const motion: MotionEngine = options.motion ?? answers.motion ?? (scheme === "fluid" ? "motion" : "css");
  const shape: ShapeScale = options.shape ?? answers.shape ?? "expressive";
  const variant: SchemeVariant = options.variant ?? answers.variant ?? "expressive";
  const font: string = options.font ?? answers.font ?? "Roboto Flex";

  const base = project.alias?.dir ?? project.defaultDir;
  const prefix = project.alias?.prefix;
  const config: Config = {
    $schema: "https://expressive.grenishrai.pro/schema.json",
    registry: options.registry ?? DEFAULT_REGISTRY,
    ...(mode === "bridge" && { shadcn: true }),
    framework: project.framework,
    rsc: project.rsc,
    css,
    motion,
    theme: { seed, variant, contrast: 0, font: { brand: font, plain: font }, shape, motionScheme: scheme },
    dirs: {
      components: `${base}components/expressive`,
      lib: `${base}lib/expressive`,
      tokens: `${base}lib/expressive/tokens`,
      styles: dirname(css),
    },
    aliases: prefix
      ? { components: `${prefix}components/expressive`, lib: `${prefix}lib/expressive`, tokens: `${prefix}lib/expressive/tokens` }
      : {},
  };
  validateTheme(config.theme, config.motion);

  const foundation = ["utils", "motion", "tokens", "styles"];
  if (motion !== "css") foundation.push(`motion-adapter-${motion}`);
  const items = await resolveTree(config.registry, foundation, cwd);
  const lock = readLock(cwd, config);
  const records = prepareItems(cwd, config, config.registry, items, lock);
  writeConfig(cwd, config);
  logger.success(`Wrote ${CONFIG_FILE}`);
  for (const [i, item] of items.entries()) {
    const record = records[i]!;
    record.direct = true;
    const { written } = await writeItem(cwd, item, config, { yes: options.yes }, record);
    if (record.files.length) lock.set(item.name, record);
    for (const path of written) logger.success(path);
  }

  saveLock(cwd, lock);
  writeThemeToCss(cwd, config);
  logger.success(`Added theme (${seed}, ${variant}) to ${css}`);

  if (options.install !== false) {
    await installDependencies(cwd, project.packageManager, items.flatMap((item) => item.dependencies));
  }

  logger.info("");
  logger.success("Expressive is ready. Add components with `npx @grenishrai/expressive add button`.");
  if (font !== "Roboto Flex" || project.framework !== "next") {
    logger.dim(`Remember to load the "${font}" font (e.g. next/font, @fontsource-variable, or a <link>).`);
  }
  result({ css, motion, theme: config.theme, items: items.map((item) => item.name), shadcn: mode, skills: await setupSkills(options) });
  return config;
}

export function registerInit(program: Command) {
  program
    .command("init")
    .description("set up Expressive: config, tokens, motion layer and theme")
    .option("-y, --yes", "accept defaults, no prompts", false)
    .option("--shadcn <mode>", "register the namespace or bridge colors (register, bridge)")
    .option("--skills", "install the skill in detected project agent folders")
    .option("--no-skills", "skip agent setup")
    .option("--seed <hex>", "seed color for the color scheme")
    .option("--variant <scheme>", `color scheme (${Object.keys(schemeVariants).join(", ")})`)
    .option("--font <family>", "font family")
    .option("--motion <engine>", "motion engine (css, motion, gsap)")
    .option("--scheme <scheme>", "motion scheme (expressive, standard, fluid)")
    .option("--shape <scale>", "corner scale (expressive, soft, sharp)")
    .option("--css <file>", "CSS entry that imports Tailwind")
    .option("--no-install", "don't install npm dependencies")
    .option("-r, --registry <url|path>", "registry URL or local directory", DEFAULT_REGISTRY)
    .option("-c, --cwd <path>", "project directory", process.cwd())
    .action(async (options: InitOptions) => {
      await init(options);
    });
}
