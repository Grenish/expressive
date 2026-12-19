"use client";

import * as React from "react";
import { Button } from "@/registry/components/button";
import { Shape } from "@/registry/components/shape";
import { Slider } from "@/registry/components/slider";
import { Switch } from "@/registry/components/switch";
import { TextField } from "@/registry/components/text-field";
import { cn } from "@/registry/lib/utils";
import { type ColorScheme, colorRoles, generateScheme, toKebab } from "@/registry/tokens/colors";
import { defaultTypeScale } from "@/registry/tokens/typography";
import { DEFAULT_SEED } from "@/registry/tokens/theme";

/** A null seed and the App mode follow the surrounding theme. */
export interface SettingsValues {
  name: string;
  email: string;
  mode: "App" | "Light" | "Dark";
  seed: string | null;
  contrast: boolean;
  /** Text scale as a percentage, from 90 to 130 in steps of 10. */
  textSize: number;
  mentions: boolean;
  replies: boolean;
  digest: boolean;
  discoverable: boolean;
  activity: boolean;
  google: boolean;
  github: boolean;
}

export interface SettingsBlockProps {
  className?: string;
  initialValues?: Partial<SettingsValues>;
  /** Supply the host theme's seed for light and dark previews. */
  appSeed?: string;
  /** Persist preferences and handle any provider authorization in the host app. */
  onSave?: (values: SettingsValues) => void | Promise<void>;
}

const defaults: SettingsValues = {
  name: "Mira Chen",
  email: "mira@example.com",
  mode: "App",
  seed: null,
  contrast: false,
  textSize: 100,
  mentions: true,
  replies: true,
  digest: false,
  discoverable: false,
  activity: true,
  google: true,
  github: false,
};

const sections = [
  ["Profile", "M20 21a8 8 0 0 0-16 0M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z"],
  ["Appearance", "M12 3a9 9 0 1 0 0 18c3 0 0-5 3-5h2a5 5 0 0 0 4-5c0-4-4-8-9-8ZM7 12h.4M10 8h.4M15 8h.4M17 12h.4"],
  ["Notifications", "M5 10a7 7 0 0 1 14 0v4l2 3H3l2-3ZM10 20q2 3 4 0"],
  ["Privacy", "M12 2 4 5v6q0 7 8 11 8-4 8-11V5ZM9 12l2 2 4-5"],
  ["Connections", "M10 13a5 5 0 0 1 0-7l2-2a5 5 0 0 1 7 7l-2 2M14 11a5 5 0 0 1 0 7l-2 2a5 5 0 0 1-7-7l2-2"],
] as const;

const seeds = [
  ["Violet", "#7653c7"],
  ["Blue", "#2874da"],
  ["Teal", "#008c9a"],
  ["Green", "#538637"],
  ["Amber", "#da8b13"],
  ["Coral", "#d45049"],
] as const;

const preferences = {
  Notifications: [
    ["mentions", "Mentions", "When someone tags you in a conversation"],
    ["replies", "Replies", "When someone replies to your comments"],
    ["digest", "Weekly summary", "An email with highlights every Monday"],
  ],
  Privacy: [
    ["discoverable", "Find me by email", "Let people look up my profile using my email address"],
    ["activity", "Activity status", "Show teammates when I’m online"],
  ],
} as const;

function Icon({ path, className }: { path: string; className?: string }) {
  return (
    <svg
      aria-hidden="true"
      className={cn("size-5 shrink-0", className)}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={path} />
    </svg>
  );
}

