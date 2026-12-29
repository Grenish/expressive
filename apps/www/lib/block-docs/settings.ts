import { type BlockDoc, className } from "./types";

export const settings: BlockDoc = {
  overview:
    "Settings is a preferences screen covering profile details, appearance, notifications, privacy and connected accounts. Appearance changes preview on the block itself without mutating the rest of your page, and all sections share one draft with Save and Cancel controls. Use it for user or workspace preference pages. For first-time setup flows use [Onboarding](/blocks/onboarding), and for metrics and reports use [Analytics dashboard](/blocks/analytics-dashboard).",
  features: [
    "Switch between Profile, Appearance, Notifications, Privacy and Connections sections from the responsive sidebar or top bar.",
    "Preview Light, Dark or Match app color modes, six preset palettes, a custom seed color picker, text size (`90%` to `130%` in steps of `10`) and increased contrast.",
    "Edit display name and email address with live inline validation before saving.",
    "Toggle notification and privacy switches across sections in one shared draft.",
    "Toggle Google and GitHub connection status in the draft, then save or cancel everything together.",
    "Keep the draft open with an error message if saving fails, so the user can retry without losing edits.",
  ],
  usage: `import {
  SettingsBlock,
  type SettingsValues,
} from "@/components/expressive/blocks/settings";

export function AccountSettings({ initial }: { initial: Partial<SettingsValues> }) {
  async function save(values: SettingsValues) {
    const res = await fetch("/api/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
    });
    if (!res.ok) throw new Error("Save failed");
  }

  return (
    <SettingsBlock
      initialValues={initial}
      appSeed="#6750A4"
      onSave={save}
    />
  );
}`,
  guides: [
    {
      title: "Persist settings and apply the theme",
      intro: [
        "`onSave` receives the full `SettingsValues` draft, including appearance choices and connection booleans. Throw or return a rejected promise to keep the draft unsaved and show the retry message.",
      ],
      code: `<SettingsBlock
  initialValues={userSettings}
  appSeed={currentAppSeed}
  onSave={async (next) => {
    await api.saveSettings(next);
    if (next.google !== userSettings.google) {
      await (next.google ? startOAuth("google") : disconnect("google"));
    }
    if (next.github !== userSettings.github) {
      await (next.github ? startOAuth("github") : disconnect("github"));
    }
    applyTheme({ mode: next.mode, seed: next.seed, contrast: next.contrast });
  }}
/>`,
      tips: [
        "When `seed` is `null`, the user chose App color and wants to follow your host theme seed.",
        "When `mode` is `\"App\"`, the user chose Match app and wants to follow your host color scheme.",
      ],
    },
  ],
  props: {
    SettingsBlock: [
      { name: "initialValues", type: "Partial<SettingsValues>", description: "Starting values merged onto the built-in defaults. `textSize` is rounded to the nearest 10 and clamped to `90` through `130`." },
      { name: "appSeed", type: "string", default: '"#6750A4"', description: "Your host theme seed color, used for the App color swatch and light/dark preview cards." },
      { name: "onSave", type: "(values: SettingsValues) => void | Promise<void>", description: "Saves the full draft and handles any provider authorization. Reject to show an error and keep the draft." },
      className,
    ],
    SettingsValues: [
      { name: "name / email", type: "string", description: "Profile display name (max 60 characters, trimmed on save) and email address." },
      { name: "mode", type: '"App" | "Light" | "Dark"', description: "Color mode preference. `\"App\"` follows the surrounding theme." },
      { name: "seed", type: "string | null", description: "Custom hex seed color, or `null` to follow `appSeed`." },
      { name: "contrast", type: "boolean", description: "Increases generated scheme contrast when `true`." },
      { name: "textSize", type: "number", description: "Type scale percentage from `90` to `130` in steps of `10`." },
      { name: "mentions / replies / digest", type: "boolean", description: "Notification toggle values." },
      { name: "discoverable / activity", type: "boolean", description: "Privacy toggle values." },
      { name: "google / github", type: "boolean", description: "Connected account states edited inside the draft." },
    ],
  },
  accessibility: [
    "Section buttons sit inside a labeled group (`aria-label=\"Settings sections\"`) and mark the active section with `aria-pressed`.",
    "Color mode and palette choices use native radio inputs inside `<fieldset>` and `<legend>` elements, with visible keyboard focus rings.",
    "The text size slider supports keyboard stepping from `90` to `130` in increments of `10`.",
    "Save status, unsaved changes and save errors are announced through a `role=\"status\"` region.",
  ],
  notes: [
    "Appearance previews are scoped to the block container using CSS custom properties and `light-dark(...)`. They never change `document.documentElement`.",
    "The block always opens on the Appearance section; there is no prop to choose a starting section.",
    "Profile validation runs on save. If the name is empty or the email looks invalid, clicking Save switches to Profile without calling `onSave`.",
    "The Google and GitHub buttons only flip booleans in the draft. They do not launch OAuth flows on their own.",
    "If you omit `onSave`, saving updates only in-memory state and says `Saved for this preview`.",
    "`initialValues` is read once on mount. Updating it later does not reset the form.",
  ],
};
