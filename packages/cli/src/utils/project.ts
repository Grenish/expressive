import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { parse } from "jsonc-parser";

export type PackageManager = "pnpm" | "npm" | "yarn" | "bun";

export interface ProjectInfo {
  framework: "next" | "remix" | "react-router" | "tanstack-start" | "laravel" | "astro" | "vite" | "unknown";
  rsc: boolean;
  srcDir: boolean;
  /** Default source root when tsconfig defines no path alias (e.g. `"src/"`, `"resources/js/"`, `""`). */
  defaultDir: string;
  packageManager: PackageManager;
  tailwindV4: boolean;
  css?: string;
  /** e.g. `{ prefix: "@/", dir: "src/" }` from tsconfig `"@/*": ["./src/*"]`. */
  alias?: { prefix: string; dir: string };
}

function readJson(file: string): any {
  try {
    return parse(readFileSync(file, "utf8"));
  } catch {
    return undefined;
  }
}

export function readPackageJson(cwd: string): { dependencies?: Record<string, string>; devDependencies?: Record<string, string> } {
  return readJson(join(cwd, "package.json")) ?? {};
}

/** Find a package the way Node does: in `node_modules` here or in a parent directory. */
export function installedPackage(cwd: string, name: string): { version?: string } | undefined {
  for (let dir = resolve(cwd); ; dir = dirname(dir)) {
    const file = join(dir, "node_modules", name, "package.json");
    if (existsSync(file)) return readJson(file) ?? {};
    if (dirname(dir) === dir) return undefined;
  }
}

export function detectPackageManager(cwd: string): PackageManager {
  const agent = process.env.npm_config_user_agent ?? "";
  for (let dir = resolve(cwd); ; dir = dirname(dir)) {
    if (existsSync(join(dir, "pnpm-lock.yaml"))) return "pnpm";
    if (existsSync(join(dir, "bun.lock")) || existsSync(join(dir, "bun.lockb"))) return "bun";
    if (existsSync(join(dir, "yarn.lock"))) return "yarn";
    if (existsSync(join(dir, "package-lock.json"))) return "npm";
    // Past the repository, a lockfile belongs to something else, such as one left in the home directory.
    if (dirname(dir) === dir || existsSync(join(dir, ".git"))) break;
  }
  if (agent.startsWith("pnpm")) return "pnpm";
  if (agent.startsWith("bun")) return "bun";
  if (agent.startsWith("yarn")) return "yarn";
  return "npm";
}

export const IGNORED = new Set(["node_modules", ".next", ".git", "dist", "build", ".output", ".vercel", ".turbo", "vendor", "storage"]);

function findCssFiles(dir: string, depth = 0, found: string[] = []): string[] {
  if (depth > 4) return found;
  for (const entry of readdirSync(dir)) {
    if (IGNORED.has(entry) || entry.startsWith(".")) continue;
    const path = join(dir, entry);
    const stat = statSync(path, { throwIfNoEntry: false });
    if (!stat) continue;
    if (stat.isDirectory()) findCssFiles(path, depth + 1, found);
    else if (entry.endsWith(".css")) found.push(path);
  }
  return found;
}

