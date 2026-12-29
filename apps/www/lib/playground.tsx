"use client";

import * as React from "react";
import { type SchemeVariant, schemeVariants } from "@/registry/tokens/colors";
import { createTheme } from "@/registry/tokens/theme";
import { track, trackSettled } from "@/lib/analytics";
import { PREVIOUS_SITE_SEED, SITE_SEED } from "@/lib/brand";
import { SEASON, seasonOver } from "@/lib/season";
import { readThemeLink } from "@/lib/theme-link";
import { type MotionScheme, isSoftScheme } from "@/registry/tokens/motion";
import { ThemeProvider } from "@/registry/lib/theme-provider";
import { SnackbarProvider } from "@/registry/components/snackbar";
import { TooltipProvider } from "@/registry/components/tooltip";
import { MotionAdapterContext } from "@/registry/lib/use-motion";
import type { MotionAdapter } from "@/registry/lib/adapters/types";
import { adapter as cssAdapter } from "@/registry/lib/adapters/css";
import { adapter as motionAdapter } from "@/registry/lib/adapters/motion";
import { adapter as gsapAdapter } from "@/registry/lib/adapters/gsap";

export const fonts = {
  "Roboto Flex": "var(--font-roboto-flex)",
  Geist: "var(--font-geist)",
  Inter: "var(--font-inter)",
  Manrope: "var(--font-manrope)",
} as const;

export const engines = { css: cssAdapter, motion: motionAdapter, gsap: gsapAdapter } satisfies Record<string, MotionAdapter>;

export interface PlaygroundState {
  seed: string;
  variant: SchemeVariant;
  dark: boolean;
  motion: MotionScheme;
  engine: keyof typeof engines;
  font: keyof typeof fonts;
}

const initial: PlaygroundState = {
  seed: SITE_SEED,
  variant: "expressive",
  dark: false,
  motion: "expressive",
  engine: "css",
  font: "Roboto Flex",
};

/** Fluid and gooey need per-frame velocity, which CSS can't give them. */
const withEngine = (state: PlaygroundState): PlaygroundState =>
  isSoftScheme(state.motion) && state.engine === "css" ? { ...state, engine: "motion" } : state;

const STORAGE_KEY = "expressive-playground";
/** A block in its page's frame. It follows the page's theme and never saves one. */
const framed = () => window.parent !== window;
const SEASON_KEY = `expressive-season-${SEASON.name}`;

const PlaygroundContext = React.createContext<{
  state: PlaygroundState;
  update: (patch: Partial<PlaygroundState>) => void;
  theme: ReturnType<typeof createTheme>;
  season: SeasonState;
} | null>(null);

/** What this visitor changed during the season, kept apart from their saved theme. */
interface SeasonChoices {
  off?: boolean;
  noSnow?: boolean;
  seed?: boolean;
  variant?: boolean;
}

export interface SeasonState {
  /** The season is running, whether or not this visitor turned it off. */
  available: boolean;
  /** The holiday look is showing. */
  active: boolean;
  setActive: (active: boolean) => void;
  /** Whether the visitor wants moving decorations: the snow and the swaying ornaments. */
  snow: boolean;
  setSnow: (snow: boolean) => void;
}

export function usePlayground() {
  const context = React.useContext(PlaygroundContext);
  if (!context) throw new Error("usePlayground must be used inside <Playground>");
  return context;
}

export function useSeason() {
  return usePlayground().season;
}

