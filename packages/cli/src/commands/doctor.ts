import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { builtinModules } from "node:module";
import { join } from "node:path";
import type { Command } from "commander";
import pc from "picocolors";
import { CONFIG_FILE, type Config, readConfig } from "../utils/config";
import { currentEngine, motionTokens, prepareSwitch } from "../utils/engine";
import { installPackages, packageName } from "../utils/install";
import { LOCK, readLock } from "../utils/lock";
import { logger } from "../utils/logger";
import { result } from "../utils/output";
import { detectPackageManager, installedPackage, pathAliases, readPackageJson } from "../utils/project";
import { fetchIndex, resolveTree } from "../utils/registry";
import { applyThemeCss, cssImports, END, importStyles, START, stylesImport, themeBlock } from "../utils/theme";
import { writeItems } from "../utils/write";

export interface DoctorCheck {
  id: string;
  status: "pass" | "warn" | "fail" | "fixed";
  message: string;
  hint?: string;
}

export interface DoctorReport {
  /** No check failed. Warnings are fine. */
  ok: boolean;
  checks: DoctorCheck[];
}

/** What a check found. `fix` repairs it and is only there when that's safe to do without asking. */
interface Finding extends Omit<DoctorCheck, "id"> {
  fix?: () => void | Promise<void>;
}

const pass = (message: string): Finding => ({ status: "pass", message });

function checkVersion(cwd: string, name: string, label: string, major: number): Finding {
  const pkg = readPackageJson(cwd);
  const range = { ...pkg.dependencies, ...pkg.devDependencies }[name];
  const version = installedPackage(cwd, name)?.version ?? range;
  if (!version) return { status: "fail", message: `${label} isn't installed`, hint: `Expressive needs ${label} ${major}.` };
  const found = Number(version.match(/\d+/)?.[0]);
  // Ranges like "latest" or "catalog:" say nothing until the packages are installed.
  if (Number.isNaN(found)) return { status: "warn", message: `Can't tell which ${label} version "${version}" is`, hint: "Install your packages, then run doctor again." };
  if (found < major) return { status: "fail", message: `${label} ${version} is too old`, hint: `Expressive needs ${label} ${major} or newer.` };
  return pass(`${label} ${version}`);
}

function checkStyles(cwd: string, config: Config): Finding {
  const file = join(cwd, config.css);
  if (!existsSync(file)) return { status: "fail", message: `${config.css} doesn't exist`, hint: `Point "css" in ${CONFIG_FILE} at the CSS file that imports Tailwind.` };
  const css = readFileSync(file, "utf8");
  const imports = cssImports(css);
  const tailwind = imports.find((entry) => entry.path === "tailwindcss");
  if (!tailwind) return { status: "fail", message: `${config.css} doesn't import Tailwind`, hint: 'Add `@import "tailwindcss";` at the top.' };
  if (!existsSync(join(cwd, config.dirs.styles, "expressive.css"))) {
    return { status: "fail", message: `expressive.css is missing from ${config.dirs.styles}`, hint: "Run `npx @grenishrai/expressive add styles`." };
  }
  const path = stylesImport(cwd, config);
  const styles = imports.find((entry) => entry.path === path);
  const fix = () => writeFileSync(file, importStyles(css, cwd, config));
  if (!styles) return { status: "fail", message: `${config.css} doesn't import ${path}`, fix };
  if (styles.start < tailwind.start) return { status: "fail", message: `${path} is imported before Tailwind, which overrides it`, fix };
  return pass(`${config.css} imports Tailwind, then ${path}`);
}

