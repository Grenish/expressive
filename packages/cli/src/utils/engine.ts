import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Config, MotionEngine } from "./config";
import { hash, portable, readLock, saveLock } from "./lock";
import { CliError } from "./logger";

/** The adapter export in tokens/motion.ts, up to the engine's name. Formatters may have changed its quotes. */
const ADAPTER_EXPORT = /^(export\s*\{\s*adapter\s*\}\s*from\s*["'][^"'\n]*adapters\/)(css|motion|gsap)(?=["'])/m;

export const motionTokens = (config: Config) => join(config.dirs.tokens, "motion.ts");

/** The engine tokens/motion.ts uses: undefined when the file is missing, "custom" for an adapter of the project's own. */
export function currentEngine(cwd: string, config: Config): MotionEngine | "custom" | undefined {
  const file = join(cwd, motionTokens(config));
  if (!existsSync(file)) return undefined;
  return (readFileSync(file, "utf8").match(ADAPTER_EXPORT)?.[2] as MotionEngine | undefined) ?? "custom";
}

/**
 * Point tokens/motion.ts at another engine by rewriting only its adapter export.
 * Checks the file right away and returns the write, so a custom adapter stops the command before it changes anything.
 */
export function prepareSwitch(cwd: string, config: Config, engine: MotionEngine) {
  const path = motionTokens(config);
  const current = currentEngine(cwd, config);
  if (!current) throw new CliError(`${path} not found. Run \`npx @grenishrai/expressive init\` first.`);
  if (current === "custom") {
    throw new CliError(`${path} has a custom adapter export. Point it at the ${engine} adapter yourself, then set "motion": "${engine}" in expressive.json.`);
  }
  return () => {
    const file = join(cwd, path);
    const change = (source: string) => source.replace(ADAPTER_EXPORT, `$1${engine}`);
    // The engine is a setting, not a local edit, so the version `update` compares with changes too.
    const lock = readLock(cwd, config);
    const tracked = lock.get("motion")?.files.find((entry) => entry.destination === portable(path));
    if (tracked) {
      tracked.base = change(tracked.base);
      tracked.hash = hash(tracked.base);
      saveLock(cwd, lock);
    }
    writeFileSync(file, change(readFileSync(file, "utf8")));
    return path;
  };
}
