/** Mono spec label (indexes, units, token names): shared by server and client landing components. */
export const spec = "font-mono text-[11px] uppercase tracking-[0.12em]";

/** Shared page canvas. Keep the theme's more saturated surfaces for live examples. */
export const canvas = "site-canvas bg-surface-container-lowest text-(color:--landing-ink) [--landing-ink:color-mix(in_oklab,var(--ex-color-on-surface)_50%,#19191b)] dark:bg-surface dark:[--landing-ink:var(--ex-color-on-surface)]";
export const frame = "mx-auto w-full max-w-[85rem] px-4 sm:px-8 lg:px-12";

export const collectionTitle = "font-display text-[clamp(3rem,8.5vw,7.5rem)] leading-[0.95] font-extrabold tracking-[-0.016em]";
export const collectionAction = "focus-ring inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-3 text-sm max-[359px]:text-xs sm:px-5 font-semibold transition-colors";