function checkTheme(cwd: string, config: Config): Finding {
  const file = join(cwd, config.css);
  if (!existsSync(file)) return { status: "fail", message: `No theme: ${config.css} doesn't exist` };
  const css = readFileSync(file, "utf8");
  const starts = css.split(START).length - 1;
  const ends = css.split(END).length - 1;
  if (starts !== ends || starts > 1) {
    return {
      status: "fail",
      message: `${config.css} has ${starts} theme start and ${ends} theme end markers`,
      hint: `Keep one ${START} … ${END} block and delete the rest.`,
    };
  }
  const fix = () => writeFileSync(file, applyThemeCss(css, cwd, config));
  const block = themeBlock(css);
  if (!block) return { status: "fail", message: `${config.css} has no generated theme`, fix };
  const expected = applyThemeCss(css, cwd, config);
  const { start, end } = themeBlock(expected)!;
  // Compared without layout, so running a formatter over the file doesn't count as a change.
  const flat = (text: string) => text.replace(/["']/g, '"').replace(/\s+/g, "").toLowerCase();
  if (flat(css.slice(block.start, block.end)) !== flat(expected.slice(start, end))) {
    return { status: "warn", message: `The theme in ${config.css} doesn't match ${CONFIG_FILE}`, hint: "`--fix` regenerates it and replaces edits between the markers.", fix };
  }
  return pass(`The theme in ${config.css} is up to date`);
}

function checkAliases(cwd: string, config: Config): Finding {
  const aliases = Object.entries(config.aliases) as Array<[keyof Config["aliases"], string]>;
  if (!aliases.length) return pass("Uses relative imports");
  const paths = pathAliases(cwd);
  const normal = (path: string) => join(path).split("\\").join("/").replace(/\/$/, "");
  for (const [target, alias] of aliases) {
    const matches = paths.filter(({ prefix }) => alias.startsWith(prefix));
    // Something like @acme/ui is a workspace package instead of a path.
    const name = alias.split("/").slice(0, alias.startsWith("@") ? 2 : 1).join("/");
    if (!matches.length && installedPackage(cwd, name)) continue;
    if (!matches.length) return { status: "fail", message: `No path in tsconfig.json matches "${alias}"`, hint: `Add one to compilerOptions.paths, or change aliases.${target} in ${CONFIG_FILE}.` };
    const dirs = matches.map(({ prefix, dir }) => normal(dir + alias.slice(prefix.length)));
    if (!dirs.includes(normal(config.dirs[target]))) {
      return { status: "fail", message: `"${alias}" points at ${dirs[0]}, but the files are in ${config.dirs[target]}`, hint: `Make aliases.${target} and dirs.${target} in ${CONFIG_FILE} agree.` };
    }
  }
  return pass("Import aliases match tsconfig.json");
}

function checkMotion(cwd: string, config: Config, registry: string): Finding {
  const path = motionTokens(config);
  const engine = currentEngine(cwd, config);
  if (!engine) return { status: "fail", message: `${path} is missing`, hint: "Run `npx @grenishrai/expressive add motion`." };
  if (engine === "custom") return pass(`${path} uses its own motion adapter`);
  const adapter = join(config.dirs.lib, "adapters", `${config.motion}.ts`);
  const missing = !existsSync(join(cwd, adapter));
  if (engine === config.motion && !missing) return pass(`Motion runs on the ${engine} engine`);
  return {
    status: "fail",
    message: missing ? `${adapter} is missing` : `${path} uses the ${engine} engine, but ${CONFIG_FILE} says ${config.motion}`,
    async fix() {
      // The CSS adapter is part of the motion tokens.
      const items = await resolveTree(registry, [config.motion === "css" ? "motion" : `motion-adapter-${config.motion}`], cwd);
      writeItems(cwd, items, config, { keep: true }, { direct: (name) => name.startsWith("motion-adapter-") });
      prepareSwitch(cwd, config, config.motion)();
    },
  };
}

function checkLock(cwd: string, config: Config): Finding {
  try {
    const { size } = readLock(cwd, config);
    if (size) return pass(`${LOCK} tracks ${size} ${size === 1 ? "item" : "items"}`);
    return { status: "warn", message: "Installed files aren't tracked yet", hint: "Run `npx @grenishrai/expressive update --adopt`, so `update` and `remove` know them." };
  } catch (error) {
    return { status: "fail", message: (error as Error).message };
  }
}

/** Packages imported by the files Expressive installed. */
function importedPackages(cwd: string, config: Config) {
  const aliases = Object.values(config.aliases);
  const names = new Set<string>();
  for (const dir of new Set([config.dirs.components, config.dirs.lib, config.dirs.tokens])) {
    if (!existsSync(join(cwd, dir))) continue;
    for (const file of readdirSync(join(cwd, dir), { recursive: true, encoding: "utf8" })) {
      if (!/\.tsx?$/.test(file)) continue;
      const source = readFileSync(join(cwd, dir, file), "utf8");
      for (const [, specifier] of source.matchAll(/^(?:import|export)\s*(?:[\w*{][^"';=()]*?\bfrom\s*)?["']([^"'\n]+)["']/gm)) {
        if (/^[.#/~]|^@\//.test(specifier!) || aliases.some((alias) => specifier!.startsWith(alias))) continue;
        const name = specifier!.split("/").slice(0, specifier!.startsWith("@") ? 2 : 1).join("/");
        if (!specifier!.startsWith("node:") && !builtinModules.includes(name)) names.add(name);
      }
    }
  }
  return [...names].sort();
}

function checkDependencies(cwd: string, config: Config, registry: string): Finding {
  const pkg = readPackageJson(cwd);
  const listed = { ...pkg.dependencies, ...pkg.devDependencies };
  const missing = importedPackages(cwd, config).filter((name) => !(name in listed) && !installedPackage(cwd, name));
  if (!missing.length) return pass("Every package the components import is installed");
  return {
    status: "fail",
    message: `Missing packages: ${missing.join(", ")}`,
    async fix() {
      // The registry knows which versions the components were written for.
      const index = await fetchIndex(registry, cwd).catch(() => []);
      const specs = index.flatMap((entry) => entry.dependencies ?? []);
      await installPackages(cwd, detectPackageManager(cwd), missing.map((name) => specs.find((spec) => packageName(spec) === name) ?? name));
    },
  };
}

export interface DoctorOptions {
  cwd: string;
  fix?: boolean;
  registry?: string;
}

/** Check a project's setup, and with `fix` repair what can be repaired. Prints nothing. */
export async function runDoctor({ cwd, fix, registry }: DoctorOptions): Promise<DoctorReport> {
  const checks: DoctorCheck[] = [];
  async function check(id: string, find: () => Finding) {
    let { fix: repair, ...result } = find();
    if (repair && fix) {
      try {
        await repair();
        const after = find();
        result = after.status === "pass" ? { ...after, status: "fixed" } : after;
      } catch (error) {
        result.hint = `Couldn't fix it: ${(error as Error).message}`;
      }
    } else if (repair) result.hint ??= "Run `npx @grenishrai/expressive doctor --fix`.";
    checks.push({ id, status: result.status, message: result.message, ...(result.hint && { hint: result.hint }) });
  }

  let config: Config | undefined;
  await check("config", () => {
    try {
      config = readConfig(cwd);
      return pass(`${CONFIG_FILE} is valid`);
    } catch (error) {
      return { status: "fail", message: (error as Error).message };
    }
  });
  await check("react", () => checkVersion(cwd, "react", "React", 19));
  await check("tailwind", () => checkVersion(cwd, "tailwindcss", "Tailwind CSS", 4));
  if (config) {
    const settings = config;
    const source = registry ?? settings.registry;
    await check("styles", () => checkStyles(cwd, settings));
    await check("theme", () => checkTheme(cwd, settings));
    await check("aliases", () => checkAliases(cwd, settings));
    await check("motion", () => checkMotion(cwd, settings, source));
    await check("lock", () => checkLock(cwd, settings));
    await check("dependencies", () => checkDependencies(cwd, settings, source));
  }
  return { ok: checks.every((result) => result.status !== "fail"), checks };
}

const marks = { pass: pc.green("✔"), fixed: pc.green("✔"), warn: pc.yellow("!"), fail: pc.red("✖") };

export function registerDoctor(program: Command) {
  program
    .command("doctor")
    .description("check the setup: versions, CSS imports, theme, aliases, motion engine and packages")
    .option("--fix", "repair what can be repaired safely")
    .option("-r, --registry <url|path>", "registry to repair from")
    .option("-c, --cwd <path>", "project directory", process.cwd())
    .action(async (options: DoctorOptions) => {
      const report = await runDoctor(options);
      result(report);
      const { ok, checks } = report;
      for (const { status, message, hint } of checks) {
        logger.info(`${marks[status]} ${status === "fixed" ? "Fixed: " : ""}${message}`);
        if (hint) logger.dim(`  ${hint}`);
      }
      const count = (status: DoctorCheck["status"]) => checks.filter((check) => check.status === status).length;
      logger.info("");
      if (ok) logger.success(count("warn") ? `No problems, ${count("warn")} to look at` : "Everything is set up correctly");
      else logger.error(`${count("fail")} ${count("fail") === 1 ? "problem" : "problems"} found`);
      if (!ok) process.exitCode = 1;
    });
}
