import { dirname, join, relative, win32 } from "node:path";
import type { Config, Target } from "./config";
import { CliError } from "./logger";

const ENGINES = { css: "css", motion: "motion", gsap: "gsap" } as const;

/**
 * Project-relative path a registry file is written to. The registry's part can't
 * leave the configured dir. The dir itself is the project's choice, and in a
 * monorepo it often points at a shared package outside `cwd`.
 */
export function targetPath(config: Config, target: Target, path: string) {
  if (!["components", "lib", "tokens", "styles"].includes(target) || typeof path !== "string" ||
      !path || win32.isAbsolute(path) || path.split(/[\\/]/).includes("..")) {
    throw new CliError("Unsafe registry path: " + path);
  }
  return join(config.dirs[target], path);
}

function importFor(config: Config, fromFile: string, target: Exclude<Target, "styles">, subpath: string) {
  const alias = config.aliases[target];
  if (alias) return `${alias.replace(/\/$/, "")}/${subpath}`;
  let specifier = relative(dirname(fromFile), join(config.dirs[target], subpath)).split("\\").join("/");
  if (!specifier.startsWith(".")) specifier = `./${specifier}`;
  return specifier;
}

/**
 * Turn registry source into project source:
 * - `@/registry/{tokens,lib,components}/x` → the project's aliases (or relative paths)
 * - strip `"use client"` when the project has no React Server Components
 * - point `tokens/motion.ts` at the configured motion engine
 */
export function transform(content: string, outFile: string, config: Config): string {
  let result = content.replace(/@\/registry\/(tokens|lib|components)\/([\w./-]+)/g, (_, target: Exclude<Target, "styles">, subpath: string) =>
    importFor(config, outFile, target, subpath),
  );

  if (!config.rsc) result = result.replace(/^"use client";\r?\n\r?\n?/, "");

  if (outFile.endsWith(join("motion.ts")) && /export \{ adapter \} from/.test(result)) {
    const engine = ENGINES[config.motion];
    result = result.replace(
      /export \{ adapter \} from "[^"]+";/,
      `export { adapter } from "${importFor(config, outFile, "lib", `adapters/${engine}`)}";`,
    );
  }
  return result;
}
