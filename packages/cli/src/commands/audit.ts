import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { extname, join, relative, resolve, sep } from "node:path";
import type { Command } from "commander";
import pc from "picocolors";
import { colorRoles, toKebab } from "@/registry/tokens/colors";
import { type Config, readConfig } from "../utils/config";
import { CliError, logger } from "../utils/logger";
import { result } from "../utils/output";
import { IGNORED } from "../utils/project";
import { themeBlock } from "../utils/theme";

export interface AuditFinding {
  file: string;
  line: number;
  column: number;
  rule: string;
  message: string;
  suggestion?: string;
}

export interface AuditReport {
  filesScanned: number;
  findings: AuditFinding[];
}

interface Match {
  index: number;
  rule: string;
  message: string;
  suggestion?: string;
}

const EXTENSIONS = new Set([".tsx", ".jsx", ".ts", ".js", ".mjs", ".mdx", ".astro", ".html", ".css"]);
/** A comment with this in it skips its own line and the next one. With `-file` at the end it skips the file. */
const IGNORE = "expressive-audit-ignore";

// A class name starts after a quote, a space or a variant's colon, not in the middle of another word.
const BEFORE = String.raw`(?<![\w-])`;
const AFTER = String.raw`(?![\w-])`;
const COLOR_UTILITIES =
  "bg|text|border(?:-[xytrblse])?|divide|outline|ring(?:-offset)?|inset-ring|shadow|inset-shadow|drop-shadow|text-shadow|fill|stroke|from|via|to|accent|caret|decoration|placeholder";
const PALETTES =
  "slate|gray|zinc|neutral|stone|mauve|olive|mist|taupe|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose";

