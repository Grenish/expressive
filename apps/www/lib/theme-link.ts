import { SITE_URL } from "./links";

/** The playground settings a theme link carries. Dark mode isn't one: that stays each visitor's own choice. */
export interface LinkedTheme {
  seed: string;
  variant: string;
  font: string;
  /** Motion scheme. */
  motion: string;
  engine: string;
}

/**
 * A link that opens the site in this theme. The CLI reads it too: `init --from "<link>"`.
 * Parameters have the names of the CLI's flags (`themeFromLink` in packages/cli/src/utils/theme-flags.ts),
 * so the engine is `motion` and the motion scheme is `scheme`.
 */
export function themeLink({ seed, variant, font, motion, engine }: LinkedTheme) {
  const params = new URLSearchParams({
    seed: seed.replace("#", "").toUpperCase(),
    variant,
    font,
    // The site has no control for shape. Without it, the CLI would still have to ask.
    shape: "expressive",
    scheme: motion,
    motion: engine,
  });
  return `${SITE_URL}/?${params}`;
}

const PARAMS = { seed: "seed", variant: "variant", font: "font", scheme: "motion", motion: "engine" } as const;

/** The theme in a page's query, and the query without it. Values the site doesn't know are left out. */
export function readThemeLink(search: string, known: { [K in Exclude<keyof LinkedTheme, "seed">]: readonly string[] }) {
  const rest = new URLSearchParams(search);
  const theme: Partial<LinkedTheme> = {};
  for (const [param, key] of Object.entries(PARAMS) as Array<[keyof typeof PARAMS, keyof LinkedTheme]>) {
    const value = rest.get(param);
    if (value === null) continue;
    if (key === "seed") {
      if (/^#?[0-9a-f]{6}$/i.test(value)) theme.seed = `#${value.replace("#", "").toUpperCase()}`;
    } else if (known[key].includes(value)) theme[key] = value;
    rest.delete(param);
  }
  if (!Object.keys(theme).length) return;
  rest.delete("shape");
  return { theme, search: rest.size ? `?${rest}` : "" };
}
