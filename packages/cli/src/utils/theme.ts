import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { cornerScale } from "@/registry/tokens/shape";
import { createTheme, themeToCss } from "@/registry/tokens/theme";
import { type Config, DARK_SELECTOR, type ShapeScale } from "./config";
import { checkedPath } from "./safety";
import { colorBridge } from "./shadcn";

export const START = "/* expressive:theme:start */";
export const END = "/* expressive:theme:end */";

const shapeFactor: Record<ShapeScale, number> = { expressive: 1, soft: 1.25, sharp: 0.5 };

export function fontStack(font: string) {
  const name = font.trim();
  if (!name || name.includes(",") || name.startsWith("var(")) return name;
  return `"${name}", ui-sans-serif, system-ui, sans-serif`;
}

/** Every token, resolved from the settings in expressive.json. */
export function buildTheme(theme: Config["theme"]) {
  const factor = shapeFactor[theme.shape];
  const corners = Object.fromEntries(
    Object.entries(cornerScale).map(([name, value]) => [name, name === "full" ? value : Math.round(value * factor)]),
  );
  return createTheme({
    colors: { seed: theme.seed, variant: theme.variant, contrast: theme.contrast },
    typography: { fonts: { brand: fontStack(theme.font.brand), plain: fontStack(theme.font.plain) } },
    shape: { corners },
    motion: { scheme: theme.motionScheme ?? "expressive", fluid: theme.fluid },
  });
}

export function buildThemeCss(theme: Config["theme"]) {
  const darkSelector = theme.darkSelector ?? DARK_SELECTOR;
  const css = themeToCss(buildTheme(theme), { darkSelector });
  if (darkSelector === DARK_SELECTOR) return css;
  // expressive.css ties Tailwind's `dark:` variant to .dark. This one comes later, so it wins.
  return `${css}\n\n@custom-variant dark (&:where(${darkSelector}, :is(${darkSelector}) *));`;
}

/** The CSS entry's imports, in order. Commented-out ones are left out; suffixes like source(...) and layer(...) are kept. */
export function cssImports(css: string) {
  return [...css.matchAll(/\/\*[\s\S]*?\*\/|@import\s+["']([^"']+)["'][^;{}]*;/g)]
    .filter((match) => match[1])
    .map((match) => ({ path: match[1]!, start: match.index, end: match.index + match[0].length }));
}

/** How the CSS entry refers to expressive.css. */
export function stylesImport(cwd: string, config: Config) {
  const path = relative(dirname(join(cwd, config.css)), join(cwd, config.dirs.styles, "expressive.css")).split("\\").join("/");
  return path.startsWith(".") ? path : `./${path}`;
}

/** The generated block: the last start marker before the first end marker, so a stray one can't take in other CSS. */
export function themeBlock(css: string) {
  const end = css.indexOf(END);
  const start = end === -1 ? -1 : css.lastIndexOf(START, end);
  return start === -1 ? undefined : { start, end: end + END.length };
}

/** The CSS entry with expressive.css imported after Tailwind. */
export function importStyles(css: string, cwd: string, config: Config) {
  const path = stylesImport(cwd, config);
  let imports = cssImports(css);
  const styles = imports.find((entry) => entry.path === path);
  const tailwind = imports.find((entry) => entry.path === "tailwindcss");
  let statement = `@import "${path}";`;
  if (styles && tailwind && styles.start < tailwind.start) {
    // Moved as written: it may have a suffix like layer(...).
    statement = css.slice(styles.start, styles.end);
    css = css.slice(0, styles.start) + css.slice(styles.end).replace(/^\r?\n/, "");
    imports = cssImports(css);
  }
  if (imports.some((entry) => entry.path === path)) return css;
  const charset = css.match(/^\uFEFF?@charset\s+"[^"]+";/i);
  const offset = imports.find((entry) => entry.path === "tailwindcss")?.end ?? charset?.[0].length ?? 0;
  return css.slice(0, offset) + (offset ? "\n" : "") + statement + (offset ? "" : "\n") + css.slice(offset);
}

/** The CSS entry with expressive.css imported, and an up-to-date theme between the markers. */
export function applyThemeCss(css: string, cwd: string, config: Config) {
  css = importStyles(css, cwd, config);
  const bridge = config.shadcn ? colorBridge(config.theme.darkSelector) : "";
  const block = `${START}\n${buildThemeCss(config.theme)}${bridge}\n${END}`;
  const current = themeBlock(css);
  return current ? css.slice(0, current.start) + block + css.slice(current.end) : `${css.trimEnd()}\n\n${block}\n`;
}

export function writeThemeToCss(cwd: string, config: Config) {
  const file = checkedPath(cwd, config.css);
  writeFileSync(file, applyThemeCss(readFileSync(file, "utf8"), cwd, config));
}
