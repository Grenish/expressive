import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { type Command, Option } from "commander";
import { type Config, type MotionEngine, readConfig, validateTheme, writeConfig } from "../utils/config";
import { prepareSwitch } from "../utils/engine";
import { EXPORT_FORMATS, type ExportFormat, exportTheme, type Mode } from "../utils/export";
import { CliError, logger } from "../utils/logger";
import { jsonMode, result } from "../utils/output";
import { isInteractive, select } from "../utils/prompt";
import { printTheme } from "../utils/report";
import { writeThemeToCss } from "../utils/theme";
import { addThemeFlags, applyFlags, expandFlags, type ThemeFlags, type ThemeSources } from "../utils/theme-flags";
import { editTheme } from "../utils/theme-prompts";
import { add } from "./add";

interface ThemeOptions extends ThemeFlags, ThemeSources {
  cwd: string;
  yes?: boolean;
  registry?: string;
  install?: boolean;
}

/** Ask for every setting and show the result, until it's the one to keep. */
async function studio(config: Config) {
  let theme = config.theme;
  let motion: MotionEngine = config.motion;
  for (;;) {
    const flags = await editTheme(theme, motion);
    theme = applyFlags(theme, flags);
    motion = flags.motion ?? motion;
    printTheme(theme);
    logger.info("");
    const next = await select({
      message: "Use this theme?",
      options: [
        { value: "apply", label: "Yes, write it" },
        { value: "edit", label: "Change something" },
        { value: "cancel", label: "No, keep the current one" },
      ],
    });
    if (next === "cancel") throw new CliError("Cancelled.");
    if (next === "apply") return { theme, motion };
  }
}

export async function theme(options: ThemeOptions) {
  const { cwd, yes, registry, install, ...given } = options;
  const config = readConfig(cwd);
  const edit = Object.keys(given).length === 0 && !yes && isInteractive();
  const flags = edit ? {} : await expandFlags(given, cwd);
  const next = edit ? await studio(config) : { theme: applyFlags(config.theme, flags), motion: flags.motion ?? config.motion };
  validateTheme(next.theme, next.motion);

  const updated = { ...config, ...next };
  if (next.motion !== config.motion) {
    const switchEngine = prepareSwitch(cwd, config, next.motion);
    if (next.motion !== "css") await add([`motion-adapter-${next.motion}`], { cwd, yes: true, keep: true, install, registry });
    logger.success(`Switched ${switchEngine()} to the ${next.motion} engine`);
  }
  writeThemeToCss(cwd, updated);
  writeConfig(cwd, updated);
  if (!edit) printTheme(next.theme);
  const { seed, variant, motionScheme = "expressive" } = next.theme;
  logger.success(`Regenerated theme in ${config.css} (${seed}, ${variant}, motion: ${motionScheme})`);
  result({ css: config.css, motion: next.motion, theme: next.theme });
}

interface ExportOptions {
  cwd: string;
  format: ExportFormat;
  mode?: Mode;
  out?: string;
}

export function themeExport({ cwd, format, mode, out }: ExportOptions) {
  if (mode && format !== "dtcg") throw new CliError("--mode only works with --format dtcg.");
  const output = exportTheme(readConfig(cwd).theme, format, mode);
  if (!out) {
    // The other formats are JSON already.
    if (jsonMode() && format === "css") result({ css: output });
    else process.stdout.write(output);
    return;
  }
  const file = resolve(cwd, out);
  try {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, output);
  } catch (error) {
    throw new CliError(`Can't write ${out}: ${(error as Error).message}`);
  }
  logger.success(`Wrote ${out}`);
  result({ written: out });
}

export function registerTheme(program: Command) {
  const command = program
    .command("theme")
    .description("change the theme and regenerate its CSS variables (no flags: edit it step by step)")
    // `theme export --cwd x` must reach export, not theme.
    .enablePositionalOptions();
  addThemeFlags(command)
    .option("-y, --yes", "skip the questions and regenerate the theme from expressive.json")
    .option("--no-install", "don't install npm dependencies")
    .option("-r, --registry <url|path>", "registry for motion adapters")
    .option("-c, --cwd <path>", "project directory", process.cwd())
    .action((options: ThemeOptions) => theme(options));

  command
    .command("export")
    .description("print the theme as design tokens, JSON or CSS")
    .addOption(new Option("--format <format>", "dtcg (W3C design tokens), json or css").choices(EXPORT_FORMATS).default("dtcg"))
    .addOption(new Option("--mode <mode>", "dtcg only: one mode per file, as Figma imports them").choices(["light", "dark"]))
    .option("-o, --out <file>", "write to a file instead of the terminal")
    .option("-c, --cwd <path>", "project directory", process.cwd())
    .action((options: ExportOptions) => themeExport(options));
}
