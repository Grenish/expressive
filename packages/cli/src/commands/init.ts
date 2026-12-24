import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import type { Command } from "commander";
import { isSoftScheme } from "@/registry/tokens/motion";
import { DEFAULT_SEED } from "@/registry/tokens/theme";
import { CONFIG_FILE, type Config, DEFAULT_REGISTRY, type MotionEngine, validateTheme, writeConfig } from "../utils/config";
import { installDependencies } from "../utils/install";
import { prepareItems, readLock } from "../utils/lock";
import { CliError, logger } from "../utils/logger";
import { result } from "../utils/output";
import { detectProject } from "../utils/project";
import { isInteractive, progress } from "../utils/prompt";
import { resolveTree } from "../utils/registry";
import { printTheme } from "../utils/report";
import { checkedPath } from "../utils/safety";
import { shadcnMode } from "../utils/shadcn";
import { writeThemeToCss } from "../utils/theme";
import { addThemeFlags, applyFlags, expandFlags, type ThemeFlags, type ThemeSources } from "../utils/theme-flags";
import { askEngine, askFont, askScheme, askSeed, askShape, askVariant } from "../utils/theme-prompts";
import { askToReplace, writeItems } from "../utils/write";
import { askSkills, skills } from "./skills";

export interface InitOptions extends ThemeFlags, ThemeSources {
  cwd: string;
  yes?: boolean;
  shadcn?: string;
  skills?: boolean;
  install?: boolean;
  registry?: string;
  css?: string;
}

const DEFAULT_FONT = "Roboto Flex";
const defaultTheme: Config["theme"] = {
  seed: DEFAULT_SEED,
  variant: "expressive",
  contrast: 0,
  font: { brand: DEFAULT_FONT, plain: DEFAULT_FONT },
  shape: "expressive",
  motionScheme: "expressive",
};

/** Ask for the main settings that weren't passed as flags. */
async function askMissing(flags: ThemeFlags): Promise<ThemeFlags> {
  const answers = { ...flags };
  answers.seed ??= await askSeed(DEFAULT_SEED);
  answers.variant ??= await askVariant("expressive");
  if (!flags.brandFont && !flags.plainFont) {
    answers.font ??= await askFont("Font family (any variable font, e.g. Geist, Inter, Roboto Flex)", DEFAULT_FONT);
  }
  answers.scheme ??= await askScheme("expressive");
  answers.motion ??= await askEngine(answers.scheme, "css");
  answers.shape ??= await askShape("expressive");
  return answers;
}

export async function init(options: InitOptions) {
  const { cwd } = options;
  if (!existsSync(join(cwd, "package.json"))) throw new CliError("No package.json found. Run this inside your project.");

  const mode = await shadcnMode(cwd, options.shadcn, options.yes);
  if (mode === "register") {
    result({ shadcn: mode, skills: (await askSkills(options)) ? await skills(options) : undefined });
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

  const given = await expandFlags<ThemeFlags & ThemeSources>(options, cwd);
  const flags = options.yes || !isInteractive() ? given : await askMissing(given);
  const theme = applyFlags(defaultTheme, flags);
  const motion: MotionEngine = flags.motion ?? (theme.motionScheme && isSoftScheme(theme.motionScheme) ? "motion" : "css");
  validateTheme(theme, motion);

  const base = project.alias?.dir ?? project.defaultDir;
  const prefix = project.alias?.prefix;
  const config: Config = {
    $schema: "https://expressive.grenishrai.pro/schema.json",
    registry: options.registry ?? DEFAULT_REGISTRY,
    shadcn: mode === "bridge" || undefined,
    framework: project.framework,
    rsc: project.rsc,
    css,
    motion,
    theme,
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
  const foundation = ["utils", "motion", "tokens", "styles"];
  if (motion !== "css") foundation.push(`motion-adapter-${motion}`);
  const items = await progress("Reading the registry", () => resolveTree(config.registry, foundation, cwd));
  // Stops here when a file belongs to another item.
  prepareItems(cwd, config, items, readLock(cwd, config));
  const replace = await askToReplace(cwd, items, config, { yes: options.yes });
  const withSkills = await askSkills(options);
  writeConfig(cwd, config);
  logger.success(`Wrote ${CONFIG_FILE}`);
  const { written } = writeItems(cwd, items, config, { replace }, { direct: () => true });
  for (const path of written) logger.success(path);

  writeThemeToCss(cwd, config);
  logger.success(`Added theme (${theme.seed}, ${theme.variant}) to ${css}`);

  if (options.install !== false) {
    await installDependencies(cwd, project.packageManager, items.flatMap((item) => item.dependencies));
  }

  printTheme(theme);
  logger.info("");
  logger.success("Expressive is ready. Add components with `npx @grenishrai/expressive add button`.");
  const fonts = [...new Set([theme.font.brand, theme.font.plain])];
  if (project.framework !== "next" || fonts.some((font) => font !== DEFAULT_FONT)) {
    logger.dim(`Remember to load ${fonts.map((font) => `"${font}"`).join(" and ")} (e.g. next/font, @fontsource-variable, or a <link>).`);
  }
  result({
    css, motion, theme, items: items.map((item) => item.name), shadcn: mode,
    skills: withSkills ? await skills(options) : undefined,
  });
  return config;
}

export function registerInit(program: Command) {
  const command = program
    .command("init")
    .description("set up Expressive: config, tokens, motion layer and theme")
    .option("-y, --yes", "accept defaults, no prompts", false);
  addThemeFlags(command)
    .option("--shadcn <mode>", "next to shadcn: only register the namespace, or share one palette (register, bridge)")
    .option("--skills", "install the agent skill in the project's agent folders")
    .option("--no-skills", "don't ask about the agent skill")
    .option("--css <file>", "CSS entry that imports Tailwind")
    .option("--no-install", "don't install npm dependencies")
    .option("-r, --registry <url|path>", "registry URL or local directory", DEFAULT_REGISTRY)
    .option("-c, --cwd <path>", "project directory", process.cwd())
    .action(async (options: InitOptions) => {
      await init(options);
    });
}
