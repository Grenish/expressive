import { WriteStream } from "node:tty";
import { Contrast, Hct, argbFromHex } from "@material/material-color-utilities";
import pc from "picocolors";
import { type ColorRole, type ColorRoles, toKebab } from "@/registry/tokens/colors";
import type { Config } from "./config";
import { logger } from "./logger";
import { buildTheme } from "./theme";

/** WCAG AA for normal text. */
const AA = 4.5;

/** Every color that has text on it, with that text's color. */
const pairs: Array<[container: ColorRole, content: ColorRole]> = [
  ["primary", "onPrimary"],
  ["secondary", "onSecondary"],
  ["tertiary", "onTertiary"],
  ["error", "onError"],
  ["surface", "onSurface"],
  ["surface", "onSurfaceVariant"],
  ["primaryContainer", "onPrimaryContainer"],
  ["secondaryContainer", "onSecondaryContainer"],
  ["tertiaryContainer", "onTertiaryContainer"],
  ["errorContainer", "onErrorContainer"],
  ["inverseSurface", "inverseOnSurface"],
];
/** The first five are shown; all of them are checked. */
const SHOWN = 5;

const tone = (hex: string) => Hct.fromInt(argbFromHex(hex)).tone;
export const contrast = (a: string, b: string) => Contrast.ratioOfTones(tone(a), tone(b));

function rgb(hex: string) {
  const argb = argbFromHex(hex);
  return [(argb >> 16) & 255, (argb >> 8) & 255, argb & 255].join(";");
}

/** Terminals without 24-bit color only get the hex values. */
const trueColor = () => pc.isColorSupported && WriteStream.prototype.getColorDepth() === 24;

/** "Aa" in the text color on its container. */
const swatch = (container: string, content: string) =>
  trueColor() ? `\x1b[48;2;${rgb(container)};38;2;${rgb(content)}m  Aa  \x1b[0m ` : "";

export function themeReport(theme: Config["theme"]) {
  const { light, dark } = buildTheme(theme).colors;
  const cell = (roles: ColorRoles, [container, content]: (typeof pairs)[number]) =>
    `${swatch(roles[container], roles[content])}${roles[container].toUpperCase()} ${pc.dim(contrast(roles[container], roles[content]).toFixed(1).padStart(4))}`;

  const failing = pairs.flatMap(([container, content]) =>
    ([["light", light], ["dark", dark]] as const).flatMap(([mode, roles]) => {
      const ratio = contrast(roles[container], roles[content]);
      // Rounded the way it's shown, so the report never says "4.5 is below 4.5".
      return Number(ratio.toFixed(1)) < AA ? [`${toKebab(content)} on ${toKebab(container)} is ${ratio.toFixed(1)}:1 in ${mode}`] : [];
    }),
  );
  const width = Math.max(...pairs.slice(0, SHOWN).map(([container]) => container.length)) + 2;
  // As wide as a cell: the swatch, a hex color and a ratio.
  const column = trueColor() ? 22 : 15;
  return {
    header: `${" ".repeat(width)}${"Light".padEnd(column)}Dark`,
    rows: pairs.slice(0, SHOWN).map((pair) => `${pair[0].padEnd(width)}${cell(light, pair)}   ${cell(dark, pair)}`),
    failing,
  };
}

/** Show the theme's main colors in light and dark, and whether text on them is readable. */
export function printTheme(theme: Config["theme"]) {
  const { header, rows, failing } = themeReport(theme);
  logger.info("");
  logger.dim(header);
  for (const row of rows) logger.info(row);
  logger.info("");
  if (!failing.length) logger.success(`Text contrast meets WCAG AA (${AA}:1) in light and dark`);
  else {
    logger.warn(`Text contrast is below WCAG AA (${AA}:1). Raise it with \`theme --contrast 0.5\`.`);
    for (const line of failing) logger.dim(`  ${line}`);
  }
}
