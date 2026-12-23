/**
 * Seasonal layer. During the window below, the site wears a holiday theme on
 * top of the normal design. Outside it, none of the season code renders.
 *
 * Pages are prerendered, so app/layout.tsx checks the dates at build time and
 * .github/workflows/season.yml rebuilds the site when the season starts and
 * ends. If the closing rebuild is late, the browser ends the season itself.
 *
 * To end it early, set `enabled` to false. To preview it on any date, build or
 * run dev with SITE_SEASON=on (SITE_SEASON=off forces it away).
 */
export const SEASON = {
  enabled: true,
  name: "christmas",
  /** First moment of the season. Keep season.yml's cron in step. */
  start: "2026-12-24T00:00:00Z",
  /** First moment after the season. */
  end: "2027-01-01T00:00:00Z",
  /** Every visitor's color and scheme until they pick others during the season. Never saved. */
  seed: "#00543F",
  variant: "tonal-spot",
} as const;

export const seasonOver = (now = Date.now()) => now >= Date.parse(SEASON.end);

/** Whether to build the season in. Server only: the browser can't read SITE_SEASON. */
export function seasonAtBuild(): { active: boolean; forced: boolean } {
  const override = process.env.SITE_SEASON;
  if (override === "on") return { active: true, forced: true };
  if (override === "off" || !SEASON.enabled) return { active: false, forced: false };
  return { active: Date.now() >= Date.parse(SEASON.start) && !seasonOver(), forced: false };
}