// Draw the same valley at two times of day. The two halves line up in Match app.
function Landscape({ dark, scheme }: { dark: boolean; scheme: ColorScheme }) {
  const id = React.useId();
  const { primary: p, secondary: s, tertiary: t } = scheme.palettes;
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 200 110"
      preserveAspectRatio="xMidYMid slice"
      className="absolute inset-0 size-full"
    >
      <defs>
        <linearGradient id={id} x2="0" y2="1">
          <stop stopColor={dark ? p[10] : p[80]} />
          <stop offset="1" stopColor={dark ? p[50] : s[95]} />
        </linearGradient>
      </defs>
      <path fill={`url(#${id})`} d="M0 0h200v110H0z" />
      {dark ? (
        <g fill={s[95]}>
          <path d="M151 14a15 15 0 1 0 14 21 16 16 0 0 1-14-21Z" />
          <path d="m74 10 1.5 5L80 17l-4.5 1.5L74 24l-1.5-5.5L68 17l4.5-2ZM119 28l1 3 3 1-3 1-1 3-1-3-3-1 3-1Z" />
          {[
            [12, 26],
            [24, 14],
            [40, 35],
            [54, 19],
            [87, 32],
            [97, 12],
            [106, 23],
            [130, 9],
            [138, 37],
            [168, 12],
            [187, 23],
            [179, 33],
          ].map(([x, y]) => (
            <circle key={x} cx={x} cy={y} r="1" />
          ))}
        </g>
      ) : (
        <>
          <circle cx="56" cy="32" r="24" fill={s[95]} opacity=".35" />
          <circle cx="56" cy="32" r="17" fill={s[95]} />
          <path
            fill={s[99]}
            opacity=".75"
            d="M6 34q3-4 10-4c4-9 15-9 20-2q8-1 11 6ZM127 22q3-4 9-4c5-7 14-7 18 0q7 0 9 4Z"
          />
          <path
            stroke={p[30]}
            strokeWidth="1.6"
            fill="none"
            strokeLinecap="round"
            d="M88 23q5 0 7 4 2-4 7-4m4-7q3 0 5 3 2-3 5-3"
          />
        </>
      )}
      <path fill={dark ? p[40] : p[70]} d="M0 46 28 36 57 55 87 38 108 52 132 43 150 54 183 38 200 48V80H0Z" />
      <path fill={dark ? p[30] : p[50]} d="M0 32Q24 43 51 61L66 57 106 71 169 49 200 41V82H0Z" />
      <path fill={dark ? p[20] : p[40]} d="M0 61Q40 57 90 74Q156 54 200 58V84H0Z" />
      <path fill={dark ? p[60] : p[90]} d="M0 77H200V110H0Z" />
      <path fill={dark ? p[40] : p[70]} d="M0 77H72L34 82 78 85 0 92ZM200 77H115L173 82 125 84 200 89Z" />
      <path stroke={s[95]} opacity=".8" strokeLinecap="round" d="M85 80h22m-40 8h21m15-2h16m-33 8h28m-17 5h27" />
      <g fill={dark ? p[6] : p[20]}>
        <path d="M0 65Q29 75 75 86L48 89Q80 94 109 110H0ZM200 72Q158 78 128 92L167 90 107 110H200Z" />
        {[
          [6, 82, 1.4],
          [18, 76, 1],
          [30, 81, 0.68],
          [39, 81, 0.87],
          [51, 84, 0.42],
          [148, 88, 0.45],
          [158, 85, 0.73],
          [169, 88, 1.15],
          [179, 84, 0.78],
          [192, 85, 1.6],
        ].map(([x, y, k]) => (
          <path key={x} transform={`translate(${x} ${y}) scale(${k})`} d="M0-31 5-17H3L8-8H5L10 0H-10L-5-8H-8L-3-17H-5Z" />
        ))}
      </g>
      <path fill={dark ? t[10] : p[12]} d="M0 87Q56 92 82 110H0ZM200 86Q153 93 134 110H200Z" />
    </svg>
  );
}