export function Playground({ children, season }: { children: React.ReactNode; season: { active: boolean; forced: boolean } }) {
  const [saved, setState] = React.useState(initial);
  const [available, setAvailable] = React.useState(season.active);
  const [choices, setChoices] = React.useState<SeasonChoices>({});
  // Read once, before the address is cleaned up. It isn't rendered, so the server's `undefined` doesn't matter.
  const [linked] = React.useState(() =>
    typeof window === "undefined"
      ? undefined
      : readThemeLink(window.location.search, {
          variant: Object.keys(schemeVariants),
          font: Object.keys(fonts),
          motion: ["expressive", "standard", "tactile", "fluid", "gooey"] satisfies MotionScheme[],
          engine: Object.keys(engines),
        }),
  );
  const seasonActive = available && !choices.off;
  // Everyone starts the season in the holiday colors, including returning visitors with a saved theme. Only a color
  // or scheme picked during the season replaces them. `saved` stays as it was, so it's all back when the season ends.
  const state = React.useMemo<PlaygroundState>(
    () =>
      seasonActive
        ? {
            ...saved,
            seed: choices.seed ? saved.seed : SEASON.seed,
            // The holiday scheme only suits the holiday color.
            variant: choices.variant || choices.seed ? saved.variant : SEASON.variant,
          }
        : saved,
    [saved, seasonActive, choices.seed, choices.variant],
  );

  const choose = React.useCallback((patch: SeasonChoices) => {
    setChoices((current) => {
      const next = { ...current, ...patch };
      try {
        localStorage.setItem(SEASON_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  }, []);

  React.useEffect(() => {
    // A page built during the season can outlive it.
    if (!season.forced && seasonOver()) setAvailable(false);
    try {
      const stored = localStorage.getItem(SEASON_KEY);
      if (stored) setChoices(JSON.parse(stored));
    } catch {}
  }, [season.forced]);

  // Browsers tell every other document of the site when one of them saves something.
  React.useEffect(() => {
    if (!framed()) return;
    const follow = ({ key, newValue }: StorageEvent) => {
      if (!newValue) return;
      if (key === STORAGE_KEY) setState(withEngine({ ...initial, ...JSON.parse(newValue) }));
      if (key === SEASON_KEY) setChoices(JSON.parse(newValue));
    };
    window.addEventListener("storage", follow);
    return () => window.removeEventListener("storage", follow);
  }, []);

  React.useEffect(() => {
    const root = document.documentElement;
    root.toggleAttribute("data-season-color", seasonActive && !choices.seed);
    root.toggleAttribute("data-season-motion", seasonActive && !choices.noSnow);
    if (seasonActive) root.dataset.season = SEASON.name;
    else delete root.dataset.season;
  }, [seasonActive, choices.seed, choices.noSnow]);

  const setSeasonActive = React.useCallback((active: boolean) => choose({ off: !active }), [choose]);
  const setSnow = React.useCallback((snow: boolean) => choose({ noSnow: !snow }), [choose]);

  React.useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const next = { ...initial, ...JSON.parse(saved) };
        // Every visit saved the full state, so an untouched seed is still the old default: move it to the new one.
        if (next.seed?.toUpperCase() === PREVIOUS_SITE_SEED) next.seed = SITE_SEED;
        setState(withEngine(next));
      }
      else if (window.matchMedia("(prefers-color-scheme: dark)").matches) setState((s) => ({ ...s, dark: true }));
    } catch {}
  }, []);

  // A theme link wins over the saved theme and the season's colors.
  React.useEffect(() => {
    if (!linked) return;
    track("theme_link_opened", linked.theme);
    const patch = { ...linked.theme } as Partial<PlaygroundState>;
    if (season.active && patch.seed === SEASON.seed) {
      // The holiday colors are already showing, and they're never saved.
      delete patch.seed;
      delete patch.variant;
    }
    if (season.active && patch.seed) choose({ seed: true });
    if (season.active && patch.variant) choose({ variant: true });
    setState((s) => withEngine({ ...s, ...patch }));
    window.history.replaceState(window.history.state, "", window.location.pathname + linked.search + window.location.hash);
  }, [linked, season.active, choose]);

  React.useEffect(() => {
    document.documentElement.classList.toggle("dark", saved.dark);
    // Still the defaults: the saved theme hasn't been read yet, so don't write over it.
    if (saved === initial || framed()) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
    } catch {}
  }, [saved]);

  const update = React.useCallback(
    (requested: Partial<PlaygroundState>) => {
      for (const [setting, value] of Object.entries(requested)) {
        trackSettled(`theme:${setting}`, "theme_customized", { setting, value: String(value) });
      }
      const patch = { ...requested };
      if (seasonActive) {
        if (patch.seed?.toUpperCase() === SEASON.seed) {
          // Back to the holiday color. It's never saved: a color picked this season gives way to the site's default.
          if (choices.seed) patch.seed = SITE_SEED;
          else delete patch.seed;
          choose({ seed: false });
        } else if (patch.seed) choose({ seed: true });
        if (patch.variant) choose({ variant: true });
      }
      setState((s) => withEngine({ ...s, ...patch }));
    },
    [seasonActive, choices.seed, choose],
  );

  const theme = React.useMemo(() => {
    const font = `${fonts[state.font]}, ui-sans-serif, system-ui, sans-serif`;
    return createTheme({
      colors: { seed: state.seed, variant: state.variant },
      typography: { fonts: { brand: font, plain: font } },
      motion: { scheme: state.motion },
    });
  }, [state.seed, state.variant, state.font, state.motion]);

  const seasonState = React.useMemo(
    () => ({ available, active: seasonActive, setActive: setSeasonActive, snow: !choices.noSnow, setSnow }),
    [available, seasonActive, setSeasonActive, choices.noSnow, setSnow],
  );

  return (
    <PlaygroundContext value={{ state, update, theme, season: seasonState }}>
      <MotionAdapterContext value={engines[state.engine]}>
        <ThemeProvider theme={theme}>
          <TooltipProvider>
            <SnackbarProvider>{children}</SnackbarProvider>
          </TooltipProvider>
        </ThemeProvider>
      </MotionAdapterContext>
    </PlaygroundContext>
  );
}