/** The CSS file that does `@import "tailwindcss"`. */
export function detectCssEntry(cwd: string): string | undefined {
  const file = findCssFiles(cwd).find((path) => /@import\s+["']tailwindcss["']/.test(readFileSync(path, "utf8")));
  return file && relative(cwd, file);
}

interface AliasOptions {
  baseUrl?: string;
  paths?: Record<string, string[]>;
  pathsDir?: string;
}

function resolveParent(file: string, specifier: string) {
  const require = createRequire(file);
  const candidates = [specifier, specifier + ".json", specifier + "/tsconfig.json"];
  if (!specifier.startsWith(".") && !isAbsolute(specifier)) {
    try {
      const pkg = require.resolve(specifier + "/package.json");
      const entry = readJson(pkg)?.tsconfig;
      if (typeof entry === "string") candidates.unshift(resolve(dirname(pkg), entry));
    } catch {
      // A package may expose only the config through its exports map.
    }
  }
  for (const candidate of candidates) {
    try {
      const path = require.resolve(candidate);
      if (path.endsWith(".json")) return path;
    } catch {
      continue;
    }
  }
}

function aliasOptions(file: string, visiting = new Set<string>()): AliasOptions {
  if (visiting.has(file)) return {};
  visiting.add(file);
  const config = readJson(file);
  const parents = Array.isArray(config?.extends) ? config.extends : [config?.extends];
  const options: AliasOptions = {};
  for (const parent of parents) {
    if (typeof parent !== "string") continue;
    const path = resolveParent(file, parent);
    if (path) Object.assign(options, aliasOptions(path, visiting));
  }
  visiting.delete(file);
  const own = config?.compilerOptions;
  if (typeof own?.baseUrl === "string") options.baseUrl = resolve(dirname(file), own.baseUrl);
  if (own?.paths) {
    options.paths = own.paths;
    options.pathsDir = dirname(file);
  }
  return options;
}

/** Every `"@/*": ["./src/*"]` style path, in order. A dir outside `cwd` starts with `../`. */
export function pathAliases(cwd: string) {
  const aliases: Array<{ prefix: string; dir: string }> = [];
  for (const name of ["tsconfig.json", "tsconfig.app.json", "jsconfig.json"]) {
    const { paths, pathsDir, baseUrl } = aliasOptions(resolve(cwd, name));
    if (!paths || !pathsDir) continue;
    for (const [key, targets] of Object.entries(paths)) {
      if (!key.endsWith("/*") || !Array.isArray(targets)) continue;
      for (const target of targets) {
        if (typeof target !== "string" || !target.endsWith("/*")) continue;
        const dir = relative(cwd, resolve(baseUrl ?? pathsDir, target.slice(0, -1)));
        // On another drive on Windows.
        if (isAbsolute(dir)) continue;
        aliases.push({ prefix: key.slice(0, -1), dir: dir ? dir.split(sep).join("/") + "/" : "" });
      }
    }
  }
  return aliases;
}

export function detectAlias(cwd: string): ProjectInfo["alias"] {
  return pathAliases(cwd).find(({ dir }) => dir.split("/")[0] !== "..");
}

export function detectProject(cwd: string): ProjectInfo {
  const pkg = readPackageJson(cwd);
  const deps = { ...pkg.dependencies, ...pkg.devDependencies };
  const has = (name: string) => name in deps;

  let framework: ProjectInfo["framework"] = "unknown";
  if (has("next")) framework = "next";
  else if (has("@tanstack/react-start")) framework = "tanstack-start";
  else if (has("laravel-vite-plugin") || existsSync(join(cwd, "artisan"))) framework = "laravel";
  else if (has("@remix-run/react")) framework = "remix";
  else if (has("@react-router/dev")) framework = "react-router";
  else if (has("astro")) framework = "astro";
  else if (has("vite")) framework = "vite";

  const srcDir = existsSync(join(cwd, "src"));
  const defaultDir =
    framework === "laravel" && existsSync(join(cwd, "resources/js"))
      ? "resources/js/"
      : srcDir
        ? "src/"
        : "";
  const rsc = framework === "next" && (existsSync(join(cwd, "app")) || existsSync(join(cwd, "src/app")));
  const css = detectCssEntry(cwd);
  const tailwindVersion = deps.tailwindcss?.replace(/^[^\d]*/, "");

  return {
    framework,
    rsc,
    srcDir,
    defaultDir,
    packageManager: detectPackageManager(cwd),
    tailwindV4: Boolean(css) || Boolean(tailwindVersion && Number.parseInt(tailwindVersion, 10) >= 4),
    css,
    alias: detectAlias(cwd),
  };
}