const preferenceIcons = {
  mentions: "M16 8v6q0 4 4 2c4-5 0-14-8-14a10 10 0 1 0 5 19M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z",
  replies: "M10 5 3 12l7 7v-5q7 0 11 5 0-11-11-10Z",
  digest: "M3 5h18v14H3ZM3 6l9 7 9-7",
  discoverable: "M16 10a6 6 0 1 1-12 0 6 6 0 0 1 12 0ZM15 15l6 6",
  activity: "M2 12h5l3-8 4 16 3-8h5",
};
function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" className="size-4.5">
      <path d="M12.24 10.29v3.55h4.96c-.21 1.14-.86 2.11-1.83 2.75l2.96 2.3c1.73-1.59 2.72-3.94 2.72-6.72 0-.65-.06-1.28-.17-1.88h-8.64Zm-.24 9.96c2.43 0 4.47-.8 5.96-2.18l-2.96-2.3c-.81.55-1.85.88-3 .88-2.31 0-4.27-1.56-4.97-3.66H3.97v2.37A9 9 0 0 0 12 20.25Zm-4.97-7.26a5.4 5.4 0 0 1 0-3.48V7.14H3.97a9 9 0 0 0 0 8.22l3.06-2.37ZM12 7.35c1.32 0 2.51.45 3.45 1.35l2.58-2.58C16.46 4.66 14.43 3.75 12 3.75a9 9 0 0 0-8.03 4.89l3.06 2.37c.7-2.1 2.66-3.66 4.97-3.66Z" />
    </svg>
  );
}

function GitHubIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" className="size-4.5">
      <path d="M12 2C6.48 2 2 6.59 2 12.25c0 4.53 2.87 8.37 6.84 9.73.5.09.68-.22.68-.49 0-.24-.01-.88-.01-1.73-2.78.62-3.37-1.37-3.37-1.37-.45-1.18-1.11-1.5-1.11-1.5-.91-.64.07-.63.07-.63 1 .07 1.53 1.06 1.53 1.06.89 1.57 2.34 1.12 2.91.85.09-.66.35-1.12.63-1.38-2.22-.26-4.56-1.14-4.56-5.07 0-1.12.39-2.03 1.03-2.75-.1-.26-.45-1.3.1-2.71 0 0 .84-.28 2.75 1.05a9.36 9.36 0 0 1 5 0c1.91-1.33 2.75-1.05 2.75-1.05.55 1.41.2 2.45.1 2.71.64.72 1.03 1.63 1.03 2.75 0 3.94-2.34 4.81-4.57 5.06.36.32.68.94.68 1.9 0 1.37-.01 2.48-.01 2.82 0 .27.18.59.69.49A10.26 10.26 0 0 0 22 12.25C22 6.59 17.52 2 12 2Z" />
    </svg>
  );
}

const captions = {
  Profile: "Choose how you appear to other people.",
  Appearance: "Personalize the look and feel of your workspace.",
  Notifications: "Choose which updates reach you.",
  Privacy: "Control what others can see about you.",
  Connections: "Manage the accounts linked to your workspace.",
};

const compactLabels = {
  Profile: "Profile",
  Appearance: "Theme",
  Notifications: "Alerts",
  Privacy: "Privacy",
  Connections: "Apps",
};
const check = "M5 12l4.5 4.5L19 7";
const contrastIcon = "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM12 2v20m3-18v16m3-14v12";
const sizeIcon = "M2 18 7 6l5 12M4 14h6m4-4q7-3 7 2v6m0-5q-8-1-7 3t7-1";

// Use the generated primary, secondary and tertiary tones for each palette sample.
function palette(seed: string) {
  const { primary, secondary, tertiary } = generateScheme({ seed }).palettes;
  return [primary[50], secondary[80], tertiary[92]] as const;
}