const PALETTE_CLASS = new RegExp(`${BEFORE}(${COLOR_UTILITIES})-(?:(${PALETTES})-(50|[1-9]00|950)|(black|white))${AFTER}`, "g");
const RAW_COLOR_CLASS = new RegExp(`${BEFORE}(?:${COLOR_UTILITIES})-\\[(?:#[0-9a-f]{3,8}|(?:rgb|hsl|hwb|lab|lch|oklab|oklch)a?\\([^\\]]*)\\]`, "gi");
/** `color="#fff"`, `style={{ borderColor: "#fff" }}`. A theme-color meta tag can't use a variable, so it's left alone. */
const RAW_COLOR_PROP = /\b(?!themeColor)(?:\w*[cC]olor|background|fill|stroke)\s*[=:]\s*\{?\s*["'`]#[0-9a-fA-F]{3,8}\b/g;
/** Custom properties are skipped: that's where a project defines its own colors. */
const RAW_COLOR_CSS = /(?<![\w-])(?:color|background|border|outline|fill|stroke|caret|accent|column-rule|text-decoration|box-shadow|text-shadow)[\w-]*\s*:[^;{}]*?#[0-9a-fA-F]{3,8}\b/g;
const RADIUS = new RegExp(`${BEFORE}rounded(-(?:[trblse]|tl|tr|bl|br|ss|se|es|ee))?-(xs|sm|md|lg|xl|2xl|3xl|4xl|\\[[^\\]]+\\])${AFTER}`, "g");
const TIMING = new RegExp(`${BEFORE}(?:duration-(?:\\d+|\\[[^\\]]+\\])|ease-(?:in-out|in|out|\\[[^\\]]+\\]))${AFTER}`, "g");
/** Schemes that need an engine reporting velocity. */
const SOFT = /\b(?:data-motion|motion)\s*=\s*\{?\s*["'`](fluid|gooey)["'`]/g;

/** Tailwind's radii next to the corner token of the closest size. */
const CORNERS: Record<string, string> = {
  xs: "extra-small", sm: "extra-small", md: "small", lg: "small", xl: "medium", "2xl": "large", "3xl": "extra-large", "4xl": "extra-large-increased",
};

function roleFor(utility: string, palette: string | undefined, shade: number) {
  const gray = !palette || /^(slate|gray|zinc|neutral|stone|mauve|olive|mist|taupe)$/.test(palette);
  const role = palette === "red" || palette === "rose" ? "error" : "primary";
  if (utility === "text" || utility === "fill") {
    if (!palette) return `${utility}-on-surface, or the on-* role of its background`;
    if (!gray) return `${utility}-${role}`;
    return `${utility}-on-surface${shade >= 700 ? "" : "-variant"}`;
  }
  if (utility.startsWith("border") || /^(divide|outline|ring)/.test(utility)) return `${utility}-${gray ? "outline-variant" : role}`;
  if (utility === "bg") return gray ? "bg-surface or bg-surface-container" : shade <= 200 ? `bg-${role}-container` : `bg-${role}`;
  return `${utility}-${gray ? "on-surface" : role}`;
}

/** The text roles that go on each background role. */
const contentRoles = new Map<string, Set<string>>();
for (const role of colorRoles.map(toKebab)) {
  if (role.startsWith("on-")) continue;
  if (/^(surface|background)/.test(role)) contentRoles.set(role, new Set(["on-surface", "on-surface-variant", "on-background"]));
  else if (role === "inverse-surface") contentRoles.set(role, new Set(["inverse-on-surface"]));
  else {
    const base = role.replace(/-dim$/, "");
    const content = colorRoles.map(toKebab).filter((name) => name === `on-${base}` || name === `on-${base}-variant`);
    if (content.length) contentRoles.set(role, new Set(content));
  }
}

/** Replace part of a file with spaces, so everything after it keeps its position. */
const blank = (text: string) => text.replace(/[^\n]/g, " ");

/** `bg-primary text-on-secondary`: each on-* color is only readable on its own container. */
function* mismatchedPairs(source: string): Generator<Match> {
  for (const literal of [/"[^"\n]*"/g, /'[^'\n]*'/g, /`[^`]*`/g]) {
    for (const { 0: quoted, index } of source.matchAll(literal)) {
      // Classes in a template's `${…}` are conditional. Strings in there are checked on their own.
      const text = quoted.replace(/\$\{[^}]*\}/g, blank);
      const backgrounds = new Map<string, string>();
      const classes = [...text.matchAll(/[^\s"'`]+/g)].map((match) => {
        const variant = match[0].slice(0, match[0].lastIndexOf(":") + 1);
        return { variant, name: match[0].slice(variant.length), index: index + match.index };
      });
      for (const { variant, name } of classes) {
        if (name.startsWith("bg-") && contentRoles.has(name.slice(3))) backgrounds.set(variant, name.slice(3));
      }
      for (const { variant, name, index: at } of classes) {
        const background = backgrounds.get(variant);
        const content = name.match(/^text-((?:inverse-)?on-[a-z-]+)$/)?.[1];
        if (!background || !content || contentRoles.get(background)!.has(content)) continue;
        yield {
          index: at,
          rule: "color-pair",
          message: `${name} doesn't belong on bg-${background}`,
          suggestion: [...contentRoles.get(background)!].map((role) => `text-${role}`).slice(0, 2).join(" or "),
        };
      }
    }
  }
}

function* findMatches(source: string, css: boolean, config: Config): Generator<Match> {
  for (const { 0: name, index, 1: utility, 2: palette, 3: shade } of source.matchAll(PALETTE_CLASS)) {
    yield { index, rule: "palette-color", message: `${name} ignores the theme and dark mode`, suggestion: roleFor(utility!, palette, Number(shade)) };
  }
  for (const pattern of css ? [RAW_COLOR_CLASS, RAW_COLOR_CSS] : [RAW_COLOR_CLASS, RAW_COLOR_PROP]) {
    for (const { 0: text, index } of source.matchAll(pattern)) {
      const color = text.match(/(?:#|\b(?:rgb|hsl|hwb|lab|lch|oklab|oklch)a?\().*/is)![0].replace(/\]$/, "");
      yield { index, rule: "raw-color", message: `${color} ignores the theme and dark mode`, suggestion: "a color role such as primary, surface or outline-variant" };
    }
  }
  for (const { 0: name, index, 1: side = "", 2: size } of source.matchAll(RADIUS)) {
    if (/var\(|inherit|--/.test(size!)) continue;
    yield {
      index, rule: "raw-shape", message: `${name} doesn't follow the theme's corner scale`,
      suggestion: CORNERS[size!] ? `rounded${side}-shape-${CORNERS[size!]}` : `a rounded${side}-shape-* corner`,
    };
  }
  for (const { 0: name, index } of source.matchAll(TIMING)) {
    if (/var\(|--/.test(name)) continue;
    yield { index, rule: "raw-motion", message: `${name} doesn't follow the motion scheme`, suggestion: "spring-spatial-* for movement, spring-effects-* for color and opacity" };
  }
  if (config.motion === "css") {
    for (const { index, 1: scheme } of source.matchAll(SOFT)) {
      yield { index, rule: "fluid-engine", message: `${scheme === "fluid" ? "Fluid" : "Gooey"} motion does nothing on the CSS engine`, suggestion: "npx @grenishrai/expressive theme --motion motion" };
    }
  }
  if (!css) yield* mismatchedPairs(source);
}

function auditFile(source: string, css: boolean, config: Config) {
  if (source.includes(`${IGNORE}-file`)) return [];
  const lines = source.split("\n");
  const skipped = new Set(lines.flatMap((line, i) => (line.includes(IGNORE) ? [i + 1, i + 2] : [])));
  const block = css ? themeBlock(source) : undefined;
  if (block) source = source.slice(0, block.start) + blank(source.slice(block.start, block.end)) + source.slice(block.end);
  // Only comments that start a line or follow a space: `//` is also in every URL.
  source = source.replace(/\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->/g, blank);
  if (!css) source = source.replace(/(^|\s)\/\/.*$/gm, blank);

  return [...findMatches(source, css, config)]
    .sort((a, b) => a.index - b.index)
    .map(({ index, ...match }) => {
      const before = source.slice(0, index);
      return { line: before.split("\n").length, column: index - before.lastIndexOf("\n"), ...match };
    })
    .filter(({ line }) => !skipped.has(line));
}

function collect(path: string, skip: Set<string>, files: Set<string>) {
  if (skip.has(path)) return;
  if (statSync(path).isFile()) {
    files.add(path);
    return;
  }
  // Symlinks are neither files nor directories here, so a link to a parent can't loop.
  for (const entry of readdirSync(path, { withFileTypes: true })) {
    const child = join(path, entry.name);
    if (entry.isDirectory()) {
      if (!IGNORED.has(entry.name) && !entry.name.startsWith(".") && !["public", "coverage"].includes(entry.name)) collect(child, skip, files);
    } else if (entry.isFile() && EXTENSIONS.has(extname(entry.name)) && !/\.(d\.ts|min\.\w+)$/.test(entry.name) && !skip.has(child)) files.add(child);
  }
}

export interface AuditOptions {
  cwd: string;
  paths?: string[];
}

/** Look for styling that goes around the theme. Expressive's own files are left out. Prints nothing. */
export async function runAudit({ cwd, paths = [] }: AuditOptions): Promise<AuditReport> {
  const config = readConfig(cwd);
  const { components, lib, tokens, styles } = config.dirs;
  const skip = new Set([components, lib, tokens, join(styles, "expressive.css")].map((path) => resolve(cwd, path)));
  const files = new Set<string>();
  for (const path of paths.length ? paths : ["."]) {
    if (!existsSync(resolve(cwd, path))) throw new CliError(`${path} doesn't exist.`);
    collect(resolve(cwd, path), skip, files);
  }
  const findings = [...files].sort().flatMap((path) =>
    auditFile(readFileSync(path, "utf8"), extname(path) === ".css", config)
      .map((finding) => ({ file: relative(cwd, path).split(sep).join("/"), ...finding })));
  return { filesScanned: files.size, findings };
}

export function registerAudit(program: Command) {
  program
    .command("audit")
    .description("find styling that goes around the theme: raw colors, radii and durations, and mismatched color pairs")
    .argument("[paths...]", "files or folders to check (default: the whole project)")
    .option("-c, --cwd <path>", "project directory", process.cwd())
    .action(async (paths: string[], { cwd }: { cwd: string }) => {
      const report = await runAudit({ cwd, paths });
      result(report);
      const { filesScanned, findings } = report;
      // Findings are sorted by file.
      const files = [...new Set(findings.map((finding) => finding.file))];
      for (const file of files) {
        logger.info(pc.bold(file));
        for (const { line, column, message, suggestion, rule } of findings.filter((finding) => finding.file === file)) {
          logger.info(`  ${pc.dim(`${line}:${column}`.padEnd(8))}${message} ${pc.dim(rule)}`);
          if (suggestion) logger.dim(`          Use ${suggestion}`);
        }
        logger.info("");
      }
      const scanned = `${filesScanned} ${filesScanned === 1 ? "file" : "files"}`;
      if (!findings.length) logger.success(`No problems in ${scanned}`);
      else {
        logger.error(`${findings.length} ${findings.length === 1 ? "problem" : "problems"} in ${files.length} of ${scanned}`);
        process.exitCode = 1;
      }
    });
}
