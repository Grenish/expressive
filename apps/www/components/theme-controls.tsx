"use client";

import { schemeVariants, type SchemeVariant } from "@/registry/tokens/colors";
import { type MotionScheme, isSoftScheme } from "@/registry/tokens/motion";
import { Button } from "@/registry/components/button";
import { Switch } from "@/registry/components/switch";
import { useCopy } from "@/registry/lib/use-copy";
import { track, trackCopy } from "@/lib/analytics";
import { usePackageManager } from "@/components/command-tabs";
import { Icon, type IconName } from "@/components/icons";
import { cliCommand } from "@/lib/package-managers";
import { SEASON } from "@/lib/season";
import { themeLink } from "@/lib/theme-link";
import { engines, fonts, usePlayground } from "@/lib/playground";

const swatches = [
  "#6750A4",
  "#0B57D0",
  "#146C2E",
  "#B3261E",
  "#E8710A",
  "#00696D",
  "#7D5260",
];

const field = "flex flex-col gap-1.5 text-label-medium text-on-surface-variant";
const select =
  "focus-ring h-10 rounded-shape-small border border-outline-variant bg-surface-container-low px-3 text-body-medium text-on-surface";

function CopyAction({ value, icon, children, onCopied }: { value: string; icon: IconName; children: string; onCopied: () => void }) {
  const { copied, copy } = useCopy();
  return (
    <Button size="sm" variant="tonal" onClick={async () => { if (await copy(value)) onCopied(); }}>
      <Icon name={copied ? "check" : icon} />
      {/* Both labels share one cell, so the button doesn't change width. */}
      <span className="grid text-center *:[grid-area:1/1]">
        <span className={copied ? "invisible" : undefined}>{children}</span>
        <span className={copied ? undefined : "invisible"} role="status">{copied && "Copied"}</span>
      </span>
    </Button>
  );
}

/** Take the theme to a project, or to someone else's browser. */
function ShareTheme() {
  const { state } = usePlayground();
  const manager = usePackageManager();
  const link = themeLink(state);
  const command = cliCommand(manager, `init --from "${link}"`);
  const trackShare = (method: "cli_command" | "link") =>
    track("theme_share_copied", {
      method,
      seed: state.seed,
      variant: state.variant,
      font: state.font,
      motion: state.motion,
      engine: state.engine,
    });
  return (
    <div role="group" aria-labelledby="share-label" className="flex flex-col gap-2 border-t border-outline-variant pt-5">
      <span id="share-label" className="text-label-medium text-on-surface-variant">Use this theme</span>
      <div className="flex flex-wrap gap-2">
        <CopyAction icon="terminal" value={command} onCopied={() => { trackShare("cli_command"); trackCopy(command); }}>Copy CLI command</CopyAction>
        <CopyAction icon="link" value={link} onCopied={() => trackShare("link")}>Copy link</CopyAction>
      </div>
      <p className="text-body-small text-on-surface-variant">
        The command sets up Expressive with this theme. Already set up? Change <code>init</code> to <code>theme</code>.
      </p>
    </div>
  );
}

export function ThemeControls() {
  const { state, update, season } = usePlayground();

  return (
    <div className="flex flex-col gap-5">
      {season.available && (
        <label className="flex items-center justify-between gap-4 text-body-large text-on-surface">
          Christmas theme
          <Switch icons checked={season.active} onCheckedChange={season.setActive} />
        </label>
      )}
      <div className={field}>
        <span id="seed-label">Seed color</span>
        <div
          className="flex flex-wrap items-center gap-2"
          role="group"
          aria-labelledby="seed-label"
        >
          {(season.active ? [SEASON.seed, ...swatches] : swatches).map((color) => (
            <button
              key={color}
              type="button"
              aria-label={`Seed ${color}`}
              aria-pressed={state.seed.toLowerCase() === color.toLowerCase()}
              onClick={() => update({ seed: color })}
              className="focus-ring size-8 cursor-pointer rounded-pill [--ex-control-height:2rem] transition-[border-radius] spring-spatial-fast aria-pressed:rounded-shape-small"
              style={{ backgroundColor: color }}
            />
          ))}
          <label className="focus-within:outline-(--ex-focus-ring-color) relative size-8 cursor-pointer overflow-hidden rounded-shape-full border border-outline focus-within:outline-(length:--ex-focus-ring-width) focus-within:outline-solid">
            <span className="sr-only">Custom seed color</span>
            <input
              type="color"
              value={state.seed}
              onChange={(event) => update({ seed: event.target.value })}
              className="absolute -inset-2 size-12 cursor-pointer"
            />
          </label>
          <code className="text-label-medium text-on-surface">
            {state.seed.toUpperCase()}
          </code>
        </div>
      </div>

      <label className={field}>
        Scheme
        <select
          className={select}
          value={state.variant}
          onChange={(e) => update({ variant: e.target.value as SchemeVariant })}
        >
          {Object.keys(schemeVariants).map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      </label>

      <label className={field}>
        Font
        <select
          className={select}
          value={state.font}
          onChange={(e) =>
            update({ font: e.target.value as keyof typeof fonts })
          }
        >
          {Object.keys(fonts).map((f) => (
            <option key={f}>{f}</option>
          ))}
        </select>
      </label>

      <div className="grid grid-cols-2 gap-3">
        <label className={field}>
          Motion
          <select
            className={select}
            value={state.motion}
            onChange={(e) => update({ motion: e.target.value as MotionScheme })}
          >
            <option value="expressive">expressive</option>
            <option value="standard">standard</option>
            <option value="tactile">tactile</option>
            <option value="fluid">fluid</option>
            <option value="gooey">gooey</option>
          </select>
        </label>
        <label className={field}>
          Engine
          <select
            className={select}
            value={state.engine}
            onChange={(e) =>
              update({ engine: e.target.value as keyof typeof engines })
            }
          >
            {Object.keys(engines).map((name) => (
              <option key={name} disabled={isSoftScheme(state.motion) && name === "css"}>
                {name}
              </option>
            ))}
          </select>
        </label>
      </div>

      {isSoftScheme(state.motion) && (
        <p className="-mt-2 text-body-small text-on-surface-variant">{state.motion === "gooey" ? "Gooey" : "Fluid"} runs on Motion or GSAP; CSS can&apos;t track velocity.</p>
      )}

      <label className="flex items-center justify-between gap-4 text-body-large text-on-surface">
        Dark theme
        <Switch
          icons
          checked={state.dark}
          onCheckedChange={(dark) => update({ dark })}
        />
      </label>

      <ShareTheme />
    </div>
  );
}

export function TonalPalettes() {
  const { theme } = usePlayground();
  const tones = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 95, 99, 100] as const;
  return (
    <div className="flex flex-col gap-2">
      {(
        [
          "primary",
          "secondary",
          "tertiary",
          "neutral",
          "neutralVariant",
        ] as const
      ).map((name) => (
        <div key={name} className="flex items-center gap-3">
          <span className="w-28 shrink-0 text-label-medium text-on-surface-variant">
            {name}
          </span>
          <div className="flex h-9 flex-1 overflow-hidden rounded-shape-medium">
            {tones.map((tone) => (
              <div
                key={tone}
                title={`${name} ${tone}: ${theme.colors.palettes[name][tone]}`}
                className="flex flex-1 items-end justify-center pb-0.5 text-[9px]"
                style={{
                  backgroundColor: theme.colors.palettes[name][tone],
                  color: tone > 50 ? "#000" : "#fff",
                }}
              >
                <span className="hidden sm:inline">{tone}</span>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
