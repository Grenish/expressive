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
import { hash, portable, readLock, saveLock } from "../utils/lock";
import { checkedPath } from "../utils/safety";
import { result } from "../utils/output";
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

/** The adapter export in tokens/motion.ts, up to the engine's name. Formatters may have changed its quotes. */
const ADAPTER_EXPORT = /^(export\s*\{\s*adapter\s*\}\s*from\s*["'][^"'\n]*adapters\/)(?:css|motion|gsap)(?=["'])/m;

/**
 * Point tokens/motion.ts at another engine by rewriting only its adapter export.
 * Checks the file right away and returns the write, so a custom adapter stops the command before it changes anything.
 */
function prepareSwitch(cwd: string, config: Config, engine: MotionEngine) {
  const path = join(config.dirs.tokens, "motion.ts");
  const file = checkedPath(cwd, path);
  if (!existsSync(file)) throw new CliError(`${path} not found. Run \`npx @grenishrai/expressive init\` first.`);
  const source = readFileSync(file, "utf8");
  if (!ADAPTER_EXPORT.test(source)) {
    throw new CliError(`${path} has a custom adapter export. Point it at the ${engine} adapter yourself, then set "motion": "${engine}" in expressive.json.`);
  }
  return () => {
    const lock = readLock(cwd, config);
    const tracked = lock.get("motion")?.files.find((entry) => entry.destination === portable(path));
    if (tracked) {
      tracked.base = tracked.base.replace(ADAPTER_EXPORT, `$1${engine}`);
      tracked.hash = hash(tracked.base);
      saveLock(cwd, lock);
    }
    writeFileSync(file, source.replace(ADAPTER_EXPORT, `$1${engine}`));
    logger.success(`Switched ${path} to the ${engine} engine`);
  };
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
    const switchEngine = prepareSwitch(options.cwd, config, engine);
    if (engine !== "css") {
      await add([`motion-adapter-${engine}`], {
        cwd: options.cwd, yes: true, keep: true, install: options.install, registry: options.registry,
      });
    }
    switchEngine();
  }
  writeThemeToCss(options.cwd, updated);
  writeConfig(options.cwd, updated);
  result({ css: updated.css, theme: next, motion: engine });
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