export function SettingsBlock({ className, initialValues, appSeed = DEFAULT_SEED, onSave }: SettingsBlockProps) {
  const [section, setSection] = React.useState<(typeof sections)[number][0]>("Appearance");
  const [saved, setSaved] = React.useState(() => ({
    ...defaults,
    ...initialValues,
    textSize: Math.min(130, Math.max(90, Math.round((initialValues?.textSize ?? 100) / 10) * 10)),
  }));
  const [draft, setDraft] = React.useState(saved);
  const [status, setStatus] = React.useState<"idle" | "saving" | "saved" | "error">("idle");
  const busy = status === "saving";
  const dirty = (Object.keys(saved) as (keyof SettingsValues)[]).some((key) => saved[key] !== draft[key]);
  const name = draft.name.trim();
  const group = React.useId();
  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email);
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase();

  function update(change: Partial<SettingsValues>) {
    setDraft((current) => ({ ...current, ...change }));
    setStatus("idle");
  }

  async function save() {
    if (!name || !validEmail) {
      setSection("Profile");
      return;
    }
    setStatus("saving");
    const next = { ...draft, name };
    try {
      await onSave?.(next);
      setDraft(next);
      setSaved(next);
      setStatus("saved");
    } catch {
      setStatus("error");
    }
  }

  // Scope the preview to this instance, including when the host switches modes.
  const { seed, mode, contrast } = draft;
  const scheme = React.useMemo(
    () => generateScheme({ seed: seed ?? appSeed, contrast: contrast ? 0.5 : 0 }),
    [seed, appSeed, contrast],
  );
  const style = React.useMemo(() => {
    const vars: Record<string, string> = {};
    if (draft.textSize !== 100) {
      for (const [role, metrics] of Object.entries(defaultTypeScale)) {
        const scale = draft.textSize / 100 / 16;
        vars[`--ex-type-${role}-size`] = `${metrics.size * scale}rem`;
        vars[`--ex-type-${role}-line-height`] = `${metrics.lineHeight * scale}rem`;
      }
    }
    if (!seed && mode === "App" && !contrast) return vars;
    if (mode !== "App") vars.colorScheme = mode.toLowerCase();
    for (const role of colorRoles) {
      vars[`--ex-color-${toKebab(role)}`] = `light-dark(${scheme.light[role]}, ${scheme.dark[role]})`;
    }
    return vars as React.CSSProperties;
  }, [seed, mode, contrast, scheme, draft.textSize]);

  type Preference = (typeof preferences)[keyof typeof preferences][number][0] | "contrast";
  function preference(key: Preference, label: string, hint: string, path?: string) {
    return (
      <label
        key={key}
        className="flex cursor-pointer items-center gap-3 px-4 py-4 @lg/settings:gap-4 @lg/settings:px-6 @lg/settings:py-5"
      >
        {path && <Icon path={path} className="size-6 text-primary" />}
        <span className="grid flex-1 gap-0.5 text-title-medium">
          {label}
          <span className="text-body-medium text-on-surface-variant">{hint}</span>
        </span>
        <Switch
          icons
          disabled={busy}
          aria-label={label}
          checked={draft[key]}
          onCheckedChange={(checked) => update({ [key]: checked })}
        />
      </label>
    );
  }

  const samples = React.useMemo(
    () =>
      [
        ["App color", null, palette(appSeed)],
        ...seeds.map(([label, color]) => [label, color, palette(color)] as const),
      ] as const,
    [appSeed],
  );
  const custom = seed && !seeds.some(([, color]) => color === seed);
  const avatar = (
    <span className="relative grid size-11 shrink-0 place-items-center text-title-medium font-semibold text-on-primary-container @3xl/settings:size-14">
      <Shape name={section === "Profile" ? "flower" : "cookie-9"} className="absolute size-full text-primary-container" />
      <span className="relative">{initials || "?"}</span>
    </span>
  );

  return (
    <div
      data-slot="settings"
      style={style}
      className={cn("@container/settings bg-surface-container-lowest text-on-surface", className)}
    >
      <div className="mx-auto grid max-w-6xl gap-4 p-3 @lg/settings:p-6 @3xl/settings:grid-cols-[14rem_minmax(0,1fr)] @3xl/settings:gap-7 @5xl/settings:grid-cols-[16rem_minmax(0,1fr)] @5xl/settings:gap-12 @5xl/settings:p-10">
        <div className="min-w-0">
          <div className="flex items-center justify-between px-2 pb-3 @3xl/settings:px-4 @3xl/settings:pt-3">
            <h2 className="font-display text-headline-medium font-semibold tracking-tight @3xl/settings:text-headline-large">
              Settings
            </h2>
            <span className="@3xl/settings:hidden">{avatar}</span>
          </div>
          <div className="mb-5 hidden items-center gap-3 border-b border-outline-variant/50 px-3 pt-4 pb-6 @3xl/settings:flex">
            {avatar}
            <div className="min-w-0">
              <p className="truncate text-title-medium font-semibold">{name || "Your profile"}</p>
              <p className="truncate text-body-small text-on-surface-variant">{draft.email}</p>
            </div>
          </div>
          <div
            role="group"
            aria-label="Settings sections"
            className="grid grid-cols-5 gap-1 @3xl/settings:grid-cols-1 @3xl/settings:gap-2"
          >
            {sections.map(([label, path]) => (
              <Button
                key={label}
                aria-pressed={section === label}
                variant={section === label ? "filled" : "standard"}
                className="h-auto min-w-0 flex-col gap-1 rounded-shape-large px-0 py-2 @3xl/settings:h-(--ex-control-height) @3xl/settings:[--ex-control-height:3.25rem] @3xl/settings:flex-row @3xl/settings:justify-start @3xl/settings:gap-4 @3xl/settings:rounded-pill @3xl/settings:px-5 @3xl/settings:text-title-medium"
                onClick={() => setSection(label)}
              >
                <Icon path={path} />
                <span className="text-label-small @sm/settings:text-label-medium @3xl/settings:text-title-medium">
                  {compactLabels[label] === label ? (
                    label
                  ) : (
                    <>
                      <span className="@3xl/settings:hidden">{compactLabels[label]}</span>
                      <span className="hidden @3xl/settings:inline">{label}</span>
                    </>
                  )}
                </span>
              </Button>
            ))}
          </div>
        </div>

        <section aria-label={section} className="min-w-0">
          <header className="mb-5 px-1 pt-2 @lg/settings:mb-7 @lg/settings:pt-3">
            <h3 className="font-display text-headline-medium font-semibold tracking-tight @lg/settings:text-headline-large">
              {section}
            </h3>
            <p className="mt-1 text-body-medium text-on-surface-variant @lg/settings:text-body-large">{captions[section]}</p>
          </header>
          <fieldset disabled={busy} className="min-w-0">
            {section === "Appearance" && (
              <div className="grid min-w-0 gap-6 @lg/settings:gap-7">
                <fieldset className="min-w-0">
                  <legend className="mb-3 px-1 text-title-medium font-semibold">Color mode</legend>
                  <div className="grid grid-cols-3 gap-2 @lg/settings:gap-4">
                    {(["Light", "Dark", "App"] as const).map((value) => (
                      <label key={value} className="group/mode min-w-0 cursor-pointer">
                        <input
                          type="radio"
                          className="peer sr-only"
                          name={group + "-mode"}
                          checked={mode === value}
                          onChange={() => update({ mode: value })}
                        />
                        <span className="block h-full overflow-hidden rounded-shape-large border-2 border-outline-variant/50 bg-surface-container-lowest p-1 transition-colors spring-effects-fast peer-checked:border-primary peer-checked:bg-surface-container-low peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary @lg/settings:rounded-shape-extra-large @lg/settings:p-1.5">
                          <span className="relative block aspect-[1.35] overflow-hidden rounded-shape-medium @lg/settings:aspect-[1.85] @lg/settings:rounded-shape-large">
                            <span className="absolute inset-0 transition-transform spring-spatial-default motion-safe:group-hover/mode:scale-105">
                              <Landscape scheme={scheme} dark={value === "Dark"} />
                              {value === "App" && (
                                <span className="absolute inset-0 [clip-path:polygon(56%_0,100%_0,100%_100%,44%_100%)]">
                                  <Landscape scheme={scheme} dark />
                                </span>
                              )}
                            </span>
                          </span>
                          <span className="flex items-center justify-center gap-1 py-2 text-center text-label-medium @lg/settings:gap-2 @lg/settings:py-3 @lg/settings:text-label-large">
                            <span
                              aria-hidden="true"
                              className={cn(
                                "grid size-4 shrink-0 place-items-center rounded-full @lg/settings:size-5",
                                mode === value ? "bg-primary text-on-primary" : "border-2 border-outline",
                              )}
                            >
                              {mode === value && <Icon path={check} className="size-3 stroke-[3] @lg/settings:size-4" />}
                            </span>
                            {value === "App" ? "Match app" : value}
                          </span>
                        </span>
                      </label>
                    ))}
                  </div>
                </fieldset>
                <fieldset className="min-w-0">
                  <legend className="mb-3 w-full px-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className="text-title-medium font-semibold">Color palette</span>
                      <span className="flex items-center gap-2 text-label-medium text-on-surface-variant">
                        <span className="size-3 rounded-full" style={{ backgroundColor: seed ?? appSeed }} />
                        {(seed ?? appSeed).toUpperCase()}
                      </span>
                    </span>
                  </legend>
                  <div className="grid grid-cols-8 place-items-center rounded-shape-extra-large bg-surface-container-low p-2 @lg/settings:px-5 @lg/settings:py-4">
                    {samples.map(([label, color, tones]) => (
                      <label key={label} title={label} className="grid w-full max-w-14 cursor-pointer place-items-center">
                        <input
                          className="peer sr-only"
                          type="radio"
                          name={group + "-seed"}
                          aria-label={label}
                          checked={seed === color}
                          onChange={() => update({ seed: color })}
                        />
                        <span className="grid aspect-square w-full place-items-center rounded-full border-2 border-transparent transition-transform spring-spatial-fast peer-checked:border-primary peer-focus-visible:outline-2 peer-focus-visible:outline-offset-1 peer-focus-visible:outline-primary motion-safe:hover:scale-110">
                          <span
                            style={{
                              background: `conic-gradient(from 90deg, ${tones[1]} 0 25%, ${tones[2]} 0 50%, ${tones[0]} 0)`,
                            }}
                            className="grid size-[84%] place-items-center rounded-full"
                          >
                            {seed === color && (
                              <span className="grid size-[58%] place-items-center rounded-full bg-primary text-on-primary">
                                <Icon path={check} className="size-3/4 stroke-[3]" />
                              </span>
                            )}
                          </span>
                        </span>
                      </label>
                    ))}
                    <label
                      title="Custom seed color"
                      className={cn(
                        "relative grid aspect-square w-5/6 max-w-12 place-items-center overflow-hidden rounded-full border border-dashed border-outline text-primary focus-within:outline-2 focus-within:outline-offset-2",
                        custom && "border-solid bg-primary text-on-primary",
                      )}
                    >
                      <Icon
                        path="M15 5l4 4M4 16 17 3q1-1 2 0l2 2q1 1 0 2L8 20l-5 1Z"
                        className="size-4 @lg/settings:size-5"
                      />
                      <input
                        type="color"
                        aria-label="Custom seed color"
                        value={seed ?? appSeed}
                        onChange={(event) => update({ seed: event.target.value })}
                        className="absolute inset-0 size-full cursor-pointer opacity-0"
                      />
                    </label>
                  </div>
                </fieldset>
                <div>
                  <h4 className="mb-3 px-1 text-title-medium font-semibold">Display</h4>
                  <div className="grid gap-0.5 overflow-hidden rounded-shape-extra-large [&>*]:rounded-shape-extra-small [&>*]:bg-surface-container-low">
                    <div className="flex flex-wrap items-center gap-x-3 px-4 py-3 @lg/settings:gap-x-4 @lg/settings:px-6 @lg/settings:py-4">
                      <Icon path={sizeIcon} className="size-6 text-primary" />
                      <span className="text-title-medium">Text size</span>
                      <span className="ml-auto text-label-large tabular-nums text-primary">{draft.textSize}%</span>
                      <Slider
                        className="ml-9 basis-full @lg/settings:ml-0 @lg/settings:basis-2/5"
                        thumbLabels={["Text size"]}
                        min={90}
                        max={130}
                        step={10}
                        stops
                        disabled={busy}
                        value={draft.textSize}
                        onValueChange={(value) => update({ textSize: Number(value) })}
                      />
                    </div>
                    {preference("contrast", "Increase contrast", "Make text and controls easier to see", contrastIcon)}
                  </div>
                </div>
              </div>
            )}
            {section === "Profile" && (
              <div className="grid gap-5">
                <div className="relative flex items-center gap-4 overflow-hidden rounded-shape-extra-large bg-surface-container-low p-5">
                  {avatar}
                  <div className="z-10 min-w-0">
                    <p className="truncate text-title-large">{name || "Your profile"}</p>
                    <p className="truncate text-body-medium text-on-surface-variant">{draft.email}</p>
                  </div>
                  <Shape
                    name="flower"
                    className="absolute -right-10 hidden size-48 rotate-12 text-primary-container @lg/settings:block"
                  />
                </div>
                <TextField
                  label="Display name"
                  value={draft.name}
                  maxLength={60}
                  invalid={!name}
                  errorText="Enter a display name."
                  onValueChange={(value) => update({ name: value })}
                />
                <TextField
                  label="Email address"
                  type="email"
                  value={draft.email}
                  invalid={!validEmail}
                  errorText="Enter a valid email address."
                  onValueChange={(value) => update({ email: value })}
                />
              </div>
            )}
            {(section === "Notifications" || section === "Privacy") && (
              <div className="grid gap-0.5 overflow-hidden rounded-shape-extra-large [&>*]:rounded-shape-extra-small [&>*]:bg-surface-container-low">
                {preferences[section].map(([key, label, hint]) => preference(key, label, hint, preferenceIcons[key]))}
              </div>
            )}
            {section === "Connections" && (
              <div className="grid gap-0.5 overflow-hidden rounded-shape-extra-large [&>*]:rounded-shape-extra-small [&>*]:bg-surface-container-low">
                {(["google", "github"] as const).map((key) => {
                  const provider = key === "google" ? "Google" : "GitHub";
                  const action = draft[key] ? "Disconnect" : "Connect";
                  return (
                    <div key={key} className="flex flex-wrap items-center justify-between gap-3 p-5">
                      <span className="flex items-center gap-3 text-title-medium">
                        {key === "google" ? <GoogleIcon /> : <GitHubIcon />}
                        {provider}
                      </span>
                      <Button
                        variant={draft[key] ? "outlined" : "tonal"}
                        aria-label={`${action} ${provider}`}
                        onClick={() => update({ [key]: !draft[key] })}
                      >
                        {action}
                      </Button>
                    </div>
                  );
                })}
              </div>
            )}
          </fieldset>
          <div
            className={cn(
              "sticky bottom-0 z-10 flex flex-wrap items-center justify-end gap-2 bg-surface-container-lowest",
              (dirty || status === "saved") && "py-3",
            )}
          >
            <span
              role="status"
              className="mr-auto basis-full text-body-small text-on-surface-variant empty:hidden @sm/settings:basis-auto"
            >
              {status === "error"
                ? "Couldn’t save. Try again."
                : status === "saved"
                  ? onSave
                    ? "Changes saved"
                    : "Saved for this preview"
                  : dirty
                    ? "Unsaved changes"
                    : ""}
            </span>
            {dirty && (
              <>
                <Button variant="text" disabled={busy} onClick={() => update(saved)}>
                  Cancel
                </Button>
                <Button disabled={busy} onClick={save}>
                  {busy ? "Saving…" : "Save changes"}
                </Button>
              </>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
