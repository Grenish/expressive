import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Command } from "commander";
import type { SchemeVariant } from "@/registry/tokens/colors";
import type { MotionScheme } from "@/registry/tokens/motion";
import {
  type Config,
  type MotionEngine,
  type ShapeScale,
  validateTheme,
  readConfig,
  writeConfig,
} from "../utils/config";
import { CliError, logger } from "../utils/logger";
import { writeThemeToCss } from "../utils/theme";
import { transform } from "../utils/transform";
import { projectPath } from "../utils/write";
import { add } from "./add";

interface ThemeOptions {
  cwd: string;
  seed?: string;
  variant?: SchemeVariant;
  contrast?: string;
  font?: string;
  brandFont?: string;
  plainFont?: string;
  registry?: string;
  shape?: ShapeScale;
  scheme?: MotionScheme;
  motion?: MotionEngine;
  install?: boolean;
}

/** Point tokens/motion.ts at another engine by rewriting only its adapter export. */
function switchEngine(cwd: string, config: Config, engine: MotionEngine) {
  const tokensDir = config.dirs.tokens;
  const file = projectPath(cwd, join(tokensDir, "motion.ts"));
  if (!existsSync(file)) throw new CliError(`${join(tokensDir, "motion.ts")} not found. Run \`npx @grenishrai/expressive init\` first.`);
  const source = readFileSync(file, "utf8");
  const path = join(tokensDir, "motion.ts");
  const line = 'export { adapter } from "@/registry/lib/adapters/css";';
  const previous = transform(line, path, config);
  if (!source.split(/\r?\n/).includes(previous)) {
    throw new CliError(path + " has a custom adapter export. Update it manually before switching engines.");
  }
  const replacement = transform(line, path, { ...config, motion: engine });
  writeFileSync(file, source.replace(/^export \{ adapter \} from "[^"]+";$/gm, (match) => match === previous ? replacement : match));
  logger.success(`Switched ${join(tokensDir, "motion.ts")} to the ${engine} engine`);
}

export async function theme(options: ThemeOptions) {
  const config = readConfig(options.cwd);
  const next = { ...config.theme };
  if (options.seed !== undefined) next.seed = options.seed.replace(/^#?/, "#");
  if (options.variant !== undefined) next.variant = options.variant;
  if (options.contrast !== undefined) next.contrast = options.contrast.trim() ? Number(options.contrast) : NaN;
  next.font = {
    brand: options.brandFont ?? options.font ?? next.font.brand,
    plain: options.plainFont ?? options.font ?? next.font.plain,
  };
  if (options.shape !== undefined) next.shape = options.shape;
  if (options.scheme !== undefined) next.motionScheme = options.scheme;
  const engine = options.motion ?? config.motion;
  validateTheme(next, engine);

  const updated = { ...config, motion: engine, theme: next };
  if (engine !== config.motion) {
    // Compare dependencies against the current engine until its export has been switched.
    if (engine !== "css") {
      await add([`motion-adapter-${engine}`], {
        cwd: options.cwd, yes: true, install: options.install, registry: options.registry,
      });
    }
    switchEngine(options.cwd, config, engine);
  }
  writeThemeToCss(options.cwd, updated);
  writeConfig(options.cwd, updated);
  logger.success(`Regenerated theme in ${config.css} (${next.seed}, ${next.variant}, motion: ${next.motionScheme ?? "expressive"})`);
}

export function registerTheme(program: Command) {
  program
    .command("theme")
    .description("regenerate theme CSS variables (seed color, scheme, contrast, font, corners, motion)")
    .option("--seed <hex>", "seed color")
    .option("--variant <scheme>", "color scheme, e.g. expressive, tonal-spot, vibrant")
    .option("--contrast <level>", "contrast level from -1 to 1")
    .option("--font <family>", "font family")
    .option("--brand-font <family>", "override the brand font")
    .option("--plain-font <family>", "override the plain font")
    .option("-r, --registry <url|path>", "registry for motion adapters")
    .option("--shape <scale>", "corner scale (expressive, soft, sharp)")
    .option("--scheme <scheme>", "motion scheme (expressive, standard, fluid)")
    .option("--motion <engine>", "switch motion engine (css, motion, gsap)")
    .option("--no-install", "don't install npm dependencies")
    .option("-c, --cwd <path>", "project directory", process.cwd())
    .action(async (options: ThemeOptions) => {
      await theme(options);
    });
}
