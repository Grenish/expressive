import type { PropRow } from "@/components/docs/prose";

export interface ComponentDoc {
  /** One-paragraph explanation of when to use it. */
  overview: string;
  whenToUse?: string;
  usage: string;
  /** Named prop tables, e.g. { Button: [...], ToggleButton: [...] }. */
  props: Record<string, PropRow[]>;
  accessibility: string[];
  notes?: string[];
  /** Longer how-tos shown after Usage, each under its own heading. */
  guides?: Array<{ title: string; intro: string[]; code: string; tips?: string[] }>;
}

const motionProp: PropRow = {
  name: "motion",
  type: '"expressive" | "standard" | "tactile" | "fluid" | "gooey" | "none"',
  default: "theme default",
  description: "Motion scheme for this component's transitions. `none` turns animation off.",
};

const className: PropRow = { name: "className", type: "string", description: "Extra classes, merged with tailwind-merge." };

const landscapeProps: PropRow[] = [
  { name: "seed", type: "number", default: "1", description: "Choose a repeatable arrangement of landscape details." },
  { name: "interactive", type: "boolean", default: "false", description: "Respond to a pointer or touch. The scene eases back when the pointer leaves." },
  { name: "speed", type: "number", default: "1", description: "Rate of ambient movement. Set to 0 for pointer interaction alone." },
  { name: "playing", type: "boolean", default: "true", description: "Set to false to pause both ambient and pointer motion." },
  motionProp,
  className,
];

/** Props the ASCII figures share. */
const figureProps = (figure: string, rows: string): PropRow[] => [
  { name: "text", type: "string", description: `The words the ${figure} is made of, repeated to fill it. Defaults to a set of sample notes. Longer text repeats less.` },
  { name: "color", type: "ShaderColor", default: '"on-primary-fixed"', description: "Ink: a theme color role or any CSS color." },
  { name: "background", type: "ShaderColor", default: '"primary-fixed"', description: "Paper behind the ink: a theme color role or any CSS color." },
  { name: "body", type: "ShaderColor", description: `Color of the ${figure} itself, under its words. Leave it out to let the paper show through.` },
  { name: "glow", type: "boolean", default: "false", description: "Ink the lit side instead of the shadows. Use it with light ink on a dark background." },
  { name: "rows", type: "number", default: rows, description: "Character rows from 28 to 110. Fewer rows make larger letters in short banners." },
  { name: "zoom", type: "number", default: "1", description: `Size of the ${figure} from 0.5 to 1.8.` },
  { name: "align", type: '"left" | "center" | "right"', default: '"center"', description: `Move the ${figure} to one side to leave room for a headline.` },
];

const landscapeAccessibility = [
  "The SVG is decorative and hidden from assistive technology. Children remain accessible, so you can place a heading or link over the scene. Give text a solid backdrop for reliable contrast.",
  "Reduced motion or `motion=\"none\"` keeps the scenery still. For continuous motion, provide a pause control wired to `playing`.",
];

export const componentDocs: Record<string, ComponentDoc> = {
  button: {
    overview:
      "Buttons start actions. Pick the variant by emphasis: filled for the primary action on a screen, tonal for secondary actions, outlined and text for lower emphasis, elevated when the button sits on a busy background. Icon buttons are the same component with an icon size, the shadcn way: `size=\"icon\"` (or `icon-xs` to `icon-xl`), usually with the `standard` variant. Corners spring toward square while pressed; as toggles, they swap between round and square. To follow a request, set `status`: a morphing Material shape takes the icon's place while it loads, then settles into a check mark or an error mark.",
    usage: `import { Button, type ButtonStatus, ToggleButton } from "@/components/expressive/button";

export function Actions() {
  return (
    <div className="flex gap-2">
      <Button>Save</Button>
      <Button variant="outlined" icon={<DownloadIcon />}>Export</Button>
      <ToggleButton variant="tonal" defaultPressed>Bold</ToggleButton>
      <Button size="icon" variant="standard" aria-label="Search">
        <SearchIcon />
      </Button>
      <ToggleButton size="icon" variant="filled" aria-label="Favorite">
        <HeartIcon />
      </ToggleButton>
    </div>
  );
}

export function SendButton() {
  const [status, setStatus] = useState<ButtonStatus>("idle");

  async function send() {
    setStatus("loading");
    try {
      const response = await fetch("/api/messages", { method: "POST" });
      setStatus(response.ok ? "success" : "error");
    } catch {
      setStatus("error");
    }
  }

  return (
    <Button
      icon={<SendIcon />}
      status={status}
      statusText={{ loading: "Sending", success: "Sent", error: "Try again" }}
      onClick={send}
    >
      Send
    </Button>
  );
}`,
    props: {
      Button: [
        { name: "variant", type: '"filled" | "tonal" | "outlined" | "text" | "elevated" | "standard"', default: '"filled"', description: "Visual emphasis. `standard` has no container (M3's standard icon button)." },
        { name: "size", type: '"xs" | "sm" | "md" | "lg" | "xl" | "icon" | "icon-xs" … "icon-xl"', default: '"sm"', description: "Height from 32px (xs) to 136px (xl); type and icon size scale with it. Icon sizes make an icon button: `icon` is 40px, `icon-xs` to `icon-xl` follow the same scale. Icon sizes require `aria-label` (or `aria-labelledby`), enforced by the types." },
        { name: "width", type: '"narrow" | "default" | "wide"', default: '"default"', description: "Icon sizes only: the container width relative to its height." },
        { name: "shape", type: '"round" | "square"', default: '"round"', description: "Resting corner shape." },
        { name: "icon", type: "ReactNode", description: "Leading icon for labeled sizes, sized automatically. For icon buttons, pass the icon as the child." },
        { name: "status", type: '"idle" | "loading" | "success" | "error"', default: '"idle"', description: "Where the button's work has got to. `loading` shows a morphing shape in place of the icon and ignores presses. `success` settles it into a check mark and swaps round and square corners. `error` shakes it into an exclamation mark and uses the error colors. Both can be pressed again. A button without an icon shows the shape over its label." },
        { name: "statusText", type: "{ loading?, success?, error? }", description: "Labels that replace the button's own, per status. The width springs to fit them; without them the size stays the same. Labeled sizes only." },
        { name: "loading", type: "boolean", default: "false", description: "Shorthand for `status=\"loading\"`, for work that has no result to show. Wins over `status` while it's on." },
        motionProp,
        { name: "render", type: "ReactElement", description: "Render as another element, e.g. `<a href>` (set `nativeButton={false}`)." },
        className,
      ],
      ToggleButton: [
        { name: "pressed / defaultPressed", type: "boolean", description: "Selected state (controlled / uncontrolled)." },
        { name: "onPressedChange", type: "(pressed: boolean) => void", description: "Called when the selection changes." },
        { name: "…", type: "", description: "Accepts the Button props above, except `status`, `statusText` and `loading`." },
      ],
    },
    accessibility: [
      "Renders a native `<button>`; Enter and Space activate it.",
      "ToggleButton sets `aria-pressed`, so screen readers announce it as a toggle.",
      "Focus ring only appears for keyboard focus (`:focus-visible`).",
      "Disabled buttons keep their label legible at the disabled-content opacity.",
      "A loading button sets `aria-busy` and `aria-disabled` instead of `disabled`, so keyboard focus stays on it. It also blocks form submits until loading ends.",
      "The check and error marks are hidden from screen readers. Give the result words with `statusText`, or announce it with a Toast.",
      "`success` and `error` stay until you change `status`. Leave an error up until the next try, so nobody misses it.",
      "With reduced motion, the loading shape fades in and out instead of spinning, and the marks appear without the pop or shake.",
      "Icon buttons have no visible text, so the types require an accessible name; pair them with a Tooltip to show it on hover and focus.",
    ],
    notes: [
      "Round buttons use `rounded-pill` (half the control height) so the press morph stays smooth. If you override the height, also set `--ex-control-height`.",
    ],
  },
  "icon-button": {
    overview:
      "Icon buttons perform compact actions where an icon is enough: toolbars, app bars, cards. They're part of Button: give it an icon size (`size=\"icon\"` is 40px; `icon-xs` to `icon-xl` span 32–136px), pick a style (`standard`, `filled`, `tonal`, `outlined`) and a width. Use ToggleButton for on/off actions like favorite. `IconButton` and `ToggleIconButton` still work as deprecated aliases that render the same Button.",
    usage: `import { Button, ToggleButton } from "@/components/expressive/button";

<Button size="icon" variant="standard" aria-label="Search">
  <SearchIcon />
</Button>

<Button size="icon-md" variant="tonal" width="wide" aria-label="Edit">
  <EditIcon />
</Button>

<ToggleButton size="icon" variant="filled" aria-label="Favorite">
  <HeartIcon />
</ToggleButton>`,
    props: {
      Button: [
        { name: "size", type: '"icon" | "icon-xs" | "icon-sm" | "icon-md" | "icon-lg" | "icon-xl"', description: "Makes it an icon button. `icon` (= `icon-sm`) is 40px; the others run from 32px to 136px." },
        { name: "aria-label", type: "string", description: "Required (or `aria-labelledby`) with icon sizes: there is no visible text. Enforced by the types." },
        { name: "variant", type: '"standard" | "filled" | "tonal" | "outlined"', default: '"filled"', description: "Visual emphasis. Most icon buttons in app bars and toolbars are `standard`." },
        { name: "width", type: '"narrow" | "default" | "wide"', default: '"default"', description: "Container width relative to its height." },
        { name: "shape", type: '"round" | "square"', default: '"round"', description: "Resting corner shape." },
        motionProp,
        className,
      ],
      ToggleButton: [
        { name: "pressed / defaultPressed", type: "boolean", description: "Selected state." },
        { name: "onPressedChange", type: "(pressed: boolean) => void", description: "Called when the selection changes." },
        { name: "…", type: "", description: "Takes every Button prop, icon sizes included." },
      ],
    },
    accessibility: [
      "The accessible name is required at the type level, so icon-only buttons can't ship unlabelled.",
      "Pair with a Tooltip to show the name visually on hover and focus.",
      "Toggle icon buttons expose `aria-pressed`.",
    ],
    notes: [
      "Migrating: `<IconButton size=\"md\">` becomes `<Button size=\"icon-md\" variant=\"standard\">` (IconButton defaulted to `standard`; Button defaults to `filled`). The old exports in `icon-button.tsx` render exactly that, so existing code keeps working.",
    ],
  },
  fab: {
    overview:
      "A floating action button holds the single most important action on a screen. It comes in three sizes; give it a `label` to make an extended FAB when the icon alone isn't clear enough.",
    usage: `import { Fab } from "@/components/expressive/fab";

<Fab icon={<EditIcon />} aria-label="Compose" />
<Fab icon={<EditIcon />} label="Compose" size="medium" color="tertiary-container" />`,
    props: {
      Fab: [
        { name: "icon", type: "ReactNode", description: "The icon." },
        { name: "label", type: "ReactNode", description: "Visible label. Makes it an extended FAB. Without it, `aria-label` is required." },
        { name: "size", type: '"default" | "medium" | "large"', default: '"default"', description: "56, 80 or 96px." },
        { name: "color", type: '"primary-container" | "secondary-container" | "tertiary-container" | "primary" | "secondary" | "tertiary" | "surface"', default: '"primary-container"', description: "Container color role." },
        motionProp,
        className,
      ],
    },
    accessibility: [
      "Renders a native button with a required accessible name.",
      "Use one FAB per screen so its action is unambiguous.",
    ],
  },
  chip: {
    overview:
      "Chips are compact elements for actions, filters, suggestions and entities. Assist chips trigger a related action, suggestion chips offer generated replies, filter chips toggle a filter on or off, and input chips represent something the user entered (with a remove button).",
    usage: `import { AssistChip, FilterChip, InputChip, SuggestionChip } from "@/components/expressive/chip";

<AssistChip icon={<CalendarIcon />}>Add to calendar</AssistChip>
<SuggestionChip>Sounds good</SuggestionChip>
<FilterChip defaultPressed>Vegetarian</FilterChip>
<InputChip onRemove={() => remove(id)}>Ada Lovelace</InputChip>`,
    props: {
      "AssistChip / SuggestionChip": [
        { name: "icon", type: "ReactNode", description: "Leading icon." },
        { name: "appearance", type: '"outlined" | "elevated"', default: '"outlined"', description: "Use elevated on images or busy backgrounds." },
        motionProp,
      ],
      FilterChip: [
        { name: "pressed / defaultPressed", type: "boolean", description: "Whether the filter is applied." },
        { name: "onPressedChange", type: "(pressed: boolean) => void", description: "Called when toggled." },
        { name: "icon", type: "ReactNode", description: "Optional leading icon, replaced by the check mark when selected." },
      ],
      InputChip: [
        { name: "onRemove", type: "() => void", description: "Shows a remove button. Also fires on Backspace/Delete when it's focused." },
        { name: "removeLabel", type: "string", default: '"Remove {label}"', description: "Accessible name of the remove button." },
        { name: "icon", type: "ReactNode", description: "Avatar or icon." },
        { name: "selected", type: "boolean", description: "Selected appearance." },
      ],
    },
    accessibility: [
      "Assist, suggestion and filter chips are native buttons; filter chips expose `aria-pressed`.",
      "The input chip's remove button has its own accessible name, e.g. “Remove Ada Lovelace”.",
    ],
  },
  checkbox: {
    overview:
      "Checkboxes let people select one or more options from a list, or turn a single setting on or off when a switch would be too strong. Checking pops the box, softens its corners and draws the check in.",
    usage: `import { Checkbox } from "@/components/expressive/checkbox";

<label className="flex items-center gap-1">
  <Checkbox defaultChecked /> Email me about updates
</label>

<Checkbox checked={allSelected} indeterminate={someSelected} onCheckedChange={selectAll} />`,
    props: {
      Checkbox: [
        { name: "checked / defaultChecked", type: "boolean", description: "Checked state (controlled / uncontrolled)." },
        { name: "onCheckedChange", type: "(checked: boolean) => void", description: "Called when toggled." },
        { name: "indeterminate", type: "boolean", default: "false", description: "Shows a dash for a partially selected group." },
        { name: "disabled", type: "boolean", description: "Prevents interaction." },
        { name: "name / value", type: "string", description: "Submitted with forms." },
        motionProp,
      ],
    },
    accessibility: [
      "Exposes `role=\"checkbox\"` and `aria-checked` (including `mixed` when indeterminate).",
      "Space toggles it. Wrap it in a `<label>` so the text is its accessible name and a larger click target.",
      "Inside an invalid Base UI Field, it switches to the error color.",
    ],
  },
  "radio-group": {
    overview: "Radio buttons let people pick exactly one option from a short list. Show all options when there are few; use a menu or select for long lists.",
    usage: `import { Radio, RadioGroup } from "@/components/expressive/radio-group";

<RadioGroup aria-labelledby="shipping" defaultValue="standard">
  <label><Radio value="standard" /> Standard</label>
  <label><Radio value="express" /> Express</label>
</RadioGroup>`,
    props: {
      RadioGroup: [
        { name: "value / defaultValue", type: "unknown", description: "The selected value." },
        { name: "onValueChange", type: "(value) => void", description: "Called when the selection changes." },
        { name: "aria-labelledby / aria-label", type: "string", description: "Names the group." },
        { name: "disabled", type: "boolean", description: "Disables every option." },
      ],
      Radio: [
        { name: "value", type: "unknown", description: "Value this option represents." },
        { name: "disabled", type: "boolean", description: "Disables this option." },
        motionProp,
      ],
    },
    accessibility: [
      "Arrow keys move the selection; Tab moves into and out of the group as one stop.",
      "Give the group a name with `aria-labelledby` pointing at a visible heading.",
    ],
  },
  slider: {
    overview:
      "Sliders pick a value or range from a scale. The M3 Expressive slider splits its track into active and inactive segments around a bar-shaped handle that narrows while you drag it. It comes in five sizes, as a standard, centered or range slider, horizontal or vertical, with optional stop dots, a value indicator and an icon inside the track. The gaps around the handle are real gaps, so it sits on any surface. Dragging follows the pointer exactly; track presses and arrow keys glide on the spatial spring.",
    usage: `import { Slider } from "@/components/expressive/slider";

<Slider defaultValue={40} thumbLabels={["Volume"]} valueIndicator />
<Slider defaultValue={[20, 80]} thumbLabels={["Minimum price", "Maximum price"]} />
<Slider variant="centered" min={-50} max={50} defaultValue={0} thumbLabels={["Balance"]} />
<Slider size="md" icon={<SunIcon />} defaultValue={60} thumbLabels={["Brightness"]} />
<Slider step={10} stops defaultValue={60} thumbLabels={["Rating"]} />
<Slider orientation="vertical" className="h-48" defaultValue={70} thumbLabels={["Bass"]} />`,
    props: {
      Slider: [
        { name: "value / defaultValue", type: "number | number[]", description: "One number for a single thumb, an array for a range." },
        { name: "onValueChange", type: "(value) => void", description: "Called while dragging." },
        { name: "min / max / step", type: "number", default: "0 / 100 / 1", description: "Range and granularity." },
        { name: "size", type: '"xs" | "sm" | "md" | "lg" | "xl"', default: '"xs"', description: "Track thickness: 16, 24, 40, 56 or 96px. The handle grows with it." },
        { name: "variant", type: '"standard" | "centered"', default: '"standard"', description: "`centered` fills from the middle of the range (from 0 when the range spans it), for values that go both ways." },
        { name: "stops", type: "boolean", default: "false", description: "A dot at every step. Without it, the far end of the inactive track still gets one." },
        { name: "valueIndicator", type: "boolean", default: "false", description: "Shows the value above the handle while it's dragged or focused from the keyboard." },
        { name: "formatValue", type: "(value: number) => string", description: "Formats the value indicator. Defaults to the slider's `format` and `locale`." },
        { name: "icon", type: "ReactNode", description: "An icon inside the start of the track (sizes `md` and up); it moves past the handle when the active track gets too short." },
        { name: "thumbLabels", type: "string[]", description: "Accessible names for each thumb." },
        { name: "orientation", type: '"horizontal" | "vertical"', default: '"horizontal"', description: "Layout direction. Vertical sliders take their height from `className` (default `h-48`)." },
        { name: "disabled", type: "boolean", description: "Prevents interaction." },
        motionProp,
      ],
    },
    accessibility: [
      "Each thumb is a `role=\"slider\"` input with `aria-valuenow`, `min` and `max`.",
      "Arrow keys step by `step`; Page Up/Down and Home/End jump.",
      "Name every thumb with `thumbLabels` (or `aria-labelledby` on the slider).",
      "Stop dots, the value indicator and the inset icon are decorative; the value is always announced from the input.",
    ],
    notes: [
      "The track segments and the handle share one position formula, so the gaps stay exactly 6px at any size and on any background.",
    ],
  },
  switch: {
    overview: "Switches turn a single setting on or off immediately, like Wi-Fi. Use a checkbox instead when the change only applies after saving a form.",
    usage: `import { Switch } from "@/components/expressive/switch";

<label className="flex items-center gap-4">
  <Switch defaultChecked /> Wi-Fi
</label>

<Switch icons checked={dark} onCheckedChange={setDark} />`,
    props: {
      Switch: [
        { name: "checked / defaultChecked", type: "boolean", description: "On state." },
        { name: "onCheckedChange", type: "(checked: boolean) => void", description: "Called when toggled." },
        { name: "icons", type: "boolean", default: "false", description: "Show check and close icons in the handle." },
        { name: "disabled", type: "boolean", description: "Prevents interaction." },
        motionProp,
      ],
    },
    accessibility: ["Exposes `role=\"switch\"` with `aria-checked`; Space toggles it.", "Label it with a wrapping `<label>` or `aria-label`."],
  },
  "text-field": {
    overview:
      "Text fields let people enter and edit text across five distinct modern styles — `filled`, `outlined`, `soft`, `pill` and `underlined` — with floating inside labels or clean stacked outside labels, three sizes, inline prefixes and suffixes, clearable actions, automatic password reveal toggles, live character counters, and auto-growing multiline support.",
    usage: `import { TextField } from "@/components/expressive/text-field";

<TextField label="Workspace" variant="soft" clearable />
<TextField label="Email" type="email" supportingText="We'll never share it" />
<TextField label="Search" variant="pill" leadingIcon={<SearchIcon />} clearable />
<TextField label="Password" variant="soft" type="password" />
<TextField label="Amount" variant="outlined" labelPlacement="outside" prefix="$" suffix="USD" />
<TextField label="Bio" variant="soft" multiline rows={3} maxRows={8} maxLength={160} showCount />`,
    props: {
      TextField: [
        { name: "label", type: "string", description: "Required visible label, wired to the input." },
        { name: "variant", type: '"filled" | "outlined" | "soft" | "pill" | "underlined"', default: '"filled"', description: "Container design and focus treatment." },
        { name: "size", type: '"sm" | "md" | "lg"', default: '"md"', description: "Field height and typography density." },
        { name: "labelPlacement", type: '"inside" | "outside"', default: '"inside"', description: "Floating label inside the field, or static label above it." },
        { name: "supportingText", type: "ReactNode", description: "Helper text below the field, announced as its description." },
        { name: "invalid", type: "boolean", description: "Error state." },
        { name: "errorText", type: "ReactNode", description: "Replaces the supporting text while invalid, paired with an error icon." },
        { name: "leadingIcon / trailingIcon", type: "ReactNode", description: "Icons or inline controls at the start or end of the container." },
        { name: "prefix / suffix", type: "ReactNode", description: "Static inline text before or after the value (e.g. `$`, `https://`, `USD`)." },
        { name: "clearable", type: "boolean", default: "false", description: "Show a clear button whenever the field has text." },
        { name: "onClear", type: "() => void", description: "Called when the clear button is pressed." },
        { name: "passwordToggle", type: "boolean", default: 'type === "password"', description: "Show a built-in visibility toggle button on password fields." },
        { name: "showCount", type: "boolean", default: "false", description: "Display a live tabular-numeral character counter opposite supporting text (formats `len / maxLength` when `maxLength` is set)." },
        { name: "multiline", type: "boolean", default: "false", description: "Render a textarea that grows with its text (M3's multi-line text field)." },
        { name: "rows", type: "number", default: "3", description: "Multiline: the lines shown while empty." },
        { name: "maxRows", type: "number", description: "Multiline: stop growing after this many lines and scroll instead." },
        motionProp,
        { name: "…", type: "input props", description: "Everything else (`value`, `onChange`, `type`, `name`, `maxLength`, `readOnly`, `required`…) goes to the input." },
      ],
    },
    accessibility: [
      "Built on Base UI Field: the label, description and error are linked to the input automatically.",
      "Invalid fields set `aria-invalid`, announce the error text as the description, and pair color with an inline error icon.",
      "Clicking anywhere on the field container (including padding, prefix or leading icon) focuses the control with zero dead zones.",
      "Clear and password visibility controls are real `<button type=\"button\">` elements with accessible labels and `aria-pressed` state.",
      "Inside floating labels hide placeholders until focus; outside labels display placeholders immediately.",
    ],
    notes: [
      "`outlined` cuts a genuine transparent notch in its border using an `aria-hidden` `<fieldset>`/`<legend>`, so it works cleanly on tinted cards, popovers, gradients and patterned backgrounds without needing a `labelBackground` override.",
      "When `clearable` and `showCount` are off, uncontrolled inputs stay completely free of per-keystroke React re-renders.",
    ],
  },
  "navigation-bar": {
    overview:
      "The navigation bar switches between three to five top-level destinations. Docked, it spans the bottom of compact screens (padded for the phone's home indicator); floating, it's a pill that hovers above content. Items stack the icon over the label, or, in M3 Expressive's medium-window layout, sit side by side in one pill; `layout=\"auto\"` switches by the bar's own width. Labels can show always, only on the selected item (growing out of its pill on the spring), or not at all. The active indicator springs open from the icon's center.",
    usage: `import Link from "next/link";
import { NavigationBar, NavigationBarItem } from "@/components/expressive/navigation-bar";

<NavigationBar layout="auto">
  <NavigationBarItem render={<Link href="/" />} icon={<HomeIcon />} label="Home" active />
  <NavigationBarItem render={<Link href="/inbox" />} icon={<InboxIcon />} label="Inbox" badge={3} />
</NavigationBar>

<NavigationBar variant="floating" layout="horizontal" labels="selected" className="fixed inset-x-4 bottom-4">
  …
</NavigationBar>`,
    props: {
      NavigationBar: [
        { name: "variant", type: '"docked" | "floating"', default: '"docked"', description: "`docked` spans the width at the bottom; `floating` is a pill sized to its items, with elevation." },
        { name: "layout", type: '"vertical" | "horizontal" | "auto"', default: '"vertical"', description: "Icon over label, or icon and label in one pill (medium windows). `auto` goes horizontal once a docked bar is 600px wide, by container query, so the server render matches." },
        { name: "labels", type: '"always" | "selected" | "none"', default: '"always"', description: "Which labels show. Hidden labels still name the link for assistive tech." },
        { name: "aria-label", type: "string", default: '"Main"', description: "Name of the navigation landmark." },
      ],
      NavigationBarItem: [
        { name: "icon", type: "ReactNode", description: "Destination icon." },
        { name: "activeIcon", type: "ReactNode", description: "Shown instead of `icon` when active (often the filled version)." },
        { name: "label", type: "ReactNode", description: "The destination's name: visible per `labels`, always its accessible name." },
        { name: "active", type: "boolean", description: "Marks the current destination (`aria-current=\"page\"`)." },
        { name: "badge", type: "boolean | number | string", description: "`true` for a dot, or a count (over 999 shows `999+`)." },
        { name: "render", type: "ReactElement", default: "<a>", description: "Your router's link, e.g. `<Link href />`." },
      ],
    },
    accessibility: [
      "Renders a `<nav>` landmark of links.",
      "The active item has `aria-current=\"page\"`.",
      "Each item is named once by its label, in every layout and label mode, including icons-only bars.",
    ],
    notes: [
      "M3 suggests the docked bar for compact windows (phones) and horizontal items for medium ones; past that, switch to a navigation rail.",
      "A floating bar doesn't position itself: place it with `fixed` or `sticky` and leave room for it at the bottom of your content.",
    ],
  },
  "navigation-rail": {
    overview:
      "The navigation rail is the side navigation for medium and large screens. Collapsed it shows icons with labels underneath; expanded it widens and lays items out in a row, with room for a menu button and FAB in its header. For grouped navigation that turns into a drawer on phones, use a [sidebar](/docs/components/sidebar).",
    usage: `import { NavigationRail, NavigationRailItem } from "@/components/expressive/navigation-rail";

<NavigationRail
  expanded={expanded}
  header={<Button size="icon" variant="standard" aria-label="Menu" onClick={toggle}><MenuIcon /></Button>}
>
  <NavigationRailItem href="/inbox" icon={<InboxIcon />} label="Inbox" active />
  <NavigationRailItem href="/files" icon={<FolderIcon />} label="Files" />
</NavigationRail>`,
    props: {
      NavigationRail: [
        { name: "expanded", type: "boolean", default: "false", description: "Wide layout with horizontal items." },
        { name: "header", type: "ReactNode", description: "Top slot for a menu button and/or FAB." },
        { name: "aria-label", type: "string", default: '"Main"', description: "Name of the navigation landmark." },
      ],
      NavigationRailItem: [{ name: "…", type: "", description: "Same props as NavigationBarItem." }],
    },
    accessibility: ["Same link and `aria-current` semantics as the navigation bar.", "If a button toggles `expanded`, give it `aria-expanded`."],
  },
  "top-app-bar": {
    overview:
      "The top app bar shows the screen's title, navigation and key actions. Small and center-aligned bars are 64px tall; medium and large flexible bars give the title more room below the actions. The bar tints to surface-container once content scrolls under it.",
    usage: `import { TopAppBar } from "@/components/expressive/top-app-bar";

<TopAppBar
  variant="medium"
  title="Inbox"
  subtitle="3 unread"
  navigation={<Button size="icon" variant="standard" aria-label="Menu"><MenuIcon /></Button>}
  actions={<Button size="icon" variant="standard" aria-label="Search"><SearchIcon /></Button>}
/>`,
    props: {
      TopAppBar: [
        { name: "title", type: "ReactNode", description: "Rendered as the page `<h1>`." },
        { name: "subtitle", type: "ReactNode", description: "Secondary line." },
        { name: "variant", type: '"small" | "center" | "medium" | "large"', default: '"small"', description: "Layout and title size." },
        { name: "navigation", type: "ReactNode", description: "Leading slot (menu or back button)." },
        { name: "actions", type: "ReactNode", description: "Trailing slot, up to three icon buttons." },
        { name: "scrolled", type: "boolean", description: "Force the scrolled tint. By default it follows the scroll position." },
        { name: "scrollTarget", type: "RefObject<HTMLElement>", default: "window", description: "Scroll container to watch." },
      ],
    },
    accessibility: ["Renders a `<header>` with the title as an `<h1>`.", "Every icon button in the slots needs its own accessible name."],
    notes: ["Medium and large bars don't collapse their title on scroll yet; they only tint."],
  },
  card: {
    overview:
      "Cards group content and actions about a single subject. Choose from neutral surfaces (`elevated`, `filled`, `outlined`) or M3 Expressive tonal containers (`tonal`, `primary`, `tertiary`). Media can run edge-to-edge or sit `inset` with concentric corners, cards lay out vertically or horizontally, and `interactive` cards add pointer ripples, fluid press squash, and shape morphing.",
    usage: `import {
  Card, CardActions, CardBody, CardContent, CardDescription,
  CardEyebrow, CardHeader, CardMedia, CardTitle,
} from "@/components/expressive/card";

<Card variant="outlined" shape="large">
  <CardHeader leading={<Avatar alt="Lisbon" />} action={<Button size="icon" variant="standard" aria-label="More"><MoreIcon /></Button>}>
    <CardEyebrow>May 3–9</CardEyebrow>
    <CardTitle>Trip to Lisbon</CardTitle>
    <CardDescription>Flights and hotel are booked.</CardDescription>
  </CardHeader>
  <CardContent>Check-in opens 24 hours before departure.</CardContent>
  <CardActions>
    <Button variant="tonal" size="sm">Itinerary</Button>
  </CardActions>
</Card>

<Card interactive shape="extra-large" render={<a href="/trips/lisbon" />}>
  <CardMedia inset aspect="wide"><img src="/lisbon.jpg" alt="Lisbon tram" /></CardMedia>
  <CardHeader>
    <CardTitle>Lisbon guide</CardTitle>
    <CardDescription>Saved places and notes.</CardDescription>
  </CardHeader>
</Card>`,
    props: {
      Card: [
        {
          name: "variant",
          type: '"elevated" | "filled" | "outlined" | "tonal" | "primary" | "tertiary"',
          default: '"elevated"',
          description: "Surface role and emphasis.",
        },
        {
          name: "shape",
          type: '"small" | "medium" | "large" | "extra-large" | "squircle" | "cut"',
          default: '"medium"',
          description: "Resting corner shape (inset media computes concentric inner corners from it).",
        },
        { name: "orientation", type: '"vertical" | "horizontal"', default: '"vertical"', description: "Stack media above content or dock side-by-side from `sm` up." },
        { name: "interactive", type: "boolean", default: "false", description: "Adds state layer, pointer ripple, focus ring, fluid press and corner morph." },
        { name: "selected", type: "boolean", default: "false", description: "Highlights the card with a primary ring and tonal container fill." },
        { name: "disabled", type: "boolean", default: "false", description: "Dims and disables an interactive card." },
        { name: "render", type: "ReactElement", description: "Element to render as, e.g. `<a href>` or `<button type=\"button\">`." },
        motionProp,
      ],
      CardMedia: [
        { name: "inset", type: "boolean", default: "false", description: "Nest media inside the card with concentric corners." },
        { name: "aspect", type: '"auto" | "video" | "wide" | "square" | "portrait"', default: '"auto"', description: "Stable aspect ratio for the media frame." },
        { name: "overlay", type: "ReactNode", description: "Badge, pill or scrim caption layered over the media." },
      ],
      CardHeader: [
        { name: "leading", type: "ReactNode", description: "Avatar, icon or Material shape before the title stack." },
        { name: "action", type: "ReactNode", description: "Trailing control such as an icon button (`<Button size=\"icon\">`), toggle or status badge." },
      ],
      "CardBody, CardEyebrow, CardTitle, CardDescription, CardContent, CardActions": [
        { name: "…", type: "div / h3 / p props", description: "Layout and typography parts that adapt automatically to neutral and tonal card surfaces." },
      ],
    },
    accessibility: [
      "A plain card is a `<div>`; it adds no semantics.",
      "For a clickable card, render it as a link or button so the whole surface is one focusable target, and avoid nesting other buttons inside it.",
      "For selectable cards, pair `selected` with `aria-pressed` on a `<button>` or build on a radio group when choices are mutually exclusive.",
    ],
  },
  dialog: {
    overview:
      "Dialogs interrupt to ask for a decision or show critical information. Keep them short: a title, one or two sentences, and at most two actions.",
    usage: `import {
  Dialog, DialogActions, DialogClose, DialogContent,
  DialogDescription, DialogTitle, DialogTrigger,
} from "@/components/expressive/dialog";

<Dialog>
  <DialogTrigger render={<Button variant="tonal" />}>Reset settings</DialogTrigger>
  <DialogContent>
    <DialogTitle>Reset settings?</DialogTitle>
    <DialogDescription>Your preferences go back to their defaults.</DialogDescription>
    <DialogActions>
      <DialogClose render={<Button variant="text" />}>Cancel</DialogClose>
      <DialogClose render={<Button variant="text" />} onClick={reset}>Reset</DialogClose>
    </DialogActions>
  </DialogContent>
</Dialog>`,
    props: {
      Dialog: [
        { name: "open / defaultOpen", type: "boolean", description: "Open state." },
        { name: "onOpenChange", type: "(open: boolean) => void", description: "Called on open and close." },
        { name: "modal", type: 'boolean | "trap-focus"', default: "true", description: "Whether the rest of the page is inert." },
      ],
      DialogContent: [motionProp, className],
      "DialogTitle, DialogDescription, DialogIcon, DialogActions, DialogTrigger, DialogClose": [
        { name: "…", type: "", description: "Parts; Title and Description are wired to the dialog's `aria-labelledby` and `aria-describedby`." },
      ],
    },
    accessibility: [
      "Focus moves into the dialog on open, is trapped while it's open, and returns to the trigger on close.",
      "Escape and clicking the scrim close it.",
      "Always include a DialogTitle so the dialog has an accessible name.",
    ],
  },
  progress: {
    overview:
      "Progress indicators show that something is happening. Use determinate indicators when you know how far along a task is, indeterminate ones when you don't. The wavy linear style is an M3 Expressive addition for longer, more prominent tasks.",
    usage: `import { CircularProgress, LinearProgress } from "@/components/expressive/progress";

<LinearProgress value={uploaded} aria-label="Uploading photos" />
<LinearProgress value={uploaded} wavy aria-label="Uploading photos" />
<CircularProgress value={null} aria-label="Loading" />`,
    props: {
      LinearProgress: [
        { name: "value", type: "number | null", description: "Progress, or `null` for indeterminate." },
        { name: "min / max", type: "number", default: "0 / 100", description: "Range of `value`." },
        { name: "wavy", type: "boolean", default: "false", description: "Draw the active part as an animated wave." },
        { name: "aria-label", type: "string", description: "What is in progress." },
      ],
      CircularProgress: [
        { name: "value", type: "number | null", description: "Progress, or `null` for indeterminate." },
        { name: "size", type: "number", default: "48", description: "Diameter in px." },
        { name: "aria-label", type: "string", description: "What is in progress." },
      ],
    },
    accessibility: [
      "Exposes `role=\"progressbar\"` with `aria-valuenow` when determinate, and no value when indeterminate.",
      "Name it with `aria-label` or `aria-labelledby`.",
    ],
  },
  gauge: {
    overview:
      "A gauge shows where one reading sits on a known scale: network speed, battery charge, temperature, engine speed, server load or a daily goal. The track parts around a bar-shaped needle, as on the M3 Expressive [slider](/docs/components/slider), and the needle turns the [Material shape](/docs/components/shape) behind the number. Material 3 has no gauge of its own, so this one is built from its parts.",
    whenToUse:
      "Use a gauge when people need to judge a value at a glance and the ends of the scale mean something. For a task that will finish, use [Progress](/docs/components/progress). For change over time or several series, use a [Chart](/docs/components/chart). To let people set the value, use a [Slider](/docs/components/slider).",
    usage: `import { Gauge } from "@/components/expressive/gauge";

<Gauge label="Storage" value={72} unit="%" />

// Any range, including one that starts below zero
<Gauge label="Outside" value={18} min={-20} max={40} divisions={6} unit="°C" />

// A half dial, in another size, color and shape
<Gauge label="Steps today" value={7482} max={10000} sweep={180} size="lg" color="tertiary" shape="flower" />`,
    guides: [
      {
        title: "Color parts of the scale",
        intro: [
          "Pass `zones` in ascending order to mark a redline, a low battery or a comfortable range. Each one starts at `from` and runs to the next. Its tick marks take the zone's color, and the needle, arc and shape follow when the value enters it.",
          "Give each zone a `label`. It appears under the gauge's label and is read out with the value, so the meaning never rests on color alone.",
        ],
        code: `const zones = [
  { from: 0, color: "error", label: "Plug in soon" },
  { from: 20, color: "primary", label: "Good to go" },
] as const;

<Gauge label="Phone" value={battery} unit="%" sweep={180} zones={zones} />`,
      },
      {
        title: "Follow a live value",
        intro: [
          "Set `value` as often as readings arrive. The needle keeps its speed from one to the next, so ten updates a second still look like one sweep.",
          "Set `active` while the reading isn't final, such as during a measurement or while a battery charges. A wave runs along the arc, then settles when you turn it off.",
        ],
        code: `"use client";

import { useEffect, useState } from "react";
import { Gauge } from "@/components/expressive/gauge";

export function ServerLoad() {
  const [load, setLoad] = useState(0);
  const [live, setLive] = useState(false);

  useEffect(() => {
    const events = new EventSource("/api/load");
    events.onopen = () => setLive(true);
    events.onmessage = (event) => setLoad(Number(event.data));
    events.onerror = () => setLive(false);
    return () => events.close();
  }, []);

  return <Gauge label="CPU" value={load} unit="%" active={live} zones={[{ from: 80, color: "error", label: "High" }]} />;
}`,
      },
    ],
    props: {
      Gauge: [
        { name: "value", type: "number", description: "The reading. Past `min` or `max`, the needle stops at the end of the scale and the number still shows the real value." },
        { name: "min / max", type: "number", default: "0 / 100", description: "The ends of the scale." },
        { name: "label", type: "ReactNode", description: "What is measured. It is also the accessible name; without it, pass `aria-label`." },
        { name: "unit", type: "string", description: 'Shown under the number and read out after it, such as "Mbps" or "°C".' },
        { name: "size", type: '"sm" | "md" | "lg"', default: '"md"', description: "160, 224 or 304px wide, with type to match. The dial shrinks in a narrower container but the type does not, so pick a smaller size there." },
        { name: "color", type: '"primary" | "secondary" | "tertiary" | "error"', default: '"primary"', description: "Color of the needle, arc and shape outside any zone." },
        { name: "zones", type: "{ from, color, label? }[]", description: "Parts of the scale with their own color, in ascending order." },
        { name: "sweep", type: "number", default: "270", description: "Degrees the scale spans, from 90 to 300. Use 180 for a half dial." },
        { name: "divisions / subdivisions", type: "number", default: "10 / 5", description: "Major steps on the scale, and minor steps inside each. Use fewer on a narrow sweep; `divisions={0}` hides the tick marks." },
        { name: "shape", type: "MaterialShapeName", default: '"cookie-12"', description: "Any of the 35 [Material shapes](/docs/components/shape). Change it and the shape morphs. Round shapes leave the most space for the number." },
        { name: "active", type: "boolean", default: "false", description: "The reading isn't final yet: run a wave along the arc." },
        { name: "format", type: "Intl.NumberFormatOptions", default: "whole numbers", description: "How to write the number, for example with one decimal or in compact notation." },
        { name: "locale", type: "Intl.LocalesArgument", default: "runtime locale", description: "Language for the number. Set it when you render on a server whose locale differs from the reader's." },
        motionProp,
        className,
      ],
    },
    accessibility: [
      "Renders `role=\"meter\"` with the value, the ends of the scale and a spoken form such as “354 Mbps” or “12 %, Plug in soon”. Screen readers get the real value, never the numbers the needle passes on the way.",
      "`active` sets `aria-busy`. Updates aren't announced as they happen; when a measurement ends, put the result in a `role=\"status\"` element if people are waiting for it.",
      "With reduced motion, or `motion=\"none\"`, the needle and number jump to the value and the wave stays still.",
    ],
  },
  snackbar: {
    overview:
      "Snackbars confirm what just happened and can offer one action, like Undo. Only one shows at a time; a new one replaces the current one. Use a [toast](/docs/components/toast) when several messages need to stack, or an [alert](/docs/components/alert) when the message should stay beside the affected content.",
    usage: `// app/layout.tsx
import { SnackbarProvider } from "@/components/expressive/snackbar";

<SnackbarProvider>{children}</SnackbarProvider>

// anywhere inside
import { useSnackbar } from "@/components/expressive/snackbar";

const snackbar = useSnackbar();
snackbar.show({ message: "Photo deleted", action: { label: "Undo", onClick: restore } });`,
    props: {
      "snackbar.show(options)": [
        { name: "message", type: "ReactNode", description: "What happened." },
        { name: "action", type: "{ label: string; onClick: () => void }", description: "One action. Using it also dismisses the snackbar." },
        { name: "closable", type: "boolean", default: "false", description: "Show a close button." },
        { name: "timeout", type: "number", default: "4000 (8000 with an action)", description: "Milliseconds before it hides. `0` keeps it open." },
        { name: "onClose", type: "() => void", description: "Called when it’s gone, however it went. After “Undo” wasn’t used, this is the moment to delete for real." },
      ],
      SnackbarProvider: [className],
    },
    accessibility: [
      "Messages are announced politely through a live region.",
      "Actionable snackbars stay longer by default so there's time to reach the action.",
      "Hovering or focusing the snackbar pauses its timer.",
    ],
  },
  tooltip: {
    overview:
      "Plain tooltips briefly name an element, usually an icon button. Rich tooltips add a title, more text and an optional action. Neither should hold information people can't get elsewhere.",
    usage: `import { RichTooltip, Tooltip, TooltipProvider } from "@/components/expressive/tooltip";

<TooltipProvider>
  <Tooltip content="Search">
    <Button size="icon" variant="standard" aria-label="Search"><SearchIcon /></Button>
  </Tooltip>
</TooltipProvider>`,
    props: {
      Tooltip: [
        { name: "content", type: "ReactNode", description: "Tooltip text." },
        { name: "children", type: "ReactElement", description: "The trigger. A single element that accepts a ref." },
        { name: "side / align", type: '"top" | "bottom" | "left" | "right" / "start" | "center" | "end"', default: '"top" / "center"', description: "Placement." },
        { name: "open / defaultOpen / onOpenChange", type: "", description: "Control the open state." },
        motionProp,
      ],
      RichTooltip: [
        { name: "title", type: "ReactNode", description: "Optional title." },
        { name: "actions", type: "ReactNode", description: "Text buttons." },
      ],
    },
    accessibility: [
      "Opens on hover and keyboard focus, closes on Escape.",
      "A tooltip doesn't replace an accessible name: keep `aria-label` on icon buttons.",
      "Wrap toolbars in TooltipProvider so moving between triggers opens the next tooltip instantly.",
    ],
  },
  shape: {
    overview:
      "The 35 shapes of Material 3 Expressive: cookies, clovers, bursts, the flower, puffy and pixel shapes, and more. Use them for avatars, image crops, decorative accents and loading states. Change `name` and the shape morphs into the new one on the motion scheme's spring. For rounded rectangles, see the [corner scale and tokens](/docs/shape).",
    usage: `import { Shape } from "@/components/expressive/shape";

<Shape name="flower" className="size-24 text-primary" />

// Morphs whenever the name changes
<Shape name={loading ? "soft-burst" : "cookie-9"} className="size-12 text-tertiary" />

// Clip anything to a shape with the Tailwind utilities
<img src={avatar} alt="" className="size-16 object-cover shape-cookie-12" />`,
    props: {
      Shape: [
        { name: "name", type: "MaterialShapeName", description: "One of 35 shapes, e.g. `flower`, `cookie-9`, `clover-4`, `soft-burst`, `heart`." },
        { name: "label", type: "string", description: "Accessible name. Without it the shape is decorative (`aria-hidden`)." },
        { name: "speed", type: '"fast" | "default" | "slow"', default: '"default"', description: "Spring speed of the morph." },
        motionProp,
        { name: "className", type: "string", description: "Size it with `size-*`; it fills with the text color (`text-*`)." },
      ],
      "shape-* utilities": [
        { name: "shape-{name}", type: "Tailwind utility", description: "Masks any element to a shape, e.g. `shape-flower` on an `<img>`. Only the ones you use end up in your CSS." },
        { name: "shapeMask(name)", type: "(name) => string", description: "The same mask as a CSS value, from `tokens/material-shapes`." },
      ],
    },
    accessibility: [
      "Shapes are decorative by default and hidden from screen readers.",
      "Give a meaningful shape a `label`; it then renders as `role=\"img\"`.",
      "Morphs respect reduced motion: the shape switches instantly.",
    ],
    notes: [
      "Generated from Jetpack Compose's MaterialShapes and androidx.graphics.shapes (Apache-2.0), so the geometry matches Android.",
      "Morphing samples both outlines and interpolates between them. Sharp shapes (the pixel ones) land on their exact outline when the morph ends.",
    ],
  },
  morphing: {
    overview:
      "Morphing melts an icon into a word, or one word into another. An icon crouches, leaps and turns liquid, then beads into drops that pop into letters one after another. Words that are alike keep the letters they share: Save only squeezes out a “d” to become Saved. Use it for a wordmark, a headline with a changing word or a button that says what it just did.",
    usage: `"use client";

import { Heart } from "lucide-react";
import { Morphing } from "@/components/expressive/morphing";

export function Examples() {
  return (
    <div className="flex flex-col items-center gap-8 text-5xl text-primary">
      <Morphing icon={Heart} word="Love" />
      <Morphing icon={<Heart strokeWidth={3} />} word="Like" start="word" />
      <Morphing shape="flower" word="Bloom" />
      <Morphing word={["Design", "Build", "Ship"]} />
    </div>
  );
}`,
    props: {
      Morphing: [
        { name: "word", type: "string | string[]", description: "The word to form. Change it and the old one melts into the new one. A list takes turns by itself. Font, weight, spacing and color come from CSS." },
        { name: "icon", type: "React.ComponentType | React.ReactElement", description: "What to melt into the word: an imported icon component, JSX or an inline SVG. Supply `icon`, `shape` or neither, to go from word to word." },
        { name: "shape", type: "MaterialShapeName", description: "Use one of the 35 [Material shapes](/docs/components/shape) in place of an icon." },
        { name: "show", type: '"icon" | "word"', description: "Animate to this side and stay there. Omit to loop back and forth." },
        { name: "start", type: '"icon" | "word"', default: '"icon"', description: "Which side the automatic loop starts on." },
        { name: "duration", type: "number", default: "1150", description: "Milliseconds from the icon to the word, or from one word to the next." },
        { name: "hold", type: "number", default: "1400", description: "Milliseconds to stay at each stop of a loop." },
        { name: "paused", type: "boolean", default: "false", description: "Freeze playback in place. Resume from the same frame." },
        { name: "progress", type: "number", description: "Set an exact frame from 0 (icon) to 1 (word). In a list, each next word is one more. Takes precedence over playback." },
        { name: "onProgressChange", type: "(progress: number) => void", description: "Read the playback position of an icon or a list, for example to sync a scrubber." },
        motionProp,
        className,
      ],
    },
    guides: [
      {
        title: "Go from word to word",
        intro: [
          "Leave out the icon and change `word`. The old word melts into the new one and the box around it follows, so this button grows and shrinks with its label.",
          "It looks at both words to decide how. Letters they share stay where they are, new ones drip out of a neighbour and old ones are drawn back in. Words with little in common melt all the way.",
        ],
        code: `"use client";

import { useState } from "react";
import { Button } from "@/components/expressive/button";
import { Morphing } from "@/components/expressive/morphing";

export function SaveButton() {
  const [saved, setSaved] = useState(false);

  return (
    <Button onClick={() => setSaved(!saved)}>
      <Morphing word={saved ? "Saved" : "Save"} duration={900} />
    </Button>
  );
}`,
      },
      {
        title: "Change a word in a sentence",
        intro: [
          "Pass a list and the words take turns. They use the font of the sentence and sit on its baseline, and what comes after them moves along.",
          "Leave room for the longest word, or give the list a line of its own. The sentence could wrap differently for each word otherwise.",
        ],
        code: `<h1 className="text-display-medium whitespace-nowrap">
  We{" "}
  <Morphing word={["design", "build", "ship"]} className="text-primary" />{" "}
  together.
</h1>`,
      },
      {
        title: "Use your own icon",
        intro: [
          "Pass a component directly when it can render without props. Use JSX to customize its weight, stroke or other props. The component reads the first SVG it renders, so you can use any icon library that outputs SVG.",
          "An inline logo works the same way. Give it a viewBox and use currentColor to match the word.",
        ],
        code: `<Morphing
  word="Home"
  className="text-6xl text-primary"
  icon={
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth={2} strokeLinejoin="round">
      <path d="M3 10 12 2l9 8v11h-6v-7H9v7H3Z" />
    </svg>
  }
/>`,
      },
      {
        title: "Reverse on demand",
        intro: [
          "Change `show` to steer the animation, even halfway through. This button starts on the word. Press it again to bring the label back.",
        ],
        code: `"use client";

import { useState } from "react";
import { Morphing } from "@/components/expressive/morphing";

export function Wordmark() {
  const [expanded, setExpanded] = useState(true);

  return (
    <button type="button" aria-label="Show wordmark" aria-pressed={expanded}
      onClick={() => setExpanded(!expanded)}>
      <Morphing shape="soft-burst" word="Surprise" aria-hidden
        show={expanded ? "word" : "icon"} className="text-5xl" />
    </button>
  );
}`,
      },
    ],
    accessibility: [
      "With an icon, the word gives the graphic one stable accessible name. Override it with `aria-label`, or use `aria-hidden` when a nearby label says the same thing.",
      "Without one it's plain text, so a button is always named after the word it shows. A list is read out in full, just once, and doesn't announce each turn.",
      "Offer a pause control for a continuous loop. Reduced motion and `motion=\"none\"` swap words and controlled states immediately, and keep a loop with an icon still.",
    ],
    notes: [
      "The icon is one em square. The component reserves room for both ends, so nearby content stays in place. Without an icon it's as wide as the word, and changes along with it.",
      "The icon and letters leap up to about a third of an em on the way. Leave that much room above if a parent hides its overflow.",
      "The text stays on one line. It works best with one to three words.",
      "How far they hop and bounce follows the motion scheme: `standard` stays low and calm, `expressive` and `tactile` spring the most.",
      "A canvas draws the frames in between from the SVG and the measured text. The original SVG and live text appear at rest. Use a self-contained SVG with a viewBox for the best match.",
    ],
  },
  loading: {
    overview:
      "Loading indicators show that something is happening. Use `morph`, the M3 Expressive loading indicator, for short waits of a few seconds; `circular` or `wavy` when you can show progress; `shape`, `dots` or `pulse` for lighter, branded moments. For long, measurable tasks prefer a progress bar.",
    usage: `import { Loading } from "@/components/expressive/loading";

<Loading variant="morph" />                                   // M3 Expressive shape morph
<Loading variant="morph" contained />                          // on a filled container
<Loading variant="circular" label="Loading…" />                 // with text
<Loading variant="wavy" value={progress} aria-label="Upload" /> // determinate
<Loading variant="shape" shape="flower" />                      // one shape spinning
<Loading variant="dots" shape="cookie-4" label="Thinking" />`,
    props: {
      Loading: [
        { name: "variant", type: '"circular" | "wavy" | "morph" | "shape" | "dots" | "pulse"', default: '"circular"', description: "Indicator style." },
        { name: "label", type: "ReactNode", description: "Visible text; also the accessible name." },
        { name: "labelPosition", type: '"end" | "bottom"', default: '"end"', description: "Where the label sits." },
        { name: "size", type: "number", default: "48", description: "Indicator size in px." },
        { name: "value", type: "number | null", default: "null", description: "`circular` and `wavy` only: 0–100 for determinate progress." },
        { name: "shape", type: "MaterialShapeName", default: '"flower"', description: "`shape`, `dots` and `pulse`: which shape to draw." },
        { name: "shapes", type: "MaterialShapeName[]", default: "Compose sequence", description: "`morph`: shapes to cycle through. Defaults to soft burst → 9-sided cookie → pentagon → pill → sunny → 4-sided cookie → oval." },
        { name: "contained", type: "boolean", default: "false", description: "`morph` and `shape`: draw on a filled circular container." },
        { name: "aria-label", type: "string", default: '"Loading"', description: "Accessible name when there's no `label`." },
      ],
    },
    accessibility: [
      "Renders `role=\"progressbar\"`, named by `label` (or `aria-label`, defaulting to “Loading”).",
      "Determinate indicators expose `aria-valuenow` from 0 to 100; indeterminate ones expose no value.",
      "Indicators keep moving under reduced motion, since the movement is the information, but morphs switch instantly and the morph indicator drops its quarter-turn jumps.",
    ],
    notes: ["The morph timing matches Compose's LoadingIndicator: a new shape every 650ms on a spring, a quarter turn per morph, and a full rotation every 4.7s."],
  },
  "button-group": {
    overview:
      "Button groups are new in M3 Expressive. A standard group spaces related buttons and makes them respond to each other: the pressed button widens while its neighbours make room. A connected group replaces the segmented button: toggle buttons joined by a 2px gap, with pill ends, and the selected one morphs into a full pill.",
    usage: `import { Button } from "@/components/expressive/button";
import { ButtonGroup, ConnectedButton, ConnectedButtonGroup } from "@/components/expressive/button-group";

<ButtonGroup aria-label="Playback">
  <Button variant="tonal">Previous</Button>
  <Button>Play</Button>
  <Button variant="tonal">Next</Button>
</ButtonGroup>

<ConnectedButtonGroup aria-label="Calendar view" defaultValue={["week"]}>
  <ConnectedButton value="day">Day</ConnectedButton>
  <ConnectedButton value="week">Week</ConnectedButton>
  <ConnectedButton value="month">Month</ConnectedButton>
</ConnectedButtonGroup>`,
    props: {
      ButtonGroup: [
        { name: "size", type: '"xs" | "sm" | "md" | "lg" | "xl"', default: '"sm"', description: "Match the buttons' size. Sets the gap and how far a press widens a button." },
        { name: "aria-label", type: "string", description: "Name for the group." },
        className,
      ],
      ConnectedButtonGroup: [
        { name: "value / defaultValue", type: "string[]", description: "Values of the selected buttons (controlled / uncontrolled)." },
        { name: "onValueChange", type: "(value: string[]) => void", description: "Called when the selection changes." },
        { name: "multiple", type: "boolean", default: "false", description: "Allow more than one selected button." },
        { name: "deselectable", type: "boolean", default: "false", description: "Let a single-select group end up with nothing selected." },
        { name: "variant", type: '"filled" | "tonal" | "outlined"', default: '"filled"', description: "Colors for the unselected and selected states." },
        { name: "size", type: '"xs" | "sm" | "md" | "lg" | "xl"', default: '"sm"', description: "Height from 32px to 136px; corners scale with it." },
        { name: "fill", type: "boolean", default: "false", description: "Stretch to the container, sharing the width equally." },
        motionProp,
      ],
      ConnectedButton: [
        { name: "value", type: "string", description: "Identifies the button in the group's value." },
        { name: "icon", type: "ReactNode", description: "Leading icon. Icon-only buttons need an `aria-label`." },
        { name: "disabled", type: "boolean", description: "Disables this button." },
      ],
    },
    accessibility: [
      "Both groups render `role=\"group\"`; give them an `aria-label`.",
      "Connected buttons are toggle buttons with `aria-pressed`, and arrow keys move focus between them.",
      "A single-select group keeps one button selected, as M3 does, unless you pass `deselectable`.",
    ],
    notes: [
      "The press response in a standard group works by padding (labeled buttons) or width (icon buttons); keep the group's `size` in step with the buttons inside.",
    ],
  },
  "split-button": {
    overview:
      "A split button pairs a main action with a menu of related ones, like Send with Schedule send. The halves share square inner corners; while the menu is open the trailing half morphs into a circle and its chevron flips.",
    usage: `import { SplitButton } from "@/components/expressive/split-button";
import { MenuItem } from "@/components/expressive/menu";

<SplitButton
  onClick={send}
  menuLabel="More send options"
  menu={
    <>
      <MenuItem onClick={schedule}>Schedule send</MenuItem>
      <MenuItem onClick={saveDraft}>Save draft</MenuItem>
    </>
  }
>
  Send
</SplitButton>`,
    props: {
      SplitButton: [
        { name: "menu", type: "ReactNode", description: "The menu's items, e.g. a few `<MenuItem>`s." },
        { name: "menuLabel", type: "string", default: '"More options"', description: "Accessible name for the trailing button." },
        { name: "variant", type: '"filled" | "tonal" | "outlined" | "elevated"', default: '"filled"', description: "Visual emphasis." },
        { name: "size", type: '"xs" | "sm" | "md" | "lg" | "xl"', default: '"sm"', description: "Height from 32px to 136px." },
        { name: "icon", type: "ReactNode", description: "Leading icon on the main action." },
        { name: "open / defaultOpen / onOpenChange", type: "boolean / (open) => void", description: "Control the menu." },
        { name: "menuProps", type: "MenuContentProps", description: "Passed to the menu popup, e.g. `{ color: \"vibrant\" }`." },
        motionProp,
        className,
      ],
    },
    accessibility: [
      "Two real buttons in a `role=\"group\"`: the main action, and a menu button with `aria-haspopup=\"menu\"` and `aria-expanded`.",
      "The menu supports arrow keys, typeahead and Escape, and returns focus to the trailing button when it closes.",
    ],
  },
  "fab-menu": {
    overview:
      "The FAB menu opens two to six related actions from a floating action button. On open the FAB morphs into a smaller, filled close button and the actions spring up above it one after another, each a pill in the FAB's container color.",
    usage: `import { FabMenu, FabMenuItem } from "@/components/expressive/fab-menu";

<FabMenu icon={<AddIcon />} aria-label="Create">
  <FabMenuItem icon={<DocumentIcon />} onClick={newDocument}>Document</FabMenuItem>
  <FabMenuItem icon={<FolderIcon />} onClick={newFolder}>Folder</FabMenuItem>
</FabMenu>`,
    props: {
      FabMenu: [
        { name: "icon", type: "ReactNode", description: "The FAB's icon while closed; it turns into a close icon when open." },
        { name: "aria-label", type: "string", description: "Required: names the FAB, e.g. \"Create\"." },
        { name: "color", type: '"primary" | "secondary" | "tertiary"', default: '"primary"', description: "Color family for the FAB and the items." },
        { name: "size", type: '"default" | "medium" | "large"', default: '"default"', description: "Size of the closed FAB. Open, it's the 56px close button." },
        { name: "open / defaultOpen / onOpenChange", type: "boolean / (open) => void", description: "Control the menu." },
        motionProp,
      ],
      FabMenuItem: [
        { name: "icon", type: "ReactNode", description: "Leading icon." },
        { name: "onClick", type: "(event) => void", description: "Runs the action; the menu then closes." },
        { name: "disabled", type: "boolean", description: "Disables this action." },
      ],
    },
    accessibility: [
      "The FAB is a menu button (`aria-haspopup=\"menu\"`, `aria-expanded`) and the actions are menu items.",
      "Arrow keys move between actions, typeahead jumps to one, and Escape closes the menu and refocuses the FAB.",
      "Under reduced motion the items appear without the staggered spring.",
    ],
  },
  toolbar: {
    overview:
      "Toolbars hold actions for the current page. The floating toolbar is a pill that sits over content, horizontally or vertically, often next to a FAB; the docked toolbar spans the bottom of the window. `vibrant` swaps the surface for primary-container colors.",
    usage: `import { Button, ToggleButton } from "@/components/expressive/button";
import { Toolbar, ToolbarButton, ToolbarSeparator } from "@/components/expressive/toolbar";

<Toolbar aria-label="Formatting">
  <ToolbarButton render={<Button size="icon" variant="standard" aria-label="Undo" />}><UndoIcon /></ToolbarButton>
  <ToolbarSeparator />
  <ToolbarButton render={<ToggleButton size="icon" variant="standard" aria-label="Bold" />}><BoldIcon /></ToolbarButton>
</Toolbar>`,
    props: {
      Toolbar: [
        { name: "variant", type: '"floating" | "docked"', default: '"floating"', description: "A pill over content, or a full-width bar." },
        { name: "color", type: '"standard" | "vibrant"', default: '"standard"', description: "Surface or primary-container colors." },
        { name: "orientation", type: '"horizontal" | "vertical"', default: '"horizontal"', description: "Layout, and which arrow keys move focus." },
        { name: "aria-label", type: "string", description: "Name for the toolbar." },
        className,
      ],
      ToolbarButton: [{ name: "render", type: "ReactElement", description: "The control to use, usually an icon button: `<Button size=\"icon\">` or `<ToggleButton size=\"icon\">`." }],
      ToolbarSeparator: [{ name: "orientation", type: '"horizontal" | "vertical"', description: "Defaults to the opposite of the toolbar's." }],
    },
    accessibility: [
      "Renders `role=\"toolbar\"`: the whole toolbar is one tab stop, and arrow keys move between its items.",
      "Disabled items stay focusable by default so keyboard users can still find them.",
    ],
    notes: [
      "Standard icon buttons inside pick up the toolbar's colors (including selected toggles); filled and tonal ones keep their own, so use one to highlight the key action.",
    ],
  },
  menu: {
    overview:
      "Menus show a list of choices on a temporary surface. Expressive menus have a rounded container and items that morph into a rounder, tinted shape when selected. Use checkbox and radio items for settings, groups with labels to organise long menus, and submenus for nested choices.",
    usage: `import {
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
} from "@/components/expressive/menu";

<Menu>
  <MenuTrigger render={<Button variant="tonal" />}>Options</MenuTrigger>
  <MenuContent>
    <MenuItem icon={<EditIcon />} trailing="⌘E">Rename</MenuItem>
    <MenuItem icon={<CopyIcon />}>Duplicate</MenuItem>
    <MenuSeparator />
    <MenuItem icon={<DeleteIcon />}>Delete</MenuItem>
  </MenuContent>
</Menu>`,
    props: {
      MenuContent: [
        { name: "color", type: '"standard" | "vibrant"', default: '"standard"', description: "Surface or tertiary-container colors. Submenus inherit it." },
        { name: "side / align", type: "string", default: '"bottom" / "center"', description: "Placement against the trigger." },
        { name: "sideOffset", type: "number", default: "4", description: "Gap from the trigger, in px." },
        motionProp,
        className,
      ],
      MenuItem: [
        { name: "icon", type: "ReactNode", description: "Leading icon." },
        { name: "trailing", type: "ReactNode", description: "A keyboard shortcut or trailing icon." },
        { name: "supportingText", type: "ReactNode", description: "A second line under the label." },
        { name: "onClick", type: "(event) => void", description: "Runs the action; the menu then closes." },
        { name: "disabled", type: "boolean", description: "Disables the item." },
      ],
      MenuCheckboxItem: [{ name: "checked / defaultChecked / onCheckedChange", type: "boolean", description: "On/off state; a check shows while on." }],
      MenuRadioGroup: [{ name: "value / defaultValue / onValueChange", type: "string", description: "The selected `MenuRadioItem`'s value." }],
      Menu: [
        { name: "open / defaultOpen / onOpenChange", type: "boolean", description: "Control the menu." },
        { name: "modal", type: "boolean", default: "true", description: "Lock page scroll and outside interaction while open." },
      ],
    },
    accessibility: [
      "Built on Base UI's menu: `role=\"menu\"` with `menuitem`, `menuitemcheckbox` and `menuitemradio` items.",
      "Arrow keys move the highlight, typeahead jumps to an item, and Escape closes the menu and refocuses the trigger.",
      "Right arrow opens a submenu, left arrow closes it.",
    ],
  },
  tabs: {
    overview:
      "Tabs organise content into views at the same level, in nine distinct designs: classic `primary` and `secondary` underlines, borderless `pill` capsules, `segmented` recessed tracks, `floating` dock islands, corner-morphing `morph` tiles, sculpted `folder` tabs with concave fillets, M3 Expressive `wavy` underlines, and `shape` markers that glide and roll any Material shape. Every variant supports `scrollable` rows and `orientation=\"vertical\"`.",
    usage: `import { Tab, Tabs, TabsList, TabsPanel } from "@/components/expressive/tabs";

<Tabs defaultValue="photos">
  <TabsList aria-label="Library">
    <Tab value="photos" icon={<ImageIcon />}>Photos</Tab>
    <Tab value="albums" icon={<FolderIcon />}>Albums</Tab>
  </TabsList>
  <TabsPanel value="photos">…</TabsPanel>
  <TabsPanel value="albums">…</TabsPanel>
</Tabs>

{/* Creative variants: pill, segmented, floating, morph, folder, wavy, shape */}
<Tabs defaultValue="work">
  <TabsList aria-label="Sections" variant="shape" shape="flower">
    <Tab value="work">Work</Tab>
    <Tab value="studio">Studio</Tab>
    <Tab value="journal">Journal</Tab>
  </TabsList>
</Tabs>`,
    props: {
      Tabs: [
        { name: "value / defaultValue", type: "string | number", description: "The active tab (controlled / uncontrolled)." },
        { name: "onValueChange", type: "(value) => void", description: "Called when the active tab changes." },
        { name: "orientation", type: '"horizontal" | "vertical"', default: '"horizontal"', description: "Layout flow and arrow-key direction." },
      ],
      TabsList: [
        {
          name: "variant",
          type: '"primary" | "secondary" | "pill" | "segmented" | "floating" | "morph" | "folder" | "wavy" | "shape"',
          default: '"primary"',
          description: "Visual design and indicator geometry for the tab strip.",
        },
        {
          name: "shape",
          type: "MaterialShapeName",
          default: '"clover-4"',
          description: "Which of the 35 Material shapes to glide and roll in `variant=\"shape\"`.",
        },
        { name: "scrollable", type: "boolean", default: "false", description: "Scroll along the tab axis, with tabs sized to their labels." },
        { name: "activateOnFocus", type: "boolean", default: "false", description: "Switch tabs as arrow keys move focus, rather than on Enter or Space." },
        motionProp,
      ],
      Tab: [
        { name: "value", type: "string | number", description: "Matches a `TabsPanel`." },
        { name: "icon", type: "ReactNode", description: "Above the label in `primary` tabs, beside it in every other variant." },
        { name: "badge", type: "ReactNode", description: "A `<Badge>`, pinned to the icon (or after the label without one)." },
        { name: "disabled", type: "boolean", description: "Disables the tab." },
      ],
    },
    accessibility: [
      "Base UI's tabs: `role=\"tablist\"`, `tab` and `tabpanel`, with `aria-selected`, `aria-orientation` and `aria-controls` wired up.",
      "Left/Right arrows move between horizontal tabs (Up/Down when `orientation=\"vertical\"`); Enter or Space activates one (or pass `activateOnFocus`).",
      "Give the `TabsList` an `aria-label` when nothing else names it.",
    ],
    notes: [
      "For `variant=\"folder\"`, the rising tab and concave fillets default to `--ex-color-surface`. Set `[--ex-folder-bg:var(--ex-color-surface-container-low)]` on `TabsList` when pairing with a container panel.",
    ],
  },
  list: {
    overview:
      "Lists show a column of related items, each with a headline, optional overline and supporting text, and leading and trailing slots for icons, avatars, controls or short text. The `segmented` variant is the M3 Expressive look: each item is its own rounded tile, and selected items grow rounder corners.",
    usage: `import { List, ListItem } from "@/components/expressive/list";

<List aria-label="Mailboxes" variant="segmented">
  <ListItem headline="Inbox" leading={<InboxIcon />} trailing="24" render={<a href="/inbox" />} selected />
  <ListItem headline="Drafts" leading={<DraftIcon />} render={<a href="/drafts" />} />
</List>`,
    props: {
      List: [{ name: "variant", type: '"standard" | "segmented"', default: '"standard"', description: "Plain rows, or separate rounded tiles." }],
      ListItem: [
        { name: "headline", type: "ReactNode", description: "The main text." },
        { name: "overline", type: "ReactNode", description: "Small text above the headline." },
        { name: "supportingText", type: "ReactNode", description: "Text below the headline; wraps to two lines." },
        { name: "leading", type: "ReactNode", description: "Icon, avatar or image before the text." },
        { name: "trailing", type: "ReactNode", description: "Icon, control or short text after the text." },
        { name: "render", type: "ReactElement", description: "Makes the item interactive: `<a href>`, your router's Link, or `<button>`." },
        { name: "selected", type: "boolean", description: "Selected state; sets `aria-current` on interactive items." },
        { name: "disabled", type: "boolean", description: "Dims the item and blocks pointer input." },
        { name: "itemProps", type: "ComponentProps<\"li\">", description: "Props for the `<li>` wrapper." },
      ],
    },
    accessibility: [
      "Renders `<ul role=\"list\">` and `<li>`, so screen readers announce the count.",
      "Interactive items are real links or buttons and get a focus ring; a control in the trailing slot needs its own label.",
    ],
    notes: ["Don't put a link or button in the trailing slot of an interactive item: nested interactive elements confuse keyboard and screen reader users."],
  },
  badge: {
    overview:
      "Badges flag new or unread content on an icon. A small 6px dot means \"something new\"; a numbered badge shows a count, capped at 999+. Pin one to an icon with `BadgeAnchor`, or pass it to a tab.",
    usage: `import { Badge, BadgeAnchor } from "@/components/expressive/badge";

<BadgeAnchor badge={<Badge count={3} />}>
  <ChatIcon />
</BadgeAnchor>

<Button size="icon" variant="standard" aria-label="Notifications, 8 new">
  <BadgeAnchor badge={<Badge count={8} />}><BellIcon /></BadgeAnchor>
</Button>`,
    props: {
      Badge: [
        { name: "count", type: "number | string", description: "The number to show. Omit it for a small dot." },
        { name: "max", type: "number", default: "999", description: "Larger counts show as `999+`." },
        { name: "label", type: "string", description: "Accessible text, e.g. \"3 unread messages\". Without it the badge is hidden from screen readers." },
        className,
      ],
      BadgeAnchor: [{ name: "badge", type: "ReactNode", description: "The badge to pin over the top-right corner of `children` (a 24px icon)." }],
    },
    accessibility: [
      "Badges are hidden from screen readers by default, since \"3\" alone means little. Put the count in the parent's name instead (\"Notifications, 8 new\"), or pass `label`.",
      "Error colors stay readable in light and dark themes; don't rely on the badge color alone to carry meaning.",
    ],
  },
  divider: {
    overview:
      "Dividers are thin lines that group content in lists and layouts. Use them sparingly, where spacing alone doesn't separate groups clearly. Horizontal dividers can be inset from the leading edge or from both edges.",
    usage: `import { Divider } from "@/components/expressive/divider";

<Divider />
<Divider inset="middle" />
<div className="flex items-center gap-4">
  Edit <Divider orientation="vertical" /> View
</div>`,
    props: {
      Divider: [
        { name: "orientation", type: '"horizontal" | "vertical"', default: '"horizontal"', description: "Direction of the line." },
        { name: "inset", type: '"none" | "start" | "middle"', default: '"none"', description: "`start` insets the leading edge by 16px; `middle` insets both ends." },
        className,
      ],
    },
    accessibility: [
      "Renders `role=\"separator\"` with `aria-orientation`.",
      "For a purely decorative line, a border on the surrounding element is enough.",
    ],
  },
  "bottom-sheet": {
    overview:
      "Bottom sheets show secondary content anchored to the bottom of the screen, like share targets or a list of options. The sheet springs up over a scrim; drag the handle down to dismiss it. With `snapPoints` it rests at a partial height and drags up to full height.",
    usage: `import {
  BottomSheet,
  BottomSheetContent,
  BottomSheetTitle,
  BottomSheetTrigger,
} from "@/components/expressive/bottom-sheet";

<BottomSheet snapPoints={["20rem", 1]}>
  <BottomSheetTrigger render={<Button variant="tonal" />}>Share</BottomSheetTrigger>
  <BottomSheetContent>
    <BottomSheetTitle>Share to</BottomSheetTitle>
    …
  </BottomSheetContent>
</BottomSheet>`,
    props: {
      BottomSheet: [
        { name: "open / defaultOpen / onOpenChange", type: "boolean", description: "Control the sheet." },
        { name: "snapPoints", type: "Array<number | string>", description: "Resting heights: fractions of the viewport (0–1), pixels, or `\"20rem\"`." },
        { name: "snapPoint / onSnapPointChange", type: "number | string", description: "Control the current snap point." },
        { name: "modal", type: "boolean", default: "true", description: "Trap focus and lock page scroll while open." },
      ],
      BottomSheetContent: [
        { name: "handle", type: "boolean", default: "true", description: "Show the drag handle." },
        motionProp,
        className,
      ],
    },
    accessibility: [
      "Opens as a modal `dialog`: focus moves inside and stays there, and Escape or a tap on the scrim closes it.",
      "Name it with `BottomSheetTitle` (wired to `aria-labelledby`).",
      "Dragging is optional: everything it does is also possible with the keyboard.",
    ],
  },
  "side-sheet": {
    overview:
      "Side sheets show supplementary content, like filters or details, sliding in from the edge of the window over a scrim. They pair a header and scrolling body with an optional row of actions. Set `side=\"left\"` to open from the left edge.",
    usage: `import {
  SideSheet,
  SideSheetActions,
  SideSheetBody,
  SideSheetClose,
  SideSheetContent,
  SideSheetHeader,
  SideSheetTitle,
  SideSheetTrigger,
} from "@/components/expressive/side-sheet";

<SideSheet>
  <SideSheetTrigger render={<Button variant="tonal" />}>Filters</SideSheetTrigger>
  <SideSheetContent>
    <SideSheetHeader action={<SideSheetClose render={<Button size="icon" variant="standard" aria-label="Close" />}><CloseIcon /></SideSheetClose>}>
      <SideSheetTitle>Filters</SideSheetTitle>
    </SideSheetHeader>
    <SideSheetBody>…</SideSheetBody>
    <SideSheetActions>
      <SideSheetClose render={<Button />}>Apply</SideSheetClose>
    </SideSheetActions>
  </SideSheetContent>
</SideSheet>`,
    props: {
      SideSheet: [
        { name: "side", type: '"right" | "left"', default: '"right"', description: "The edge it slides in from (and swipes out to)." },
        { name: "open / defaultOpen / onOpenChange", type: "boolean", description: "Control the sheet." },
        { name: "modal", type: "boolean", default: "true", description: "Trap focus and lock page scroll while open." },
      ],
      SideSheetHeader: [
        { name: "navigation", type: "ReactNode", description: "Leading slot, e.g. a back button." },
        { name: "action", type: "ReactNode", description: "Trailing slot, usually the close button." },
      ],
      SideSheetContent: [motionProp, className],
    },
    accessibility: [
      "Opens as a modal `dialog` named by `SideSheetTitle`; focus is trapped inside until it closes.",
      "Escape, the scrim and a swipe toward the edge all close it; give the close button an `aria-label`.",
    ],
  },
  "navigation-drawer": {
    overview:
      "Navigation drawers list destinations in a column, for apps with many top-level places or labels. Use `NavigationDrawer` in the layout on large screens, and `ModalNavigationDrawer` from a menu button on smaller ones. On medium screens, the expanded navigation rail is often the better fit.",
    usage: `import Link from "next/link";
import {
  ModalNavigationDrawer,
  NavigationDrawerHeadline,
  NavigationDrawerItem,
} from "@/components/expressive/navigation-drawer";

<ModalNavigationDrawer open={open} onOpenChange={setOpen} trigger={<Button size="icon" variant="standard" aria-label="Menu"><MenuIcon /></Button>}>
  <NavigationDrawerHeadline>Mail</NavigationDrawerHeadline>
  <NavigationDrawerItem render={<Link href="/inbox" />} icon={<InboxIcon />} label="Inbox" badge="24" active />
  <NavigationDrawerItem render={<Link href="/sent" />} icon={<SendIcon />} label="Sent" />
</ModalNavigationDrawer>`,
    props: {
      NavigationDrawer: [{ name: "aria-label", type: "string", default: '"Main"', description: "Name of the navigation landmark." }],
      ModalNavigationDrawer: [
        { name: "trigger", type: "ReactElement", description: "The element that opens it, usually a menu icon button." },
        { name: "open / defaultOpen / onOpenChange", type: "boolean", description: "Control the drawer; close it when a destination is chosen." },
        { name: "aria-label", type: "string", default: '"Main"', description: "Name for the dialog and its navigation landmark." },
        motionProp,
      ],
      NavigationDrawerItem: [
        { name: "icon / activeIcon", type: "ReactNode", description: "Destination icon, and an optional filled one for the active state." },
        { name: "label", type: "ReactNode", description: "Visible label." },
        { name: "badge", type: "ReactNode", description: "Trailing text, e.g. an unread count." },
        { name: "active", type: "boolean", description: "Marks the current destination (`aria-current=\"page\"`)." },
        { name: "render", type: "ReactElement", default: "<a>", description: "Your router's link, e.g. `<Link href />`." },
      ],
    },
    accessibility: [
      "Renders a `<nav>` landmark of links; the active one has `aria-current=\"page\"`.",
      "The modal drawer is a `dialog` that traps focus, closes with Escape, the scrim or a swipe left, and returns focus to its trigger.",
      "`NavigationDrawerHeadline` renders an `<h2>`; use your own heading if the page needs a different level.",
    ],
  },
  table: {
    overview:
      "Tables show records in rows and columns so people can scan, compare and act on them. Headers can sort their column, rows can be selected (pair them with checkboxes), and numeric columns align to the right with tabular figures. Wide tables scroll sideways inside their container instead of the page. If each record stands on its own and people rarely compare columns, use a [list](/docs/components/list).",
    usage: `import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/expressive/table";

<Table aria-label="Invoices">
  <TableHeader>
    <TableRow>
      <TableHead>Client</TableHead>
      <TableHead numeric sort={sort} onSort={toggleSort}>Amount</TableHead>
    </TableRow>
  </TableHeader>
  <TableBody>
    {rows.map((row) => (
      <TableRow key={row.id} selected={selected.has(row.id)}>
        <TableCell>{row.client}</TableCell>
        <TableCell numeric>{row.amount}</TableCell>
      </TableRow>
    ))}
  </TableBody>
</Table>`,
    props: {
      Table: [
        { name: "variant", type: '"outlined" | "filled" | "plain"', default: '"outlined"', description: "A bordered surface, a tonal surface, or none." },
        { name: "density", type: '"comfortable" | "compact"', default: '"comfortable"', description: "Row height: 52px or 40px." },
        { name: "stickyHeader", type: "boolean", default: "false", description: "Keep the header visible while rows scroll; give the container a max height." },
        { name: "containerProps", type: 'ComponentProps<"div">', description: "Props for the scrolling wrapper, e.g. `{ className: \"max-h-96\" }`." },
        className,
      ],
      TableHead: [
        { name: "sort", type: '"ascending" | "descending" | "none"', description: "Makes the header a sort button and sets `aria-sort`." },
        { name: "onSort", type: "(event) => void", description: "Called with the click event when the sort button is pressed; you choose the next direction and sort the rows. TanStack's `getToggleSortingHandler()` fits as is." },
        { name: "numeric", type: "boolean", description: "Right-align, to match a numeric column." },
      ],
      TableRow: [{ name: "selected", type: "boolean", description: "Highlights the row and sets `aria-selected`." }],
      TableCell: [{ name: "numeric", type: "boolean", description: "Right-align with tabular figures." }],
    },
    accessibility: [
      "A real `<table>`: screen readers announce column headers and each cell's position.",
      "Name the table with `TableCaption` or `aria-label`.",
      "Sortable headers are buttons inside the `<th>`, and the column reports its order with `aria-sort`.",
      "Selection checkboxes need their own labels, e.g. \"Select INV-1042\".",
    ],
    notes: ["Sorting, selection and pagination stay in your code: the table renders whatever rows you give it, so it works with any data source or table library."],
    guides: [
      {
        title: "With TanStack Table",
        intro: [
          "`Table` only draws: it has no state, so it pairs well with a headless table library. [TanStack Table](https://tanstack.com/table) supplies the logic (sorting, multi-sort, filtering, pagination, selection, column visibility, grouping) and these components render it. Install it with `npm install @tanstack/react-table`.",
          "This example sorts (shift-click a second header to sort by both), selects rows with checkboxes, and pages ten rows at a time. `getToggleSortingHandler()` goes straight into `onSort`, and TanStack's `asc` / `desc` map to the `sort` prop, which sets `aria-sort`.",
        ],
        code: `"use client";

import * as React from "react";
import {
  type ColumnDef,
  type RowData,
  type SortingState,
  flexRender,
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from "@tanstack/react-table";
import { Checkbox } from "@/components/expressive/checkbox";
import { Button } from "@/components/expressive/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/expressive/table";

// Let columns ask for numeric alignment.
declare module "@tanstack/react-table" {
  interface ColumnMeta<TData extends RowData, TValue> {
    numeric?: boolean;
  }
}

type Invoice = { id: string; client: string; status: string; amount: number };

const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

const columns: ColumnDef<Invoice>[] = [
  {
    id: "select",
    enableSorting: false,
    header: ({ table }) => (
      <Checkbox
        aria-label="Select all on this page"
        checked={table.getIsAllPageRowsSelected()}
        indeterminate={table.getIsSomePageRowsSelected()}
        onCheckedChange={(checked) => table.toggleAllPageRowsSelected(checked)}
      />
    ),
    cell: ({ row }) => (
      <Checkbox
        aria-label={\`Select \${row.original.id}\`}
        checked={row.getIsSelected()}
        onCheckedChange={(checked) => row.toggleSelected(checked)}
      />
    ),
  },
  { accessorKey: "id", header: "Invoice" },
  { accessorKey: "client", header: "Client" },
  { accessorKey: "status", header: "Status", enableSorting: false },
  {
    accessorKey: "amount",
    header: "Amount",
    meta: { numeric: true },
    cell: ({ getValue }) => money.format(getValue<number>()),
  },
];

/** TanStack's sort state, in the terms \`aria-sort\` uses. */
const sortOf = (sorted: false | "asc" | "desc") => (sorted === "asc" ? "ascending" : sorted === "desc" ? "descending" : "none");

export function InvoicesTable({ data }: { data: Invoice[] }) {
  const [sorting, setSorting] = React.useState<SortingState>([]);
  const [rowSelection, setRowSelection] = React.useState({});
  const table = useReactTable({
    data,
    columns,
    state: { sorting, rowSelection },
    onSortingChange: setSorting,
    onRowSelectionChange: setRowSelection,
    getRowId: (row) => row.id,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageSize: 10 } },
  });
  const { pageIndex, pageSize } = table.getState().pagination;
  const total = table.getRowCount();

  return (
    <div className="flex flex-col gap-2">
      <Table aria-label="Invoices">
        <TableHeader>
          {table.getHeaderGroups().map((group) => (
            <TableRow key={group.id}>
              {group.headers.map((header) => (
                <TableHead
                  key={header.id}
                  colSpan={header.colSpan}
                  numeric={header.column.columnDef.meta?.numeric}
                  sort={header.column.getCanSort() ? sortOf(header.column.getIsSorted()) : undefined}
                  onSort={header.column.getToggleSortingHandler()}
                >
                  {header.isPlaceholder ? null : flexRender(header.column.columnDef.header, header.getContext())}
                </TableHead>
              ))}
            </TableRow>
          ))}
        </TableHeader>
        <TableBody>
          {table.getRowModel().rows.map((row) => (
            <TableRow key={row.id} selected={row.getIsSelected()}>
              {row.getVisibleCells().map((cell) => (
                <TableCell key={cell.id} numeric={cell.column.columnDef.meta?.numeric}>
                  {flexRender(cell.column.columnDef.cell, cell.getContext())}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>

      <div className="flex items-center justify-end gap-2 text-body-medium text-on-surface-variant">
        <span>
          {total === 0 ? 0 : pageIndex * pageSize + 1}–{Math.min((pageIndex + 1) * pageSize, total)} of {total}
        </span>
        <Button size="icon" variant="standard" aria-label="Previous page" disabled={!table.getCanPreviousPage()} onClick={() => table.previousPage()}>
          <ChevronLeftIcon />
        </Button>
        <Button size="icon" variant="standard" aria-label="Next page" disabled={!table.getCanNextPage()} onClick={() => table.nextPage()}>
          <ChevronRightIcon />
        </Button>
      </div>
    </div>
  );
}
`,
        tips: [
          "Filtering: add `getFilteredRowModel()` and drive `column.setFilterValue()` or `setGlobalFilter()` from a `TextField` above the table.",
          "Server data: set `manualSorting`, `manualPagination` and `rowCount`, and fetch when `sorting` or `pagination` changes; the markup stays the same.",
          "Column visibility: render a `Menu` of `MenuCheckboxItem`s bound to `column.getIsVisible()` and `column.toggleVisibility()`.",
          "Thousands of rows: page them, or virtualize with TanStack Virtual. Virtual rows are absolutely positioned, so give the body `display: grid` and fixed column widths.",
        ],
      },
    ],
  },
  toast: {
    overview:
      "Toasts are notifications that can pile up: each has a title, an optional description, a type icon and an optional action. They stack in a corner, fan out on hover or focus, and can be swiped away. A promise toast shows progress and then the result. For a single brief message, the snackbar is the Material 3 choice.",
    usage: `import { ToastProvider, useToast } from "@/components/expressive/toast";

// Once, near the root:
<ToastProvider>{children}</ToastProvider>

// Anywhere inside:
const toast = useToast();
toast.success("Changes saved", { description: "Synced across devices." });
toast.error("Couldn't send", { action: { label: "Retry", onClick: retry } });
toast.promise(upload(file), {
  loading: "Uploading…",
  success: (result) => \`Uploaded \${result.name}\`,
  error: "Upload failed",
});`,
    props: {
      ToastProvider: [
        { name: "position", type: '"bottom-left" | "bottom-center" | "bottom-right"', default: '"bottom-right"', description: "Where the stack sits." },
        { name: "limit", type: "number", default: "3", description: "How many toasts show at once; older ones fade out." },
        { name: "timeout", type: "number", default: "5000", description: "Default ms before a toast dismisses itself." },
        motionProp,
      ],
      "useToast()": [
        { name: "show(options)", type: "(ToastOptions) => string", description: "Any toast: `title`, `description`, `type`, `action`, `timeout`. Returns its id." },
        { name: "info / success / warning / error", type: "(title, options?) => string", description: "Shorthands that set the type and its icon." },
        { name: "promise(promise, states)", type: "Promise<T>", description: "A loading toast that becomes `success` or `error`. Each state takes text, a function of the result, or options." },
        { name: "dismiss(id?)", type: "(id?: string) => void", description: "Close one toast, or all of them." },
      ],
    },
    accessibility: [
      "Toasts live in a labelled region and are announced politely, without stealing focus.",
      "F6 moves focus to the stack; while it has focus or the pointer, timers pause and the stack fans out.",
      "Escape dismisses the focused toast. The close button is for pointer users, so Base UI hides it from screen readers.",
      "Don't put the only way to do something in a toast: it disappears on its own.",
    ],
  },
  accordion: {
    overview:
      "Accordions stack sections that expand to show their content: FAQs, settings groups, long forms in steps. The `segmented` style matches Expressive's segmented lists, with each section its own tile that grows rounder corners when open; `divided` separates rows with lines. Panels spring open on the motion tokens.",
    usage: `import { Accordion, AccordionItem, AccordionPanel, AccordionTrigger } from "@/components/expressive/accordion";

<Accordion defaultValue={["shipping"]}>
  <AccordionItem value="shipping">
    <AccordionTrigger icon={<TruckIcon />}>Shipping</AccordionTrigger>
    <AccordionPanel>Orders ship within two working days.</AccordionPanel>
  </AccordionItem>
  <AccordionItem value="returns">
    <AccordionTrigger supportingText="Free for 30 days">Returns</AccordionTrigger>
    <AccordionPanel>Print the label from your order page.</AccordionPanel>
  </AccordionItem>
</Accordion>`,
    props: {
      Accordion: [
        { name: "variant", type: '"segmented" | "divided"', default: '"segmented"', description: "Separate rounded tiles, or rows divided by lines." },
        { name: "value / defaultValue", type: "unknown[]", description: "Open sections (controlled / uncontrolled)." },
        { name: "onValueChange", type: "(value) => void", description: "Called when sections open or close." },
        { name: "multiple", type: "boolean", default: "false", description: "Allow several sections open at once." },
        { name: "hiddenUntilFound", type: "boolean", default: "false", description: "Let the browser's find-in-page search closed panels and open them." },
        motionProp,
      ],
      AccordionItem: [
        { name: "value", type: "unknown", description: "Identifies the section in the accordion's value." },
        { name: "disabled", type: "boolean", description: "Disables the section." },
      ],
      AccordionTrigger: [
        { name: "icon", type: "ReactNode", description: "Leading icon." },
        { name: "supportingText", type: "ReactNode", description: "Smaller text under the title." },
      ],
    },
    accessibility: [
      "Each trigger is a button inside a heading, with `aria-expanded` and `aria-controls`; the panel is a labelled region.",
      "Enter or Space toggles a section; Tab moves between headers (the ARIA guidance no longer recommends arrow keys here).",
      "Panels animate on spring tokens and snap open under reduced motion.",
    ],
  },
  alert: {
    overview:
      "Alerts are inline messages that stay on the page until the situation is resolved or dismissed: a failed sync, an expiring plan, an update. Four types set the color and icon, and three emphasis levels set how loud it is: `tonal` by default, `filled` for the one message that mustn't be missed, `outlined` for quiet notes in dense layouts. Info stays neutral in every variant, so it never reads as a warning whatever your theme's colors. An alert that appears after the page loads opens on the spatial spring, pushing the content below aside; dismissing it folds it away before `onDismiss` runs. For a passing message use a snackbar or toast; to stop the user until they decide, an alert dialog.",
    usage: `import { Alert } from "@/components/expressive/alert";

<Alert type="warning" title="Storage almost full" actions={<Button variant="text" size="sm">Manage storage</Button>}>
  You've used 92% of your 15 GB.
</Alert>

<Alert type="error" variant="filled" title="Sync failed" onDismiss={() => setShown(false)}>
  Changes on this device haven't been saved yet.
</Alert>

// Hides itself when closed
<Alert type="success" variant="outlined" title="Profile updated" dismissible />`,
    props: {
      Alert: [
        { name: "type", type: '"info" | "success" | "warning" | "error"', default: '"info"', description: "Color, icon and how urgently it's announced." },
        { name: "variant", type: '"tonal" | "filled" | "outlined"', default: '"tonal"', description: "Emphasis: tonal container colors, strong filled colors, or an outline on the surface behind it." },
        { name: "title", type: "ReactNode", description: "Short summary in bold." },
        { name: "children", type: "ReactNode", description: "Details." },
        { name: "icon", type: "ReactNode | null", description: "Replaces the type's icon; `null` removes it." },
        { name: "actions", type: "ReactNode", description: "Text buttons under the message; they take the alert's color." },
        { name: "onDismiss", type: "() => void", description: "Shows a close button. The alert folds away, then this runs: unmount the alert here." },
        { name: "dismissible", type: "boolean", default: "false", description: "Shows a close button and hides the alert itself once it has folded away. `onDismiss` still runs." },
        { name: "dismissLabel", type: "string", default: '"Dismiss"', description: "Accessible name of the close button." },
        motionProp,
        className,
      ],
    },
    accessibility: [
      "Errors and warnings render `role=\"alert\"` (announced immediately); info and success `role=\"status\"` (announced politely). Override with `role`.",
      "Render the alert when the condition appears so the announcement happens then; an alert present on page load isn't announced.",
      "Color isn't the only signal: each type has its own icon, and the title says what happened.",
      "Dismissing removes the close button that had focus. If the alert sat inside a form or flow, move focus somewhere sensible in `onDismiss`, such as the field that needs fixing.",
      "Under reduced motion, alerts appear and disappear without the fold.",
    ],
  },
  "alert-dialog": {
    overview:
      "An alert dialog interrupts to confirm a consequential action, like deleting files or discarding a draft. Unlike a regular dialog, clicking outside doesn't close it: the user has to choose. Say what will happen in the description, and label buttons with the outcome (\"Delete\", not \"OK\").",
    usage: `import {
  AlertDialog, AlertDialogActions, AlertDialogClose, AlertDialogContent,
  AlertDialogDescription, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/expressive/alert-dialog";

<AlertDialog>
  <AlertDialogTrigger render={<Button variant="tonal" />}>Delete files</AlertDialogTrigger>
  <AlertDialogContent>
    <AlertDialogTitle>Delete 3 files?</AlertDialogTitle>
    <AlertDialogDescription>They can't be recovered.</AlertDialogDescription>
    <AlertDialogActions>
      <AlertDialogClose render={<Button variant="text" />}>Cancel</AlertDialogClose>
      <AlertDialogClose render={<Button variant="text" />} onClick={deleteFiles}>Delete</AlertDialogClose>
    </AlertDialogActions>
  </AlertDialogContent>
</AlertDialog>`,
    props: {
      AlertDialog: [
        { name: "open / defaultOpen", type: "boolean", description: "Open state." },
        { name: "onOpenChange", type: "(open: boolean) => void", description: "Called on open and close." },
      ],
      AlertDialogContent: [motionProp, className],
      "AlertDialogTitle, AlertDialogDescription, AlertDialogIcon, AlertDialogActions, AlertDialogTrigger, AlertDialogClose": [
        { name: "…", type: "", description: "Parts; Title and Description are wired to `aria-labelledby` and `aria-describedby`." },
      ],
    },
    accessibility: [
      "Renders `role=\"alertdialog\"`, traps focus, and returns it to the trigger on close.",
      "Escape still closes it (as Cancel would); an outside click doesn't.",
      "Always include a cancel action, and keep the description short enough to read before choosing.",
    ],
  },
  avatar: {
    overview:
      "Avatars show a person or entity: a photo, falling back to initials while it loads or if it fails. Five sizes, four fallback colors, and besides the circle, any of the 35 Material shapes, one of M3 Expressive's signature details. `AvatarGroup` overlaps several and collapses the rest into \"+N\".",
    usage: `import { Avatar, AvatarGroup } from "@/components/expressive/avatar";

<Avatar src={user.photo} alt={user.name} />
<Avatar alt="Ada Lovelace" size="lg" shape="cookie-9" color="tertiary" />

<AvatarGroup max={4} aria-label="Project members">
  {members.map((m) => <Avatar key={m.id} src={m.photo} alt={m.name} />)}
</AvatarGroup>`,
    props: {
      Avatar: [
        { name: "alt", type: "string", description: "Required: the person's or entity's name. Used as alt text and for initials." },
        { name: "src", type: "string", description: "Image URL." },
        { name: "fallback", type: "ReactNode", description: "Shown instead of initials, e.g. an icon." },
        { name: "size", type: '"xs" | "sm" | "md" | "lg" | "xl"', default: '"md"', description: "24, 32, 40, 56 or 96px." },
        { name: "shape", type: "MaterialShapeName", default: '"circle"', description: "Circle or any Material shape (`\"cookie-9\"`, `\"clover-4\"`, `\"flower\"`…)." },
        { name: "color", type: '"primary" | "secondary" | "tertiary" | "surface"', default: '"primary"', description: "Fallback colors." },
        className,
      ],
      AvatarGroup: [
        { name: "max", type: "number", description: "Show at most this many; the rest become \"+N\"." },
        { name: "size", type: "Avatar size", default: '"md"', description: "Size of the \"+N\" avatar; match the avatars." },
        { name: "aria-label", type: "string", description: "Names the group." },
      ],
    },
    accessibility: [
      "The image uses `alt`; the initials fallback is `role=\"img\"` named by `alt`, with the letters hidden from screen readers.",
      "The \"+N\" avatar is announced as \"N more\".",
      "Next to the person's visible name the avatar repeats it; to keep it quiet there, add `aria-hidden` to the avatar.",
    ],
  },
  "file-tree": {
    overview:
      "Use a file tree in a project sidebar, file browser or document picker. Each row has a stable ID, so folders can stay open while files are renamed or reordered. The chevron toggles a folder without changing the selection.",
    usage: `import { FileTree, type FileTreeNode } from "@/components/expressive/file-tree";

const items: FileTreeNode[] = [
  {
    id: "src",
    name: "src",
    children: [
      { id: "src/app.tsx", name: "app.tsx", trailing: "2 KB" },
      { id: "src/theme.css", name: "theme.css" },
    ],
  },
  { id: "readme", name: "README.md" },
];

<FileTree
  aria-label="Project files"
  items={items}
  defaultExpandedIds={["src"]}
  defaultSelectedId="src/app.tsx"
  onFileOpen={(file) => console.log(file.id)}
/>`,
    props: {
      FileTree: [
        { name: "items", type: "readonly FileTreeNode[]", description: "Top-level files and folders in display order." },
        { name: "aria-label", type: "string", default: '"Files"', description: "Accessible name for this tree." },
        { name: "selectedId", type: "string | null", description: "Controlled selection. Pass null to clear it." },
        { name: "defaultSelectedId", type: "string | null", default: "null", description: "Initial selection. Open its parent folders separately." },
        { name: "onSelectedIdChange", type: "(id: string, item: FileTreeNode) => void", description: "Called when a different file or folder is selected." },
        { name: "expandedIds", type: "readonly string[]", description: "Controlled list of open folders." },
        { name: "defaultExpandedIds", type: "readonly string[]", default: "[]", description: "Folder IDs to open initially." },
        { name: "onExpandedIdsChange", type: "(ids: string[]) => void", description: "Receives the next list of open folders, including nested folders hidden under closed parents." },
        { name: "onFileOpen", type: "(file: FileTreeNode) => void", description: "Called when a file is clicked or activated with Enter, even if already selected." },
        { name: "empty", type: "ReactNode", default: '"No files"', description: "Content shown when the root has no items." },
        motionProp,
        className,
      ],
      FileTreeNode: [
        { name: "id", type: "string", description: "Unique across the whole tree." },
        { name: "name", type: "string", description: "Visible label and typeahead target." },
        { name: "children", type: "readonly FileTreeNode[]", description: "Omit for a file. Use an empty array for an empty folder." },
        { name: "icon", type: "ReactNode", description: "Override the built-in file or folder icon." },
        { name: "trailing", type: "ReactNode", description: "Non-interactive details such as file size." },
      ],
    },
    accessibility: [
      "Tab enters the tree once. Up and Down move through visible rows. Home and End jump to the first and last row. Type a name to move focus to a match.",
      "Right opens a folder or moves to its first child. Left closes a folder or moves to its parent. These keys reverse in right-to-left layouts. The asterisk key opens sibling folders.",
      "Space selects without opening. Enter selects and opens a file or toggles a folder. Moving focus alone leaves the selection unchanged.",
    ],
  },
  breadcrumb: {
    overview:
      "Breadcrumbs show where the current page sits in a hierarchy and link back up it. Use them for deep structures like docs, file browsers and catalogs, not as primary navigation.",
    usage: `import Link from "next/link";
import { Breadcrumb, BreadcrumbItem } from "@/components/expressive/breadcrumb";

<Breadcrumb>
  <BreadcrumbItem render={<Link href="/" />} icon={<HomeIcon />}>Home</BreadcrumbItem>
  <BreadcrumbItem render={<Link href="/docs" />}>Docs</BreadcrumbItem>
  <BreadcrumbItem current>Button</BreadcrumbItem>
</Breadcrumb>`,
    props: {
      Breadcrumb: [{ name: "aria-label", type: "string", default: '"Breadcrumb"', description: "Name of the navigation landmark." }],
      BreadcrumbItem: [
        { name: "href", type: "string", description: "Link target (or use `render`)." },
        { name: "render", type: "ReactElement", default: "<a>", description: "Your router's link, e.g. `<Link href />`." },
        { name: "current", type: "boolean", description: "The current page: plain text with `aria-current=\"page\"`." },
        { name: "icon", type: "ReactNode", description: "Leading icon." },
      ],
    },
    accessibility: [
      "A `<nav>` landmark around an ordered list, so screen readers announce the trail and its length.",
      "Separators are drawn and hidden from assistive tech; they flip in right-to-left layouts.",
    ],
  },
  calendar: {
    overview:
      "The calendar is a month grid for choosing a date, several dates or a range, in the M3 date picker style. The picked day sits on a soft shape with as many sides as its month, ten in October and twelve in December, and rolls to the next day you pick while the days around it jump aside. Today is outlined in the same shape, and ranges are joined by a tonal band. The band wraps from row to row as a rounded capsule, and once the first end is picked, pointing at (or arrowing to) another day previews the range in a lighter tone before you commit it. Months slide in on the spatial spring as you page. The caption opens M3's year picker, a grid of years to jump straight to. It's built on react-day-picker, which supplies the date logic, keyboard grid, localization and time zones, so every react-day-picker prop works.",
    usage: `import { Calendar } from "@/components/expressive/calendar";

const [date, setDate] = useState<Date>();
<Calendar mode="single" selected={date} onSelect={setDate} />

<Calendar
  mode="range"
  selected={range}
  onSelect={setRange}
  numberOfMonths={2}
  disabled={{ before: new Date() }}
  captionLayout="dropdown"
/>`,
    props: {
      Calendar: [
        { name: "mode", type: '"single" | "multiple" | "range"', description: "Selection mode." },
        { name: "selected / onSelect", type: "Date | Date[] | DateRange", description: "The selection and its setter, typed by `mode`." },
        { name: "disabled", type: "Matcher | Matcher[]", description: "Days that can't be picked: dates, ranges, `{ before }`, `{ dayOfWeek }`, functions." },
        { name: "defaultMonth / month", type: "Date", description: "The month shown first (or controlled)." },
        { name: "numberOfMonths", type: "number", default: "1", description: "Months side by side." },
        { name: "yearPicker", type: "boolean", default: "true", description: "The caption opens a year grid. Bounded by `startMonth` / `endMonth` (default: 100 years back, 25 ahead)." },
        { name: "rangePreview", type: "boolean", default: "true", description: "In `range` mode, preview the range under the pointer or keyboard focus after the first pick. Respects `min` / `max`." },
        { name: "min / max", type: "number", description: "In `range` mode, the shortest and longest range in days. A pick outside them starts a new range." },
        { name: "excludeDisabled", type: "boolean", description: "In `range` mode, start over instead of spanning a disabled day." },
        { name: "animate", type: "boolean", default: "true", description: "Slide months in on the spatial spring when paging. Instant under reduced motion." },
        { name: "captionLayout", type: '"label" | "dropdown" | …', default: '"label"', description: "`dropdown` swaps the year picker for month and year menus in the caption (Expressive menus, not the browser's select list), spanning 100 years back to 25 ahead unless you set `startMonth` / `endMonth`." },
        { name: "locale / weekStartsOn / timeZone", type: "", description: "Localization, from react-day-picker." },
        { name: "showOutsideDays", type: "boolean", default: "true", description: "Show days from the neighbouring months, in smaller numbers." },
        { name: "classNames", type: "Partial<ClassNames>", description: "Override any part's classes." },
      ],
    },
    accessibility: [
      "A labelled grid: arrow keys move by day and week, Home/End to the week's ends, Page Up/Down by month (with Shift, by year).",
      "Days are buttons announced with the full date; selected and disabled states are exposed.",
      "In a range, the ends are announced as selected; the preview band is visual only, so nothing is announced until you pick the second day.",
      "Month names, weekdays and the first day of the week follow `locale`.",
      "The caption is a button with `aria-expanded`. In the year grid, arrow keys move by year and row, Enter picks, Escape goes back to the days; focus returns to the caption either way.",
      "Under reduced motion the shape appears on the new day without rolling there.",
    ],
    notes: [
      "Adds `react-day-picker` (and `date-fns`) to your dependencies. Don't import react-day-picker's stylesheet: the classes here replace it.",
      "The month slide uses the `animate-slide-from-start` / `-end` and `animate-fade-in` / `-out` utilities from `expressive.css`.",
    ],
  },
  "date-picker": {
    overview:
      "Date pickers are fields that open a calendar in a dialog: `DatePicker` for one date, `DateRangePicker` for a start and end. They're the siblings of `TimePicker`. The day, month and year on top roll as they change, and take typing at any moment. The months stand in a ring around the sun, so winding past December takes you into the next year, and the ring unfolds into a rippling page of days. The picked day has as many sides as its month and rolls to the next one, or follows your finger. Nothing reaches the field until OK.",
    usage: `import { DatePicker, DateRangePicker } from "@/components/expressive/date-picker";

<DatePicker label="Departure" name="departure" value={date ?? null} onValueChange={setDate} />

<DatePicker label="Birthday" calendarProps={{ disabled: { after: new Date() } }} />

<DateRangePicker
  label="Stay"
  name="stay"
  calendarProps={{ disabled: { before: new Date() }, numberOfMonths: 2 }}
/>`,
    props: {
      DatePicker: [
        { name: "label", type: "string", description: "Required visible label. It names the dialog too." },
        { name: "value / defaultValue", type: "Date | null", description: "The date (controlled / uncontrolled). `null` means nothing picked." },
        { name: "onValueChange", type: "(date: Date | undefined) => void", description: "Called with the new date on OK, or with `undefined` when it was cleared." },
        { name: "calendarProps", type: "Partial<CalendarProps>", description: "What can be picked, and how the days are laid out: `disabled`, `startMonth`, `endMonth`, `defaultMonth`, `weekStartsOn`, `numberOfMonths`, `timeZone`…" },
        { name: "locale", type: "string", description: "Locale for the field and the dialog: the order of day, month and year, their names, and the first day of the week. Defaults to the browser's." },
        { name: "labels", type: "Partial<DatePickerLabels>", description: "Text and accessible names, for translation: `day`, `month`, `year`, `start`, `end`, `previous`, `next`, `today`, `keyboard`, `calendar`, `cancel`, `done`." },
        { name: "name", type: "string", description: "Submits the date as `YYYY-MM-DD` with forms." },
        { name: "variant", type: '"filled" | "outlined"', default: '"filled"', description: "Field style, matching TextField." },
        { name: "format", type: "(date: Date) => string", description: "Field text. Defaults to the locale's medium date (\"Oct 20, 2026\")." },
        { name: "supportingText / errorText / invalid", type: "", description: "Helper and error text, as on TextField." },
        { name: "open / onOpenChange", type: "boolean", description: "Control the dialog." },
        motionProp,
      ],
      DateRangePicker: [
        { name: "value / defaultValue", type: "DateRange | null", description: "`{ from, to }`." },
        { name: "onValueChange", type: "(range: DateRange | undefined) => void", description: "Called once, with both ends, on OK. One day on its own is a range that starts and ends on it." },
        { name: "calendarProps", type: "Partial<CalendarProps>", description: "As on DatePicker, plus `min` and `max` for the shortest and longest range, and `excludeDisabled`." },
        { name: "name", type: "string", description: "Submits `YYYY-MM-DD/YYYY-MM-DD` with forms." },
        { name: "…", type: "", description: "Every other DatePicker prop." },
      ],
    },
    accessibility: [
      "The field is a button named by its label and current value, with the supporting or error text as its description.",
      "In the dialog, Enter on a date you typed is OK, and so is pressing the picked day again. Escape or a press outside is Cancel, which leaves the field as it was. Focus goes back to the field.",
      "Focus starts on the picked day, or today. Type digits from there and they fill in the date from its first part: `10311987` is October 31, 1987. Months also take names, so `jul` works.",
      "The day, month and year are spinbuttons. Up and Down step, Home and End go to the first and last, Left and Right switch parts, and Backspace on the day clears the date.",
      "The month's name opens the ring, a slider: arrow keys go month by month, Page Up and Page Down by year, Enter picks and Escape goes back to the days.",
      "Everything dragging does, a press or a key does too. The calendar's own keys are described on the [Calendar](/docs/components/calendar) page.",
      "Tapping a number on a phone keeps the on-screen keyboard away; the keyboard button brings it up.",
      "Under reduced motion the numbers, ring and picked day change without animating.",
    ],
    notes: [
      "In `calendarProps.disabled`, `{ before }` and `{ after }` also set the first and last month you can go to.",
      "A typed date that can't be picked moves to the closest one that can. Two digits make a year close by: `26` is 2026 and `87` is 1987.",
      "Drag across the days to paint a range, or drag one of its ends to move it. On phones, `numberOfMonths` shows one month at a time.",
    ],
  },
  "time-picker": {
    overview:
      "Time pickers set an hour and a minute. `TimePicker` is a field that opens a clock in a dialog, and sits beside `DatePicker` in a form; `TimeDial` is the same clock on its own, for an alarm or a booking page. It follows M3's dial with softer parts: the face has one lobe per choice, both hands bend as they swing, and the handle has as many sides as the number it points at. The middle is a sun by day and a moon by night, so 7 AM and 7 PM never look alike.",
    usage: `import { TimeDial, TimePicker } from "@/components/expressive/time-picker";

<TimePicker label="Start" name="start" value={time ?? null} onValueChange={setTime} />

<TimePicker label="Appointment" min="09:00" max="17:30" minuteStep={15} />

<TimeDial aria-label="Alarm" defaultValue="06:45" />`,
    props: {
      TimePicker: [
        { name: "label", type: "string", description: "Required visible label." },
        { name: "value / defaultValue", type: "string | null", description: "The time as 24-hour `\"HH:MM\"`, like `<input type=\"time\">` (controlled / uncontrolled). `null` means nothing picked." },
        { name: "onValueChange", type: "(time: string | undefined) => void", description: "Called with the new time on OK, or with `undefined` when it was cleared. TimeDial calls it as the time changes, also while dragging." },
        { name: "min / max", type: "string", description: "Earliest and latest time. When `min` is later than `max`, the window runs past midnight." },
        { name: "minuteStep", type: "number", default: "1", description: "Minutes between choices, e.g. `5` or `15`." },
        { name: "hourCycle", type: "12 | 24", description: "AM and PM, or 24 hours. Defaults to the locale's own." },
        { name: "locale", type: "string", description: "Locale for the numbers, AM/PM and field text. Defaults to the browser's." },
        { name: "defaultMode", type: '"dial" | "input"', default: '"dial"', description: "Open on the clock, or on the hour and minute alone. People can switch with the button at the bottom." },
        { name: "sky", type: "boolean", default: "true", description: "Color the clock by time of day, with the sun or moon in the middle. `false` gives M3's plain dial colors." },
        { name: "name", type: "string", description: "Submits the time as `HH:MM` with forms." },
        { name: "variant", type: '"filled" | "outlined"', default: '"filled"', description: "Field style, matching DatePicker." },
        { name: "format", type: "(time: string) => string", description: "Field text. Defaults to the locale's short time (\"9:30 AM\")." },
        { name: "supportingText / errorText / invalid", type: "", description: "Helper and error text, as on TextField." },
        { name: "labels", type: "Partial<TimePickerLabels>", description: "Text and accessible names, for translation: `hour`, `minute`, `period`, `keyboard`, `dial`, `cancel`, `done`." },
        { name: "open / onOpenChange", type: "boolean", description: "Control the dialog." },
        motionProp,
      ],
      TimeDial: [
        { name: "aria-label", type: "string", description: "What the time is for, e.g. \"Alarm\". Or use `aria-labelledby`." },
        { name: "autoFocus", type: "boolean", default: "false", description: "Focus the hour on mount and swing the hands in from twelve, for a dial that opens in a dialog." },
        { name: "onDone", type: "() => void", description: "Called on Enter." },
        { name: "actions", type: "ReactNode", description: "Buttons for a row under the clock, such as Cancel and OK in a dialog of your own." },
        { name: "…", type: "", description: "The time, limit, locale, `sky`, `name`, `labels` and `motion` props of TimePicker." },
      ],
    },
    accessibility: [
      "The hour and minute are spinbuttons, so everything the dial does also works from the keyboard and with a screen reader. The dial itself is hidden from assistive tech.",
      "Type digits to set a part. The hour moves on to the minute by itself, so `0930` sets half past nine, and `13` on a 12-hour clock means 1 PM.",
      "Up and Down step to the next time that's allowed, Home and End go to the first and last, Left and Right switch between hour and minute, and A or P picks the half of the day.",
      "Backspace clears the time. In the dialog, Enter is OK, and Escape or a press outside is Cancel, which leaves the field as it was.",
      "Tapping a number on a phone keeps the on-screen keyboard away; the keyboard button brings it up.",
      "Under reduced motion the hands, numbers and colors change without animating.",
    ],
    notes: [
      "Values have no date or time zone. To get a moment in time, join one to a date: `2026-10-20T09:30`.",
      "A typed time outside `min` and `max`, or between steps, moves to the closest one that's allowed.",
    ],
  },
  carousel: {
    overview:
      "Carousels show a row of visual items that scroll sideways and snap. `multi-browse` and `hero` follow M3's keylines: the row rests as large items, then a medium and a small one (hero: one large and a small), and as you scroll each item swells into focus or shrinks away inside a rounded mask, with its content centered for M3's parallax. Items never get sliced into slivers, and at the end the row flips to small, medium, large so the last item lands large. Native scrolling does the work, so touch, trackpads and the keyboard all feel right; positions and masks come from the same scroll value each frame, so nothing swims. A mouse can drag and fling the row, and releases and the buttons settle on the nearest item with the motion scheme's spatial spring. Add `indicators` for dots, and `value` with `onValueChange` to follow the row or steer it from elsewhere on the page.",
    usage: `import { Carousel, CarouselItem } from "@/components/expressive/carousel";

<Carousel aria-label="Destinations">
  {places.map((place) => (
    <CarouselItem key={place.id} label={place.name}>
      <img src={place.photo} alt={place.description} />
    </CarouselItem>
  ))}
</Carousel>

// Know which item is in focus, or move to one.
const [current, setCurrent] = useState(0);

<Carousel aria-label="Destinations" indicators value={current} onValueChange={setCurrent}>
  …
</Carousel>`,
    props: {
      Carousel: [
        { name: "aria-label", type: "string", description: "Required: names the carousel." },
        { name: "layout", type: '"multi-browse" | "hero" | "uncontained"', default: '"multi-browse"', description: "`multi-browse`: large, medium and small items. `hero`: one large item and a small one. `uncontained`: same-size items that run off the edge." },
        { name: "height", type: "string", default: '"16rem"', description: "Item height." },
        { name: "value / defaultValue", type: "number", default: "0", description: "Index of the item in focus (controlled / uncontrolled). A new `value` glides the row there. People can always scroll the row, so update `value` in `onValueChange`." },
        { name: "onValueChange", type: "(value: number) => void", description: "Called with the item's index when someone brings another one into focus, by scrolling, dragging, a button, a dot or Tab. Not called when `value` moves the row." },
        { name: "controls", type: "boolean", default: "true", description: "Previous and next buttons." },
        { name: "indicators", type: 'boolean | "center" | "start"', default: "false", description: "Dots under the row that show where it is and jump there. `true` or `\"center\"` puts them in the middle, `\"start\"` across from the buttons. There's one for each place the row comes to rest; the last few items can share one." },
        { name: "labels", type: "{ previous?, next?, slide?, indicators? }", description: "Button labels, the slide name (\"1 of 6\") and the name of the dots, for translation." },
      ],
      CarouselItem: [
        { name: "label", type: "ReactNode", description: "Text over the bottom of the item." },
        { name: "children", type: "ReactNode", description: "Usually an `<img>` or `<video>`; it fills the item." },
      ],
    },
    accessibility: [
      "A region with `aria-roledescription=\"carousel\"`; each item is a group announced as \"slide, 1 of 6\".",
      "The row is focusable, so arrow keys scroll it; the buttons scroll one item and disable at the ends.",
      "The dots are buttons named after their slide (\"3 of 6\"), in a group. The one the row is at has `aria-current`.",
      "Mouse users can drag the row; a drag never activates a link or button inside an item, while a plain click still does.",
      "Tabbing into an item brings it to rest in view.",
      "No autoplay: content only moves when the user moves it. Under reduced motion, releases and the buttons jump instead of gliding.",
    ],
  },
  chart: {
    overview:
      "Zero-dependency Material 3 Expressive charts built as responsive SVG and themed strictly from your dynamic HCT color roles. Ship `AreaChart`, `LineChart`, `BarChart` (vertical or horizontal, grouped or stacked), gapped `DonutChart` / pie, and inline `Sparkline` — paired with a shared `Chart` root, `ChartHeader` and interactive `ChartLegend` with Material 3 shape markers.",
    usage: `import {
  AreaChart,
  Chart,
  ChartDescription,
  ChartHeader,
  ChartLegend,
  ChartTitle,
  type ChartConfig,
} from "@/components/expressive/chart";

const config: ChartConfig = {
  revenue: { label: "Revenue", color: "primary", shape: "circle" },
  expenses: { label: "Expenses", color: "tertiary", shape: "clover-4" },
};

const data = [
  { month: "Jan", revenue: 28400, expenses: 17200 },
  { month: "Feb", revenue: 32600, expenses: 18900 },
  { month: "Mar", revenue: 39800, expenses: 21400 },
];

<Chart config={config} variant="outlined" valueFormatter={(n) => \`$\${n.toLocaleString()}\`}>
  <ChartHeader>
    <div>
      <ChartTitle>Monthly revenue</ChartTitle>
      <ChartDescription>Jan – Mar 2026</ChartDescription>
    </div>
    <ChartLegend />
  </ChartHeader>
  <AreaChart data={data} index="month" aria-label="Monthly revenue and expenses" />
</Chart>`,
    guides: [
      {
        title: "Bar, donut and inline sparklines",
        intro: [
          "Swap `AreaChart` for `LineChart`, `BarChart` or `DonutChart` inside the same `Chart` wrapper and `ChartLegend` toggles series across all of them automatically. `Sparkline` works standalone inside metric cards or `TableCell` rows.",
        ],
        code: `import { BarChart, Chart, ChartLegend, DonutChart, Sparkline } from "@/components/expressive/chart";

<Chart config={{ desktop: { label: "Desktop", color: "primary" }, mobile: { label: "Mobile", color: "tertiary" } }}>
  <ChartLegend />
  <BarChart data={sessions} index="day" stacked showValues aria-label="Sessions by device" />
</Chart>

<DonutChart data={channels} centerLabel="Visits" aria-label="Traffic mix" />

<Sparkline data={[12, 18, 15, 24, 30]} variant="area" color="primary" interactive aria-label="Weekly trend" />`,
      },
    ],
    props: {
      Chart: [
        { name: "config", type: "ChartConfig", description: "Maps series keys to `{ label, color?, shape?, dashed? }`. Colors accept Expressive roles (`primary`, `tertiary`, `secondary`, `error`, `on-surface-variant`) or any CSS color." },
        { name: "variant", type: '"plain" | "outlined" | "filled"', default: '"plain"', description: "`plain` sits cleanly inside a Card; `outlined` and `filled` frame standalone charts." },
        { name: "hiddenSeries / defaultHiddenSeries / onHiddenSeriesChange", type: "string[]", description: "Control which series keys are toggled off via `ChartLegend`." },
        { name: "valueFormatter / labelFormatter", type: "(v, key?) => string", description: "Format tooltip and screen-reader table numbers and category labels." },
        motionProp,
        className,
      ],
      ChartLegend: [
        { name: "keys", type: "string[]", description: "Subset or explicit order of series keys to display. Defaults to all keys in `config`." },
        { name: "interactive", type: "boolean", default: "true", description: "Clicking a pill hides or reveals that series; hovering isolates it." },
        { name: "marker", type: '"shape" | "dot" | "line"', default: '"shape"', description: "Swatch style beside each label; `shape` pairs color with a Material 3 shape for color-blind clarity." },
        { name: "align", type: '"start" | "center" | "end"', default: '"start"', description: "Horizontal alignment." },
      ],
      "AreaChart / LineChart": [
        { name: "data / index", type: "ChartDatum[] / string", description: "Dataset array and the field name holding X-axis category labels." },
        { name: "series", type: "string[]", description: "Series keys to plot. Defaults to all keys in `Chart`'s `config`." },
        { name: "height", type: "number", default: "260", description: "Plot height in px." },
        { name: "curve", type: '"monotone" | "linear" | "step"', default: '"monotone"', description: "Monotone cubic Hermite splines never overshoot local extrema." },
        { name: "stacked / gradient", type: "boolean", default: "false / true", description: "`AreaChart` only: stack series cumulatively, and fade fills into the surface." },
        { name: "showDots / marker", type: 'boolean / "dot" | "shape"', default: 'false / "dot"', description: "Render resting point markers (active halos always show on hover or keyboard scrub)." },
        { name: "showGrid / showXAxis / showYAxis / showTooltip", type: "boolean", default: "true", description: "Toggle chart chrome." },
        { name: "onPointClick / renderTooltip", type: "function", description: "Handle point activation (click or Enter) or customize tooltip content." },
        { name: "aria-label", type: "string", description: "Accessible name for the plot and screen-reader table." },
      ],
      BarChart: [
        { name: "layout", type: '"vertical" | "horizontal"', default: '"vertical"', description: "Vertical columns or horizontal bars." },
        { name: "stacked", type: "boolean", default: "false", description: "Stack segments with a crisp 2px separation gap and rounded outer caps." },
        { name: "radius / barGap", type: "number", default: "8 / 4", description: "Corner radius on outer bar caps and gap between grouped bars." },
        { name: "showValues", type: "boolean", default: "false", description: "Show formatted numeric labels beside each bar or stack cap." },
        { name: "data / index / series / height / …", type: "", description: "Same shared data, axis, formatter and callback props as `AreaChart`." },
      ],
      DonutChart: [
        { name: "data", type: "DonutDatum[]", description: "Array of `{ name, value, key?, color?, shape? }`. Match `key` to `Chart`'s `config` for interactive legend filtering." },
        { name: "variant", type: '"donut" | "pie"', default: '"donut"', description: "Ring with a center metric readout, or full pie." },
        { name: "size / thickness", type: "number", default: "220 / 28", description: "Outer diameter and donut ring thickness in px." },
        { name: "padAngle / cornerRadius", type: "number", default: "4 / 8", description: "Angular gap between segments (degrees) and arc corner rounding (px)." },
        { name: "centerValue / centerLabel / staticCenter", type: "ReactNode / boolean", description: "Center readout inside the donut hole; switches dynamically to the active slice unless `staticCenter` is set." },
        { name: "onSliceClick", type: "(item, index) => void", description: "Called when a slice is clicked or activated with Enter." },
      ],
      Sparkline: [
        { name: "data / labels", type: "number[] / string[]", description: "Numeric sequence and optional labels for interactive tooltips." },
        { name: "variant", type: '"area" | "line" | "bar"', default: '"area"', description: "Inline micro-chart style." },
        { name: "color / curve", type: "ChartColorRole / ChartCurve", default: '"primary" / "monotone"', description: "Semantic token color and interpolation curve." },
        { name: "height / width", type: "number", default: "40 / auto", description: "Dimensions in px; defaults to filling its container width." },
        { name: "interactive", type: "boolean", default: "false", description: "Enable pointer hover and arrow-key scrubbing with a compact value readout." },
      ],
    },
    accessibility: [
      "Every plot is focusable with a visible `focus-ring`: press `ArrowLeft` / `ArrowRight` (or `ArrowUp` / `ArrowDown` on horizontal bars), `Home`, `End`, `Enter` and `Escape` to inspect and activate points.",
      "Active values are announced through a polite `aria-live=\"polite\"` status region, and a semantic `sr-only` `<table>` exposes the full underlying dataset to screen readers.",
      "`ChartLegend` renders real `<button aria-pressed>` controls and pairs color with distinct Material 3 shapes so series remain distinguishable without relying on color alone.",
      "All transitions read Expressive's spring tokens and collapse to `0ms` under `motion=\"none\"` or `prefers-reduced-motion: reduce`.",
    ],
    notes: [
      "Default series colors are derived from `primary`, `tertiary`, `secondary`, `error` and `oklab` mixes between them, so switching seed colors or toggling dark mode keeps contrast calibrated automatically.",
      "Inside a `Card`, leave `Chart` at its default `variant=\"plain\"` to avoid nested borders.",
    ],
  },
  "code-block": {
    overview:
      "Code blocks show copyable snippets with an icon, file name, language label and optional line numbers. `CodeTabs` puts several snippets behind tabs, like one command per package manager or the files of an example, each tab with its own icon. Blocks that share a `syncKey` switch together and remember the choice, so picking pnpm once updates every install command on the page. Neither bundles a syntax highlighter: pass plain `code`, or `html` from one you already use (Shiki on the server works well).",
    usage: `import { CodeBlock, CodeTabs } from "@/components/expressive/code-block";

<CodeBlock code={source} title="button.tsx" language="tsx" lineNumbers />

<CodeTabs
  aria-label="Package manager"
  syncKey="package-manager"
  items={[
    { value: "npm", label: "npm", language: "bash", icon: <NpmLogo />, code: "npx @grenishrai/expressive init" },
    { value: "pnpm", label: "pnpm", language: "bash", icon: <PnpmLogo />, code: "pnpm dlx @grenishrai/expressive init" },
  ]}
/>

// Highlighted with Shiki (server component)
const html = await codeToHtml(source, { lang: "tsx", theme: "github-dark" });
<CodeBlock code={source} html={html} title="button.tsx" language="tsx" />`,
    props: {
      CodeBlock: [
        { name: "code", type: "string", description: "Required: the source. It's what the copy button copies." },
        { name: "html", type: "string", description: "Highlighted HTML (a `<pre>`). Only pass trusted HTML." },
        { name: "title", type: "ReactNode", description: "File name or caption in the header." },
        { name: "language", type: "string", description: "Label in the header (`tsx`, `bash`…); also picks the default icon." },
        { name: "icon", type: "ReactNode | null", description: "Header icon. Defaults to one for the language; `null` hides it." },
        { name: "lineNumbers", type: "boolean", default: "false", description: "Number each line (works with Shiki's `.line` spans)." },
        { name: "wrap", type: "boolean", default: "false", description: "Wrap long lines instead of scrolling." },
        { name: "maxHeight", type: "string", description: "Scroll vertically past this height." },
        { name: "labels", type: "{ copy?, copied? }", description: "Copy button labels, for translation." },
      ],
      CodeTabs: [
        { name: "items", type: "CodeTab[]", description: "The tabs: `{ value, label, code, html?, language?, icon? }`." },
        { name: "value / defaultValue", type: "string", description: "The active tab (controlled / uncontrolled)." },
        { name: "onValueChange", type: "(value: string) => void", description: "Called when the tab changes." },
        { name: "syncKey", type: "string", description: "Blocks with the same key switch together and remember the choice in localStorage." },
        { name: "aria-label", type: "string", default: '"Code"', description: "Names the tab list, e.g. \"Package manager\"." },
        { name: "lineNumbers / wrap / maxHeight / labels", type: "", description: "As on CodeBlock, for every tab." },
      ],
      CodeTab: [
        { name: "value", type: "string", description: "Unique id. With `syncKey`, tabs match across blocks by value (`\"pnpm\"`)." },
        { name: "label", type: "ReactNode", description: "Tab text." },
        { name: "icon", type: "ReactNode | null", description: "Tab icon, e.g. a brand logo. Defaults to one for `language`; `null` hides it." },
        { name: "code / html / language", type: "", description: "The snippet, as on CodeBlock." },
      ],
    },
    accessibility: [
      "CodeBlock is a `<figure>` with its header as the caption; CodeTabs is a real tab list (`role=\"tablist\"`, arrow keys between tabs).",
      "The code area is focusable so keyboard users can scroll it.",
      "The copy button copies the visible tab, and \"Copied\" is announced through a live region.",
      "Icons are decorative (`aria-hidden`); the tab label carries the name. Line numbers are CSS, so screen readers and copy-paste skip them.",
    ],
    notes: [
      "`CodeLanguageIcon` is exported: the built-in icons are a terminal for shell languages, braces for JSON, a page for Markdown and text, and code brackets for everything else.",
      "The synced choice is stored per `syncKey`; if storage is unavailable (private mode), blocks still sync on the page.",
    ],
  },
  combobox: {
    overview:
      "Combobox is [Select](/docs/components/select) with a text field. People type to narrow the list, then pick. Use it once a list is long enough to scroll, such as countries, teammates or records from an API. For a handful of fixed choices, Select is quicker.",
    usage: `import { useEffect, useState } from "react";
import { Combobox, type ComboboxItemData } from "@/components/expressive/combobox";

// Load the whole list once and filter it in the browser.
export function CountryField() {
  const [countries, setCountries] = useState<ComboboxItemData<string>[]>();

  useEffect(() => {
    const request = new AbortController();
    fetch("/api/countries", { signal: request.signal })
      .then((response) => response.json())
      .then((rows: { code: string; name: string }[]) =>
        setCountries(rows.map((row) => ({ value: row.code, label: row.name }))))
      .catch(() => {});
    return () => request.abort();
  }, []);

  return <Combobox label="Country" name="country" items={countries} loading={!countries} clearable />;
}

// Or let the server search: turn local filtering off with filter={null}.
export function PeopleField() {
  const [query, setQuery] = useState("");
  const [people, setPeople] = useState<ComboboxItemData<string>[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const request = new AbortController();
    const timer = setTimeout(() => {
      fetch(\`/api/people?q=\${encodeURIComponent(query)}\`, { signal: request.signal })
        .then((response) => response.json())
        .then((rows: { id: string; name: string }[]) => {
          setPeople(rows.map((row) => ({ value: row.id, label: row.name })));
          setLoading(false);
        })
        .catch(() => { if (!request.signal.aborted) setLoading(false); });
    }, 200);
    return () => { clearTimeout(timer); request.abort(); };
  }, [query]);

  return (
    <Combobox
      label="Reviewers"
      name="reviewers"
      multiple
      filter={null}
      items={people}
      loading={loading}
      onInputValueChange={(value, { reason }) => {
        // Picking an option also changes the text. Only search for typing and clearing.
        if (reason !== "input-change" && reason !== "input-clear") return;
        setQuery(value);
        setLoading(value !== query);
      }}
    />
  );
}`,
    props: {
      Combobox: [
        { name: "label", type: "string", description: "Visible name for the field." },
        { name: "items", type: "readonly ComboboxItemData<Value>[] | readonly ComboboxGroupData<Value>[]", description: "Options with a unique `value`, a text `label` and optional `icon` and `disabled`, or groups of them as `{ label, items }`." },
        { name: "multiple", type: "boolean", default: "false", description: "Pick several options. Each becomes a removable chip in the field." },
        { name: "value / defaultValue", type: "Value | null or readonly Value[]", description: "Controlled or initial selection. Use an array for multiple selection." },
        { name: "onValueChange", type: "(value, eventDetails) => void", description: "Receives a single value or null, or an array in multiple mode." },
        { name: "onInputValueChange", type: "(text, eventDetails) => void", description: "Called as the text changes. `eventDetails.reason` is `input-change` for typing." },
        { name: "filter", type: "null | (item, query, itemToString) => boolean", description: "Replace the default match, which ignores case and accents. Pass `null` when your server does the filtering." },
        { name: "limit", type: "number", default: "-1", description: "Most options to list at once. Typing still searches all of them." },
        { name: "loading", type: "boolean", default: "false", description: "Show a spinner in the field, and `loadingText` while there is nothing to list." },
        { name: "loadingText / emptyText", type: "ReactNode", default: '"Loading…" / "No matches"', description: "Messages in the menu when there are no options to show." },
        { name: "clearable", type: "boolean", default: "false", description: "Add a button that clears the selection and text." },
        { name: "autoHighlight", type: "boolean", default: "true", description: "Highlight the first match while typing, so Enter picks it." },
        { name: "variant", type: '"filled" | "outlined" | "soft" | "pill" | "underlined"', default: '"filled"', description: "Surface and outline style, matching Select and TextField." },
        { name: "size", type: '"sm" | "md" | "lg"', default: '"md"', description: "Field height and spacing." },
        { name: "labelPlacement", type: '"inside" | "outside"', default: '"inside"', description: "Float the label inside the field or keep it above the control." },
        { name: "placeholder", type: "string", description: "Hint for an empty field. Inside labels reveal it on focus." },
        { name: "leadingIcon", type: "ReactNode", description: "Fixed icon in the field. Overrides the selected option’s icon in single mode." },
        { name: "name / required", type: "string / boolean", description: "Form field name and required constraint." },
        { name: "disabled / readOnly", type: "boolean", description: "Disable interaction or prevent changes while keeping the value in form submissions." },
        { name: "supportingText / errorText / invalid", type: "ReactNode / ReactNode / boolean", description: "Show helper text or replace it with an error when invalid." },
        { name: "itemToStringLabel", type: "(value) => string", description: "Label for a selected value that has not been in `items` yet, such as a saved choice in a server search." },
        { name: "portalContainer", type: "HTMLElement | ShadowRoot | ref", default: "document.body", description: "Mount the menu inside a scoped theme or dialog." },
        motionProp,
        className,
      ],
    },
    notes: [
      "Use a record’s ID as `value`, and look the record up in `onValueChange`. IDs still match after the list reloads; objects do not.",
      "With a server search, options you have already seen keep their label and icon after the results change.",
      "Every matching option is rendered. That suits a few hundred; beyond that, set `limit` or search on the server.",
    ],
    accessibility: [
      "Focus stays in the text field. Arrow keys move through the options, Enter picks and Escape closes the menu. Pressing Escape again clears the field.",
      "In multiple mode, Backspace in an empty field removes the last chip. Arrow keys move between chips.",
      "Loading and empty messages are announced politely. Helper and error text are associated with the field.",
    ],
  },
  search: {
    overview:
      "Search is a bar that opens into results as people type. On larger screens they hang under the bar; on phones the bar grows into a full-screen view. Use it to look through content: mail, places, recipes, docs. To pick a value in a form, use [Combobox](/docs/components/combobox), and to run commands, use the [Command palette](/docs/components/command-palette).",
    usage: `import { Search } from "@/components/expressive/search";

// Everything is already in the browser: Search matches and sorts it.
export function RecipeSearch({ recipes }: { recipes: { slug: string; title: string; minutes: number }[] }) {
  return (
    <Search
      label="Search recipes"
      shortcut="/"
      items={recipes.map((recipe) => ({
        value: recipe.slug,
        label: recipe.title,
        trailing: \`\${recipe.minutes} min\`,
        href: \`/recipes/\${recipe.slug}\`,
      }))}
      // Before anything is typed.
      suggestions={[{ value: "quick", label: "Under 20 minutes", href: "/recipes?max=20" }]}
      // Enter with no row highlighted.
      onSearch={(query) => location.assign(\`/recipes?q=\${encodeURIComponent(query)}\`)}
    />
  );
}`,
    guides: [
      {
        title: "Search on your server",
        intro: ["Keep the query yourself, load `items` when it changes, and turn `filter` off so the results show in the order your server sent them."],
        code: `import { useEffect, useState } from "react";
import { Search, type SearchItem } from "@/components/expressive/search";

export function PlaceSearch({ onPick }: { onPick: (id: string) => void }) {
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<{ query: string; items: SearchItem[] }>({ query: "", items: [] });

  useEffect(() => {
    if (!query.trim()) return;
    const request = new AbortController();
    const timer = setTimeout(async () => {
      const response = await fetch(\`/api/places?q=\${encodeURIComponent(query)}\`, { signal: request.signal }).catch(() => null);
      if (!response?.ok) return;
      const places: { id: string; name: string; country: string }[] = await response.json();
      setResult({ query, items: places.map(({ id, name, country }) => ({ value: id, label: name, supportingText: country })) });
    }, 200);
    return () => { clearTimeout(timer); request.abort(); };
  }, [query]);

  return (
    <Search
      label="Search places"
      value={query}
      onValueChange={setQuery}
      items={result.items}
      filter={false}
      loading={Boolean(query.trim()) && result.query !== query}
      onSelect={(place) => onPick(place.value)}
    />
  );
}`,
        tips: ["While new results load, the old ones stay, so the list doesn’t blink on every letter."],
      },
    ],
    props: {
      Search: [
        { name: "label", type: "string", description: 'Accessible name, like "Search mail". Also the placeholder, unless you set one.' },
        { name: "items", type: "readonly SearchItem[] | readonly { label, items }[]", description: "What to search: a flat list, or groups with a heading each." },
        { name: "suggestions", type: "same as items", description: "Shown before anything is typed. Without it, `items` are." },
        { name: "value / defaultValue", type: "string", description: "The text (controlled / uncontrolled)." },
        { name: "onValueChange", type: "(query: string) => void", description: "Called as the text changes." },
        { name: "onSelect", type: "(item: SearchItem) => void", description: "Called when a row is picked. The bar then shows its label, unless the row is a link." },
        { name: "onSearch", type: "(query: string) => void", description: "Called on Enter when no row is highlighted. Show a page of results." },
        { name: "filter", type: "boolean", default: "true", description: "Match and sort `items` in the browser. Turn it off when your server already does." },
        { name: "autoHighlight", type: "boolean", default: "false", description: "Highlight the best match while typing, so Enter opens it." },
        { name: "loading", type: "boolean", default: "false", description: "Show a spinner in the bar, and `loadingText` while there is nothing to list." },
        { name: "loadingText / emptyText", type: "ReactNode", default: '"Searching…" / "No results"', description: "Messages in the view when there are no rows." },
        { name: "view", type: '"auto" | "docked" | "fullscreen"', default: '"auto"', description: "Where results show. `auto` is full-screen below 600px and docked above." },
        { name: "size", type: '"sm" | "md"', default: '"md"', description: "56px high, or 40px to fit an app bar." },
        { name: "shortcut", type: "string", description: 'Keys that focus the bar from anywhere on the page, like `"/"` or `"mod+k"`. Shown as a hint at the end of the bar.' },
        { name: "placeholder", type: "string", default: "label", description: "Text in the empty bar." },
        { name: "leadingIcon / trailing", type: "ReactNode", description: "Replace the magnifying glass, or add an avatar or a voice button at the end." },
        { name: "children", type: "ReactNode", description: "Shown above the results in the open view: filter chips, for example." },
        { name: "name / disabled", type: "string / boolean", description: "Form field name, and the disabled state." },
        { name: "clearLabel / backLabel", type: "string", default: '"Clear search" / "Close search"', description: "Accessible names of the buttons." },
        { name: "portalContainer", type: "HTMLElement | ShadowRoot | ref", default: "document.body", description: "Mount the results inside a scoped theme or dialog." },
        motionProp,
        className,
      ],
      SearchItem: [
        { name: "value", type: "string", description: "Unique, and the same between requests: a record’s ID." },
        { name: "label", type: "string", description: "Shown in the row and matched against the text." },
        { name: "supportingText", type: "ReactNode", description: "A second, quieter line. Not matched; use `keywords` for that." },
        { name: "keywords", type: "readonly string[]", description: "Other words that find it: a synonym, a sender, a folder." },
        { name: "icon / trailing", type: "ReactNode", description: "At the start and the end of the row." },
        { name: "href", type: "string", description: "Makes the row a link." },
        { name: "onSelect", type: "(event) => void", description: "Called when this row is picked. Call `event.preventDefault()` to use your router instead of `href`." },
        { name: "disabled", type: "boolean", description: "Show the row, but skip it." },
      ],
    },
    notes: [
      "Words match in any order and without accents, so “cafe tiles” finds “Tiles for the café”. Initials work too: “lr” finds “Lemon risotto”. Matched letters are bold.",
      "Groups move up with their best match. The rows inside each one do the same.",
    ],
    accessibility: [
      "The bar is a search landmark with a combobox in it. Focus stays in the field while the arrow keys move through the rows, Enter picks and Escape closes.",
      "Loading and empty messages are announced politely.",
      "The full-screen view is a dialog: focus moves into it, and returns to the bar when it closes.",
      "A shortcut that is a single key waits while someone is typing in another field.",
    ],
  },
  "command-palette": {
    overview:
      "The command palette puts every action and page of an app behind one shortcut: press ⌘K or Ctrl+K, type a few letters, press Enter. A command can open another page of commands, such as a list of themes. It suits apps people use all day. Keep a visible button or menu for each action too, since a palette only helps people who know it’s there.",
    usage: `import { CommandPalette } from "@/components/expressive/command-palette";
import { Button } from "@/components/expressive/button";

export function AppCommands({ createFile, setTheme }: { createFile: () => void; setTheme: (theme: string) => void }) {
  return (
    <CommandPalette
      trigger={<Button variant="tonal">Commands</Button>}
      items={[
        {
          label: "Actions",
          items: [
            { value: "new", label: "New file", shortcut: "mod+shift+n", onSelect: createFile },
            {
              value: "theme",
              label: "Change theme",
              keywords: ["dark mode", "color"],
              // Opens another page of the palette.
              items: [
                { value: "light", label: "Light", onSelect: () => setTheme("light") },
                { value: "dark", label: "Dark", onSelect: () => setTheme("dark") },
              ],
            },
          ],
        },
        {
          label: "Go to",
          items: [
            { value: "home", label: "Home", href: "/" },
            { value: "settings", label: "Settings", href: "/settings", keywords: ["preferences"] },
          ],
        },
      ]}
    />
  );
}`,
    props: {
      CommandPalette: [
        { name: "items", type: "readonly Command[] | readonly { label, items }[]", description: "The commands: a flat list, or groups with a heading each." },
        { name: "open / defaultOpen", type: "boolean", description: "Whether it’s open (controlled / uncontrolled)." },
        { name: "onOpenChange", type: "(open: boolean) => void", description: "Called when it opens or closes." },
        { name: "shortcut", type: "string | null", default: '"mod+k"', description: "Keys that open and close it from anywhere. `mod` is ⌘ on a Mac and Ctrl elsewhere. `null` turns it off." },
        { name: "trigger", type: "ReactElement", description: "A button that opens it too, for people who don’t know the shortcut and for phones." },
        { name: "label", type: "string", default: '"Command palette"', description: "Accessible name." },
        { name: "placeholder", type: "string", default: '"Type a command or search"', description: "Text in the empty field." },
        { name: "onValueChange", type: "(query: string) => void", description: "Called as people type, to load more commands." },
        { name: "loading", type: "boolean", default: "false", description: "Show a spinner in the field, and `loadingText` while there is nothing to list." },
        { name: "loadingText / emptyText", type: "ReactNode", default: '"Loading…" / "No commands found"', description: "Messages when there are no rows." },
        { name: "labels", type: "{ move?, run?, back?, close? }", description: "Names for the keys in the footer and the back button, for translation." },
        motionProp,
        className,
      ],
      Command: [
        { name: "value", type: "string", description: "Unique among all commands, nested ones too." },
        { name: "label", type: "string", description: "Shown in the row and matched against the text." },
        { name: "onSelect", type: "() => void", description: "Runs the command. The palette closes first." },
        { name: "href", type: "string", description: "Makes the row a link." },
        { name: "items", type: "same as CommandPalette’s", description: "Opens another page with these commands." },
        { name: "placeholder", type: "string", description: "The field’s placeholder on that page." },
        { name: "shortcut", type: "string", description: 'Shown at the end of the row, like `"mod+n"`. Only shown: listen for it in your app.' },
        { name: "keepOpen", type: "boolean", default: "false", description: "Leave the palette open, for commands people run several times in a row." },
        { name: "keywords", type: "readonly string[]", description: "Other words that find it." },
        { name: "icon / supportingText / trailing", type: "ReactNode", description: "At the start of the row, on a second line and at the end." },
        { name: "disabled", type: "boolean", description: "Show the row, but skip it." },
      ],
    },
    notes: [
      "Typing on the first page also searches nested commands. “dark” finds “Change theme › Dark” without opening the theme page.",
      "To use your router, give a command `onSelect: () => router.push(\"/settings\")` instead of `href`.",
      "Shortcuts shown on rows don’t run by themselves. `useShortcut(\"mod+shift+n\", createFile)` from the shared `shortcut` file installed with it listens for one.",
    ],
    accessibility: [
      "It’s a modal dialog. Focus goes to the field and returns to where it was on closing.",
      "The arrow keys move through the rows and wrap around. Enter runs the highlighted one, and there always is one.",
      "Escape, or Backspace in an empty field, goes back a page. Escape on the first page closes the palette.",
      "The keys in the footer are a visual hint, hidden from screen readers and on touch screens.",
    ],
  },
  "number-field": {
    overview:
      "Number field takes a quantity, a price or a measurement. Type it, or step it with the − and + buttons, the arrow keys or a held press. Use `format` to show a currency or unit. For a rough value on a scale, where the exact number matters less, use a [Slider](/docs/components/slider).",
    usage: `import { NumberField } from "@/components/expressive/number-field";

export function OrderFields() {
  return (
    <div className="grid gap-5">
      <NumberField label="Quantity" name="quantity" variant="outlined" defaultValue={1} min={1} max={99} />

      {/* Buttons on both sides of a centered value. */}
      <NumberField label="Guests" name="guests" controls="split" defaultValue={2} min={1} max={8} />

      {/* People can type "€1,250" or just "1250". */}
      <NumberField
        label="Budget"
        name="budget"
        variant="soft"
        step={50}
        format={{ style: "currency", currency: "EUR", maximumFractionDigits: 0 }}
      />
    </div>
  );
}`,
    props: {
      NumberField: [
        { name: "label", type: "string", description: "Visible name for the field." },
        { name: "value / defaultValue", type: "number | null / number", description: "Controlled or initial value. An empty field is `null`." },
        { name: "onValueChange", type: "(value: number | null, eventDetails) => void", description: "Called with every change, including while typing and on each step of a held button." },
        { name: "onValueCommitted", type: "(value: number | null, eventDetails) => void", description: "Called once when the change is finished: on blur, or when a button is released. Use it to save." },
        { name: "min / max", type: "number", description: "Limits. The buttons turn off at each end, and a typed value is pulled back into range on blur." },
        { name: "step / largeStep / smallStep", type: "number", default: "1 / 10 / 0.1", description: "How far one press moves the value: on its own, with Shift, and with Alt." },
        { name: "snapOnStep", type: "boolean", default: "false", description: "Round to the nearest multiple of `step` when stepping." },
        { name: "format / locale", type: "Intl.NumberFormatOptions / Intl.LocalesArgument", description: "Show a currency, percentage or unit. Forms still submit the plain number." },
        { name: "controls", type: '"end" | "split" | "none"', default: '"end"', description: "Both buttons at the end, one on each side of a centered value, or no buttons." },
        { name: "variant", type: '"filled" | "outlined" | "soft" | "pill" | "underlined"', default: '"filled"', description: "Surface and outline style, matching TextField and Select." },
        { name: "size", type: '"sm" | "md" | "lg"', default: '"md"', description: "Field height and spacing." },
        { name: "labelPlacement", type: '"inside" | "outside"', default: '"inside"', description: "Float the label inside the field or keep it above the control." },
        { name: "leadingIcon", type: "ReactNode", description: "Icon at the start of the field. Not shown with `controls=\"split\"`." },
        { name: "placeholder", type: "string", description: "Hint for an empty field. Inside labels reveal it on focus." },
        { name: "supportingText / errorText / invalid", type: "ReactNode / ReactNode / boolean", description: "Show helper text or replace it with an error when invalid." },
        { name: "name / required / disabled / readOnly", type: "string / boolean", description: "Form field name and states. A read-only field hides its buttons." },
        { name: "allowWheelScrub", type: "boolean", default: "false", description: "Let the mouse wheel change the value while the field has focus." },
        { name: "decreaseLabel / increaseLabel", type: "string", default: '"Decrease …" / "Increase …"', description: "Accessible names of the buttons. They include the label by default; set them to translate." },
        motionProp,
        className,
      ],
    },
    accessibility: [
      "Built on Base UI Number Field. Label, helper and error text are linked to the input.",
      "Up and Down step the value, Shift and Alt change the step size, and Home and End jump to `min` and `max`.",
      "The buttons are left out of the Tab order because the arrow keys do the same. Screen readers and touch still reach them by name.",
      "Phones open a number keyboard.",
    ],
    notes: [
      "Don’t use it for phone numbers, card numbers or postcodes. Those are text that happens to use digits, so use [Text field](/docs/components/text-field) with `inputMode=\"numeric\"`.",
    ],
  },
  "otp-field": {
    overview:
      "OTP field takes a short code, one slot per character: a sign-in code from a text message, a PIN or an invite code. People can paste the whole code or let their phone fill it in, and typing moves on by itself. Set `status` while you check the code and the slots answer: they breathe while loading, hop when it’s right and shake when it isn’t.",
    usage: `import { useState } from "react";
import { OTPField, type OTPFieldStatus } from "@/components/expressive/otp-field";

export function VerifyCode({ verify }: { verify: (code: string) => Promise<boolean> }) {
  const [code, setCode] = useState("");
  const [status, setStatus] = useState<OTPFieldStatus>("idle");

  return (
    <OTPField
      label="Verification code"
      groupSize={3}
      value={code}
      onValueChange={(next) => {
        setCode(next);
        if (status === "error") setStatus("idle");
      }}
      onValueComplete={async (complete) => {
        setStatus("loading");
        setStatus((await verify(complete)) ? "success" : "error");
      }}
      status={status}
      supportingText="We sent it to your phone"
      errorText="That code doesn’t match. Try again."
    />
  );
}

// Or let the form send it as soon as it’s complete.
<form action={signIn}>
  <OTPField label="Verification code" name="code" autoSubmit required />
</form>`,
    props: {
      OTPField: [
        { name: "label", type: "string", description: "Visible name, and the accessible name of the first slot." },
        { name: "length", type: "number", default: "6", description: "How many characters the code has." },
        { name: "groupSize", type: "number", description: "Put a dash after every so many slots: 3 for “123–456”." },
        { name: "value / defaultValue", type: "string", description: "The code (controlled / uncontrolled)." },
        { name: "onValueChange", type: "(value: string, eventDetails) => void", description: "Called with the whole code after every change." },
        { name: "onValueComplete", type: "(value: string, eventDetails) => void", description: "Called when the last slot is filled. Check the code here." },
        { name: "status", type: '"idle" | "loading" | "success" | "error"', default: '"idle"', description: "Where checking stands. The code can’t be changed while loading or after success." },
        { name: "autoSubmit", type: "boolean", default: "false", description: "Submit the form once the code is complete." },
        { name: "validationType", type: '"numeric" | "alpha" | "alphanumeric" | "none"', default: '"numeric"', description: "Which characters are allowed. Others are dropped, also when pasting. Numeric opens a number keyboard on phones." },
        { name: "normalizeValue", type: "(value: string) => string", description: "Change what’s typed or pasted, for example to capitals." },
        { name: "mask", type: "boolean", default: "false", description: "Show dots instead of the characters, for a PIN." },
        { name: "variant", type: '"filled" | "outlined"', default: '"filled"', description: "Filled or outlined slots." },
        { name: "size", type: '"sm" | "md" | "lg"', default: '"md"', description: "Slot height: 48, 56 or 72px. Slots share the width they’re given, so a code always fits." },
        { name: "supportingText / errorText", type: "ReactNode", description: "Helper text, and the message that replaces it after an error." },
        { name: "invalid", type: "boolean", default: "false", description: "The same as `status=\"error\"`." },
        { name: "name / required / disabled / readOnly", type: "string / boolean", description: "Form field name and states." },
        { name: "autoComplete", type: "string", default: '"one-time-code"', description: "Lets phones fill the code in from a message. Set it to `off` for a PIN." },
        { name: "slotLabel", type: "(position, length) => string", default: '"Digit 2 of 6"', description: "Names every slot after the first, for translation." },
        motionProp,
        className,
      ],
    },
    accessibility: [
      "Built on Base UI OTP Field. Every slot is a named input, and the label, helper and error text belong to the group.",
      "The arrow keys, Home and End move between slots. Backspace deletes and steps back.",
      "Pasting works from any slot, spaces and dashes included.",
      "Helper text is announced when it changes, so you can use it for “Checking…”. Errors are announced too.",
    ],
    notes: [
      "Don’t use it for a password or a card number. Those are long and people check them as one piece, so use [Text field](/docs/components/text-field).",
    ],
  },
  "file-upload": {
    overview:
      "File upload takes files by dropping, picking or pasting, and shows each one going up. The edge of the drop zone is soft and swells toward a file held over it. Every file is its own progress bar, and can be canceled, retried or removed. Give it `upload` to send files right away, or leave that out to collect them for a form. To attach files to a chat message, [Prompt input](/docs/components/prompt-input) has its own way.",
    usage: `import { FileUpload, uploadTo } from "@/components/expressive/file-upload";

<FileUpload
  label="Photos"
  description="JPG or PNG, up to 10 MB"
  accept="image/*"
  multiple
  maxSize={10e6}
  layout="grid"
  upload={uploadTo("/api/photos")}
/>

// Collect the files and send them with the form.
<form action={sendClaim}>
  <FileUpload label="Receipts" name="receipts" accept=".pdf,image/*" multiple maxFiles={5} />
  <Button type="submit">Send</Button>
</form>`,
    guides: [
      {
        title: "Your own upload",
        intro: [
          "`uploadTo` sends a file as form data to one address. For anything else, like a signed URL from your storage, write the function yourself. Report the progress if you know it, and stop when the signal says so. A thrown error shows its message, and the file can be retried.",
        ],
        code: `import { FileUpload, type UploadFunction, uploadTo } from "@/components/expressive/file-upload";

const toStorage: UploadFunction<string> = async (file, options) => {
  const { url, key } = await createUploadUrl(file.name, file.type);
  await uploadTo(url)(file, options);
  return key;
};

<FileUpload
  label="Contracts"
  accept=".pdf"
  multiple
  upload={toStorage}
  // Each item has the file, its status and what \`upload\` returned.
  onItemsChange={(items) => setKeys(items.flatMap(({ result }) => result ?? []))}
/>`,
      },
    ],
    props: {
      FileUpload: [
        { name: "label", type: "string", description: "Names the drop zone and the list of files, like “Photos”. Read by screen readers." },
        { name: "description", type: "ReactNode", description: "What fits, in a line under the call to drop something." },
        { name: "accept", type: "string", description: 'File types, as in `<input accept>`: `"image/*"`, `".pdf,.docx"`. Dropped and pasted files are checked too.' },
        { name: "multiple", type: "boolean", default: "false", description: "Take more than one file. Without it, a new file replaces the last one." },
        { name: "maxSize", type: "number", description: "The largest file it takes, in bytes." },
        { name: "maxFiles", type: "number", description: "How many files it takes." },
        { name: "upload", type: "(file, { onProgress, signal }) => Promise<Result>", description: "Sends one file, and resolves once it has arrived. Without it the files are only collected." },
        { name: "parallel", type: "number", default: "3", description: "How many files go up at once. The rest wait." },
        { name: "onItemsChange", type: "(items: UploadItem[]) => void", description: "Called whenever a file is added, removed or gets further." },
        { name: "layout", type: '"list" | "grid"', default: '"list"', description: "Rows with name and size, or tiles that show the pictures." },
        { name: "name", type: "string", description: "Submits the files with the form around it." },
        { name: "disabled", type: "boolean", default: "false", description: "Takes no files." },
        { name: "labels", type: "Partial<FileUploadLabels>", description: "All of its text, for translation." },
        motionProp,
        className,
      ],
      "uploadTo(url, options)": [
        { name: "method", type: "string", default: '"POST"', description: "The request’s method." },
        { name: "field", type: "string", default: '"file"', description: "The form field the file is sent in." },
        { name: "headers", type: "Record<string, string>", description: "Extra headers, like a token." },
      ],
      UploadItem: [
        { name: "file", type: "File", description: "The file itself." },
        { name: "status", type: '"ready" | "waiting" | "uploading" | "done" | "error"', description: "How far it is. `ready` is a file that is only collected." },
        { name: "progress", type: "number | null", description: "From 0 to 1, or null when nobody knows." },
        { name: "result", type: "Result", description: "What `upload` returned. `uploadTo` returns the response as text." },
        { name: "error", type: "string", description: "Why it failed." },
      ],
    },
    accessibility: [
      "The drop zone is a real button that opens the file dialog, so nothing depends on dragging.",
      "Files that don’t fit are named in an alert, with the reason. New and finished files are announced once, not at every percent.",
      "Each button says which file it belongs to, like “Remove invoice.pdf”. After removing one, the focus goes to the next.",
      "On touch screens, where nothing can be dropped, it asks people to choose files instead.",
    ],
    notes: [
      "`accept` and `maxSize` are there to help people. Check the files again on your server.",
      "A file dropped next to the zone is caught too, so the browser doesn’t leave the page to open it.",
    ],
  },
  "color-picker": {
    overview:
      "Color picker chooses a color from a soft wheel. Hue goes around it, colors get paler toward the middle, and the bar below makes them darker. The rim swells toward your finger and the whole wheel turns along. `ColorPicker` is a form field that opens it in a dialog. `ColorDial` is the wheel itself, for a settings page.",
    usage: `import { useState } from "react";
import { ColorDial, ColorPicker } from "@/components/expressive/color-picker";

export function BrandColor() {
  const [color, setColor] = useState("#3f6fe0");
  return (
    <ColorPicker
      label="Brand color"
      value={color}
      onValueChange={setColor}
      swatches={["#d9446f", "#e4682f", "#2f9e5f", "#3f6fe0"]}
    />
  );
}

// With opacity: "#3f6fe080"
<ColorPicker label="Highlight" name="highlight" alpha />

// The wheel on its own.
<ColorDial defaultValue="#8450d8" onValueCommitted={save} />`,
    guides: [
      {
        title: "A theme from the picked color",
        intro: [
          "Every Expressive theme starts from one color, so a wheel is all a theme editor needs. Making the theme takes a few milliseconds. `useDeferredValue` lets the wheel go first, so dragging stays smooth.",
        ],
        code: `import { useDeferredValue, useState } from "react";
import { ColorDial } from "@/components/expressive/color-picker";
import { createTheme, themeToCss } from "@/lib/expressive/tokens/theme";

export function ThemeEditor() {
  const [seed, setSeed] = useState("#d9446f");
  const theme = createTheme({ colors: { seed: useDeferredValue(seed) } });
  return (
    <>
      <style>{themeToCss(theme)}</style>
      <ColorDial value={seed} onValueChange={setSeed} />
    </>
  );
}`,
      },
    ],
    props: {
      ColorPicker: [
        { name: "label", type: "string", description: "Required visible label. Also names the dialog." },
        { name: "value / defaultValue", type: "string", description: "The color as hex, like `\"#3f6fe0\"` (controlled / uncontrolled). Nothing is picked without one." },
        { name: "onValueChange", type: "(value: string) => void", description: "Called with the new color on OK." },
        { name: "alpha", type: "boolean", default: "false", description: "Adds an opacity bar, and two digits to the value." },
        { name: "swatches", type: "string[]", description: "Colors to pick with one press." },
        { name: "name", type: "string", description: "Submits the color with forms." },
        { name: "variant", type: '"filled" | "outlined"', default: '"filled"', description: "Field style, matching DatePicker and TimePicker." },
        { name: "placeholder / supportingText / errorText / invalid", type: "", description: "Placeholder, helper and error text, as on TextField." },
        { name: "labels", type: "Partial<ColorPickerLabels>", description: "Accessible names, buttons and the names of the hues, for translation." },
        { name: "open / onOpenChange", type: "boolean", description: "Control the dialog." },
        motionProp,
      ],
      ColorDial: [
        { name: "onValueChange", type: "(value: string) => void", description: "Called with every change, also while dragging." },
        { name: "onValueCommitted", type: "(value: string) => void", description: "Called when the pointer or key is let go, for work that is too heavy to do while dragging." },
        { name: "autoFocus", type: "boolean", default: "false", description: "Start on the wheel, for a dialog of your own." },
        { name: "…", type: "", description: "The value, `alpha`, `swatches`, `name`, `disabled`, `labels` and `motion` props of ColorPicker." },
      ],
    },
    accessibility: [
      "Hue, saturation, brightness and opacity are sliders, so the arrow keys, Page Up, Page Down, Home and End all work.",
      "Screen readers hear a name with the hue, like “blue”, not only a number of degrees.",
      "The code at the top can be typed over with any CSS color, like `tomato` or `hsl(200 80% 40%)`. Escape brings the old one back.",
      "In the dialog, Escape or a press outside leaves the color as it was.",
    ],
    notes: [
      "Green takes up less of the wheel than on others, and orange and purple more, so they’re easier to hit.",
      "Browsers with an eyedropper (Chrome and Edge) show a button to take a color from anywhere on the screen.",
    ],
  },
  "rolling-number": {
    overview:
      "Rolling number shows a value that changes, and rolls to the new one digit by digit. Bigger places are heavier, so the digits land one after another, and a change halfway carries on at the same speed. It prints currencies, percents and units in any language, and takes its size and color from the text around it.",
    usage: `import { RollingNumber } from "@/components/expressive/rolling-number";

<p className="text-display-small">
  <RollingNumber value={total} format={{ style: "currency", currency: "EUR" }} />
</p>

// Counts up the first time it scrolls into view.
<RollingNumber value={48260} startFrom={0} />

// Another color while it rolls.
<RollingNumber
  value={price}
  className="data-[rolling=down]:text-error data-[rolling=up]:text-primary"
/>`,
    props: {
      RollingNumber: [
        { name: "value", type: "number", description: "The number to show." },
        { name: "format", type: "Intl.NumberFormatOptions", description: "How to print it: currency, percent, units, decimals." },
        { name: "locale", type: "string", description: "The language to print it in, like `\"de-DE\"`. Defaults to the reader’s own." },
        { name: "trend", type: '"auto" | "up" | "down"', default: '"auto"', description: "Which way the digits roll. `auto` rolls up when the number grows, and down when it shrinks." },
        { name: "startFrom", type: "number", description: "Rolls from this number the first time it scrolls into view." },
        motionProp,
        className,
      ],
    },
    accessibility: [
      "Screen readers get the plain number, never the rolling digits. Changes aren’t announced. If one matters right away, put the number in a live region of your own.",
      "Under reduced motion the number changes at once.",
    ],
    notes: [
      "`data-rolling` is `up` or `down` while the digits move, for a color that goes away again.",
      "At rest it’s plain text, so kerning, selecting and copying work as usual.",
      "On a page rendered on a server, set `locale`. Server and browser may not agree on the reader’s language otherwise.",
    ],
  },
  "text-marker": {
    overview:
      "Text marker marks up words the way you would with a pen: highlight them, underline them, circle them or strike them out. The mark draws itself when it scrolls into view. It’s drawn around the real text, so it fits any length, follows words that wrap onto the next line, and starts from the right in right-to-left. Change the `variant`, and the ink melts into the new mark.",
    usage: `import { TextMarker } from "@/components/expressive/text-marker";

<p>
  Water him <TextMarker variant="circle">on Sundays</TextMarker>, and only when{" "}
  <TextMarker>the soil feels dry</TextMarker>.
</p>

// You decide when it's there: ticking the task strikes it out.
<TextMarker variant="strike" drawn={done}>Book the train</TextMarker>

// One after the other.
<TextMarker variant="scribble" color="error" render={<s />}>$48</TextMarker>
<TextMarker variant="burst" delay={500}>$36</TextMarker>`,
    props: {
      TextMarker: [
        {
          name: "variant",
          type: '"highlight" | "underline" | "double" | "wavy" | "dotted" | "circle" | "box" | "brackets" | "burst" | "strike" | "scribble"',
          default: '"highlight"',
          description: "The mark. Change it and the ink moves into the new one.",
        },
        { name: "color", type: '"primary" | "secondary" | "tertiary" | "error"', default: '"tertiary"', description: "The ink. A highlight uses the role’s container color, and its text the color that goes on it." },
        { name: "drawn", type: "boolean", description: "Draw the mark, or take it back. Without it, the mark is drawn once, when it scrolls into view." },
        { name: "delay", type: "number", default: "0", description: "Milliseconds to wait before drawing, so several marks can follow each other." },
        { name: "render", type: "ReactElement", default: "<mark>", description: "Another element, like `<s />` for a price that no longer counts, or a link." },
        motionProp,
        className,
      ],
    },
    accessibility: [
      "The text is a real `<mark>` and the ink is hidden from screen readers, which rarely announce either. If the mark carries meaning, say it in words too: put a hidden “Was” in front of a price you strike out.",
      "Under reduced motion the marks are simply there.",
      "A highlight changes the text to the color made for its background, so it stays readable in light and dark themes.",
    ],
    notes: [
      "Marks don’t take up space. A circle or a box reaches about a third of a letter’s height past the words, so leave some room around them in tight layouts, and don’t cut off what overflows.",
      "A comma or a full stop right after the words stays readable: a highlight and brackets stop before it, a circle and a box go around it.",
      "Its thickness goes with the font size. The hand is a little different for every mark, but the same each time the page loads.",
      "One or two marks per screen say “look here”. Ten say nothing.",
    ],
  },
  "empty-state": {
    overview:
      "Empty state fills a place where there is nothing to show yet: an empty list, a search without results, a page that didn’t load. A small character says at a glance what happened. It looks at the pointer, blinks a few times and then keeps still. Change the `scene`, and the same shapes morph into the next one.",
    usage: `import { Button } from "@/components/expressive/button";
import { EmptyState } from "@/components/expressive/empty-state";

<EmptyState title="No trips yet" description="Plan your first one, and it will show up here.">
  <Button>Plan a trip</Button>
</EmptyState>

// Results that change while someone types.
<EmptyState size="sm" scene="search" title="Nothing found" announce />

// A page that didn’t load.
<EmptyState scene="error" title="Your trips didn’t load">
  <Button onClick={retry}>Try again</Button>
</EmptyState>`,
    props: {
      EmptyState: [
        { name: "title", type: "ReactNode", description: "What’s going on, in a few words." },
        { name: "description", type: "ReactNode", description: "What belongs here, or what to do about it." },
        { name: "children", type: "ReactNode", description: "The way on, usually one or two buttons." },
        { name: "scene", type: '"nothing" | "search" | "error" | "offline" | "done"', default: '"nothing"', description: "What happened. Another scene morphs into place." },
        { name: "icon", type: "ReactNode", description: "Your own icon instead of the face." },
        { name: "media", type: "ReactNode", description: "Your own picture instead of the character, or `null` for none." },
        { name: "size", type: '"sm" | "md" | "lg"', default: '"md"', description: "`sm` fits a menu or a small card, with the picture beside the text. `lg` fills a page." },
        { name: "align", type: '"center" | "start"', default: '"center"', description: "How the text is aligned." },
        { name: "level", type: "1 – 6", default: "3", description: "Heading level of the title." },
        { name: "announce", type: "boolean", default: "false", description: "Read it out when it appears." },
        motionProp,
        className,
      ],
    },
    accessibility: [
      "The character is hidden from screen readers. The title and description have to say it all.",
      "The title is a heading. Set `level` so that it fits the rest of the page.",
      "Use `announce` for results that change while someone types. A page that was empty from the start doesn’t need it.",
      "Under reduced motion it doesn’t blink or look around, and scenes change at once.",
    ],
    notes: ["Say what will be here and how to get there. “No data” helps nobody."],
  },
  stepper: {
    overview:
      "Stepper shows where someone is in a checkout, a setup or a long form. One blob marks the step. It has as many sides as the step’s number, and runs along the line to the next one, filling it as it goes. Give the steps some `content` and it shows the right part, too. To switch between views that have no order, use [Tabs](/docs/components/tabs).",
    usage: `import { useState } from "react";
import { Button } from "@/components/expressive/button";
import { Stepper } from "@/components/expressive/stepper";

export function Checkout() {
  const [step, setStep] = useState(0);
  return (
    <>
      <Stepper
        label="Checkout"
        value={step}
        onValueChange={setStep}
        steps={[
          { label: "Address", content: <AddressForm /> },
          { label: "Payment", content: <PaymentForm />, error: cardDeclined },
          { label: "Gift note", content: <NoteForm />, optional: true },
        ]}
      />
      <Button onClick={() => setStep(step + 1)}>Next</Button>
    </>
  );
}

// Nothing to press: where an order is.
<Stepper
  label="Your order"
  orientation="vertical"
  value={2}
  steps={[{ label: "Ordered" }, { label: "Packed" }, { label: "On its way", busy: true }, { label: "Delivered" }]}
/>`,
    props: {
      Stepper: [
        { name: "steps", type: "Step[]", description: "The steps, in order." },
        { name: "label", type: "string", description: "Accessible name of the list, like “Checkout”." },
        { name: "value / defaultValue", type: "number", default: "0", description: "The current step, counted from 0 (controlled / uncontrolled). Set it to the number of steps when everything is done." },
        { name: "onValueChange", type: "(value: number) => void", description: "Called when a step is pressed. Without it, or a `defaultValue`, the steps can’t be pressed." },
        { name: "orientation", type: '"horizontal" | "vertical"', default: '"horizontal"', description: "In a vertical stepper, content opens under the step’s own label." },
        { name: "navigation", type: '"visited" | "all" | "none"', default: '"visited"', description: "Which steps can be pressed: those already seen, all of them, or none." },
        { name: "labels", type: "Partial<StepperLabels>", description: "Words for screen readers and “Optional”, for translation." },
        motionProp,
        className,
      ],
      Step: [
        { name: "label", type: "ReactNode", description: "One or two words." },
        { name: "description", type: "ReactNode", description: "A second line, like a date." },
        { name: "icon", type: "ReactNode", description: "Shown instead of the number." },
        { name: "content", type: "ReactNode", description: "What belongs to this step." },
        { name: "optional", type: "boolean", default: "false", description: "Can be skipped, and says so." },
        { name: "error", type: "boolean", default: "false", description: "Something here needs fixing." },
        { name: "busy", type: "boolean", default: "false", description: "Something is being checked or is on its way." },
        { name: "disabled", type: "boolean", default: "false", description: "Can’t be pressed." },
      ],
    },
    accessibility: [
      "It’s an ordered list, and the current step has `aria-current=\"step\"`. Screen readers hear “Completed”, “Error” or “Optional” with the label.",
      "Steps that can be pressed are buttons. The others are plain text, so the keyboard doesn’t stop there.",
      "Each step’s content is a group with the step’s name.",
      "Under reduced motion the blob changes place at once.",
    ],
    notes: [
      "Contents stay in place once they were seen, so going back doesn’t lose what was typed.",
      "It doesn’t check anything itself. Check the step in your Next button, and set `error` on the one that needs fixing.",
      "In a narrow place the labels make room, and only the current one is shown.",
    ],
  },
  "swipe-actions": {
    overview:
      "Swipe actions hide behind a row. Swipe it a little to uncover them, or all the way to do the first one. In a group the rows hold on to each other: the neighbors come along a little, until the row snaps free. Put it around any row, in a [List](/docs/components/list), an inbox or a playlist.",
    usage: `import { SwipeActions, SwipeActionsGroup } from "@/components/expressive/swipe-actions";

<SwipeActionsGroup aria-label="Inbox">
  {mails.map((mail) => (
    <SwipeActions
      key={mail.id}
      start={{ label: "Read", icon: <MailOpen />, onAction: () => markAsRead(mail) }}
      end={[
        { label: "Delete", icon: <Trash />, color: "error", dismiss: true, onAction: () => remove(mail) },
        { label: "Archive", icon: <Archive />, color: "tertiary", dismiss: true, onAction: () => archive(mail) },
      ]}
    >
      <MailRow mail={mail} />
    </SwipeActions>
  ))}
</SwipeActionsGroup>`,
    props: {
      SwipeActions: [
        { name: "start / end", type: "SwipeAction | SwipeAction[]", description: "What’s behind each side. The first one sits at the edge, and a full swipe does it." },
        { name: "fullSwipe", type: "boolean", default: "true", description: "Swiping all the way does the first action. Turn it off, and it has to be pressed." },
        { name: "disabled", type: "boolean", default: "false", description: "The row stays put." },
        { name: "contentClassName", type: "string", description: "Classes for the part that moves." },
        motionProp,
        className,
      ],
      SwipeAction: [
        { name: "label", type: "string", description: "What it does. Shown once a full swipe would do it." },
        { name: "icon", type: "ReactNode", description: "Its icon." },
        { name: "color", type: '"primary" | "secondary" | "tertiary" | "error" | "neutral"', default: '"secondary"', description: "Its color." },
        { name: "onAction", type: "() => unknown", description: "Does it. With `dismiss` this comes after the row has left. Return `false` to bring the row back." },
        { name: "dismiss", type: "boolean", default: "false", description: "The row slides out and closes, for deleting and archiving." },
      ],
      SwipeActionsGroup: [{ name: "aria-label", type: "string", description: "Names the list. The rows in it are its items, and only one is open at a time." }],
    },
    accessibility: [
      "The actions are real buttons. Tab to one, and the row uncovers it. Escape closes the row again.",
      "Not everyone finds out about swiping, or can do it. Offer the same actions elsewhere, like in a [Menu](/docs/components/menu).",
      "Scrolling with a finger works as usual. Only a sideways swipe moves the row.",
      "Under reduced motion the row still follows the finger, but nothing springs.",
    ],
    notes: [
      "For actions that can’t be undone, turn off `fullSwipe` or show a [Snackbar](/docs/components/snackbar) with Undo.",
      "Give the moving part a background, or the actions show through it.",
      "Add `data-swipe-ignore` to something inside a row that has its own sideways drag, like a slider.",
    ],
  },
  rating: {
    overview:
      "Rating asks how much people like something, or shows what others thought. Empty marks are small dots; as the rating sweeps past, each one turns and grows into a star. Press a mark or drag across them. Use hearts, suns or any other Material shape instead of stars. For a value on a longer scale, use a [Slider](/docs/components/slider).",
    usage: `import { useState } from "react";
import { Rating } from "@/components/expressive/rating";

export function RateRecipe() {
  const [stars, setStars] = useState(0);
  return (
    <Rating
      label="Rate this recipe"
      size="lg"
      value={stars}
      onValueChange={setStars}
      labels={["Rather not", "It was fine", "Good", "Really good", "Loved it"]}
    />
  );
}

// An average, to the nearest tenth.
<Rating label="Average rating" value={4.3} readOnly size="sm" />

// Half steps, and another shape.
<Rating label="How spicy?" shape="soft-burst" color="tertiary" max={3} step={0.5} name="heat" />`,
    props: {
      Rating: [
        { name: "label", type: "string", description: 'Accessible name, like "Rate this recipe". Not shown.' },
        { name: "value / defaultValue", type: "number", default: "0", description: "The rating (controlled / uncontrolled). 0 is not rated. With `readOnly` it can be any fraction." },
        { name: "onValueChange", type: "(value: number) => void", description: "Called when it changes, and at every mark while dragging." },
        { name: "max", type: "number", default: "5", description: "How many marks." },
        { name: "step", type: "1 | 0.5", default: "1", description: "The smallest difference people can choose." },
        { name: "shape", type: '"star" | MaterialShapeName', default: '"star"', description: "What a full mark looks like: a star, or one of the 35 [Material shapes](/docs/components/shape)." },
        { name: "emptyShape", type: '"star" | MaterialShapeName', default: '"circle"', description: "What an empty mark looks like. A read-only rating uses `shape`, so the marks keep their size." },
        { name: "color", type: '"primary" | "secondary" | "tertiary" | "error"', default: '"primary"', description: "Color of the full marks." },
        { name: "size", type: '"sm" | "md" | "lg"', default: '"md"', description: "Mark size: 20, 32 or 48px." },
        { name: "labels", type: "readonly string[]", description: "A word for each whole mark, lowest first, shown beside the rating." },
        { name: "clearable", type: "boolean", default: "true", description: "Pressing the current rating again takes it back to 0." },
        { name: "readOnly", type: "boolean", default: "false", description: "Show a rating instead of asking for one." },
        { name: "formatValue", type: "(value, max) => string", default: '"4 out of 5"', description: "What screen readers hear, for translation." },
        { name: "name / required / disabled", type: "string / boolean", description: "Form field name and states." },
        motionProp,
        className,
      ],
    },
    accessibility: [
      "It’s a radio group: the arrow keys change the rating and screen readers hear “4 out of 5”, with the word from `labels` if there is one.",
      "Number keys set a rating directly. Backspace, Delete or 0 clears it.",
      "A read-only rating is one image with a name like “Average rating: 4.3 out of 5”.",
      "A small rating is under 24px high. Use `md` or larger for one people press.",
    ],
    notes: ["Dragging up or down on a phone still scrolls the page. Only dragging sideways changes the rating."],
  },
  "reaction-button": {
    overview:
      "A Reaction button lets people answer a post, a message or a photo with more than a like. Press it for a like. Hover, or hold it on a phone, and a tray opens with the rest. The icon melts into the one you choose and acts it out: the laugh laughs, the heart beats, the sad one cries. For a score, use [Rating](/docs/components/rating).",
    usage: `import { useState } from "react";
import { ReactionButton, ReactionIcon } from "@/components/expressive/reaction-button";

export function PostActions({ others }: { others: number }) {
  const [reaction, setReaction] = useState<string | null>(null);
  return (
    <ReactionButton
      value={reaction}
      onValueChange={setReaction}
      count={others + (reaction ? 1 : 0)}
    />
  );
}

// Small and without words, for a chat message.
<ReactionButton size="xs" showLabel={false} align="end" />

// One reaction by itself, such as in a list of who reacted.
<ReactionIcon reaction="laugh" className="size-5" />`,
    guides: [
      {
        title: "Your own reactions",
        intro: [
          "A reaction is a shape, a face and a color, so yours morph into each other just like the built-in ones. Pick any [Material shape](/docs/components/shape), one of the faces, and a color role.",
          "To translate the built-in ones or change a word, spread one and give it a new `label`.",
        ],
        code: `import { ReactionButton, reactions } from "@/components/expressive/reaction-button";

<ReactionButton
  reactions={[
    "like",
    { ...reactions.laugh, label: "Too funny" },
    { name: "yum", label: "Yum", shape: "cookie-7", face: "smile", color: "tertiary" },
    { name: "hot", label: "Too hot", shape: "very-sunny", face: "wow", color: "error" },
  ]}
/>`,
        tips: ["A press gives the first one, and its outline is what the button shows before anything is chosen.", "Six fit across a small phone."],
      },
    ],
    props: {
      ReactionButton: [
        { name: "value / defaultValue", type: "string | null", default: "null", description: "Name of the chosen reaction (controlled / uncontrolled), or null for none." },
        { name: "onValueChange", type: "(value: string | null) => void", description: "Called when someone reacts, changes their mind or takes it back." },
        { name: "reactions", type: "(ReactionName | Reaction)[]", default: "all six", description: "What there is to choose from: built-in names, your own, or both. A press gives the first." },
        { name: "count", type: "number", description: "How many people reacted, theirs included. It rolls when it changes." },
        { name: "countFormat", type: "Intl.NumberFormatOptions", description: 'How to print the count, like `{ notation: "compact" }`.' },
        { name: "others", type: "Record<string, number>", description: "What other people chose, like `{ laugh: 2, love: 1 }`, for the count. Without the word their icons show too, and a press joins the most popular one." },
        { name: "showLabel", type: "boolean", default: "true", description: "Show the word beside the icon. Without it, screen readers still get it." },
        { name: "variant", type: '"tonal" | "outlined" | "text"', default: '"tonal"', description: "The container before anything is chosen. After that, tonal and outlined take the reaction’s color." },
        { name: "size", type: '"xs" | "sm" | "md" | "lg"', default: '"sm"', description: "32, 40, 56 or 96px high, like a [Button](/docs/components/button)." },
        { name: "side / align", type: '"top" | "bottom" / "start" | "center" | "end"', default: '"top" / "start"', description: "Where the tray opens. It moves when there’s no room." },
        { name: "holdTarget", type: "RefObject<HTMLElement>", description: "Holding this with a finger opens the tray too, such as the photo the button belongs to." },
        { name: "trayLabel", type: "string", default: '"Choose a reaction"', description: "Accessible name of the tray and of the button that opens it from the keyboard." },
        { name: "disabled", type: "boolean", default: "false", description: "No reacting, and no tray." },
        motionProp,
        className,
      ],
      ReactionIcon: [
        { name: "reaction", type: "ReactionName | Reaction", description: "Which one. Change it and the icon melts into the new one." },
        { name: "outlined", type: "boolean", default: "false", description: "Only the outline, in the color of the text around it." },
        { name: "energy", type: "number", default: "0", description: "How lively it is by itself, from 0 (still) to 1. It acts out a change either way." },
        motionProp,
        className,
      ],
      Reaction: [
        { name: "name", type: "string", description: "What `value` is when it’s chosen." },
        { name: "label", type: "string", description: "The word on the button and above the tray." },
        { name: "shape", type: '"thumb" | MaterialShapeName', description: "Its body." },
        { name: "face", type: '"none" | "cuff" | "smile" | "laugh" | "wow" | "sad" | "angry"', default: '"none"', description: "Its face. `cuff` is the line across the thumb." },
        { name: "move", type: '"cheer" | "beat" | "laugh" | "gasp" | "weep" | "fume"', default: "goes with the face", description: "What it does when it’s chosen or pointed at." },
        { name: "color", type: '"primary" | "secondary" | "tertiary" | "error"', default: '"primary"', description: "Its color role." },
      ],
    },
    accessibility: [
      "The button is a toggle: Enter or Space likes, and pressing again takes it back. Screen readers hear the reaction’s word and whether it’s pressed.",
      "Arrow up or down opens the tray and moves focus into it. The arrow keys go along it, Enter chooses and Escape closes.",
      "Next to it is a small button that opens the tray, hidden until it has focus. That’s how people find the tray with a screen reader.",
      "On a phone, hold the button, slide to a reaction and let go. Or let go first and then tap one.",
      "With reduced motion, reactions change at once and stand still.",
    ],
    notes: ["`count` is yours to add up. Include the person’s own reaction, and it rolls when they react."],
  },
  "message-bubble": {
    overview:
      "Message bubbles show what people say to each other: a group chat, a shop answering a question, comments beside a document. Bubbles from one person sit together, with small corners where they meet. Hover a message, or hold it on a phone, to react to it. For a chat with an assistant, use [Message](/docs/components/message), which is made for long, streamed replies.",
    usage: `import { Avatar } from "@/components/expressive/avatar";
import { Bubble, BubbleContent, BubbleGroup, BubbleReactions, BubbleStatus, BubbleThread } from "@/components/expressive/message-bubble";

<BubbleThread aria-label="Chat with Maya">
  <BubbleGroup name="Maya Chen" time="18:20" avatar={<Avatar size="sm" alt="Maya Chen" />}>
    <Bubble>
      <BubbleContent>He’s at the door again.</BubbleContent>
      <BubbleReactions value={reaction} onValueChange={setReaction} others={{ laugh: 2 }} />
    </Bubble>
  </BubbleGroup>

  <BubbleGroup align="end" name="You" footer={<BubbleStatus status="seen" />}>
    <Bubble>
      <BubbleContent>That’s the pizza. I think.</BubbleContent>
    </Bubble>
  </BubbleGroup>
</BubbleThread>`,
    guides: [
      {
        title: "A chat that scrolls",
        intro: [
          "The thread doesn’t scroll by itself. Put it in a [Conversation](/docs/components/conversation), which opens at the latest message, keeps to it, and lets go when someone scrolls up.",
          "Put what one person says in a row in one group. A new bubble then springs up at the end, and the ones above make room. Older messages that you load at the top just appear.",
        ],
        code: `<Conversation labels={{ log: "Cabin weekend" }}>
  <BubbleThread className="mt-auto p-4">
    <BubbleNotice>Friday</BubbleNotice>
    {runs.map((run) => (
      <BubbleGroup key={run[0].id} name={run[0].author} avatar={…}>
        {run.map((message) => (
          <Bubble key={message.id}>
            <BubbleContent>{message.text}</BubbleContent>
          </Bubble>
        ))}
      </BubbleGroup>
    ))}
  </BubbleThread>
  <ConversationScrollButton />
</Conversation>`,
        tips: ["Leave out the thread’s own `aria-label` here: the Conversation already has the name."],
      },
      {
        title: "Typing",
        intro: ["Show the dots with `typing`. When the message arrives, turn it off in the same bubble, and the dots grow into the text."],
        code: `<Bubble key={message.id}>
  <BubbleContent typing={!message.text} typingLabel="Maya is typing">
    {message.text}
  </BubbleContent>
</Bubble>`,
        tips: ["Keep the same `key`. With another one it’s a new bubble, and the dots disappear instead."],
      },
      {
        title: "Photos and videos",
        intro: [
          "BubbleGallery shows one photo as it is and up to four in a grid. With more than four, the last one says how many are left.",
          "Pressing one opens it in full screen: the photo grows out of the chat, with the others beside it. Swipe, use the arrow keys or press a small picture for another one. Pull it down, press Escape or press beside it, and it shrinks back into the chat.",
        ],
        code: `<Bubble>
  <BubbleGallery
    items={[
      { src: "/porch.jpg", alt: "The view from the porch" },
      { src: "/lake.jpg", alt: "The lake at dawn", thumbnail: "/lake-small.jpg" },
      { src: "/arrival.mp4", alt: "Driving up to the cabin", type: "video" },
    ]}
  />
  <BubbleContent>This is what you see from the porch.</BubbleContent>
</Bubble>`,
        tips: [
          "Give large photos a `thumbnail`. The chat loads that one, and the full photo comes when it’s opened.",
          "Do you have a viewer already? `onOpen` gets the index of the pressed photo and opens yours instead.",
          "BubbleMedia is for anything else edge to edge, like a map.",
        ],
      },
      {
        title: "Replies and actions",
        intro: [
          "Everything in a message is optional, and goes in this order.",
          "`to` is the `id` of the Bubble being answered. Pressing the quote goes there and lights that message up for a moment.",
        ],
        code: `<Bubble>
  <BubbleGallery items={[{ src: photo, alt: "The view from the porch" }]} />
  <BubbleContent>
    <BubbleReply name="You" to="message-12">Send a photo!</BubbleReply>
    This is what you see from the porch.
  </BubbleContent>
  <BubbleReactions others={{ love: 2, wow: 1 }} />
  <BubbleActions>
    <BubbleAction label="Reply" onClick={reply}><ReplyIcon /></BubbleAction>
  </BubbleActions>
</Bubble>`,
        tips: [
          "Answering a photo? Show it beside the quoted text with `media`, or put an icon there for a file or a voice message.",
          "Is the answered message not loaded yet? Give BubbleReply an `onClick` that loads it and then calls `goToBubble(id)`, which is also handy for search results.",
          "There’s room for two actions on a phone. Put more of them in a [Menu](/docs/components/menu).",
          "A few emoji by themselves are shown large, without a bubble.",
        ],
      },
      {
        title: "Suggested answers",
        intro: ["Give the content a `render` and it’s a link or a button that looks like a bubble."],
        code: `<Bubble align="end" variant="outlined">
  <BubbleContent render={<button type="button" onClick={accept} />}>
    Yes, until Saturday
  </BubbleContent>
</Bubble>`,
      },
    ],
    props: {
      BubbleThread: [{ name: "aria-label", type: "string", description: "Names the chat and makes it a log. Leave it out inside a Conversation." }, className],
      BubbleGroup: [
        { name: "align", type: '"start" | "end"', default: '"start"', description: "`end` for the person using your app, `start` for everyone else." },
        { name: "name", type: "string", description: "Who wrote it. On the `end` side it’s only read out." },
        { name: "time", type: "ReactNode", description: "Beside the name." },
        { name: "avatar", type: "ReactNode", description: 'Usually an [Avatar](/docs/components/avatar) with `size="sm"`. It keeps to the last bubble, also while a long group scrolls by.' },
        { name: "footer", type: "ReactNode", description: "Under the last bubble, like a BubbleStatus or the avatars of who has seen it." },
        motionProp,
        className,
      ],
      Bubble: [
        { name: "variant", type: '"filled" | "tonal" | "surface" | "outlined" | "plain"', default: '"filled" / "surface"', description: "Filled at the end, surface at the start." },
        { name: "align", type: '"start" | "end"', default: "the group’s", description: "For a bubble outside a group." },
        motionProp,
        className,
      ],
      BubbleContent: [
        { name: "typing", type: "boolean", description: "Shows three dots. Turn it off and they grow into the message." },
        { name: "typingLabel", type: "string", default: '"Typing"', description: "What screen readers say for the dots." },
        { name: "render", type: "ReactElement", description: "Makes the bubble a link or a button." },
        className,
      ],
      BubbleGallery: [
        { name: "items", type: "MediaItem[]", description: "The photos and videos of one message: `src`, `alt`, and if you like `type: \"video\"` and a smaller `thumbnail`." },
        { name: "onOpen", type: "(index: number) => void", description: "Opens them yourself, instead of in the full-screen viewer that comes with it." },
        { name: "labels", type: "Partial<BubbleGalleryLabels>", description: "The words in the viewer, for translation." },
        motionProp,
        className,
      ],
      BubbleMedia: [{ name: "children", type: "ReactNode", description: "Anything edge to edge, like a map." }, className],
      BubbleReply: [
        { name: "name", type: "string", description: "Who is being answered." },
        { name: "media", type: "ReactNode", description: "What that message shows, in small: an `<img>`, a `<video>` or an icon." },
        { name: "to", type: "string", description: "The `id` of the Bubble being answered. Makes this a button that goes there and lights it up." },
        { name: "onClick", type: "(event) => void", description: "Do something else, such as loading that message first. Makes it a button too." },
        className,
      ],
      BubbleReactions: [
        { name: "value / defaultValue", type: "string | null", default: "null", description: "The person’s own reaction." },
        { name: "onValueChange", type: "(value: string | null) => void", description: "Called when they react, change their mind or take it back." },
        { name: "others", type: "Record<string, number>", description: "What everyone else chose, like `{ laugh: 2, love: 1 }`." },
        { name: "reactions", type: "(ReactionName | Reaction)[]", default: "all six", description: "What there is to choose from. See [Reaction button](/docs/components/reaction-button)." },
        { name: "children", type: "ReactNode", description: "Your own content instead, such as emoji. Give it an `aria-label`." },
        className,
      ],
      BubbleAction: [
        { name: "label", type: "string", description: "Accessible name, also shown as a tooltip." },
        { name: "onClick", type: "(event) => void", description: "Does it. Other [Button](/docs/components/button) props work too." },
        motionProp,
      ],
      BubbleStatus: [
        { name: "status", type: '"sending" | "sent" | "delivered" | "seen" | "failed"', description: "Where the message is. The ticks draw themselves as it changes." },
        { name: "label", type: "string", description: "Your own word, like “Seen at 18:24”." },
        { name: "showLabel", type: "boolean", default: "true", description: "Show the word beside the ticks. Without it, screen readers still get it." },
        { name: "onRetry", type: "() => void", description: "Offers to send a failed message again." },
        { name: "retryLabel", type: "string", default: '"Try again"', description: "The word on that button." },
        motionProp,
        className,
      ],
    },
    accessibility: [
      "Each group is named after who wrote it, and the person’s own as well. Avatars beside a name are skipped, so nobody is announced twice.",
      "New messages are read out as they arrive. Typing isn’t: the message is marked as busy until it’s there.",
      "Reactions and actions show up when they get focus, so Tab reaches them without hovering. Arrow up or down opens the tray.",
      "On a phone, hold a message to react to it, and tap it to see its actions.",
      "Every photo is a button named by its `alt`. The full-screen viewer is a dialog named after who sent them. It says which photo you’re at, and gives the focus back to the photo you closed.",
      "Going to an answered message moves focus there too, so Tab and screen readers go on from it.",
      "A failed message is announced right away. Other changes of status stay quiet.",
      "With reduced motion, new messages, reactions and opened photos are simply there.",
    ],
    notes: ["BubbleNotice is for what isn’t a message: a date, or that someone joined."],
  },
  "message-input": {
    overview:
      "Message input is where people write to each other: in a chat, under a document, to a shop. The field grows with the text and takes photos, videos and files. It can also mention people, answer a message and record a voice message. It goes with [Message bubble](/docs/components/message-bubble). For writing to an assistant, use [Prompt input](/docs/components/prompt-input).",
    usage: `import { MessageInput } from "@/components/expressive/message-input";

<MessageInput
  onSend={({ text, files, mentions, voice }) => send({ text, files, mentions, voice })}
  mentions={[{ trigger: "@", label: "People", items: [{ value: "maya", label: "Maya Chen" }] }]}
  maxSize={25e6}
  voice
/>`,
    guides: [
      {
        title: "What you can attach",
        intro: [
          "People add files with the plus button, paste them or drop them. The plus opens a menu with “Photos and videos” and “File”, because phones have a gallery for one and a file browser for the other.",
          "`accept` works like the one on an input. With only one kind left, the plus goes straight there. `accept={false}` leaves attachments out.",
        ],
        code: `<MessageInput accept="image/*" maxFiles={3} maxSize={10e6} onSend={send} />
<MessageInput accept={false} label="Comment" onSend={comment} />

// Take files that are dropped anywhere in the chat.
<section ref={chat}>
  …
  <MessageInput dropTarget={chat} onSend={send} />
</section>`,
        tips: [
          "Files that are too large or of the wrong kind are refused by name, under the field.",
          "Check files again on your server. `accept` and `maxSize` only help people, and anyone can get around them.",
        ],
      },
      {
        title: "Sending",
        intro: [
          "`onSend` gets everything at once, and the field is empty again right away. Show the message immediately and upload its files from there, with a [BubbleStatus](/docs/components/message-bubble) that says how it’s going.",
          "To save time, start uploading as soon as a file is attached, with `onFilesChange`.",
        ],
        code: `async function send(message: OutgoingMessage) {
  const id = show({ ...message, status: "sending" });
  try {
    await Promise.all(message.files.map(upload));
    update(id, { status: "sent" });
  } catch {
    update(id, { status: "failed" });
  }
}`,
        tips: ["Hand the photos and videos to [BubbleGallery](/docs/components/message-bubble), which shows them in a grid and opens them in full screen.", "For a draft per chat, use `value` and `onValueChange` with a `key` per chat. The new `key` also clears the attachments."],
      },
      {
        title: "Mentions",
        intro: [
          "Give every character its own list: people for @, channels for #. The message arrives as plain text, and `mentions` says who is in it and where, so you know who to notify and what to make bold.",
          "It takes the same `sources` as [Mentions](/docs/components/mentions), so it can also search on your server.",
        ],
        code: `<MessageInput
  mentions={[
    { trigger: "@", label: "People", items: people },
    { trigger: "#", label: "Channels", items: channels },
  ]}
  onSend={({ text, mentions }) => {
    // "Thanks @Maya Chen!" → [{ trigger: "@", item: { value: "maya", … }, start: 7, end: 17 }]
    notify(mentions.map(({ item }) => item.value));
  }}
/>`,
      },
      {
        title: "Answering a message",
        intro: [
          "Pass the message that’s being answered as `reply`. It opens above the text and the field gets the focus. Escape or its close button calls `onReplyDismiss`.",
          "`media` shows what was in that message: its photo, a frame of its video, or an icon for a file or a voice message. BubbleReply takes the same, for the quote in the chat.",
        ],
        code: `const [answering, setAnswering] = useState<Message | null>(null);

<BubbleAction label="Reply" onClick={() => setAnswering(message)}>…</BubbleAction>

<MessageInput
  reply={answering && {
    name: answering.author,
    text: answering.text ?? "Photo",
    media: answering.photo && <img src={answering.photo} alt="" />,
  }}
  onReplyDismiss={() => setAnswering(null)}
  onSend={(message) => {
    send({ ...message, replyTo: answering?.id });
    setAnswering(null);
  }}
/>`,
      },
      {
        title: "Voice messages",
        intro: [
          "With `voice`, the button is a microphone while there’s nothing to send. Press it to record, and again to send. The recording goes out on its own, as `voice` with the file, its length and how loud it was over time, to draw a waveform with.",
        ],
        code: `<MessageInput
  voice
  onSend={({ voice }) => {
    if (voice) upload(voice.file); // voice.duration, voice.levels
  }}
/>`,
        tips: ["The browser asks for permission the first time. The microphone only works over HTTPS and on localhost.", "Chrome and Firefox record WebM or Ogg, and Safari records MP4. Convert them on your server if you need one format."],
      },
      {
        title: "Buttons of your own",
        intro: ["`tools` go at the end of the field and `menu` items under the plus. Inside them, `useMessageInput` reaches the text and the files."],
        code: `function EmojiButton() {
  const { insert } = useMessageInput();
  return <EmojiPicker onPick={(emoji) => insert(emoji)} />;
}

<MessageInput
  tools={<EmojiButton />}
  menu={<MenuItem icon={<PinIcon />} onClick={shareLocation}>Location</MenuItem>}
  onSend={send}
/>`,
      },
    ],
    props: {
      MessageInput: [
        { name: "onSend", type: "(message: OutgoingMessage) => void", description: "Gets `text`, `files`, `mentions` and, for a recording, `voice`. The field empties itself afterwards." },
        { name: "value / defaultValue", type: "string", description: "The text. Leave both out and the field looks after itself." },
        { name: "onValueChange", type: "(value: string) => void", description: "Called while typing, and with an empty string after sending. A good place to tell others that someone is typing." },
        { name: "label", type: "string", default: '"Message"', description: "The name for screen readers, and the placeholder unless you give another." },
        { name: "maxRows", type: "number", default: "6", description: "How many lines it grows to before it scrolls." },
        { name: "accept", type: "string | false", default: '"*"', description: "What can be attached, like an input’s `accept`. `false` leaves attachments out." },
        { name: "maxSize", type: "number", description: "The largest file, in bytes." },
        { name: "maxFiles", type: "number", description: "How many files fit in one message." },
        { name: "onFilesChange", type: "(files: File[]) => void", description: "Called when files are attached or removed, to start uploading early." },
        { name: "dropTarget", type: "RefObject<HTMLElement>", default: "the input", description: "Take files dropped anywhere in this element." },
        { name: "mentions", type: "MentionSource[]", description: "What can be mentioned, one entry per character. See [Mentions](/docs/components/mentions)." },
        { name: "reply", type: "{ name: string; text?: ReactNode; media?: ReactNode } | null", description: "The message being answered, above the text. `media` is its photo in small, or an icon." },
        { name: "onReplyDismiss", type: "() => void", description: "Called by the reply’s close button and by Escape." },
        { name: "voice", type: "boolean", default: "false", description: "Offer to record a voice message while there’s nothing else to send." },
        { name: "menu", type: "ReactNode", description: "More MenuItems under the plus." },
        { name: "tools", type: "ReactNode", description: "Buttons at the end of the field, like emoji." },
        { name: "enterSends", type: "boolean", default: "not on touch screens", description: "What a plain Enter does. Ctrl or ⌘ with Enter always sends, and Shift+Enter is always a new line." },
        { name: "labels", type: "Partial<MessageInputLabels>", description: "Every word in it, for translation." },
        motionProp,
        className,
      ],
      "useMessageInput()": [
        { name: "insert", type: "(text: string) => void", description: "Puts text where the caret is. Undo works." },
        { name: "addFiles", type: "(files: Iterable<File>) => void", description: "Attaches files, with the same checks as any other." },
        { name: "openFileDialog", type: "(accept?: string) => void", description: "Opens the file picker, for one kind of file if you like." },
        { name: "focus", type: "() => void", description: "Moves the focus to the text." },
        { name: "disabled", type: "boolean", description: "Whether the input is disabled." },
      ],
    },
    accessibility: [
      "It’s a real textarea in a form. Other props, like `autoFocus`, `maxLength` or a `ref`, go to the textarea.",
      "Enter never sends in the middle of writing Japanese, Chinese or Korean, where it confirms a word.",
      "On a touch screen Enter starts a new line, and the send button keeps the keyboard open.",
      "Attached files are a list with their names. Each has its own button to remove it, and the focus moves on to the next one.",
      "Added files, refused files and the start of a recording are announced.",
      "Escape stops a recording or a reply, and leaves a dialog around it open.",
      "With reduced motion, the field changes size at once and the plane stays on the ground.",
    ],
    notes: ["It’s a `<form>`, so don’t put it inside another one."],
  },
  select: {
    overview:
      "Use Select for a short, fixed list of choices. When people would have to scroll to find theirs, use [Combobox](/docs/components/combobox) instead. Pass `multiple` to keep the menu open while people toggle options. Selected labels wrap onto a new line as the field fills up.",
    usage: `import { Select } from "@/components/expressive/select";

export function TaskFields() {
  return (
    <div className="grid gap-5">
      <Select
        label="Priority"
        name="priority"
        variant="soft"
        defaultValue="high"
        items={[
          { value: "low", label: "Low" },
          { value: "medium", label: "Medium" },
          { value: "high", label: "High" },
        ]}
      />
      <Select
        label="Labels"
        name="labels"
        variant="outlined"
        labelPlacement="outside"
        placeholder="Add labels"
        multiple
        defaultValue={["design", "frontend"]}
        items={[
          { value: "design", label: "Design" },
          { value: "frontend", label: "Frontend" },
          { value: "mobile", label: "Mobile" },
        ]}
      />
    </div>
  );
}`,
    props: {
      Select: [
        { name: "label", type: "string", description: "Visible name for the field." },
        { name: "items", type: "readonly SelectItemData<Value>[]", description: "Each option has a unique value, a label and optional icon and disabled fields." },
        { name: "multiple", type: "boolean", default: "false", description: "Toggle several options. With items, selections appear as chips." },
        { name: "value / defaultValue", type: "Value | null or readonly Value[]", description: "Controlled or initial selection. Use an array for multiple selection." },
        { name: "onValueChange", type: "(value, eventDetails) => void", description: "Receives a single value or null, or an array in multiple mode." },
        { name: "variant", type: '"filled" | "outlined" | "soft" | "pill" | "underlined"', default: '"filled"', description: "Surface and outline style, matching TextField." },
        { name: "size", type: '"sm" | "md" | "lg"', default: '"md"', description: "Field height and spacing." },
        { name: "labelPlacement", type: '"inside" | "outside"', default: '"inside"', description: "Float the label inside the field or keep it above the control." },
        { name: "placeholder", type: "ReactNode", description: "Hint for an empty value. Inside labels reveal it on keyboard focus or when opened." },
        { name: "leadingIcon", type: "ReactNode", description: "Fixed icon in the field. Overrides the selected option’s icon in single mode." },
        { name: "name / required", type: "string / boolean", description: "Form field name and required constraint." },
        { name: "disabled / readOnly", type: "boolean", description: "Disable interaction or prevent changes while keeping the value in form submissions." },
        { name: "supportingText / errorText / invalid", type: "ReactNode / ReactNode / boolean", description: "Show helper text or replace it with an error when invalid." },
        { name: "children", type: "ReactNode", description: "Compose SelectItem, SelectGroup, SelectGroupLabel and SelectSeparator. Keep items for the labels shown in the field." },
        { name: "portalContainer", type: "HTMLElement | ShadowRoot | ref", default: "document.body", description: "Mount the menu inside a scoped theme or dialog." },
        motionProp,
        className,
      ],
      SelectItem: [
        { name: "value", type: "unknown", description: "The option's value." },
        { name: "icon", type: "ReactNode", description: "Decorative icon beside the menu label." },
        { name: "disabled", type: "boolean", description: "Disables the option." },
      ],
    },
    notes: [
      "Read multiple selections with `formData.getAll(\"labels\")`. Each selection submits under the same field name.",
      "The outlined variant leaves a gap in the border for the label. Existing uses of `labelBackground` can drop that prop.",
    ],
    accessibility: [
      "Type to jump to an option, or use the arrow keys and Enter to choose. Escape closes the menu and returns focus to the field.",
      "A check mark identifies each selected option. Helper and error text are associated with the trigger.",
    ],
  },
  pagination: {
    overview:
      "Pagination moves through pages of results. The current page is a tonal pill, and long ranges collapse into ellipses around it. Pages are buttons by default; pass `getHref` to make them links, which suits pages people share or open in new tabs.",
    usage: `import { Pagination } from "@/components/expressive/pagination";

<Pagination page={page} pageCount={20} onPageChange={setPage} />

// As links
<Pagination page={page} pageCount={20} getHref={(n) => \`?page=\${n}\`} />`,
    props: {
      Pagination: [
        { name: "page", type: "number", description: "Current page, 1-based." },
        { name: "pageCount", type: "number", description: "Total pages." },
        { name: "onPageChange", type: "(page: number) => void", description: "Called when a page is chosen." },
        { name: "getHref", type: "(page: number) => string", description: "Render pages as links to these URLs." },
        { name: "siblingCount", type: "number", default: "1", description: "Pages shown on each side of the current one." },
        { name: "labels", type: "{ previous?, next?, page? }", description: "Accessible labels, for translation." },
        { name: "aria-label", type: "string", default: '"Pagination"', description: "Name of the navigation landmark." },
      ],
    },
    accessibility: [
      "A `<nav>` landmark; every control is labelled (\"Page 4\", \"Next page\"), and the current page has `aria-current=\"page\"`.",
      "Previous and next disable at the ends; ellipses are hidden from screen readers.",
    ],
    notes: ["`paginationRange(page, pageCount, siblingCount)` is exported if you want the same page list in your own layout."],
  },
  sidebar: {
    whenToUse:
      "Use a sidebar when people switch between groups of destinations and need account controls or a workspace picker close at hand. For a handful of top-level destinations on a wide screen, use a [navigation rail](/docs/components/navigation-rail). For a panel that opens over the page, use a [navigation drawer](/docs/components/navigation-drawer).",
    overview:
      "The sidebar is the persistent side panel of an app layout: a header, scrolling navigation in groups, and a footer. On wide screens it collapses to an 80px icon rail, where labels become tooltips and the active indicator matches the navigation rail, or slides away entirely. Three looks: flush to the edge, a floating card, or inset, where the main area becomes the card. Below 768px it becomes a modal drawer you can swipe closed. ⌘B or Ctrl+B toggles it, and the expanded state is remembered.",
    usage: `import Link from "next/link";
import {
  Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarHeader, SidebarInset,
  SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarProvider, SidebarTrigger,
} from "@/components/expressive/sidebar";

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <SidebarProvider>
      <Sidebar>
        <SidebarHeader><Logo /></SidebarHeader>
        <SidebarContent>
          <SidebarGroup label="Mail">
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton render={<Link href="/inbox" />} icon={<InboxIcon />} badge="24" active>
                  Inbox
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroup>
          <SidebarGroup label="Labels" collapsible>…</SidebarGroup>
        </SidebarContent>
        <SidebarFooter><Account /></SidebarFooter>
      </Sidebar>
      <SidebarInset>
        <header><SidebarTrigger /></header>
        {children}
      </SidebarInset>
    </SidebarProvider>
  );
}`,
    props: {
      SidebarProvider: [
        { name: "defaultOpen", type: "boolean", default: "true", description: "Expanded on wide screens when nothing is remembered yet." },
        { name: "open / onOpenChange", type: "boolean", description: "Control the wide-screen state." },
        { name: "storageKey", type: "string | null", default: '"expressive:sidebar"', description: "Where the state is remembered (localStorage); `null` turns it off." },
        { name: "keyboardShortcut", type: "string | false", default: '"b"', description: "Toggle with ⌘ / Ctrl and this key; ignored while typing in a field." },
        { name: "width / collapsedWidth", type: "string", default: '"18rem" / "5rem"', description: "Expanded and icon-rail widths." },
      ],
      Sidebar: [
        { name: "collapsible", type: '"icon" | "offcanvas" | "none"', default: '"icon"', description: "Collapse to an icon rail, slide away, or stay put." },
        { name: "variant", type: '"standard" | "floating" | "inset"', default: '"standard"', description: "`standard`: flush to the edge. `floating`: the sidebar is a rounded card. `inset`: the sidebar blends into the page and `SidebarInset` becomes a raised rounded card beside it." },
        { name: "side", type: '"left" | "right"', default: '"left"', description: "Which edge it sits on (and swipes toward on phones)." },
        { name: "aria-label", type: "string", default: '"Sidebar"', description: "Names the drawer on narrow screens." },
      ],
      SidebarMenuButton: [
        { name: "href / render", type: "string / ReactElement", description: "A link (your router's `Link` via `render`), or `render={<button type=\"button\" />}` for an action." },
        { name: "icon / activeIcon", type: "ReactNode", description: "Icon, and an optional filled one for the active state." },
        { name: "active", type: "boolean", description: "The current page: indicator and `aria-current=\"page\"`." },
        { name: "badge", type: "ReactNode", description: "Trailing text such as a count; a dot in the icon rail." },
        { name: "tooltip", type: "string", description: "Tooltip in the icon rail. Defaults to the label when it's text." },
      ],
      SidebarGroup: [
        { name: "label", type: "ReactNode", description: "Section title, hidden in the icon rail." },
        { name: "collapsible / defaultOpen", type: "boolean", description: "Open and close the section from its title. The icon rail always shows its items." },
        { name: "action", type: "ReactNode", description: "Something after the title, like an add button." },
      ],
      "useSidebar()": [
        { name: "open / setOpen", type: "", description: "Wide-screen state." },
        { name: "openMobile / setOpenMobile", type: "", description: "The drawer on narrow screens." },
        { name: "toggle()", type: "", description: "Toggles whichever applies to the current width." },
      ],
      "Other parts": [
        { name: "SidebarHeader / SidebarFooter", type: "", description: "Fixed top and bottom areas." },
        { name: "SidebarContent", type: "", description: "The scrolling middle, rendered as the `<nav>` landmark (`aria-label` defaults to \"Main\")." },
        { name: "SidebarMenuSub / SidebarMenuSubButton", type: "", description: "Nested destinations, hidden in the icon rail." },
        { name: "SidebarTrigger", type: "", description: "The toggle button (an icon `Button`; takes its size and variant props)." },
        { name: "SidebarInset", type: "", description: "The `<main>` area beside the sidebar; a raised rounded card with the `inset` variant." },
        { name: "useSidebarRail()", type: "", description: "Whether this sidebar is the icon rail. For header and footer content, prefer fading text with `group-data-[collapsible=icon]/sidebar:opacity-0` and keeping icons 40px from the edge, so nothing jumps." },
      ],
    },
    accessibility: [
      "The menu is a `<nav>` landmark of links; the current one has `aria-current=\"page\"`.",
      "In the icon rail, labels stay in each link's accessible name and show as tooltips on hover and focus.",
      "When an off-canvas sidebar slides away it becomes `inert`, so Tab skips it.",
      "On narrow screens it's a modal drawer: focus is trapped, Escape or a swipe closes it, and focus returns to the trigger.",
      "The trigger reports `aria-expanded`; the shortcut is ignored in text fields, where ⌘B means bold.",
    ],
    notes: [
      "The wide/narrow switch is Tailwind's `md` breakpoint (768px).",
      "Collapsing never moves an icon: items keep their layout and shrink to a 56px pill around it, labels fade, and group titles and sub-items fold away. Line up your own header and footer icons 40px from the edge (12px of `SidebarHeader` padding plus 12px of your own) to match.",
      "The remembered state is restored after hydration, so a server-rendered page can briefly show the default. Pass `open` from a cookie if you need it exact on first paint.",
    ],
  },
  "scroll-area": {
    overview:
      "A scroll area keeps native scrolling (wheel, touch momentum, keyboard, find-in-page) and replaces the browser's scrollbars with slim overlay ones that appear while you scroll or hover, and widen under the pointer. `fade` softens the edges that have more content past them, which suits chat logs, long lists and rows of cards. Give it a height, or let a flex parent size it.",
    usage: `import { ScrollArea } from "@/components/expressive/scroll-area";

<ScrollArea fade className="h-72 rounded-shape-large bg-surface-container-low">
  {tracks.map((track) => <TrackRow key={track.id} track={track} />)}
</ScrollArea>

<ScrollArea orientation="horizontal" fade>
  <div className="flex w-max gap-3">{cards}</div>
</ScrollArea>

// No scrollbar: the faded edge shows there's more.
<ScrollArea orientation="horizontal" fade scrollbar={false}>
  <div className="flex w-max gap-3">{cards}</div>
</ScrollArea>`,
    props: {
      ScrollArea: [
        { name: "orientation", type: '"vertical" | "horizontal" | "both"', default: '"vertical"', description: "Which way it scrolls." },
        { name: "scrollbar", type: "boolean", default: "true", description: "Show the scrollbar while scrolling or hovering. Without it, touch, wheel and keyboard still scroll." },
        { name: "fade", type: "boolean", default: "false", description: "Fade the content out at edges with more to scroll to." },
        { name: "viewportRef", type: "Ref<HTMLDivElement>", description: "The element that scrolls, for `scrollTo()` or scroll listeners." },
        { name: "contentRef", type: "Ref<HTMLDivElement>", description: "The element wrapping the content, e.g. to observe its size." },
        { name: "viewportProps", type: "object", description: "Props for the viewport: `role`, `aria-label`, `className`…" },
        className,
      ],
      ScrollBar: [{ name: "orientation", type: '"vertical" | "horizontal"', default: '"vertical"', description: "For composing Base UI's scroll area parts yourself." }],
    },
    accessibility: [
      "Scrolling is native, so keyboard scrolling, screen reader navigation and find-in-page work as usual.",
      "The viewport is focusable when it overflows, and the whole area shows the focus ring while it has keyboard focus.",
      "Name the viewport through `viewportProps` (`aria-label`) when the scrolling region needs a name of its own.",
      "With `scrollbar={false}` there is nothing to drag, and a plain mouse wheel only scrolls up and down. Keep `fade` on, and give sideways content another way through, like buttons.",
    ],
    notes: ["Right-to-left works by itself: the scrollbar and the fade follow `dir` on the page or on any element around the area."],
  },
  popover: {
    overview:
      "A popover is a small surface anchored to a trigger, for content that's more than a tooltip and less than a dialog: a share sheet, a filter panel, details on demand. Unlike a menu it can hold anything, including form fields. Material 3 has no popover of its own, so this one uses the menu's container, corners, elevation and spring motion.",
    usage: `import { Popover, PopoverClose, PopoverContent, PopoverDescription, PopoverTitle, PopoverTrigger } from "@/components/expressive/popover";

<Popover>
  <PopoverTrigger render={<Button variant="tonal" />}>Share</PopoverTrigger>
  <PopoverContent>
    <PopoverTitle>Share this page</PopoverTitle>
    <PopoverDescription>Anyone with the link can view it.</PopoverDescription>
    <PopoverClose render={<Button variant="text" />}>Done</PopoverClose>
  </PopoverContent>
</Popover>`,
    props: {
      Popover: [
        { name: "open / defaultOpen", type: "boolean", description: "Open state (controlled / uncontrolled)." },
        { name: "onOpenChange", type: "(open: boolean) => void", description: "Called when it opens or closes." },
        { name: "modal", type: 'boolean | "trap-focus"', default: "false", description: "Lock scrolling and outside interaction while open." },
      ],
      PopoverTrigger: [
        { name: "render", type: "ReactElement", description: "Render as your own button, e.g. `<Button />` or `<Button size=\"icon\" aria-label=… />`." },
        { name: "openOnHover", type: "boolean", description: "Also open on hover, after `delay` ms." },
      ],
      PopoverContent: [
        { name: "side", type: '"top" | "bottom" | "left" | "right" | "inline-start" | "inline-end"', default: '"bottom"', description: "Preferred side; it flips when there's no room." },
        { name: "align", type: '"start" | "center" | "end"', default: '"center"', description: "Alignment along the trigger." },
        { name: "sideOffset", type: "number", default: "8", description: "Gap to the trigger in px." },
        motionProp,
        className,
      ],
      "PopoverTitle / PopoverDescription / PopoverClose": [{ name: "…", type: "", description: "Title and description name and describe the popup; Close is a button that closes it (use `render` for your own)." }],
    },
    accessibility: [
      "The popup is a dialog named by `PopoverTitle` and described by `PopoverDescription`.",
      "Focus moves into the popup when it opens and back to the trigger when it closes; Escape and clicking outside close it.",
      "The trigger reports `aria-expanded` and `aria-haspopup`.",
    ],
  },
  "voice-orb": {
    overview: "Visualize speech as a twisting ribbon or a sphere of colored fog. Preview the animation with a recording, or try any state or color before turning on the microphone.",
    usage: `"use client";

import { VoiceOrb, useVoiceSession } from "@/components/expressive/voice-orb";

export function MicCheck() {
  const { state, analyser, error, start, stop } = useVoiceSession();
  return <>
    <VoiceOrb color="#638aff" state={state} analyser={analyser} />
    <button type="button" onClick={() => state === "idle" ? start() : stop()}>
      {state === "idle" ? "Test microphone" : state === "connecting" ? "Cancel" : "Stop"}
    </button>
    <span role="status">{error || state}</span>
  </>;
}`,
    props: {
      VoiceOrb: [
        { name: "variant", type: '"fog" | "ribbon"', default: '"fog"', description: "Choose swirling fog or a loop of fine strands that opens and twists with speech." },
        { name: "state", type: '"idle" | "connecting" | "listening" | "thinking" | "talking" | "speaking"', default: '"idle"', description: "Talking and speaking are aliases. With no audio source, they show a soft speech rhythm. Pass level={0} for silence." },
        { name: "color", type: "string", default: '"#638aff"', description: "CSS color for the fog or starting hue of the ribbon." },
        { name: "interactive", type: "boolean", default: "true", description: "Move the pointer to stir the fog or tilt the ribbon. Tap to scatter the fog or send a ripple around the loop. Interaction never starts the microphone." },
        { name: "level", type: "number", description: "Amplitude from 0 to 1. Omit for the built-in talking rhythm." },
        { name: "analyser", type: "AnalyserNode", description: "Live Web Audio input. Takes precedence over spectrum and level." },
        { name: "spectrum", type: "readonly number[]", description: "Low to high frequency bins from 0 to 1. Omit to use the overall level." },
        { name: "label", type: "string", description: "Accessible name. Defaults to the current state." },
        motionProp,
        className,
      ],
    },
    notes: [
      "Call the start function returned by useVoiceSession from a user action to request the microphone, or pass a local audio file to start(file). The hook reports connecting until the input is ready, then listening for the microphone or speaking for playback. Stop, tab hide and unmount release the input.",
      "For a voice assistant, supply your own Web Audio analyser. Set thinking while waiting for a reply and talking while playing it. Low frequencies expand the shape, mids change the twist and highs ripple along the edges.",
    ],
    accessibility: ["Press Enter or Space to scatter the fog or ripple the ribbon. With interaction disabled the orb is an image. Provide a pause control for continuous animation. Reduced motion displays a still pose for each state."],
  },
  "context-meter": {
    overview: "Pass the token count for each source from your model’s tokenizer. The demo uses a rough character estimate. The contextBudget helper returns used, remaining and overCapacity so your send button can share the meter’s limit.",
    usage: `"use client";

import { ContextMeter, contextBudget } from "@/components/expressive/context-meter";

export function Budget({ removeFile }: { removeFile: () => void }) {
  const budget = { capacity: 32000, reserve: 4096, segments: [
    { label: "Conversation", tokens: 8000 },
    { label: "Brief", tokens: 12000, onRemove: removeFile },
  ] };
  return <>
    <ContextMeter {...budget} defaultOpen />
    <button type="submit" disabled={contextBudget(budget).overCapacity}>Send</button>
  </>;
}`,
    props: {
      ContextMeter: [
        { name: "capacity", type: "number", description: "Maximum tokens available." },
        { name: "segments", type: "readonly ContextSegment[]", description: "Each source has a label and tokens. Optional color and onRemove fields customize the row." },
        { name: "reserve", type: "number", default: "0", description: "Tokens set aside for the response." },
        { name: "defaultOpen", type: "boolean", default: "false", description: "Expand the breakdown initially." },
        className,
      ],
    },
    accessibility: ["The disclosure is a button. The text total and breakdown convey the same information as the colors."],
  },
  "agent-swarm": {
    overview: "Connect the list to job events from your runner. Send retry and cancellation requests by agent ID and update each status as the runner responds. The demo simulates a pull request review.",
    usage: `"use client";

import { AgentSwarm, type SwarmAgent } from "@/components/expressive/agent-swarm";

export function Review({ jobs, retry, cancel }: {
  jobs: SwarmAgent[];
  retry: (id: string) => void;
  cancel: (id: string) => void;
}) {
  return <AgentSwarm coordinator="Review changes" agents={jobs}
    defaultExpanded={jobs.find(job => job.status === "failed")?.id}
    onRetry={job => retry(job.id)} onCancel={job => cancel(job.id)} />;
}`,
    props: {
      AgentSwarm: [
        { name: "coordinator", type: "string", description: "The name of the coordinating agent." },
        { name: "agents", type: "readonly SwarmAgent[]", description: "Provide id, name, task and status (queued, running, done, failed or cancelled). Optional shape, meta and detail customize each row." },
        { name: "defaultExpanded", type: "string", description: "ID of the worker to inspect initially." },
        { name: "onRetry", type: "(agent: SwarmAgent) => void", description: "Enable retry for failed and cancelled jobs." },
        { name: "onCancel", type: "(agent: SwarmAgent) => void", description: "Allow cancellation of running jobs." },
        { name: "onInspect", type: "(agent: SwarmAgent) => void", description: "Called when details open." },
        motionProp,
        className,
      ],
    },
    accessibility: ["Each agent is a button with a visible status. The completion count is announced as jobs finish."],
  },
  "generative-diff": {
    overview: "Pass the text before and after, and the component finds the changes for you. Code gets line numbers, marks inside changed lines and folds for the parts that stay the same. Prose shows removed and added words in the running text. People step through the changes, or accept or reject all that are left. onChange returns the text with the accepted changes in it, so there is nothing to merge yourself.",
    usage: `"use client";

import * as React from "react";
import { GenerativeDiff } from "@/components/expressive/generative-diff";

export function ReviewRewrite({ draft, rewrite, onSave }: { draft: string; rewrite: string; onSave: (text: string) => void }) {
  return (
    <GenerativeDiff
      name="Intro"
      before={draft}
      after={rewrite}
      onChange={(text, { pending }) => {
        if (pending === 0) onSave(text);
      }}
    />
  );
}`,
    props: {
      GenerativeDiff: [
        { name: "before", type: "string", description: "The text as it is now. Keep it the same until the review is over, because changing it starts a new review." },
        { name: "after", type: "string", description: "The text the model proposes." },
        { name: "format", type: `"prose" | "code"`, default: `"prose"`, description: "prose compares words and shows them in the running text. code compares lines and shows line numbers." },
        { name: "name", type: "string", default: `"Suggested changes"`, description: "What is being edited, such as a file name. It is also the accessible name." },
        { name: "onChange", type: "(text: string, review: DiffReview) => void", description: "Called after each decision with the text so far, the decisions and how many are pending. Pending changes are not in the text." },
        { name: "streaming", type: "boolean", default: "false", description: "Set while after is still being written. Text the model hasn't reached stays as it is, and the buttons wait." },
        { name: "decisions", type: "Record<string, DiffDecision>", description: "accepted or rejected by change ID, if you keep the decisions yourself. A missing ID is pending." },
        { name: "context", type: "number", default: "2", description: "Unchanged lines to show around each change in code. Longer runs fold away." },
        { name: "highlight", type: "(code: string) => DiffToken[][]", description: "Syntax colors for code. Return the tokens of each line, and keep the function stable between renders." },
        className,
      ],
      applyDecisions: [
        { name: "before, after", type: "string", description: "The same two texts as in the review." },
        { name: "decisions", type: "Record<string, DiffDecision>", description: "The decisions to apply. Changes without one are left out." },
        { name: "format", type: `"prose" | "code"`, default: `"prose"`, description: "Must match the review, because the change IDs depend on it." },
      ],
    },
    guides: [
      {
        title: "Review an edit while it is written",
        intro: [
          "Ask the model for the whole new text, pass what you have so far as after and set streaming. The changes appear as they are written, and the review starts when the stream ends.",
          "Some models answer with pieces to find and replace instead. Apply them to a copy of the text and pass that copy as after.",
        ],
        code: `const [proposal, setProposal] = React.useState("");
const [writing, setWriting] = React.useState(false);

async function edit(instruction: string) {
  setProposal("");
  setWriting(true);
  try {
    const response = await fetch("/api/edit", {
      method: "POST",
      body: JSON.stringify({ file, instruction }),
    });
    if (!response.ok || !response.body) throw new Error("The edit failed.");
    const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      setProposal((text) => text + value);
    }
  } finally {
    setWriting(false);
  }
}

<GenerativeDiff
  format="code"
  name="route-card.tsx"
  before={file}
  after={proposal}
  streaming={writing}
/>`,
        tips: ["If the stream stops early, don't show the review: everything the model didn't write would look removed."],
      },
      {
        title: "Add syntax colors",
        intro: ["The component has no highlighter of its own. Return tokens from the one you use, such as Shiki. Create it once, outside the component, so the function stays the same."],
        code: `import type { CSSProperties } from "react";
import { createHighlighter } from "shiki";
import type { DiffToken } from "@/components/expressive/generative-diff";

const shiki = await createHighlighter({
  langs: ["tsx"],
  themes: ["github-light", "github-dark"],
});

export const highlight = (code: string): DiffToken[][] =>
  shiki
    .codeToTokens(code, {
      lang: "tsx",
      themes: { light: "github-light", dark: "github-dark" },
      defaultColor: false,
    })
    .tokens.map((line) =>
      line.map(({ content, htmlStyle }) => ({
        content,
        style: htmlStyle as CSSProperties,
        className: "text-(--shiki-light) dark:text-(--shiki-dark)",
      })),
    );`,
        tips: ["Added text is green and removed text uses the theme's error color. Set --diff-add and --diff-remove on the component to change them."],
      },
    ],
    accessibility: [
      "A polite status reads the current change, for example: Change 2 of 4: replace “is quite” with “gets”.",
      "Every action is a button. After a decision, the next open change becomes the current one and focus stays on the same button.",
      "Additions and removals differ by a sign or a strikethrough as well as color, and are labeled for screen readers. The labels are left out when someone copies the text.",
      "Wide code scrolls on its own and can be scrolled with the keyboard.",
    ],
  },
  "conversation-branch": {
    overview: "Give the tree a root message and a stable ID for each reply. Select a message to change the active path. Add a child to that message in your app when a user forks.",
    usage: `"use client";

import * as React from "react";
import { ConversationBranch } from "@/components/expressive/conversation-branch";

export function Thread() {
  const [selected, select] = React.useState("a");
  return <ConversationBranch root={{
    id: "a", speaker: "You", content: "Where do we start?",
    replies: [{ id: "b", speaker: "Guide", content: "Old North Pier." }],
  }} selected={selected} onSelect={message => select(message.id)} />;
}`,
    props: {
      ConversationBranch: [
        { name: "root", type: "BranchMessage", description: "Nested messages with id, speaker, content and optional replies. Use non-interactive content." },
        { name: "selected", type: "string", description: "Active message ID." },
        { name: "onSelect", type: "(message: BranchMessage) => void", description: "Select a path." },
        { name: "onFork", type: "(message: BranchMessage) => void", description: "Show Fork actions and handle a new branch." },
        className,
      ],
    },
    accessibility: ["Nested lists preserve the branching order. Buttons expose the selected message through aria-pressed."],
  },
  "checkpoint": {
    overview: "Pass a history of snapshots in display order. The reader can compare any saved preview with the current one. Persist changes in your restore handler before updating the current ID.",
    usage: `"use client";

import * as React from "react";
import { Checkpoint } from "@/components/expressive/checkpoint";

export function History() {
  const [current, set] = React.useState("b");
  return <Checkpoint current={current} onRestore={v => set(v.id)} versions={[
    { id: "a", title: "Draft", time: "09:15", preview: "Harbor walk" },
    { id: "b", title: "Final", time: "10:00", preview: "Listen for the bell" },
  ]} />;
}`,
    props: {
      Checkpoint: [
        { name: "versions", type: "readonly CheckpointVersion[]", description: "Each snapshot has id, title, time and a React preview." },
        { name: "current", type: "string", description: "ID of the current version." },
        { name: "onRestore", type: "(version: CheckpointVersion) => void", description: "Request a restore. Confirm destructive actions in your app." },
        className,
      ],
    },
    accessibility: ["The current step and the selected preview are distinct. Buttons allow keyboard navigation through the timeline."],
  },
  "image-generation": {
    overview: "Image models report their work in different ways, so status is the only state you must pass. Set progress when your model counts steps, or leave it out and the frame shows the elapsed time. Set previewSrc each time a partial image arrives: it fades in under the noise, and the noise thins as more arrive. Set status to done with src to clear to the finished image. An image that is already done when it mounts appears at once. The preview simulates three kinds of API with a photo.",
    usage: `"use client";

import { ImageGeneration, type ImageGenerationStatus } from "@/components/expressive/image-generation";

interface Job {
  status: ImageGenerationStatus;
  partial?: string;
  url?: string;
  error?: string;
}

export function GeneratedImage({ job, prompt, onRun, onStop }: { job: Job; prompt: string; onRun: () => void; onStop: () => void }) {
  return (
    <ImageGeneration
      aspectRatio="2:3"
      status={job.status}
      previewSrc={job.partial}
      src={job.url}
      alt={prompt}
      error={job.error}
      onCancel={onStop}
      onRetry={onRun}
      downloadName="image.jpg"
    />
  );
}`,
    props: {
      ImageGeneration: [
        { name: "status", type: `"queued" | "generating" | "done" | "error" | "canceled"`, description: "Where the generation is. Going back to queued or generating starts a new run." },
        { name: "progress", type: "number", description: "0 to 1, such as steps done out of all steps. Leave it out when the API reports no progress, and the frame shows the elapsed time." },
        { name: "previewSrc", type: "string", description: "The newest partial image. The one before it stays up until this one has loaded." },
        { name: "src", type: "string", description: "The finished image, shown when status is done." },
        { name: "alt", type: "string", description: "Alternative text for the finished image." },
        { name: "aspectRatio", type: "`${number}:${number}`", default: `"1:1"`, description: "Frame shape, width to height. Match the size you ask the model for, so nothing is cropped or moves." },
        { name: "label", type: "string", description: `Replaces "Queued" and "Generating" in the status, for example "2nd in line".` },
        { name: "error", type: "string", description: "Message shown when status is error." },
        { name: "onCancel", type: "() => void", description: "Adds a cancel button while queued or generating. Stop the request here and set status to canceled." },
        { name: "onRetry", type: "() => void", description: "Adds Try again after an error or a cancel, and a regenerate button to the finished image." },
        { name: "downloadName", type: "string", description: "Adds a download button that saves the finished image under this file name. If the image's host blocks the download, it opens in a new tab." },
        { name: "actions", type: "ReactNode", description: "More buttons for the finished image, before the built-in ones." },
        { name: "motion", type: `MotionScheme | "none"`, description: "Spring character of the buttons. none, like reduced motion, keeps the noise still and swaps images without a fade." },
        className,
      ],
    },
    guides: [
      {
        title: "Stream partial images from OpenAI",
        intro: [
          "OpenAI's Image API can send up to three partial images before the finished one. It may send fewer than you ask for, and it never sends a percentage, so leave progress out.",
          "Call the API from a route on your server, where the key stays private, and pass each image on as one line of JSON.",
        ],
        code: `// app/api/image/route.ts
import OpenAI from "openai";

const openai = new OpenAI();

export async function POST(request: Request) {
  const { prompt } = await request.json();
  const events = await openai.images.generate({
    model: "gpt-image-2.5-sunburst",
    prompt,
    size: "1024x1536",
    output_format: "jpeg",
    stream: true,
    partial_images: 3,
  }, { signal: request.signal });

  const lines = new ReadableStream<string>({
    async start(controller) {
      const send = (line: object) => controller.enqueue(JSON.stringify(line) + "\\n");
      try {
        for await (const event of events) {
          const url = \`data:image/jpeg;base64,\${event.b64_json}\`;
          if (event.type === "image_generation.partial_image") send({ status: "generating", partial: url });
          if (event.type === "image_generation.completed") send({ status: "done", url });
        }
      } catch {
        if (request.signal.aborted) return;
        send({ status: "error", error: "The image couldn't be generated." });
      }
      controller.close();
    },
  });
  return new Response(lines.pipeThrough(new TextEncoderStream()));
}`,
        tips: [
          "Check who is asking and limit how often they can, because every request costs money.",
          "Each partial image adds to the cost of the request, so ask for fewer if you don't need three.",
        ],
      },
      {
        title: "Read the stream in React",
        intro: ["Each line replaces the job, and the job goes straight into the component from the usage example. Aborting the request also stops it on the server."],
        code: `const [job, setJob] = React.useState<Job>();
const request = React.useRef<AbortController>(null);

async function run() {
  request.current?.abort();
  const { signal } = (request.current = new AbortController());
  setJob({ status: "generating" });
  try {
    const response = await fetch("/api/image", {
      method: "POST",
      body: JSON.stringify({ prompt }),
      signal,
    });
    if (!response.ok || !response.body) throw new Error();
    const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
    let text = "";
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      const lines = (text + value).split("\\n");
      text = lines.pop() ?? "";
      for (const line of lines) setJob(JSON.parse(line));
    }
  } catch {
    if (!signal.aborted) setJob({ status: "error" });
  }
}

function stop() {
  request.current?.abort();
  setJob((now) => ({ ...now, status: "canceled" }));
}`,
      },
      {
        title: "Show steps from your own model",
        intro: [
          "Diffusion models work in a fixed number of steps. If you host one with Diffusers, callback_on_step_end runs after each step, so your server can save the step number and, now and then, a small preview decoded from the latents.",
          "Pass the steps as progress. The noise clears at the same pace, and small previews look right because they sit under it.",
        ],
        code: `<ImageGeneration
  status={job.status}
  label={job.position ? \`Number \${job.position} in line\` : undefined}
  progress={job.step / job.steps}
  previewSrc={job.preview}
  src={job.url}
  alt={job.prompt}
/>`,
      },
    ],
    accessibility: [
      "The frame is aria-busy while queued or generating. A polite status announces each change (queued, generating, ready, canceled, failed), not every step or second.",
      "The finished image uses alt. Partial images and the noise are hidden from assistive technology.",
      "Buttons on the finished image appear on hover and on keyboard focus, and always show on devices without hover, such as phones.",
      "When a pressed button goes away, such as Cancel, focus moves to the button that takes its place.",
      "With reduced motion, the noise stays still and images change without a fade.",
    ],
  },
  "model-arena": {
    overview: "Pass a response per model. Dispatch the same prompt to each provider in onSend and update content as each answer streams. Voting becomes available when streaming ends. The playground uses local sample responses.",
    usage: `"use client";

import * as React from "react";
import { ModelArena } from "@/components/expressive/model-arena";

export function Compare() {
  const [winner, set] = React.useState<string>();
  const [prompt, send] = React.useState("Name a coastal trail");
  return <ModelArena defaultPrompt={prompt} winner={winner}
    onSend={next => { send(next); set(undefined); }}
    onChoose={answer => set(answer.id)}
    responses={[
      { id: "a", name: "Atlas", status: "done", content: prompt + " — Salt Path" },
      { id: "b", name: "Cove", status: "done", content: prompt + " — Tide Line" },
    ]} />;
}`,
    props: {
      ModelArena: [
        { name: "responses", type: "readonly ArenaResponse[]", description: "Each column has id, name, content and status (idle, streaming, done, stopped or error)." },
        { name: "defaultPrompt", type: "string", description: "Initial input value." },
        { name: "onSend", type: "(prompt: string) => void", description: "Dispatch a nonempty prompt." },
        { name: "onStop", type: "() => void", description: "Optional cancellation handler." },
        { name: "winner", type: "string", description: "Selected model ID." },
        { name: "onChoose", type: "(response: ArenaResponse) => void", description: "Called when a completed response wins." },
        className,
      ],
    },
    accessibility: ["Only status changes are announced. Each vote button includes the model name."],
  },
  "inline-assistant": {
    overview: "Request a transformation of a plain text selection. Return a string or a promise from your handler. Apply edit replaces only the selected range, preserving the surrounding text. The playground uses preset local transformations.",
    usage: `"use client";

import * as React from "react";
import { InlineAssistant } from "@/components/expressive/inline-assistant";

export function Editor() {
  const [text, set] = React.useState("Walk along the shore.");
  return <InlineAssistant text={text} onApply={set} onTextChange={set} customInstruction={false} actions={["Uppercase", "Lowercase"]}
    onRequest={(selection, action) => action === "Uppercase"
      ? selection.toUpperCase() : selection.toLowerCase()} />;
}`,
    props: {
      InlineAssistant: [
        { name: "text", type: "string", description: "Controlled passage." },
        { name: "actions", type: "readonly string[]", default: "Rewrite, Translate, Expand", description: "Suggested actions above the custom instruction field." },
        { name: "onTextChange", type: "(text: string) => void", description: "Render an editable draft and receive typed changes." },
        { name: "defaultOpen", type: "boolean", default: "false", description: "Show the toolbar for the whole passage initially." },
        { name: "customInstruction", type: "boolean", default: "true", description: "Disable for integrations with a fixed set of actions." },
        { name: "onRequest", type: "(selection, instruction) => string | Promise<string>", description: "Resolve a suggestion. Reject the promise to show an error." },
        { name: "onApply", type: "(text: string) => void", description: "Receives the updated passage after confirmation." },
        className,
      ],
    },
    accessibility: ["Use Ctrl or Command + J to open the toolbar. Undo restores the previous draft. Escape dismisses the toolbar and discards any pending suggestion."],
  },
  "ai-memory": {
    overview: "Let people see, update and remove the preferences used by an assistant. The list is controlled. Your app decides where the entries are stored. The demo resets when you leave the page.",
    usage: `"use client";

import * as React from "react";
import { AiMemory, type MemoryEntry } from "@/components/expressive/ai-memory";

export function Preferences() {
  const [entries, set] = React.useState<MemoryEntry[]>([{ id: "units", label: "Distance", value: "Kilometres" }]);
  return <AiMemory defaultOpen entries={entries}
    onAdd={item => set([...entries, { ...item, id: crypto.randomUUID() }])}
    onToggle={(item, enabled) => set(entries.map(e => e.id === item.id ? { ...e, enabled } : e))}
    onSave={next => set(entries.map(e => e.id === next.id ? next : e))}
    onForget={item => set(entries.filter(e => e.id !== item.id))} />;
}`,
    props: {
      AiMemory: [
        { name: "entries", type: "readonly MemoryEntry[]", description: "Items have id, label and value. Exclude items with enabled set to false when composing the prompt." },
        { name: "onAdd", type: "(entry: { label: string; value: string }) => void", description: "Enable creation. Assign a stable ID when storing the item." },
        { name: "onToggle", type: "(entry: MemoryEntry, enabled: boolean) => void", description: "Include or exclude an item without deleting it." },
        { name: "onSave", type: "(entry: MemoryEntry) => void", description: "Receives the edited value." },
        { name: "onForget", type: "(entry: MemoryEntry) => void", description: "Called after confirmation." },
        { name: "defaultOpen", type: "boolean", default: "false", description: "Show saved items initially." },
        className,
      ],
    },
    accessibility: ["The disclosure exposes its expanded state. Forget requires confirmation and edits support cancellation."],
  },
  "live-transcript": {
    overview: "Connect the playhead to media playback and append speaker turns as your transcriber returns them. Use seconds for all timestamps. The playground simulates playback without recording audio.",
    usage: `"use client";

import * as React from "react";
import { LiveTranscript } from "@/components/expressive/live-transcript";

export function Transcript() {
  const [time, seek] = React.useState(0);
  return <LiveTranscript time={time} onSeek={seek} duration={2} peaks={[0.3, 0.8, 0.5, 0.7]}
    turns={[{ id: "intro", speaker: "Ari", words: [
      { text: "Welcome", start: 0, end: 1 },
      { text: "back.", start: 1, end: 2 },
    ] }]} />;
}`,
    props: {
      LiveTranscript: [
        { name: "turns", type: "readonly TranscriptTurn[]", description: "Each turn has id, speaker and words with text, start and end." },
        { name: "time / duration", type: "number", description: "Elapsed and total seconds." },
        { name: "peaks", type: "readonly number[]", description: "Normalized waveform amplitudes from 0 to 1." },
        { name: "onSeek", type: "(seconds: number) => void", description: "Move playback from the waveform or speaker timestamps." },
        className,
      ],
    },
    accessibility: ["Use arrow keys to scrub the range input. The current word is marked with aria-current without announcing every playback tick."],
  },
  conversation: {
    overview:
      "The conversation is the scrolling log of a chat. It opens at the latest message, sticks to the bottom while a reply streams in, and lets go the moment the reader scrolls up, so they can read back without being pulled down. A button floats in to jump back to the latest message. Before the first message, `ConversationEmptyState` greets people and holds starters or suggestions. Pair it with Message and Prompt input.",
    usage: `import { Conversation, ConversationContent, ConversationScrollButton } from "@/components/expressive/conversation";
import { Message, MessageContent } from "@/components/expressive/message";

<div className="flex h-dvh flex-col">
  <Conversation status={status}>
    <ConversationContent>
      {messages.map((message) => (
        <Message key={message.id} from={message.role}>
          <MessageContent>{message.text}</MessageContent>
        </Message>
      ))}
    </ConversationContent>
    <ConversationScrollButton />
  </Conversation>
  <PromptInput … />
</div>`,
    props: {
      Conversation: [
        { name: "status", type: '"submitted" | "streaming" | "ready" | "error"', default: '"ready"', description: "The chat's status (the AI SDK's `useChat().status`). Each change is announced once." },
        { name: "labels", type: "{ log?, submitted?, streaming?, ready?, error? }", description: "The log's name and the status announcements, for translation." },
        { name: "threshold", type: "number", default: "48", description: "Distance from the bottom, in px, that still counts as at the latest message." },
        className,
      ],
      ConversationContent: [{ name: "…", type: "div props", description: "A centered column, 48rem wide, that holds the messages." }],
      ConversationScrollButton: [
        { name: "label", type: "string", default: '"Scroll to latest message"', description: "Accessible name." },
        motionProp,
      ],
      ConversationEmptyState: [
        { name: "icon", type: "ReactNode", description: "A mark above the title, e.g. a Material `<Shape>`. Tinted tertiary." },
        { name: "title / description", type: "ReactNode", description: "The greeting." },
        { name: "children", type: "ReactNode", description: "Starters or prompt suggestions." },
      ],
      ConversationStarter: [
        { name: "title", type: "ReactNode", description: "The starter's first line." },
        { name: "description / icon", type: "ReactNode", description: "A second line and a leading icon." },
        { name: "onClick", type: "() => void", description: "Usually sends a ready-made prompt. Wrap starters in `ConversationStarters` for the grid." },
      ],
      "useConversation()": [
        { name: "atBottom", type: "boolean", description: "Whether the reader is at the latest message." },
        { name: "scrollToBottom", type: "(behavior?: ScrollBehavior) => void", description: "Jump (or smooth-scroll) to the latest message and stick there again." },
      ],
    },
    accessibility: [
      "The log is `role=\"log\"` with `aria-live=\"off\"`: streamed tokens aren't read out one by one, which would flood a screen reader.",
      "Instead, `status` changes are announced once each through a polite live region (\"Thinking\", \"Responding\", \"Response ready\"), and readers move into the log to read the reply.",
      "Scrolling up with the wheel, touch, the scrollbar or the keyboard (↑, Page Up, Home) stops following; scrolling back to the end resumes.",
      "The scroll button is `inert` while hidden, so Tab skips it; smooth scrolling turns into a jump under reduced motion.",
    ],
    notes: [
      "Give the conversation a height: it fills its flex parent (`flex-1`), so a full-height column with the prompt below it is the usual layout.",
      "While following, new content is jumped to rather than smooth-scrolled: replies arrive many times a second and a smooth scroll per chunk rubber-bands.",
    ],
  },
  message: {
    overview:
      "A message is one turn in a chat. The person's turns sit in a tonal bubble at the end of the line; the assistant's read as flat prose across the column, so code blocks, tables, reasoning and tool cards aren't squeezed into a bubble. Either can switch with `variant`. `MessageContent` doesn't parse markdown: render the text with the renderer you already use, and it styles the result with Expressive's type scale and colors. While `streaming`, a tertiary caret follows the text.",
    usage: `import { Message, MessageActions, MessageAvatar, MessageContent, MessageCopyAction } from "@/components/expressive/message";

<Message from="user">
  <MessageContent>How should a button press feel?</MessageContent>
</Message>

<Message from="assistant" streaming={status === "streaming"}>
  <MessageAvatar fallback={<SparkleIcon />} />
  <MessageContent>
    <Markdown>{text}</Markdown>
  </MessageContent>
  <MessageActions>
    <MessageCopyAction text={text} />
  </MessageActions>
</Message>`,
    props: {
      Message: [
        { name: "from", type: '"user" | "assistant" | "system"', description: "Who's speaking. Sets the side, colors and avatar defaults." },
        { name: "variant", type: '"bubble" | "flat"', default: "bubble for the user, flat otherwise", description: "A tonal bubble, or prose across the column." },
        { name: "streaming", type: "boolean", default: "false", description: "The reply is still arriving: shows the caret and sets `aria-busy`." },
      ],
      MessageAvatar: [
        { name: "fallback", type: "ReactNode", description: "Shown without `src`. Pass your assistant's icon." },
        { name: "shape", type: "MaterialShapeName", default: 'assistant: "soft-burst", user: "circle"', description: "Any of the 35 Material shapes." },
        { name: "color", type: '"primary" | "secondary" | "tertiary" | "surface"', default: 'assistant: "tertiary"', description: "Fallback colors." },
        { name: "src / alt / size", type: "", description: "As on Avatar. `alt` defaults to \"Assistant\" or \"You\"; `size` to `sm`." },
      ],
      MessageContent: [{ name: "children", type: "ReactNode", description: "Plain text or your renderer's output. Styles paragraphs, headings, lists, links, inline code, quotes, tables and images." }],
      MessageActions: [{ name: "reveal", type: '"always" | "hover"', default: '"always"', description: "`hover` hides the actions until the message is hovered or focused, on devices with a mouse." }],
      MessageAction: [
        { name: "label", type: "string", description: "Accessible name, also shown as a tooltip." },
        { name: "tooltip", type: "boolean", default: "true", description: "Show the label as a tooltip on hover and focus." },
        { name: "children", type: "ReactNode", description: "The icon." },
      ],
      MessageCopyAction: [
        { name: "text", type: "string", description: "What to copy, usually the message's markdown." },
        { name: "labels", type: "{ copy?, copied? }", description: "Labels, for translation." },
      ],
    },
    accessibility: [
      "A streaming message is `aria-busy`, so assistive tech waits for the whole reply; the caret is decorative.",
      "The avatar's `alt` names the speaker (\"Assistant\" or \"You\" by default).",
      "Actions are a labelled group of icon buttons with tooltips; copying announces \"Copied\" through a live region.",
      "Hover-revealed actions stay visible on touch screens and appear whenever focus is inside the message.",
    ],
    guides: [
      {
        title: "Rendering markdown",
        intro: [
          "MessageContent styles plain HTML elements, so any markdown renderer works. Map fenced code to Expressive's CodeBlock to get the copy button and file header; inline code keeps MessageContent's style.",
          "While a reply streams, markdown is often half-finished (an unclosed `**` or code fence). streamdown's `<Streamdown>` is a drop-in for react-markdown that repairs it as it goes.",
        ],
        code: `import Markdown from "react-markdown"; // or: import { Streamdown as Markdown } from "streamdown";
import { CodeBlock } from "@/components/expressive/code-block";

export function MessageMarkdown({ children }: { children: string }) {
  return (
    <Markdown
      components={{
        pre: ({ children }) => {
          const code = children as React.ReactElement<{ className?: string; children?: string }>;
          const language = code.props.className?.replace("language-", "");
          return <CodeBlock code={String(code.props.children ?? "").trimEnd()} language={language} />;
        },
      }}
    >
      {children}
    </Markdown>
  );
}`,
      },
    ],
  },
  "prompt-input": {
    overview:
      "The prompt input is where a conversation is typed: a textarea that grows with the prompt, a toolbar for attachments, a model picker and voice, and a send button. While the reply is on its way the send button morphs, round to square, into a stop button. Files are accepted when you set `accept`: then the attach button, pasting and dropping files all add them, as removable chips. Suggestions fill the textarea when picked. Add [Mentions](/docs/components/mentions) to type “@” for a file and “/” for a command, or a [Task queue](/docs/components/task-queue) to line up messages while the assistant is busy.",
    usage: `import {
  PromptInput, PromptInputAttachButton, PromptInputAttachments, PromptInputSubmit,
  PromptInputTextarea, PromptInputToolbar, PromptInputTools,
} from "@/components/expressive/prompt-input";

<PromptInput status={status} onStop={stop} accept="image/*,.pdf" onSubmit={({ text, files }) => send(text, files)}>
  <PromptInputAttachments />
  <PromptInputTextarea placeholder="Ask anything" />
  <PromptInputToolbar>
    <PromptInputTools>
      <PromptInputAttachButton />
      <ModelSelector models={models} value={model} onValueChange={setModel} />
    </PromptInputTools>
    <PromptInputSubmit />
  </PromptInputToolbar>
</PromptInput>`,
    props: {
      PromptInput: [
        { name: "onSubmit", type: "({ text, files }, event) => void", description: "Called on Enter or the send button. Uncontrolled prompts clear themselves afterwards." },
        { name: "status", type: '"submitted" | "streaming" | "ready" | "error"', default: '"ready"', description: "While submitted or streaming, Enter does nothing and the send button becomes stop. Set `queue` to change that." },
        { name: "queue", type: "boolean", default: "false", description: "Keep taking messages while a reply is on its way. The stop button turns back into send once something is typed. Show them in a [Task queue](/docs/components/task-queue)." },
        { name: "onStop", type: "() => void", description: "Called by the stop button." },
        { name: "value / defaultValue", type: "string", description: "The text (controlled / uncontrolled)." },
        { name: "onValueChange", type: "(value: string) => void", description: "Called as the text changes." },
        { name: "accept", type: "string", description: 'File types to accept, as in `<input accept>`: `"image/*"`, `".pdf,.txt"`, `"*"`. Without it, no files.' },
        { name: "multiple", type: "boolean", default: "true", description: "Allow more than one file." },
        { name: "disabled", type: "boolean", description: "Disable the whole prompt." },
      ],
      PromptInputTextarea: [
        { name: "minRows / maxRows", type: "number", default: "1 / 8", description: "Grows between these, then scrolls." },
        { name: "placeholder", type: "string", default: '"Ask anything"', description: "Placeholder. The accessible name defaults to \"Message\"; set `aria-label` to change it." },
      ],
      PromptInputSubmit: [
        { name: "labels", type: "{ send?, stop?, queue? }", description: "Accessible names, for translation." },
        motionProp,
      ],
      PromptInputAttachButton: [{ name: "label", type: "string", default: '"Attach files"', description: "Accessible name. Pass children for your own icon." }],
      PromptInputAttachments: [{ name: "removeLabel", type: "(file: File) => string", description: "Names each chip's remove button. Renders nothing without files." }],
      "PromptSuggestions / PromptSuggestion": [
        { name: "wrap", type: "boolean", default: "false", description: "Wrap onto centered lines instead of one row that scrolls sideways." },
        { name: "suggestion", type: "string", description: "The prompt a chip stands for, and its label unless you pass children." },
        { name: "onSelect", type: "(suggestion: string) => void", description: "Inside a PromptInput the default fills the textarea and focuses it." },
      ],
      "Other parts": [
        { name: "PromptInputToolbar / PromptInputTools", type: "", description: "The row under the textarea, and its leading group." },
        { name: "usePromptInput()", type: "", description: "The prompt's `value`, `setValue`, `files`, `openFileDialog`, `status` and more, for your own tools." },
      ],
    },
    accessibility: [
      "Enter sends and Shift+Enter starts a new line. Enter that confirms an input method composition (Japanese, Chinese, Korean…) never sends.",
      "The textarea is named \"Message\" by default; the placeholder isn't used as its name.",
      "The send button's name follows its role: \"Send\", then \"Stop\" while a reply streams, or \"Queue\" with `queue` and something typed.",
      "Attachments are input chips in a labelled group; removing one returns focus to the textarea.",
    ],
    guides: [
      {
        title: "Mentions and commands",
        intro: [
          "Wrap the textarea in [Mentions](/docs/components/mentions), which is its own component: `npx @grenishrai/expressive add mentions`. Inside the prompt, `usePromptInput()` has the attached files, so “@” can list them, and the actions a command needs. A command with `onSelect` runs right away. One without stays in the text for your backend to read.",
        ],
        code: `import { useState } from "react";
import { type Mention, MentionButton, Mentions } from "@/components/expressive/mentions";
import {
  PromptInput, PromptInputAttachButton, PromptInputAttachments, PromptInputSubmit,
  PromptInputTextarea, PromptInputToolbar, PromptInputTools, usePromptInput,
} from "@/components/expressive/prompt-input";

function PromptField({ onMentionsChange }: { onMentionsChange: (mentions: Mention[]) => void }) {
  const { files, setValue, openFileDialog } = usePromptInput();
  return (
    <Mentions
      onMentionsChange={onMentionsChange}
      sources={[
        { trigger: "@", label: "Attached files", items: files.map((file) => ({ value: file.name, label: file.name })) },
        {
          trigger: "/",
          label: "Commands",
          items: [
            { value: "summarize", label: "summarize", supportingText: "The main points, in a few lines" },
            { value: "attach", label: "attach", supportingText: "Add a file from this device", onSelect: openFileDialog },
            { value: "clear", label: "clear", supportingText: "Start with an empty prompt", onSelect: () => setValue("") },
          ],
        },
      ]}
    >
      <PromptInputTextarea placeholder="Ask anything, @ for files" />
    </Mentions>
  );
}

export function Composer({ send }: { send: (text: string, files: File[], mentioned: string[]) => void }) {
  const [mentions, setMentions] = useState<Mention[]>([]);
  return (
    <PromptInput accept="image/*,.pdf" onSubmit={({ text, files }) => send(text, files, mentions.map(({ item }) => item.value))}>
      <PromptInputAttachments />
      <PromptField onMentionsChange={setMentions} />
      <PromptInputToolbar>
        <PromptInputTools>
          <PromptInputAttachButton />
          <MentionButton trigger="@" label="Mention a file" />
          <MentionButton trigger="/" label="Run a command" />
        </PromptInputTools>
        <PromptInputSubmit />
      </PromptInputToolbar>
    </PromptInput>
  );
}`,
      },
      {
        title: "With the AI SDK",
        intro: [
          "The chat statuses match `useChat()`, so `status` and `stop` plug straight in. `sendMessage` takes files as a `FileList`; build one from the prompt's files with a DataTransfer.",
        ],
        code: `"use client";
import { useChat } from "@ai-sdk/react";

export function Chat() {
  const { messages, sendMessage, status, stop } = useChat();

  return (
    <div className="flex h-dvh flex-col">
      <Conversation status={status}>
        <ConversationContent>
          {messages.map((message) => (
            <Message key={message.id} from={message.role} streaming={status === "streaming" && message === messages.at(-1)}>
              <MessageContent>
                {message.parts.map((part, i) => (part.type === "text" ? <MessageMarkdown key={i}>{part.text}</MessageMarkdown> : null))}
              </MessageContent>
            </Message>
          ))}
        </ConversationContent>
        <ConversationScrollButton />
      </Conversation>
      <div className="mx-auto w-full max-w-3xl p-4">
        <PromptInput
          status={status}
          onStop={stop}
          accept="image/*"
          onSubmit={({ text, files }) => {
            const list = new DataTransfer();
            files.forEach((file) => list.items.add(file));
            sendMessage({ text, files: list.files });
          }}
        >
          <PromptInputAttachments />
          <PromptInputTextarea />
          <PromptInputToolbar>
            <PromptInputTools>
              <PromptInputAttachButton />
            </PromptInputTools>
            <PromptInputSubmit />
          </PromptInputToolbar>
        </PromptInput>
      </div>
    </div>
  );
}`,
      },
    ],
  },
  mentions: {
    overview:
      "Mentions let people bring things into a prompt by typing: “@” for a file, a person or a page, “/” for a command. A list opens at the caret, and picking a row writes its name into the text. Wrap the textarea of a [Prompt input](/docs/components/prompt-input), a [Text field](/docs/components/text-field) or one of your own. The text stays plain text, so copying, undo and sending work as before.",
    usage: `import { useState } from "react";
import { MentionButton, Mentions, type Mention } from "@/components/expressive/mentions";
import {
  PromptInput, PromptInputSubmit, PromptInputTextarea, PromptInputToolbar, PromptInputTools,
} from "@/components/expressive/prompt-input";

export function Composer({ files, send, clear }: ComposerProps) {
  const [mentions, setMentions] = useState<Mention[]>([]);

  return (
    <PromptInput onSubmit={({ text }) => send(text, mentions.map(({ item }) => item.value))}>
      <Mentions
        onMentionsChange={setMentions}
        sources={[
          { trigger: "@", label: "Files", items: files.map((file) => ({ value: file.id, label: file.name, supportingText: file.folder })) },
          {
            trigger: "/",
            label: "Commands",
            items: [
              // Stays in the text, for your backend to read.
              { value: "plan", label: "plan", supportingText: "Think it through first" },
              // Runs right away and leaves nothing behind.
              { value: "clear", label: "clear", supportingText: "Start a new chat", onSelect: clear },
            ],
          },
        ]}
      >
        <PromptInputTextarea placeholder="Ask anything, @ for files" />
      </Mentions>
      <PromptInputToolbar>
        <PromptInputTools>
          <MentionButton trigger="@" label="Mention a file" />
        </PromptInputTools>
        <PromptInputSubmit />
      </PromptInputToolbar>
    </PromptInput>
  );
}`,
    guides: [
      {
        title: "Mentions outside a prompt",
        intro: ["Any textarea works, with any trigger. Pass the text as `value` when your code also changes it, so the tint stays in step."],
        code: `import { useState } from "react";
import { Mentions, findMentions } from "@/components/expressive/mentions";
import { TextField } from "@/components/expressive/text-field";

const sources = [
  { trigger: "@", label: "People", items: people },
  { trigger: "#", label: "Issues", items: issues },
];

export function CommentField({ save }: { save: (text: string, people: string[]) => void }) {
  const [text, setText] = useState("");
  return (
    <Mentions sources={sources} value={text}>
      <TextField label="Comment" multiline value={text} onValueChange={setText} />
    </Mentions>
  );
}

// Later, or on your server: who does a saved comment mention?
const names = findMentions(comment.text, sources).map(({ item }) => item.label);`,
      },
    ],
    props: {
      Mentions: [
        { name: "sources", type: "readonly MentionSource[]", description: "One entry per trigger character." },
        { name: "children", type: "ReactNode", description: "The textarea, or a component with one in it." },
        { name: "onMentionsChange", type: "(mentions: Mention[]) => void", description: "Called when the mentions in the text change. Each has its `item`, `trigger`, `start` and `end`." },
        { name: "value", type: "string", description: "The text, for a textarea outside a PromptInput that your code also changes." },
        { name: "side", type: '"top" | "bottom"', default: '"top"', description: "Where the list opens. It flips when there’s no room." },
        { name: "loadingText", type: "ReactNode", default: '"Searching…"', description: "Shown while a source loads with nothing to list." },
        { name: "countLabel", type: "(count: number) => string", default: '"3 suggestions"', description: "Announced when the list opens, for translation." },
        { name: "portalContainer", type: "HTMLElement | ShadowRoot | ref", default: "document.body", description: "Mount the list inside a scoped theme or dialog." },
        motionProp,
        className,
      ],
      MentionSource: [
        { name: "trigger", type: "string", description: "The character that opens the list." },
        { name: "items", type: "readonly MentionItem[] | readonly { label, items }[]", description: "What can be mentioned: a flat list, or groups with a heading each." },
        { name: "label", type: "string", description: 'Names the list for screen readers, like "Files".' },
        { name: "at", type: '"anywhere" | "start"', default: '"anywhere", "start" for "/"', description: "Where the trigger counts: after any space, or only at the start of the text." },
        { name: "onQueryChange", type: "(query: string) => void", description: "Called as people type after the trigger, to load `items` from a server." },
        { name: "filter", type: "boolean", default: "true", description: "Match and sort in the browser. Turn it off when your server already does." },
        { name: "loading", type: "boolean", default: "false", description: "Results are on their way." },
      ],
      MentionItem: [
        { name: "value / label", type: "string", description: "A stable ID, and the name that goes into the text." },
        { name: "supportingText / icon / trailing", type: "ReactNode", description: "A second line, and what’s at the start and the end of the row." },
        { name: "keywords", type: "readonly string[]", description: "Other words that find it." },
        { name: "onSelect", type: "() => void", description: "Run this and take the typed text away, instead of writing the label." },
        { name: "disabled", type: "boolean", description: "Show the row, but skip it." },
      ],
      MentionButton: [
        { name: "trigger", type: "string", description: "The character it types. Use it in a PromptInput’s toolbar, for people who don’t know the character and phones that hide it." },
        { name: "label", type: "string", description: "Accessible name. Pass children for your own icon." },
      ],
    },
    notes: [
      "Mentions are found by reading the text, so a pasted “@checkout.tsx” counts as well. Give items different labels: two files with the same name can’t be told apart.",
      "With `onQueryChange`, items you have already loaded keep working after the results change. Without it, an item taken out of the list is no longer a mention.",
      "Backspace right after a mention deletes all of it. Undo brings it back.",
    ],
    accessibility: [
      "Focus stays in the textarea. The arrow keys move through the list, Enter or Tab picks and Escape closes it. Enter goes back to sending once the list is closed.",
      "How many suggestions there are is announced when the list opens, and the highlighted one as you move.",
      "The tint behind a mention is a visual extra. Screen readers hear the text as it’s written.",
    ],
  },
  "task-queue": {
    overview:
      "Task queue holds the messages someone sends while an agent is still busy. They wait above the [Prompt input](/docs/components/prompt-input), where they can be edited, put in another order, sent right away or taken out. It takes no room while nothing is waiting. The steps of the task that is running belong in a [Plan](/docs/components/plan).",
    usage: `import { useState } from "react";
import { PromptInput, PromptInputSubmit, PromptInputTextarea, PromptInputToolbar } from "@/components/expressive/prompt-input";
import { type QueuedTask, TaskQueue } from "@/components/expressive/task-queue";

const [queue, setQueue] = useState<QueuedTask[]>([]);

<TaskQueue attached items={queue} onItemsChange={setQueue} />
<PromptInput
  queue
  status={status}
  onStop={stop}
  onSubmit={({ text }) =>
    status === "ready" ? send(text) : setQueue([...queue, { id: crypto.randomUUID(), text }])
  }
>
  <PromptInputTextarea placeholder="Line up what’s next" />
  <PromptInputToolbar>
    <PromptInputSubmit />
  </PromptInputToolbar>
</PromptInput>`,
    guides: [
      {
        title: "Sending what’s next",
        intro: [
          "The queue only keeps the list. When the agent is free, take the first message out and send it, but not while the queue is paused or that message is being edited. This is how it looks with the AI SDK.",
        ],
        code: `import { useEffect, useState } from "react";
import { useChat } from "@ai-sdk/react";
import { type QueuedTask, TaskQueue } from "@/components/expressive/task-queue";

export function Agent() {
  const { messages, sendMessage, status, stop } = useChat();
  const [queue, setQueue] = useState<QueuedTask[]>([]);
  const [paused, setPaused] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);

  useEffect(() => {
    const next = queue[0];
    if (status !== "ready" || paused || !next || next.id === editing) return;
    setQueue(queue.slice(1));
    sendMessage({ text: next.text });
  }, [status, queue, paused, editing, sendMessage]);

  return (
    <TaskQueue
      attached
      items={queue}
      onItemsChange={setQueue}
      paused={paused}
      onPausedChange={setPaused}
      onEditingChange={setEditing}
      // Leave this out if your agent can’t be steered while it works.
      onSendNow={async ({ text }) => {
        await stop();
        sendMessage({ text });
      }}
    />
    // … the conversation above, and the PromptInput below
  );
}`,
      },
    ],
    props: {
      TaskQueue: [
        { name: "items", type: "readonly QueuedTask[]", description: "The waiting messages, next one first." },
        { name: "onItemsChange", type: "(items: QueuedTask[]) => void", description: "Called with the whole list after an edit, a move or a removal." },
        { name: "onSendNow", type: "(item: QueuedTask) => void", description: "Adds a button that sends a message right away. It’s out of `items` by then." },
        { name: "paused", type: "boolean", default: "false", description: "Shows that nothing is sent on its own." },
        { name: "onPausedChange", type: "(paused: boolean) => void", description: "Adds the pause button." },
        { name: "onEditingChange", type: "(id: string | null) => void", description: "The message that is being edited, or null. Hold it back until then." },
        { name: "attached", type: "boolean", default: "false", description: "Tucks it behind the prompt below it." },
        { name: "open / defaultOpen / onOpenChange", type: "boolean", default: "true", description: "Whether the list is unfolded. Folded, it shows only the next message." },
        { name: "labels", type: "Partial<TaskQueueLabels>", description: "Its words, for translation." },
        motionProp,
        className,
      ],
      QueuedTask: [
        { name: "id", type: "string", description: "A key that stays the same while the message waits." },
        { name: "text", type: "string", description: "The message." },
        { name: "detail", type: "ReactNode", description: "A second line, like “2 files”. Any other fields you add are kept, too." },
      ],
    },
    accessibility: [
      "The number of each message is a handle. Drag it, or press the up and down arrow keys on it. Screen readers hear the new place.",
      "While editing, Enter saves, Shift+Enter starts a new line and Escape leaves the message as it was.",
      "Buttons name the message they belong to, like “Remove Write the tests”. After removing one, the focus goes to the next.",
    ],
    notes: [
      "Set `queue` on the prompt input, or it won’t send anything while a reply is on its way.",
      "A paused queue should also stop after an error. The next task often builds on the one that failed.",
    ],
  },
  questionnaire: {
    overview:
      "A questionnaire lets an assistant ask before it starts. Questions come one at a time and are answered with choices, picture cards or text, and there is always room for an answer that isn’t listed. Once sent, it folds into a short list of the answers. Questions and answers are plain data, so an agent’s tool call can fill it in and get the answers back.",
    usage: `import { Questionnaire } from "@/components/expressive/questionnaire";

<Questionnaire
  questions={[
    {
      id: "when",
      question: "When are you going?",
      options: [{ label: "In spring", recommended: true }, { label: "In summer" }],
    },
    {
      id: "likes",
      question: "What should fill your days?",
      multiple: true,
      options: [
        { value: "food", label: "Eating well", description: "Markets, and one long dinner" },
        { value: "coast", label: "A day on the coast" },
      ],
    },
    // No options: answered in text.
    { id: "notes", question: "Anything else I should know?", optional: true },
  ]}
  // { when: ["In spring"], likes: ["food", "Tiny museums"] }
  onSubmit={(answers) => reply(answers)}
/>`,
    guides: [
      {
        title: "Questions from an agent",
        intro: [
          "Give your agent a tool that has no `execute`, so the call waits for a person. The questions are the tool’s input and the answers are its output. This is how it looks with the AI SDK.",
        ],
        code: `// app/api/chat/route.ts
import { z } from "zod";

const askUser = {
  description: "Ask the user up to four short questions, when the answers change what you do next. They can always type their own answer.",
  inputSchema: z.object({
    questions: z.array(
      z.object({
        id: z.string(),
        question: z.string(),
        multiple: z.boolean().optional().describe("Whether several options can be picked"),
        options: z.array(z.object({ label: z.string(), description: z.string().optional(), recommended: z.boolean().optional() })).max(5),
      }),
    ).min(1).max(4),
  }),
  outputSchema: z.record(z.string(), z.array(z.string())).describe("The answers by question id. Empty if the user skipped them."),
};
// streamText({ model, messages, tools: { askUser } })`,
      },
      {
        title: "Showing them in the chat",
        intro: [
          "Answering adds the tool’s output, and `sendAutomaticallyWhen` lets the agent carry on. A saved chat passes that output as `answers`, so it opens with the answers in place.",
        ],
        code: `import { useChat } from "@ai-sdk/react";
import { lastAssistantMessageIsCompleteWithToolCalls } from "ai";
import { Questionnaire } from "@/components/expressive/questionnaire";

const { messages, addToolOutput } = useChat<ChatMessage>({
  sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithToolCalls,
});

// For each part of a message:
if (part.type === "tool-askUser" && (part.state === "input-available" || part.state === "output-available")) {
  const answer = (output: Record<string, string[]>) => addToolOutput({ tool: "askUser", toolCallId: part.toolCallId, output });
  return (
    <Questionnaire
      key={part.toolCallId}
      questions={part.input.questions}
      answers={part.output}
      onSubmit={answer}
      onDismiss={() => answer({})}
    />
  );
}`,
      },
      {
        title: "Picture cards",
        intro: ["Give the options some `media`, and they line up as cards. It can be an image, a color swatch or a small drawing."],
        code: `<Questionnaire
  questions={[
    {
      id: "logo",
      question: "Which one should I refine?",
      options: drafts.map((draft) => ({ value: draft.id, label: draft.name, media: <img src={draft.url} alt="" /> })),
    },
  ]}
  onSubmit={({ logo }) => refine(logo)}
/>`,
      },
    ],
    props: {
      Questionnaire: [
        { name: "questions", type: "readonly QuestionnaireQuestion[]", description: "What to ask, in order." },
        { name: "onSubmit", type: "(answers: Record<string, string[]>) => void", description: "Called once, with the picked values and typed text of every question. Questions left empty are missing." },
        { name: "onDismiss", type: "() => void", description: "Adds a button that skips all of it." },
        { name: "answers", type: "Record<string, string[]> | null", description: "Answers already given. Shows them instead of asking, and `{}` shows that it was skipped." },
        { name: "autoAdvance", type: "boolean", default: "true", description: "Go on to the next question when a single choice is clicked. The last question always waits for Send." },
        { name: "autoFocus", type: "boolean", default: "false", description: "Take the focus when it appears, so number keys work right away." },
        { name: "labels", type: "Partial<Labels>", description: "The words it uses, for translation: `continue`, `send`, `skip`, `back`, `dismiss`, `other`, `recommended`, `skipped`, `answers` and `position`." },
        motionProp,
        className,
      ],
      QuestionnaireQuestion: [
        { name: "question", type: "string", description: "The question. Keep it to one line." },
        { name: "id", type: "string", default: "question", description: "Its key in the answers." },
        { name: "description", type: "ReactNode", description: "A line below the question." },
        { name: "options", type: "readonly QuestionnaireOption[]", description: "The choices. Without them the question is answered in text." },
        { name: "multiple", type: "boolean", default: "false", description: "Let people pick more than one." },
        { name: "other", type: "boolean", default: "true", description: "Offer a field for an answer that isn’t listed." },
        { name: "optional", type: "boolean", default: "false", description: "Can be left empty. The button says Skip until there’s an answer." },
        { name: "placeholder", type: "string", description: "Placeholder of the text field." },
      ],
      QuestionnaireOption: [
        { name: "label", type: "string", description: "The choice." },
        { name: "value", type: "string", default: "label", description: "What the answer contains when it’s picked." },
        { name: "description", type: "ReactNode", description: "What picking it means." },
        { name: "icon", type: "ReactNode", description: "Shown instead of the option’s number." },
        { name: "media", type: "ReactNode", description: "A picture, swatch or small preview. Options with one line up as cards." },
        { name: "recommended", type: "boolean", default: "false", description: "Marks the one the assistant would pick." },
      ],
    },
    notes: [
      "Ask only what changes the result, and keep it to a few questions. An assistant that can make a good guess should make it.",
      "Going back keeps every answer. Typed text also stays when another choice is picked, but it isn’t part of the answer then.",
      "To ask the same questions again, give the component a new `key`.",
    ],
    accessibility: [
      "A single choice is a radio group: the arrow keys move through it. Several choices are checkboxes. Both are named by the question.",
      "While the focus is inside, the number keys pick an option. Enter takes the choice you’re on and goes on, and in a text field Shift+Enter starts a new line.",
      "Only a click or a number key goes on by itself. Looking through the choices with the arrow keys never does.",
      "Each new question takes over the focus, so screen readers read it out. After sending, the focus goes to the answers. It never takes the focus when it first appears, unless you set `autoFocus`.",
    ],
  },
  "model-selector": {
    overview:
      "Pick a model and set its reasoning effort. The effort control appears only for models with configured levels.",
    usage: `"use client";

import { ModelSelector, type ModelOption } from "@/components/expressive/model-selector";

const models: ModelOption[] = [
  { id: "writer", name: "Writer", efforts: ["low", "medium", "high"], defaultEffort: "medium" },
  { id: "research", name: "Research", efforts: ["medium", "high", "max"], defaultEffort: "high" },
  { id: "quick", name: "Quick" },
];

export function ChatModel() {
  return (
    <ModelSelector
      models={models}
      defaultValue="writer"
      name="model"
      effortName="effort"
    />
  );
}`,
    props: {
      ModelSelector: [
        { name: "models", type: "readonly ModelOption[]", description: "Catalog in display order. Each model needs a unique ID." },
        { name: "value / defaultValue", type: "string | null", description: "Chosen model ID, controlled or uncontrolled." },
        { name: "onValueChange", type: "(id: string | null) => void", description: "Receives the selected ID. Search and filter changes leave it alone." },
        { name: "effort / defaultEffort", type: "string", description: "Controlled or initial reasoning preference across models." },
        { name: "onEffortChange", type: "(value: string) => void", description: "Receives the effort level the user picks." },
        { name: "effortName", type: "string", description: "Form field for the effective effort. Omitted when no levels are configured." },
        { name: "effortLabels", type: "Record<string, string>", description: "Override display labels while preserving the values sent to your API." },
        { name: "showDetails", type: "boolean", default: "false", description: "Show descriptions, capabilities and filters. Also include those details in search." },
        { name: "label", type: "string", default: '"Model"', description: "Accessible name of the picker." },
        { name: "placeholder", type: "ReactNode", default: '"Choose a model"', description: "Trigger content when no model is selected." },
        { name: "searchPlaceholder", type: "string", default: '"Search models"', description: "Hint and accessible name for the search box." },
        { name: "emptyMessage", type: "ReactNode", default: '"No matching models"', description: "Shown when the list is empty." },
        { name: "side / align", type: '"top" | "bottom" / "start" | "center" | "end"', default: '"top" / "start"', description: "Preferred placement. The menu flips when space is limited." },
        { name: "capabilityLabels", type: "Partial<Record<ModelCapability, string>>", description: "Rename capabilities in the rows, filters and search index." },
        { name: "portalContainer", type: "HTMLElement | ShadowRoot | ref", default: "document.body", description: "Mount the popup inside a scoped theme or dialog." },
        { name: "name", type: "string", description: "Submit the chosen ID with a form." },
        motionProp,
        className,
      ],
      ModelOption: [
        { name: "id / name", type: "string", description: "Stable value and display name." },
        { name: "efforts", type: "readonly string[]", description: "Supported reasoning levels in ascending order. Omit for models with no adjustable effort." },
        { name: "defaultEffort", type: "string", description: "Used when the preference is absent or unsupported. Defaults to the first level." },
        { name: "description", type: "string", description: "Optional second line when showDetails is enabled." },
        { name: "badge", type: "string", description: "Optional label for context size, cost tier or a default choice." },
        { name: "group", type: "string", description: "Usually the provider. Ungrouped models come first, then groups in order of first appearance." },
        { name: "icon", type: "ReactNode", description: "Leading mark in the trigger and the list." },
        { name: "capabilities", type: 'readonly ("vision" | "tools" | "reasoning" | "web" | "files" | "audio")[]', description: "Optional labels and filters when showDetails is enabled." },
        { name: "disabled", type: "boolean", description: "Keep a model visible while preventing selection." },
        { name: "disabledReason", type: "string", description: "Replaces the description when disabled. Explain the restriction or how to resolve it." },
      ],
    },
    notes: [
      "The demo uses sample levels. Configure each model with the exact values your API accepts.",
      "Switching models preserves the preferred effort. If a model cannot use it, the selector shows and submits that model’s default. For a custom send handler, call `resolveModelEffort(selectedModel, effort)` to get the same value or undefined.",
    ],
    accessibility: [
      "Tab moves between the model and effort controls. Open the model menu and type to search. Use the arrow keys and Enter to select, or Escape to dismiss either menu.",
    ],
  },
  "voice-input": {
    overview:
      "Voice input is a mic toggle for dictating a prompt. While listening, a tertiary Material shape swells with the speaker's voice and morphs from a circle to a cookie to a burst as they get louder; while the recording is being transcribed, it shows the morphing loading indicator. It draws the states only: bring your own recognition, such as the Web Speech API or a speech-to-text endpoint. `useMicrophoneLevel` measures loudness with the Web Audio API for the `level` prop.",
    usage: `import { VoiceInput, useMicrophoneLevel, type VoiceInputState } from "@/components/expressive/voice-input";

const [state, setState] = React.useState<VoiceInputState>("idle");
const { level } = useMicrophoneLevel(state === "listening");

<VoiceInput state={state} level={level} onStart={startListening} onStop={stopListening} />`,
    props: {
      VoiceInput: [
        { name: "state", type: '"idle" | "listening" | "processing"', default: '"idle"', description: "What the recognizer is doing. The button is pressed while listening." },
        { name: "level", type: "number", default: "0", description: "Loudness while listening, 0–1. Scales and reshapes the orb." },
        { name: "onStart / onStop", type: "() => void", description: "Called when pressed while idle, and while listening. Presses while processing are ignored." },
        { name: "label", type: "string", default: '"Voice input"', description: "Accessible name." },
        { name: "labels", type: "{ listening?, processing? }", description: "Announcements, for translation." },
        motionProp,
        className,
      ],
      "useMicrophoneLevel(active, options)": [
        { name: "active", type: "boolean", description: "Measure while true. Opens the microphone (the browser asks for permission) and releases it when false." },
        { name: "options.stream", type: "MediaStream | null", description: "Measure a stream you already have (e.g. one you're recording). It's left running." },
        { name: "options.smoothing", type: "number", default: "0.75", description: "How much the level is smoothed between frames, 0–1." },
        { name: "returns", type: "{ level: number; error: Error | null }", description: "The level, and the error if the microphone couldn't be opened." },
      ],
    },
    accessibility: [
      "A toggle button (`aria-pressed`) named \"Voice input\"; pressed means listening.",
      "\"Listening\" and \"Processing speech\" are announced through a polite live region; the button is `aria-busy` while processing.",
      "The orb and loading indicator are decorative. Under reduced motion the shape changes without morphing.",
    ],
    guides: [
      {
        title: "With the Web Speech API",
        intro: ["Browsers with speech recognition (Chrome, Edge, Safari) can transcribe on the device. Put the transcript in the prompt with `setValue` from `usePromptInput()`, or your own state."],
        code: `const recognition = React.useRef<SpeechRecognition | null>(null);
const [state, setState] = React.useState<VoiceInputState>("idle");
const { level } = useMicrophoneLevel(state === "listening");

function start() {
  const Recognition = window.SpeechRecognition ?? window.webkitSpeechRecognition;
  const r = new Recognition();
  r.interimResults = true;
  r.onresult = (event) => setValue(Array.from(event.results, (result) => result[0].transcript).join(""));
  r.onend = () => setState("idle");
  r.start();
  recognition.current = r;
  setState("listening");
}

function stop() {
  recognition.current?.stop(); // onend sets "idle" once the last words are in
  setState("processing");
}

<VoiceInput state={state} level={level} onStart={start} onStop={stop} />`,
      },
    ],
  },
  collapsible: {
    overview:
      "A single expandable disclosure built on Base UI with spatial-spring height and opacity transitions. For a group of related disclosures, use an [accordion](/docs/components/accordion). Pick a styled variant (`filled`, `outlined`, `tonal`, `pill`, or `ghost`) for ready-to-use Material 3 Expressive disclosures with built-in icons, supporting text, metadata pills and animated indicators — or keep the default `plain` variant when composing custom triggers such as AI traces (`Reasoning`, `ToolCall`, `Sources`, `Plan`).",
    usage: `import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from "@/components/expressive/collapsible";

<Collapsible variant="filled" defaultOpen>
  <CollapsibleTrigger icon={<SettingsIcon />} meta="3 params">
    Model parameters
  </CollapsibleTrigger>
  <CollapsiblePanel>
    Temperature 0.4 · Max tokens 4,096
  </CollapsiblePanel>
</Collapsible>

{/* Capsule-to-card morph with a plus → minus indicator */}
<Collapsible variant="pill">
  <CollapsibleTrigger>Recovery keys</CollapsibleTrigger>
  <CollapsiblePanel>amber-cedar-4821</CollapsiblePanel>
</Collapsible>`,
    props: {
      Collapsible: [
        {
          name: "variant",
          type: '"plain" | "filled" | "outlined" | "tonal" | "pill" | "ghost"',
          default: '"plain"',
          description: "Unstyled primitive or one of five styled Material 3 Expressive disclosures.",
        },
        { name: "open / defaultOpen", type: "boolean", default: "false", description: "Whether the panel is expanded (controlled / uncontrolled)." },
        { name: "onOpenChange", type: "(open: boolean, details) => void", description: "Called when the disclosure toggles." },
        { name: "disabled", type: "boolean", default: "false", description: "Prevents toggling." },
        motionProp,
        className,
      ],
      CollapsibleTrigger: [
        { name: "icon", type: "ReactNode", description: "Leading icon before the trigger label." },
        { name: "supportingText", type: "ReactNode", description: "Optional secondary line under the trigger label." },
        { name: "meta", type: "ReactNode", description: "Short trailing badge or summary shown before the indicator." },
        {
          name: "indicator",
          type: '"chevron" | "plus" | "none"',
          default: '"none" on plain · "plus" on pill · "chevron" otherwise',
          description: "Animated open/close indicator.",
        },
        { name: "render", type: "ReactElement", description: "Compose with another button or trigger element." },
        className,
      ],
      CollapsiblePanel: [
        { name: "hiddenUntilFound", type: "boolean", default: "false", description: "Keeps the panel mounted with `hidden=\"until-found\"` so browser find-in-page can reveal it." },
        { name: "keepMounted", type: "boolean", default: "false", description: "Keep panel children mounted while closed." },
        className,
      ],
    },
    accessibility: [
      "Trigger renders a native `<button>` wired with `aria-expanded` and `aria-controls`.",
      "Enter and Space toggle the panel; focus ring appears on keyboard focus.",
      "Respects `prefers-reduced-motion` and `motion=\"none\"`.",
    ],
  },
  "preview-card": {
    overview:
      "A hover preview for a link or reference, built on Base UI's PreviewCard. Hovering with a pointer reveals rich context in an elevated M3 container while keyboard and screen-reader users interact with the underlying link normally.",
    usage: `import { PreviewCard, PreviewCardContent, PreviewCardTrigger } from "@/components/expressive/preview-card";

<PreviewCard>
  <PreviewCardTrigger href="https://m3.material.io">Material 3</PreviewCardTrigger>
  <PreviewCardContent>
    Dynamic color roles, spring motion and 35 morphing shapes.
  </PreviewCardContent>
</PreviewCard>`,
    props: {
      PreviewCard: [
        { name: "open / defaultOpen", type: "boolean", description: "Whether the preview popup is visible." },
        { name: "onOpenChange", type: "(open: boolean, details) => void", description: "Called when visibility changes." },
        { name: "delay / closeDelay", type: "number", description: "Hover open and close delays in ms." },
      ],
      PreviewCardTrigger: [
        { name: "href", type: "string", description: "Destination URL for the link trigger." },
        { name: "render", type: "ReactElement", description: "Render as a framework router link." },
        className,
      ],
      PreviewCardContent: [
        { name: "side", type: '"top" | "bottom" | "left" | "right"', default: '"top"', description: "Preferred side relative to the trigger." },
        { name: "align", type: '"start" | "center" | "end"', default: '"center"', description: "Alignment along the trigger." },
        { name: "sideOffset", type: "number", default: "8", description: "Gap in px between the trigger and popup." },
        motionProp,
        className,
      ],
    },
    accessibility: [
      "Designed for sight-enhanced hover previews: never put essential actions or form inputs exclusively inside the preview.",
      "Keyboard focus stays on the underlying link without popup traps.",
    ],
  },
  skeleton: {
    overview:
      "Calm loading placeholders for layouts (`Skeleton`) and active AI labels (`ShimmerText`). Both read semantic M3 tokens (using the tertiary accent by default for ShimmerText) and fall back to static styling under reduced motion.",
    usage: `import { ShimmerText, Skeleton } from "@/components/expressive/skeleton";

<div className="flex gap-3">
  <Skeleton variant="circle" className="size-10" />
  <Skeleton variant="text" lines={3} />
</div>

<ShimmerText tone="tertiary">Thinking…</ShimmerText>`,
    props: {
      Skeleton: [
        { name: "variant", type: '"rect" | "text" | "circle"', default: '"rect"', description: "Placeholder silhouette." },
        { name: "lines", type: "number", description: "With `variant=\"text\"`, renders stacked lines with a 75% final line." },
        { name: "aria-label", type: "string", description: "Optional status announcement; without it the skeleton is `aria-hidden`." },
        motionProp,
        className,
      ],
      ShimmerText: [
        { name: "as", type: '"span" | "p" | "div"', default: '"span"', description: "Rendered HTML tag." },
        { name: "tone", type: '"tertiary" | "primary" | "neutral"', default: '"tertiary"', description: "Token role for the sweeping highlight." },
        { name: "active", type: "boolean", default: "true", description: "Turn off once work finishes to leave plain text." },
        motionProp,
        className,
      ],
    },
    accessibility: [
      "Skeletons are `aria-hidden=\"true\"` by default so screen readers skip decorative bars; pass `aria-label` to expose `role=\"status\"`.",
      "Under `prefers-reduced-motion: reduce` or `motion=\"none\"`, the shimmer stops and ShimmerText renders solid legible text.",
    ],
  },
  "chain-of-thought": {
    overview: "Show the work behind a reply as it happens. Each row represents an event your app can verify, such as a search, a document read or a tool call. In the demo, pick a block to check its dependencies and open a copyable usage example.",
    usage: `"use client";

import { ChainOfThought, type ChainOfThoughtStep } from "@/components/expressive/chain-of-thought";

export function Research({ status, retry }: {
  status: "queued" | "running" | "done" | "error";
  retry: (id: string) => void;
}) {
  const steps: ChainOfThoughtStep[] = [
    {
      id: "search",
      kind: "search",
      label: "Searched the docs",
      durationMs: 850,
      sources: [{ title: "Voice orb", href: "/docs/components/voice-orb" }],
    },
    {
      id: "playback",
      kind: "tool",
      label: status === "done" ? "Checked playback" : "Check playback",
      status,
      summary: status === "error" ? "The request timed out." : undefined,
      detail: status === "done" ? "A local file can play without mic access." : undefined,
    },
  ];

  return <ChainOfThought title="Research" steps={steps} onRetry={(step) => retry(step.id)} />;
}`,
    props: {
      ChainOfThought: [
        { name: "steps", type: "readonly ChainOfThoughtStep[]", description: "Events in display order. An empty array hides the component." },
        { name: "variant", type: '"timeline" | "compact" | "cards" | "focus"', default: '"timeline"', description: "Connect events on a timeline, fit more steps in compact rows, separate results into cards or focus on active work." },
        { name: "title", type: "string", default: '"Activity"', description: "Label for the activity list and its disclosure button." },
        { name: "durationMs", type: "number", description: "Elapsed time for the reply. Supply this separately because steps can overlap." },
        { name: "open / defaultOpen", type: "boolean", default: "true (defaultOpen)", description: "Control visibility or set the initial state." },
        { name: "onOpenChange", type: "(open: boolean) => void", description: "Called when the reader toggles the timeline." },
        { name: "onRetry", type: "(step: ChainOfThoughtStep) => void", description: "Adds a Retry button to failed rows. Set that step to running while the request is in flight." },
        motionProp,
        className,
      ],
      ChainOfThoughtStep: [
        { name: "id", type: "string", description: "Unique, stable key for this event across updates." },
        { name: "label", type: "string", description: "Short action label. It becomes a disclosure button when detail is present." },
        { name: "kind", type: '"search" | "read" | "tool" | "summary"', default: '"summary"', description: "Selects the action icon. Compact rows use a checkmark for completed steps." },
        { name: "status", type: '"queued" | "running" | "done" | "error"', default: '"done"', description: "Queued and running steps count toward progress. A failed step stays visible in the header count." },
        { name: "summary", type: "ReactNode", description: "Visible result or progress update." },
        { name: "detail", type: "ReactNode", description: "Optional expandable content, such as a query, transcript excerpt or retry button." },
        { name: "sources", type: "{ href: string; title: string; domain?: string; excerpt?: ReactNode; icon?: ReactNode }[]", description: "Sources for this step. Each distinct URL gets a link with a preview. More than three links fold into a disclosure." },
        { name: "durationMs", type: "number", description: "Time spent on this step in milliseconds." },
      ],
    },
    notes: [
      "Use variant=\"focus\" for longer runs. It keeps all running and failed steps visible. When none are active or failed, it shows the first queued step or the final result. Readers can reveal the full history at any time.",
      "Append events as they arrive. Replace the running row with its result using the same ID so expanded details stay open. Use a new key on ChainOfThought for each reply.",
      "Send only public summaries and approved sources to the browser. Keep private model reasoning, credentials and raw tool payloads on the server.",
    ],
    accessibility: [
      "Tab to the timeline or a step with details. Enter or Space toggles it. Source links open in a new tab.",
      "A polite status announces the current action, parallel work, failures and completion. Changes to streamed detail text stay quiet.",
    ],
  },
  reasoning: {
    overview:
      "A collapsible \"Thinking…\" trace for reasoning models. While `streaming` is true it opens automatically, shows Expressive's morphing loader in the tertiary accent role and counts elapsed seconds; when streaming ends it freezes the duration and collapses unless the user already toggled it. Pick a `variant` to fit the surface: `pill` (default) is a bordered pill over a boxed trace, `ghost` is plain text with the trace hung off a side rule, `card` is one quiet surface that stacks with `ToolCall`, and `peek` shows a short window that follows the newest lines while the model thinks.",
    usage: `import { Reasoning, ReasoningContent, ReasoningTrigger } from "@/components/expressive/reasoning";

<Reasoning streaming={isThinking}>
  <ReasoningTrigger />
  <ReasoningContent>{reasoningText}</ReasoningContent>
</Reasoning>

{/* Follow the newest lines while thinking; press to read it all */}
<Reasoning variant="peek" streaming={isThinking}>
  <ReasoningTrigger />
  <ReasoningContent>{reasoningText}</ReasoningContent>
</Reasoning>`,
    props: {
      Reasoning: [
        {
          name: "variant",
          type: '"pill" | "ghost" | "card" | "peek"',
          default: '"pill"',
          description:
            "`pill`: bordered pill trigger over a boxed trace. `ghost`: plain text trigger, trace on a side rule. `card`: one surface, like `ToolCall`. `peek`: while streaming, a short window pinned to the newest lines; the first press shows the whole trace.",
        },
        { name: "streaming", type: "boolean", default: "false", description: "Shows the tertiary morphing loader, shimmer label and elapsed timer." },
        { name: "duration", type: "number", description: "Explicit elapsed duration in seconds; overrides the built-in timer." },
        { name: "autoCollapse", type: "boolean", default: "true", description: "Opens when streaming starts and collapses when it finishes (respects manual toggles)." },
        { name: "open / defaultOpen / onOpenChange", type: "boolean", description: "Controlled or uncontrolled disclosure state." },
        motionProp,
        className,
      ],
      ReasoningTrigger: [
        { name: "streamingLabel", type: "ReactNode", default: '"Thinking…"', description: "Label shown while streaming." },
        { name: "completedLabel", type: "ReactNode | ((seconds: number | null) => ReactNode)", description: "Custom label after streaming finishes." },
        { name: "icon", type: "ReactNode", description: "Replaces the default morphing / soft-burst indicator." },
        className,
      ],
      ReasoningContent: [className],
    },
    accessibility: [
      "Marks the trace container `aria-busy=\"true\"` while streaming without flooding screen readers on every token.",
      "Announces coarse state transitions (thinking started / thought duration) via a polite live region.",
      "Keyboard toggling uses Base UI Collapsible (`aria-expanded`, Enter and Space).",
      "`peek` only clips the trace visually: the whole text stays in the accessibility tree, and while it peeks the trigger's name ends in \"show all\" because the first press expands instead of closing.",
    ],
  },
  "tool-call": {
    overview:
      "A quiet inline card for an agent tool call. Every state shares one neutral surface: a small glyph and a status word carry the state, and a finished call shows just its name and duration. Expand it for copyable JSON input and output, with Approve / Deny controls when human-in-the-loop confirmation is required.",
    usage: `import {
  ToolCall, ToolCallApproval, ToolCallContent, ToolCallSection, ToolCallTrigger,
} from "@/components/expressive/tool-call";

<ToolCall state={state}>
  <ToolCallTrigger name="run_sql" summary="SELECT count(*) FROM sessions" />
  <ToolCallContent>
    <ToolCallSection label="Input" value={{ query: "SELECT count(*) FROM sessions" }} />
  </ToolCallContent>
  <ToolCallApproval onApprove={approve} onDeny={deny} />
</ToolCall>`,
    guides: [
      {
        title: "Mapping from Vercel AI SDK tool parts",
        intro: [
          "ToolCall has no AI SDK dependency; map `ToolUIPart.state` directly to `ToolCallState` with a one-line lookup table.",
        ],
        code: `import type { ToolCallState } from "@/components/expressive/tool-call";

const toolStateMap: Record<string, ToolCallState> = {
  "input-streaming": "pending",
  "input-available": "running",
  "approval-requested": "awaiting-approval",
  "output-available": "done",
  "output-error": "error",
  "output-denied": "denied",
};`,
      },
    ],
    props: {
      ToolCall: [
        { name: "state", type: '"pending" | "running" | "awaiting-approval" | "done" | "error" | "denied"', default: '"done"', description: "Lifecycle state of the tool call." },
        { name: "open / defaultOpen / onOpenChange", type: "boolean", description: "Disclosure state; auto-opens on `awaiting-approval` and `error` by default." },
        motionProp,
        className,
      ],
      ToolCallTrigger: [
        { name: "name", type: "ReactNode", description: "Tool identifier." },
        { name: "summary", type: "ReactNode", description: "Short target or argument preview beside the name." },
        { name: "duration", type: "ReactNode", description: "Optional runtime shown before the status." },
        { name: "icon", type: "ReactNode", description: "Replaces the state glyph." },
        { name: "statusLabels", type: "Partial<Record<ToolCallState, string>>", description: "Override the status text. The `done` label is read by screen readers but not shown." },
        className,
      ],
      ToolCallSection: [
        { name: "label", type: "ReactNode", description: "Section title, e.g. \"Input\", \"Output\" or \"Error\"." },
        { name: "value", type: "unknown", description: "JSON or text payload; objects are pretty-printed automatically." },
        { name: "tone", type: '"default" | "error"', default: '"default"', description: "Use `error` for error output styling." },
        { name: "html", type: "string", description: "Pre-highlighted HTML (e.g. Shiki output) shown in place of the plain payload. Only pass trusted HTML." },
        { name: "language", type: "string", description: "Set as `data-language` on the payload; objects default to `json`." },
        { name: "maxHeight", type: "string", default: '"14rem"', description: "Maximum payload height before it scrolls." },
        { name: "copyText", type: "string", description: "Text the copy button copies when you render custom `children`." },
        className,
      ],
      ToolCallApproval: [
        { name: "message", type: "ReactNode", default: '"Allow this tool to run?"', description: "Confirmation prompt." },
        { name: "approveLabel / denyLabel", type: "string", default: '"Approve" / "Deny"', description: "Button labels." },
        { name: "onApprove / onDeny", type: "() => void", description: "Handlers invoked when the user responds." },
        { name: "alwaysShow", type: "boolean", default: "false", description: "Render even when the parent state isn't `awaiting-approval`." },
      ],
    },
    accessibility: [
      "Automatically opens details on `awaiting-approval` so users can inspect arguments before confirming.",
      "Approval controls sit in a labelled `role=\"group\"`; status transitions announce politely via `aria-live=\"polite\"`.",
      "Each section's copy button is labelled after its section (\"Copy input\") and announces \"Copied\" to screen readers.",
      "A finished call hides the word \"Done\" visually but keeps it in the trigger's accessible name.",
    ],
  },
  sources: {
    overview:
      "Grounded citations for AI replies. `InlineCitation` places a numbered or named tertiary pill in prose with a PreviewCard hover preview, while `Sources` adds a collapsible tray below the message listing every cited reference.",
    usage: `import { InlineCitation, SourceItem, Sources, SourcesList, SourcesTrigger } from "@/components/expressive/sources";

<p>
  Dynamic color derives 49 roles from one seed
  <InlineCitation index={1} href="https://m3.material.io/styles/color/roles" title="Color roles" excerpt="Each container role pairs with an on-color." />.
</p>

<Sources count={1}>
  <SourcesTrigger />
  <SourcesList>
    <SourceItem index={1} href="https://m3.material.io/styles/color/roles" title="Color roles" />
  </SourcesList>
</Sources>`,
    props: {
      InlineCitation: [
        { name: "href", type: "string", description: "Destination URL of the cited source." },
        { name: "title", type: "string", description: "Source title shown in the preview card and accessible name." },
        { name: "index", type: "number | string", description: "Citation number shown inside the pill." },
        { name: "label", type: "ReactNode", description: "Custom pill label; defaults to `index` or hostname." },
        { name: "domain / excerpt / meta / icon", type: "ReactNode", description: "Metadata displayed inside the hover preview card." },
        motionProp,
      ],
      Sources: [
        { name: "count", type: "number", description: "Number of cited sources for the default trigger label (\"3 sources\")." },
        { name: "open / defaultOpen / onOpenChange", type: "boolean", description: "Disclosure state of the sources tray." },
        motionProp,
      ],
      SourceItem: [
        { name: "href", type: "string", description: "Source URL." },
        { name: "title", type: "ReactNode", description: "Display title." },
        { name: "index / domain / excerpt / icon", type: "ReactNode", description: "Optional citation badge, hostname override and snippet." },
      ],
    },
    accessibility: [
      "Inline citations are ordinary external links with descriptive `aria-label`s (\"Source 1: Color roles\"), so keyboard and screen-reader navigation is never interrupted.",
      "SourcesList renders a labelled `<ul>` inside a Base UI Collapsible.",
    ],
  },
  plan: {
    overview:
      "A collapsible multi-step execution plan for agentic workflows. Quiet like `ToolCall`: one neutral surface, a step counter and hairline progress rail on the header, and a small glyph per step status (`pending`, `running`, `done`, `error`, `skipped`). Only the running step moves (tertiary morphing loader and shimmer), and only a failed step changes color.",
    usage: `import { Plan, PlanList, PlanStep, PlanTrigger } from "@/components/expressive/plan";

<Plan streaming completed={1} total={3}>
  <PlanTrigger title="Migrate design tokens" />
  <PlanList>
    <PlanStep status="done" title="Inspect existing tokens" />
    <PlanStep status="running" title="Update component imports" />
    <PlanStep status="pending" title="Run registry build" />
  </PlanList>
</Plan>`,
    props: {
      Plan: [
        { name: "streaming", type: "boolean", default: "false", description: "Shows the tertiary morphing loader and a shimmer on the title, and turns the progress rail tertiary." },
        { name: "completed / total", type: "number", description: "Shows a `completed / total` counter and a hairline progress rail on the header." },
        { name: "defaultOpen / open / onOpenChange", type: "boolean", default: "true", description: "Collapsible state of the step list." },
        motionProp,
        className,
      ],
      PlanTrigger: [
        { name: "title", type: "ReactNode", default: '"Plan"', description: "Plan heading." },
        { name: "icon", type: "ReactNode", description: "Replaces the leading status icon." },
        className,
      ],
      PlanStep: [
        { name: "status", type: '"pending" | "running" | "done" | "error" | "skipped"', default: '"pending"', description: "Step status." },
        { name: "title", type: "ReactNode", description: "Step title." },
        { name: "description / meta", type: "ReactNode", description: "Optional supporting copy and trailing metadata." },
        className,
      ],
      "PlanList / PlanActions": [className],
    },
    accessibility: [
      "Steps render in an ordered `<ol>` with screen-reader status prefixes (\"Completed:\", \"In progress:\", \"Failed:\").",
      "The counter is read as \"2 of 5 done\" in the trigger's accessible name; the rail is decorative.",
      "The running step sets `aria-current=\"step\"`.",
    ],
  },
  artifact: {
    overview:
      "A panel for generated code, documents or live previews. On tablet and desktop screens it docks beside a conversation at a fixed `width`; on phones (below 768px) it becomes a modal BottomSheet you can swipe closed. Pair with `ArtifactCard` inside a message to open or focus it.",
    usage: `import { Artifact, ArtifactCard } from "@/components/expressive/artifact";

<ArtifactCard title="WelcomeCard.tsx" subtitle="React · v1" language="tsx" active={open} onClick={() => setOpen(true)} />

<Artifact
  open={open}
  onOpenChange={setOpen}
  title="WelcomeCard.tsx"
  language="tsx"
  code={code}
  preview={<WelcomeCard />}
/>`,
    props: {
      Artifact: [
        { name: "open / onOpenChange / onClose", type: "boolean / () => void", default: "true", description: "Controls panel visibility and close actions." },
        { name: "title / subtitle / icon", type: "ReactNode", description: "Header title, secondary line and optional leading icon." },
        { name: "code / html / language", type: "string", description: "Source shown in the Code tab (via CodeBlock), copied by Copy and downloaded by Download." },
        { name: "preview", type: "ReactNode", description: "Live preview shown in the Preview tab (or as the sole body when `code` is omitted)." },
        { name: "tab / defaultTab / onTabChange", type: '"preview" | "code"', description: "Active tab when both `preview` and `code` are present." },
        { name: "width", type: "string", default: '"28rem"', description: "Docked desktop width (CSS length)." },
        { name: "filename / onDownload", type: "string / () => void", description: "File name or custom download handler." },
        { name: "streaming", type: "boolean", default: "false", description: "Shows the tertiary morphing loader and shimmer title while generating." },
        motionProp,
        className,
      ],
      ArtifactCard: [
        { name: "title / subtitle / language / icon", type: "ReactNode", description: "Card metadata." },
        { name: "active / streaming", type: "boolean", description: "Highlights the open artifact (`aria-pressed`) or shows generation progress." },
        motionProp,
      ],
    },
    accessibility: [
      "Desktop panel renders as an `<aside>` landmark; when closed it sets `inert` and `aria-hidden` so Tab skips hidden controls.",
      "On phones (<768px) it becomes a modal BottomSheet with focus trapping, Escape dismissal and swipe-to-close.",
      "Copy announces confirmation politely via `aria-live=\"polite\"`; Preview and Code use accessible Base UI Tabs.",
    ],
  },
  "ascii-brain": {
    overview:
      "ASCII Brain fills a slowly turning 3D brain with your text. The words stay on a fixed character grid while the light, the folds and passing ripples change how each letter is set. With `interactive`, the brain takes a moment to turn and look at the pointer, then goes back to its slow turn when the pointer leaves.",
    usage: `import { AsciiBrain } from "@/components/expressive/shaders/ascii-brain";

<AsciiBrain interactive align="right" text="Buy lemons. Call Noor. Finish the map." className="grid min-h-[70vh] items-center px-[6%]">
  <h1 className="max-w-[9ch] text-display-large text-on-primary-fixed">Made of what you write</h1>
</AsciiBrain>`,
    props: {
      AsciiBrain: [
        ...figureProps("brain", "72"),
        { name: "angle", type: "number", default: "18", description: "Where the turn starts, in degrees. 0 is a side view and 90 looks at the front. With `speed={0}` the brain rests here." },
        { name: "activity", type: "number", default: "0.6", description: "Strength of the ripples that cross the folds, from 0 to 1." },
        ...landscapeProps,
      ],
    },
    accessibility: [
      "The text inside the brain is decorative and hidden from assistive technology. Put anything people need to read in `children`.",
      ...landscapeAccessibility,
    ],
  },
  "ascii-phoenix": {
    overview:
      "ASCII Phoenix sets a phoenix in your text, with every feather shaded in its own letters. Change `state` and it acts out the way there: on `idle` it circles behind the page, spreads its wings to brake and settles on its pyre, where it preens, stretches, ruffles its feathers and cries fire. On `flying` it crouches, opens its wings and leaps off. With `interactive`, it hovers at the pointer, and a press burns it to a heap of ash that it bursts out of again. That rebirth is also the intro. Leave out the colors to draw it in ink alone.",
    usage: `import { useState } from "react";
import { Button } from "@/components/expressive/button";
import { AsciiPhoenix } from "@/components/expressive/shaders/ascii-phoenix";

export function Hero() {
  const [state, setState] = useState<"flying" | "idle">("flying");
  return (
    <AsciiPhoenix
      interactive
      state={state}
      color="#1c0709"
      background="#150a14"
      body="#8f1626"
      feathers={["#d8322c", "#f47a2a", "#ffbe46", "#ffedb8"]}
      fire={["#fff0b0", "#ff8a2b"]}
      ash="#6f5f68"
      align="right"
      className="grid min-h-[80vh] content-center justify-items-start gap-6 p-[6%]"
    >
      <h1 className="max-w-[8ch] text-display-large text-[#ffedb8]">Rise first, explain later</h1>
      <Button onClick={() => setState(state === "idle" ? "flying" : "idle")}>
        {state === "idle" ? "Take off" : "Land"}
      </Button>
    </AsciiPhoenix>
  );
}`,
    props: {
      AsciiPhoenix: [
        { name: "state", type: '"flying" | "idle"', default: '"flying"', description: "Let it fly, or sit on its pyre. When this changes, it lands or takes off, and it can change its mind halfway." },
        ...figureProps("phoenix", "104"),
        { name: "feathers", type: "readonly ShaderColor[]", description: "Up to four colors for its feathers over `body`, from dark to bright. Leave them out to show the feathers in shade alone." },
        { name: "fire", type: "readonly ShaderColor[]", description: "Two colors for the fire, from its heart out: flame and fire. One color paints all of it." },
        { name: "ash", type: "ShaderColor", description: "Color of the ashes and the logs." },
        { name: "pyre", type: "boolean", default: "true", description: "Show the logs it burns and sits on, at the bottom of the page. Without them it sits on the ground." },
        { name: "spirit", type: "number", default: "0.5", description: "How lively it is, from 0 to 1: its speed, its wingbeats, and how much it does while it sits." },
        { name: "rebirth", type: "boolean", default: "true", description: "Let it burn and rise again now and then, and on a press if `interactive` is on." },
        { name: "intro", type: "boolean", default: "true", description: "Open with a rebirth when it first comes into view. Give the component a new `key` to play it again. Reduced motion skips it." },
        ...landscapeProps.filter((prop) => prop.name !== "seed"),
      ],
    },
    accessibility: [
      "The text inside the phoenix is decorative and hidden from assistive technology. Put anything people need to read in `children`.",
      "It bursts out of the fire with a bright ring that crosses the page once. Set `intro={false}` and `rebirth={false}` for a calm page.",
      ...landscapeAccessibility,
    ],
  },
  "ascii-yin-yang": {
    overview:
      "ASCII Yin Yang sets fire and water chasing each other's tails, each half made of its own words. It opens with a six-second intro that follows the old creation story: the void bursts into two comets, the two spiral into the wheel, and the wheel gives rise to the eight trigrams. After that, the trigrams read the wheel as it turns, so each one shows how much yin and yang is passing below it. With `interactive`, the wheel leans toward the pointer, and a press makes the dot in each half flood it until fire and water have traded places. Leave out the colors for the classic symbol in ink alone.",
    usage: `import { AsciiYinYang } from "@/components/expressive/shaders/ascii-yin-yang";

<AsciiYinYang
  interactive
  yangText="Sun, noon, summer, drums. Say it louder.  "
  yinText="Moon, midnight, winter, rain. Listen.  "
  color="#0a0914"
  background="#0b0a15"
  yang={["#ffe9a0", "#ff8432", "#cf2f27"]}
  yin={["#f2f9ff", "#4a9ce0", "#1c4a96"]}
  ring="#d6b06a"
  align="right"
  className="grid min-h-[80vh] items-center p-[6%]"
>
  <h1 className="max-w-[8ch] text-display-large text-[#f2f9ff]">Balance is a moving thing</h1>
</AsciiYinYang>`,
    props: {
      AsciiYinYang: [
        { name: "yangText", type: "string", description: "The words of the fire. Falls back to `text`, then to sample notes." },
        { name: "yinText", type: "string", description: "The words of the water. Falls back to `text`, then to sample notes." },
        { name: "text", type: "string", description: "The words of both halves, when they share them." },
        { name: "yang", type: "readonly ShaderColor[]", description: "Up to three colors for the fire, from its heart out: flame, fire and ember. One color paints all of it. Leave it out for ink alone." },
        { name: "yin", type: "readonly ShaderColor[]", description: "Up to three colors for the water: foam, water and deep. Leave it out for ink alone." },
        { name: "ring", type: "ShaderColor", description: "Color of the trigrams. Without it they are solid ink." },
        { name: "trigrams", type: "boolean", default: "true", description: "Surround the wheel with the eight trigrams." },
        { name: "wild", type: "number", default: "0.7", description: "How far flames and waves reach out of the wheel, from 0 for the plain symbol to 1." },
        { name: "trade", type: "boolean", default: "true", description: "Let fire and water trade places now and then, and on a press if `interactive` is on." },
        { name: "intro", type: "boolean", default: "true", description: "Play the intro when the wheel first comes into view. Give the component a new `key` to play it again. Reduced motion skips it." },
        ...figureProps("wheel", "104").filter((prop) => prop.name !== "text" && prop.name !== "glow" && prop.name !== "body"),
        ...landscapeProps,
      ],
    },
    accessibility: [
      "The text inside the wheel is decorative and hidden from assistive technology. Put anything people need to read in `children`.",
      "The intro has two bright rings that cross the page once each. Set `intro={false}` where people see it often, such as on a page they return to all day.",
      ...landscapeAccessibility,
    ],
  },
  "ascii-loong": {
    overview:
      "ASCII Loong flies a Chinese dragon made of your text around the page. It weaves through clouds and passes over and under its own coils, with its mane, whiskers and tail trailing behind. With `interactive`, it races to the pointer and coils around it, and pressing makes it breathe fire. Leave out the colors to draw it in ink alone, or set `body` and the rest to paint it.",
    usage: `import { AsciiLoong } from "@/components/expressive/shaders/ascii-loong";

<AsciiLoong
  interactive
  color="#1b0d14"
  background="#12203a"
  body="#fbf3e2"
  belly="#e8cfa0"
  scales="#d9bd8c"
  mane="#d8282c"
  horns="#ecb93f"
  pearl="#ffe07a"
  fire="#ff6a2b"
  cloud="#2b4270"
  className="grid min-h-[80vh] items-end p-[6%]"
>
  <h1 className="max-w-[10ch] text-display-large text-[#fbf3e2]">Year of the loong</h1>
</AsciiLoong>`,
    props: {
      AsciiLoong: [
        ...figureProps("loong", "104"),
        { name: "belly", type: "ShaderColor", description: "Color of the belly plates. Leave out any of these colors to let the body color or the paper show through." },
        { name: "scales", type: "ShaderColor", description: "Color of the lines between the scales." },
        { name: "mane", type: "ShaderColor", description: "Color of the mane, whiskers, crest and tail." },
        { name: "horns", type: "ShaderColor", description: "Color of the antlers, claws and fangs." },
        { name: "pearl", type: "ShaderColor", description: "Color of the pearl, the eyes and the heart of the fire." },
        { name: "fire", type: "ShaderColor", description: "Color of the flames and the mouth." },
        { name: "cloud", type: "ShaderColor", description: "Color of the clouds. Leave it out for faint letters on the paper." },
        { name: "activity", type: "number", default: "0.5", description: "How restless it is, from 0 to 1: its speed, its waves and its stride." },
        { name: "clouds", type: "number", default: "0.7", description: "How many clouds it flies through, from 0 for a clear sky to 1." },
        { name: "breath", type: "boolean", default: "true", description: "Breathe fire now and then, and while the pointer is pressed if `interactive` is on." },
        ...landscapeProps.filter((prop) => prop.name !== "seed"),
      ],
    },
    accessibility: [
      "The text inside the loong is decorative and hidden from assistive technology. Put anything people need to read in `children`.",
      ...landscapeAccessibility,
    ],
  },
  "ascii-koi": {
    overview:
      "ASCII Koi sets a sculpted 3D koi in your text, seen from above as it swims. Its whole body bends into slow turns, the tail sweeps behind it and its shadow follows along the bottom. With `interactive`, it takes a moment to turn and head for the pointer. Add `body` and `patches` for a white koi with red markings, or leave them out to draw it in ink alone. The koi is based on [IkanKoi3D_032](https://sketchfab.com/3d-models/ikankoi3d-032-721a743e2a7d49eaa59e07a67a23a7e8) by nurulaini, licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Credit the author wherever you use this shader.",
    usage: `import { AsciiKoi } from "@/components/expressive/shaders/ascii-koi";

<AsciiKoi
  interactive
  align="right"
  color="#06262e"
  background="#2c8c86"
  body="#fff6ea"
  patches="#f2502b"
  className="grid min-h-[70vh] items-center px-[6%]"
>
  <h1 className="max-w-[9ch] text-display-large text-[#fff6ea]">Take the slow way</h1>
</AsciiKoi>`,
    props: {
      AsciiKoi: [
        ...figureProps("koi", "100"),
        { name: "patches", type: "ShaderColor", description: "Color of the markings on its back: a theme color role or any CSS color. Leave it out to set them apart by shade alone." },
        { name: "fins", type: "ShaderColor", description: "Color of the fins and tail. Leave it out to give them the color of the body." },
        { name: "angle", type: "number", default: "28", description: "Which way the koi starts out, in degrees. 0 swims to the right and 90 up the page. With `speed={0}` it stays on this heading." },
        { name: "activity", type: "number", default: "0.6", description: "How hard it swims, from 0 to 1. At 0 it glides, with only a trace of movement in the tail." },
        { name: "shadow", type: "boolean", default: "true", description: "Show its shadow on the bottom of the pond." },
        ...landscapeProps.filter((prop) => prop.name !== "seed"),
      ],
    },
    accessibility: [
      "The text inside the koi is decorative and hidden from assistive technology. Put anything people need to read in `children`.",
      ...landscapeAccessibility,
    ],
  },
  "ascii-rose": {
    overview:
      "ASCII Rose grows a 3D rose out of your text. Every petal is cupped and curls over at its rim, and the outer ones open first. The words stay on a fixed character grid while the flower turns, closes a little and opens again. With `interactive`, it takes a moment to lean toward the pointer. Set `bloom` anywhere from a bud to a full flower, for example from scroll progress. Leave out the colors for a rose in ink alone.",
    usage: `import { AsciiRose } from "@/components/expressive/shaders/ascii-rose";

<AsciiRose
  interactive
  align="right"
  color="#1a0710"
  background="#1a0710"
  body="#e2374f"
  rim="#ff9a9a"
  leaves="#5c9a62"
  className="grid min-h-[70vh] items-center px-[6%]"
>
  <h1 className="max-w-[9ch] text-display-large text-[#ffe3df]">Say it with words</h1>
</AsciiRose>`,
    props: {
      AsciiRose: [
        ...figureProps("rose", "92"),
        { name: "rim", type: "ShaderColor", description: "Color where the petals curl over: a theme color role or any CSS color. Leave it out to set the rims apart by shade alone." },
        { name: "leaves", type: "ShaderColor", description: "Color of the stem and leaves. Leave it out to give them the color of the petals." },
        { name: "bloom", type: "number", default: "0.85", description: "How far the flower is open, from 0 for a bud to 1." },
        { name: "activity", type: "number", default: "0.5", description: "How far the flower closes and opens again on its own, from 0 to 1. At 0 it holds still at `bloom`." },
        { name: "angle", type: "number", default: "-20", description: "Where the turn starts, in degrees. At 0 the flower leans toward you and at 180 away. With `speed={0}` the rose rests here." },
        ...landscapeProps,
      ],
    },
    accessibility: [
      "The text inside the rose is decorative and hidden from assistive technology. Put anything people need to read in `children`.",
      ...landscapeAccessibility,
    ],
  },
  "ascii-donut": {
    overview:
      "ASCII Donut tumbles a frosted 3D donut made of your text, a nod to Andy Sloane’s [donut.c](https://www.a1k0n.net/2011/07/20/donut-math.html). The words stay on a fixed character grid while the light, the dripping icing and the sprinkles change how each letter is set. With `interactive`, it stops tumbling and turns its icing toward the pointer. Leave out the colors for a donut in ink alone, or add `body`, `icing` and `sprinkleColors` to decorate it.",
    usage: `import { AsciiDonut } from "@/components/expressive/shaders/ascii-donut";

<AsciiDonut
  interactive
  align="right"
  color="#4a1230"
  background="#ffd9e4"
  body="#f0b97a"
  icing="#ff8fb8"
  sprinkleColors={["#fff6d8", "#ffd84d", "#7fe0d0"]}
  className="grid min-h-[70vh] items-center px-[6%]"
>
  <h1 className="max-w-[9ch] text-display-large text-[#4a1230]">Fresh at five</h1>
</AsciiDonut>`,
    props: {
      AsciiDonut: [
        ...figureProps("donut", "84"),
        { name: "icing", type: "ShaderColor", description: "Color of the icing: a theme color role or any CSS color. Leave it out to set the icing apart by shade alone." },
        { name: "sprinkles", type: "number", default: "0.7", description: "How many sprinkles, from 0 for none to 1. `seed` moves them and the drips around." },
        { name: "sprinkleColors", type: "ShaderColor[]", description: "Colors the sprinkles take turns with. Leave it out for sprinkles that are only shaded." },
        { name: "bite", type: "boolean", default: "false", description: "Take a bite out of the donut." },
        { name: "tumble", type: "number", default: "0.6", description: "How fast the donut rolls over, from 0 to 1. At 0 it spins in place with the icing toward you." },
        { name: "angle", type: "number", default: "-24", description: "Where the turn starts, in degrees. 0 shows the icing and 180 the plain back. With `speed={0}` the donut rests here." },
        ...landscapeProps,
      ],
    },
    accessibility: [
      "The text inside the donut is decorative and hidden from assistive technology. Put anything people need to read in `children`.",
      ...landscapeAccessibility,
    ],
  },
  "ascii-reach": {
    overview:
      "ASCII Reach draws two hands reaching toward one another. Dots, letters and reversed type shade the fingers. Supply `text` to use your own words. Set `align` to place both hands at the top, center or bottom of the frame. With `interactive`, the hands follow a pointer or touch. Hold to close the gap and release to let them drift apart.",
    usage: `import { AsciiReach } from "@/components/expressive/shaders/ascii-reach";

<AsciiReach interactive align="bottom" className="aspect-[4/3] w-full rounded-3xl" />`,
    props: {
      AsciiReach: [
        { name: "align", type: '"top" | "center" | "bottom"', default: '"center"', description: "Vertical position of the pair. The wrists stay at opposite edges." },
        { name: "text", type: "string", description: "Words to repeat across the hands. Leave blank for a mix of ASCII marks chosen by brightness." },
        { name: "color", type: "ShaderColor", default: '"#faf9f6"', description: "Ink for the hands. Accepts theme roles and CSS colors." },
        { name: "background", type: "ShaderColor", default: '"#000"', description: "Color behind the hands and inside the brightest letters." },
        { name: "gap", type: "number", default: "0.5", description: "Resting distance between the fingertips, from 0 (touching) to 1 (far apart)." },
        { name: "rows", type: "number", default: "68", description: "Character rows across the band containing the hands, from 32 to 96. Lower values give larger letters." },
        { name: "zoom", type: "number", default: "1", description: "Size of the hands, from 0.7 to 1.25." },
        { name: "seed", type: "number", default: "1", description: "Pick a repeatable mix of characters and shading." },
        ...landscapeProps.filter((prop) => prop.name !== "seed"),
      ],
    },
    accessibility: [
      "The words inside the hands are decorative. Put any message people need to read in `children`.",
      ...landscapeAccessibility,
    ],
  },
  "ascii-hand": {
    overview:
      "ASCII Hand floats a sculpted 3D hand over its own shadow and sets it in your text. It turns slowly while the fingers drift one after another. With `interactive`, the palm takes a moment to turn toward the pointer. Add `body` to give the hand its own color against the background. The hand is based on [giants' hand](https://sketchfab.com/3d-models/giants-hand-9c334165a98e423c952961821f9d3a82) by DJMaesen, licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Credit the author wherever you use this shader.",
    usage: `import { AsciiHand } from "@/components/expressive/shaders/ascii-hand";

<AsciiHand interactive align="right" color="#0b3b36" background="#86cfc3" body="#fff" className="grid min-h-[70vh] items-center px-[6%]">
  <h1 className="max-w-[9ch] text-display-large text-[#0b3b36]">Made by hand</h1>
</AsciiHand>`,
    props: {
      AsciiHand: [
        ...figureProps("hand", "100"),
        { name: "angle", type: "number", default: "56", description: "Where the turn starts, in degrees. 0 shows the palm and 180 the back. With `speed={0}` the hand rests here." },
        { name: "rotate", type: "number", default: "0", description: "Rotate the hand clockwise, in degrees. 0 hangs down, 90 points the fingers left and 180 points them up. It keeps turning around its own axis." },
        { name: "curl", type: "number", default: "0.4", description: "How far the fingers close, from 0 for an open hand to 1 for a loose fist." },
        { name: "activity", type: "number", default: "0.6", description: "How much the fingers move on their own, from 0 to 1." },
        { name: "shadow", type: "boolean", default: "true", description: "Show the shadow on the floor below." },
        ...landscapeProps.filter((prop) => prop.name !== "seed"),
      ],
    },
    accessibility: [
      "The text inside the hand is decorative and hidden from assistive technology. Put anything people need to read in `children`.",
      ...landscapeAccessibility,
    ],
  },
  "ascii-peaks": {
    overview:
      "ASCII Peaks draws a striped arch above two layers of mountains. The slopes use rows of punctuation and letters, with denser marks on the sunlit faces. Both ridges scroll seamlessly at different speeds. Move the pointer to shift the view.",
    usage: `import { AsciiPeaks } from "@/components/expressive/shaders/ascii-peaks";

<AsciiPeaks interactive className="h-[70vh] rounded-3xl" />`,
    props: {
      AsciiPeaks: [
        { name: "palette", type: '"mono" | "phosphor" | "amber"', default: '"mono"', description: "White on charcoal, green on dark pine or warm amber on brown." },
        { name: "rows", type: "number", default: "108", description: "Character rows from 48 to 140. Fewer rows make larger marks on short banners." },
        { name: "horizon", type: "number", default: "0.5", description: "Vertical position of the ridges from 0.35 to 0.65 of the scene height." },
        { name: "span", type: "number", default: "1", description: "Scale the width of the arch from 0.5 to 1.4." },
        ...landscapeProps,
      ],
    },
    accessibility: landscapeAccessibility,
  },
  "paper-crane": {
    overview:
      "Paper Crane folds a card from your page into a paper crane. Wrap the card and change `state`: it folds itself up, takes off, circles the page, lands where it left and unfolds into the same card again. The creases are those of a real crane, worked out so the sheet folds flat, and your card is printed on it. If the card changes in the meantime, so does the print. Use it to send a message, archive a note, or turn a dialog into something people remember.",
    usage: `import { useState } from "react";
import { Button } from "@/components/expressive/button";
import { Card } from "@/components/expressive/card";
import { PaperCrane, type CraneState } from "@/components/expressive/shaders/paper-crane";

export function Invite() {
  const [state, setState] = useState<CraneState>("card");
  return (
    <PaperCrane state={state} className="w-72">
      <Card variant="filled" className="aspect-square justify-between p-6">
        <h2 className="text-display-small-emphasized">Dinner Friday?</h2>
        <Button className="self-start" onClick={() => setState("away")}>Send</Button>
      </Card>
    </PaperCrane>
  );
}`,
    guides: [
      {
        title: "Doing something once it is gone",
        intro: [
          "`onSettle` runs when the crane has finished what you asked for. Wait for it before you remove the card, or the crane disappears with it.",
        ],
        code: `<PaperCrane
  state={sent ? "away" : "card"}
  onSettle={(state) => {
    if (state === "away") removeMessage(id);
    if (state === "card") announce("Message is back in your drafts");
  }}
>
  <MessageCard />
</PaperCrane>`,
        tips: [
          "The crane flies outside its own box. Any ancestor with `overflow: hidden` cuts it off, so keep those out of its way or lower `reach`.",
          "The sheet is the square in the middle of the card. On a wide or a tall card, the two sides fold behind it first.",
          "The card is photographed the moment it folds. Images from another site only show up on the paper if that site allows it (CORS). A strict Content Security Policy needs `img-src blob: data:`.",
        ],
      },
    ],
    props: {
      PaperCrane: [
        { name: "state", type: '"card" | "crane" | "flying" | "away"', default: '"card"', description: "What the content is: the card itself, a crane sitting in its place, a crane flying around it, or gone. A change is acted out, also halfway through another." },
        { name: "onSettle", type: "(state: CraneState) => void", description: "Called once it lies flat, sits, is on its way around, or has left." },
        { name: "back", type: "ShaderColor", description: "The other side of the paper: a theme color role or any CSS color. Defaults to a pale tint of the card." },
        { name: "reach", type: "number", default: "1", description: "How far around the card it flies. 1 is about the size of the card in every direction." },
        { name: "speed", type: "number", default: "1", description: "Pace of everything it does. At 1 it folds in about a second and a half." },
        { name: "interactive", type: "boolean", default: "false", description: "In the air it goes where the pointer is. While it sits, drag to turn it around." },
        { name: "playing", type: "boolean", default: "true", description: "Set to false to freeze it, even mid-flight." },
        motionProp,
        className,
      ],
    },
    accessibility: [
      "While the card is folded, its content is `inert`: out of the tab order and hidden from assistive technology. The crane itself is decorative.",
      "If focus was inside the card, it goes back there when the card unfolds. When the crane leaves for good, move focus yourself and say what happened in a live region.",
      "With reduced motion or `motion=\"none\"` nothing folds or flies. The card fades to a crane sitting still, and `away` hides it.",
    ],
  },
  "milky-way": {
    overview:
      "Milky Way is our galaxy as a background, close to how a camera sees it: a cream-colored core, a haze of countless stars, small pink clouds of gas and brown dust in front of it all. Its stars have real places in one spiral galaxy. From `sky` they form the band you see at night. Change `view` and you fly out past them until the band is a thin line, which tilts open into the whole spiral. You can change your mind halfway. With `interactive`, looking around moves near stars more than far ones, and a press sends a shooting star, or blows up a star when you are outside.",
    usage: `import { MilkyWay } from "@/components/expressive/shaders/milky-way";

<MilkyWay
  interactive
  view="sky"
  align="right"
  className="grid min-h-dvh content-center p-10"
>
  <h1 className="max-w-[10ch] text-display-large text-white">
    Look up tonight
  </h1>
</MilkyWay>`,
    props: {
      MilkyWay: [
        { name: "view", type: '"sky" | "edge" | "spiral"', default: '"sky"', description: "Where you are: under the galaxy at night, outside it and level with it, or high above it. When this changes, you fly there." },
        { name: "colors", type: "readonly ShaderColor[]", description: "Up to four colors: the core, the glowing gas, the haze of countless stars, and the young arms. Starts with natural ones. Stronger colors give a more dreamlike sky." },
        { name: "background", type: "ShaderColor", default: '"#05070e"', description: "The night behind it. Keep it dark, so the light has something to shine against." },
        { name: "stars", type: "number", default: "0.7", description: "How many single stars there are, from 0 (none) to 1." },
        { name: "dust", type: "number", default: "0.8", description: "How dark the dust in front of the light is, from 0 to 1." },
        { name: "grain", type: "number", default: "0.15", description: "Film grain, from 0 to 1. It also hides the bands that soft gradients can show on dark backgrounds." },
        { name: "meteors", type: "boolean", default: "true", description: "Send a shooting star across the sky every few seconds. Only in the `sky` view." },
        { name: "align", type: '"left" | "center" | "right"', default: '"center"', description: "Where the core sits, to leave room for a headline. It glides to the new place when this changes." },
        { name: "seed", type: "number", default: "1", description: "Choose a repeatable arrangement of the stars." },
        ...landscapeProps.filter((prop) => prop.name !== "seed"),
      ],
    },
    accessibility: [
      "The core is nearly white. Keep text away from it with `align`, or lower contrast behind the text with your own scrim.",
      "With reduced motion or `motion=\"none\"`, nothing flies: a new `view` shows at once, and there are no shooting stars.",
      ...landscapeAccessibility,
    ],
  },
  guilloche: {
    overview:
      "Guilloché fills a word with fine curves like the engravings on a watch dial or a banknote. Each rosette turns in two directions at once. Move across the lettering to turn the pattern and up or down to change how far the petals open. Give the wrapper a height and use a short word to keep the detail visible.",
    usage: `import { Guilloche } from "@/components/expressive/shaders/guilloche";

<Guilloche text="MINT" palette="emerald" interactive className="h-96 rounded-3xl" />`,
    props: {
      Guilloche: [
        { name: "text", type: "string", default: '"MINT"', description: "A word set in capitals. A–Z and 0–9 have hand-drawn outlines. Other characters switch the line to the browser’s serif font." },
        { name: "palette", type: '"emerald" | "midnight" | "paper"', default: '"emerald"', description: "Antique gold on emerald, silver on midnight blue or black ink on aged paper." },
        { name: "petals", type: "number", default: "9", description: "Petals on each rosette, from 4 to 18." },
        { name: "density", type: "number", default: "12", description: "Curves in each bundle, from 5 to 20. Use fewer at small sizes." },
        { name: "flourishes", type: "boolean", default: "true", description: "Draw matching scrolls above and below the word." },
        ...landscapeProps.filter((prop) => prop.name !== "seed"),
      ],
    },
    accessibility: [
      "The SVG exposes the word as its accessible name. If a nearby heading repeats the word, set `aria-hidden` on Guilloche.",
      "Reduced motion and `motion=\"none\"` keep the engraving still. Set `playing={false}` to pause it on demand.",
    ],
  },
  nebula: {
    overview:
      "Nebula is soft light in deep space, in one of four shapes: a glowing ring, the edge of a planet, hills in the mist, or a river running to the horizon. Change `shape` and the light travels from one to the other instead of fading. It is white light drawn once in red, once in green and once in blue, so wherever the three drift apart you see a rainbow. With `interactive`, it leans toward the pointer with each color at its own pace, and a press breaks it wide open.",
    usage: `import { Nebula } from "@/components/expressive/shaders/nebula";

<Nebula
  interactive
  shape="horizon"
  className="grid min-h-[80vh] place-items-center p-8 text-center"
>
  <h1 className="max-w-[12ch] text-display-large text-white">
    Beyond the edge
  </h1>
</Nebula>`,
    props: {
      Nebula: [
        { name: "shape", type: '"halo" | "horizon" | "dunes" | "river"', default: '"halo"', description: "What the light forms: a ring, the edge of a planet, hills in the mist, or a river to the horizon. When this changes, one flows into the other." },
        { name: "colors", type: "readonly ShaderColor[]", description: "Up to three colors: the light, the haze around it, and a second glow. Every shape has its own to begin with. A near-white light shows the most rainbow." },
        { name: "background", type: "ShaderColor", description: "The sky behind the light. Keep it dark, because the light is added on top. Every shape has its own to begin with." },
        { name: "split", type: "number", default: "0.5", description: "How far white light splits into its colors, from 0 (none) to 1 (a full rainbow)." },
        { name: "stars", type: "number", default: "0.6", description: "How many small stars there are, from 0 (none) to 1." },
        { name: "grain", type: "number", default: "0.5", description: "Film grain, from 0 to 1. It also hides the bands that soft gradients can show on dark backgrounds." },
        { name: "align", type: '"left" | "center" | "right"', default: '"center"', description: "Where the shape sits, to leave room for a headline. It glides to the new place when this changes." },
        { name: "seed", type: "number", default: "1", description: "Choose a repeatable arrangement of the small stars." },
        ...landscapeProps.filter((prop) => prop.name !== "seed"),
      ],
    },
    accessibility: [
      "The brightest light is nearly white. Place white text over the dark parts of the sky, use `align` to move the light away from it, or lower contrast behind it with your own scrim.",
      ...landscapeAccessibility,
    ],
  },
  dither: {
    overview:
      "Dither draws moving light with only the colors you give it. Between two colors it mixes pixels in an ordered pattern, the way old screens and printers faked the shades they didn't have. Choose rolling dunes, folding clouds or a ringed planet. With `interactive`, the pointer raises a ridge, lights the clouds or becomes the planet's sun, and a press sends a ring through the pixels.",
    usage: `import { Dither } from "@/components/expressive/shaders/dither";

<Dither
  interactive
  pattern="dunes"
  colors={["#1a0f2e", "#6b2d7b", "#f2545b", "#ffb56b", "#fff1c9"]}
  className="grid min-h-[30rem] place-items-center rounded-3xl"
>
  <h1 className="rounded-2xl bg-[#1a0f2e] px-6 py-3 text-5xl font-bold text-white">
    Every pixel counts
  </h1>
</Dither>`,
    props: {
      Dither: [
        { name: "pattern", type: '"dunes" | "clouds" | "planet"', default: '"dunes"', description: "What the pixels draw: ridges of light, drifting clouds, or a ringed planet among stars." },
        { name: "colors", type: "ShaderColor[]", default: '["surface-container-low", "primary-container", "primary"]', description: "The only colors used, from the background to the brightest light: theme color roles or CSS colors. Two make a 1-bit picture. Three to five look best." },
        { name: "pixel", type: "number", default: "6", description: "Width of one pixel, from 2 to 24 CSS pixels. Pixels grow on very large screens to keep the animation light." },
        { name: "matrix", type: "2 | 4 | 8", default: "4", description: "Side of the dither matrix. 2 makes bold checks, 4 the classic crosshatch, 8 the smoothest blends." },
        { name: "scale", type: "number", default: "1", description: "Size of the shapes, from 0.5 (small and busy) to 2 (broad and calm)." },
        { name: "intensity", type: "number", default: "1", description: "How far the light reaches up the colors, from 0 to 2. Lower values leave more plain background for text." },
        { name: "align", type: '"left" | "center" | "right"', default: '"center"', description: "Where the planet sits, to leave room for text beside it. The other patterns fill the whole surface." },
        ...landscapeProps,
      ],
    },
    accessibility: [
      "Pixels of every color can pass behind your text. Put text on a solid backdrop, or lower `intensity` and check contrast against the brightest color it can meet.",
      ...landscapeAccessibility,
    ],
  },
  echo: {
    overview:
      "Echo sends grainy arches of light upward from a single point. Each wave widens and warms as it rises. The opening builds one wave at a time and flows into a continuous loop. Give the wrapper a height or let its children size it.",
    usage: `import { Echo } from "@/components/expressive/shaders/echo";

<Echo interactive className="h-96 rounded-3xl" />`,
    props: {
      Echo: [
        { name: "palette", type: '"iris" | "solar" | "ice"', default: '"iris"', description: "Color bands from the outer haze to the bright center." },
        { name: "intro", type: "boolean", default: "true", description: "Build the scene from the bottom on mount. Use false to start with all waves visible. Change the React key to replay the entrance." },
        { name: "horizon", type: "number", default: "0.91", description: "Wave origin measured from the top as a fraction of the surface height." },
        { name: "curvature", type: "number", default: "1", description: "How far the ends of each wave bend downward. Use 0 for flat lenses." },
        { name: "grain", type: "number", default: "0.36", description: "Texture opacity from 0 to 1." },
        ...landscapeProps.filter((prop) => prop.name !== "seed"),
      ],
    },
    accessibility: landscapeAccessibility,
  },
  "neon-script": {
    overview:
      "Neon Script draws a sign with a colored rim and a moving glass reflection. The hand-drawn alphabet covers English letters, numbers, spaces, periods, hyphens, question marks and exclamation marks. Other text uses the browser's cursive font. Use a short phrase on a dark background.",
    usage: `import { NeonScript } from "@/components/expressive/shaders/neon-script";

<div className="bg-[#110e16] p-8">
  <NeonScript text="Expressive" write className="w-full" />
</div>`,
    props: {
      NeonScript: [
        { name: "text", type: "string", description: "The words on the sign and its accessible name." },
        { name: "palette", type: '"candy" | "citrus" | "mint"', default: '"candy"', description: "Colors of the glass and its reflections." },
        { name: "tilt", type: "number", default: "-10", description: "Baseline angle in degrees." },
        { name: "thickness", type: "number", default: "15", description: "Tube width in lettering units." },
        { name: "underline", type: "boolean", default: "true", description: "Finish the sign with a sweeping underline." },
        { name: "write", type: "boolean", default: "false", description: "Reveal the lettering on mount. Change the React key to replay it." },
        { name: "speed", type: "number", default: "1", description: "Playback rate for writing and reflections." },
        { name: "playing", type: "boolean", default: "true", description: "Pause or resume the animation." },
        motionProp,
        className,
      ],
    },
    accessibility: [
      "The SVG is an image named after the sign text. If it repeats an adjacent heading, pass aria-hidden to the wrapper.",
      "Reduced motion shows the completed sign immediately. Provide a pause control for continuous motion.",
    ],
  },
  silk: {
    overview:
      "Silk frames your content with curved bands of light. Use `focus` to reserve space for your headline. Place your own content there with normal layout classes. Give the wrapper a height or let its children size it. In the viewer, turn on the headline preview to copy JSX with your settings.",
    usage: `import { Silk } from "@/components/expressive/shaders/silk";

<Silk
  palette="opal"
  focus="left"
  interactive
  className="grid min-h-[30rem] items-center px-[8%] text-white"
>
  <h1 className="text-5xl font-bold tracking-tight">Made to flow.</h1>
</Silk>`,
    props: {
      Silk: [
        { name: "palette", type: '"opal" | "pearl" | "tide" | "ember"', default: '"opal"', description: "Coordinated base, shadow and highlight colors. Pearl has a light base." },
        { name: "focus", type: '"left" | "center" | "right"', default: '"center"', description: "Where to leave space for content. Only the artwork moves." },
        { name: "intensity", type: "number", default: "1", description: "Opacity of the folds over the base color, from 0 to 1." },
        { name: "grain", type: "number", default: "0.16", description: "Surface texture opacity. Set to 0 to remove the grain." },
        ...landscapeProps.filter((prop) => prop.name !== "seed"),
      ],
    },
    accessibility: [
      "Use dark text on pearl and light text on the other palettes. Check contrast with the longest lines of text at every screen size. Reduce the intensity if highlights pass behind the text.",
      ...landscapeAccessibility,
    ],
  },
  umbra: {
    overview:
      "Umbra is a light behind ribbons of liquid ink. The ink flows, stretches and folds, the light burns through where two ribbons nearly touch, and the edges break into red and blue. With `interactive`, the light follows the pointer and stirs the ink as it goes. Hold to close the ink over it, and let go to release it. Black ink suits a dark hero, and white ink turns the same picture into a light page.",
    usage: `import { Umbra } from "@/components/expressive/shaders/umbra";

<Umbra
  interactive
  align="right"
  className="grid min-h-[80vh] content-center p-10"
>
  <h1 className="max-w-[10ch] text-display-large text-white">
    Where shadows meet
  </h1>
</Umbra>`,
    props: {
      Umbra: [
        { name: "colors", type: "readonly ShaderColor[]", default: '["#ffffff", "#ecc9e8", "#5c80cc"]', description: "Up to three colors: the light in the middle, the glow close to it, and the sky further out." },
        { name: "ink", type: '"black" | "white"', default: '"black"', description: "Black ink makes a dark, dramatic picture. White ink suits a light page: pair it with a strong first color, so the light stands out." },
        { name: "weight", type: "number", default: "0.5", description: "How wide the ribbons are, from 0 to 1." },
        { name: "open", type: "number", default: "0.75", description: "How far the ink keeps away from the light, from 0 to 1. At 0 it closes over it." },
        { name: "split", type: "number", default: "0.5", description: "How far light breaks into color along the edges, from 0 (none) to 1." },
        { name: "grain", type: "number", default: "0.2", description: "Film grain, from 0 to 1. It also hides the bands that soft gradients can show." },
        { name: "align", type: '"left" | "center" | "right"', default: '"center"', description: "Where the light sits, to leave room for a headline. It glides to the new place when this changes." },
        { name: "seed", type: "number", default: "1", description: "Start from a different moment of the flow." },
        ...landscapeProps.filter((prop) => prop.name !== "seed"),
      ],
    },
    accessibility: [
      "The picture has very bright and very dark parts, and they move. Put text on a surface or a scrim of its own, or keep it away from the light with `align`.",
      ...landscapeAccessibility,
    ],
  },
  ethereal: {
    overview:
      "Ethereal layers soft bands of color and small glints of light over a warm gradient. The highlights drift at different speeds. Turn on `interactive` to guide them with a pointer or touch. The composition adapts to wide banners and tall cards. Set a height or let your content size the wrapper.",
    usage: `import { Ethereal } from "@/components/expressive/shaders/ethereal";

<Ethereal interactive className="aspect-[9/16] w-full rounded-3xl sm:aspect-video" />`,
    props: {
      Ethereal: [
        { name: "palette", type: '"coral" | "iris" | "lagoon"', default: '"coral"', description: "Coral pairs warm red with gold and pink. Iris shifts to violet and rose, and lagoon pairs teal with mint." },
        { name: "intensity", type: "number", default: "1", description: "Strength of the moving light, from 0 to 1. At 0 only the still gradient and grain remain." },
        { name: "grain", type: "number", default: "0.03", description: "Strength of the fine grain, from 0 to 1. Set to 0 for a smooth gradient." },
        ...landscapeProps.filter((prop) => prop.name !== "seed"),
      ],
    },
    accessibility: landscapeAccessibility,
  },
  cloudscape: {
    overview:
      "Cloudscape is a bank of towering clouds under a twilight sky, painted in blush, peach and lavender and lit from the upper right. One slow breeze carries the banks along, the near ones further than the far ones, and small stars twinkle above them. With `interactive`, the view glides after a pointer or a finger. The top of the frame stays open for your content.",
    usage: `import { Cloudscape } from "@/components/expressive/shaders/cloudscape";

<Cloudscape interactive className="grid min-h-dvh content-start justify-items-center p-10">
  <h1 className="text-display-large text-white">Stay above it all</h1>
</Cloudscape>`,
    props: {
      Cloudscape: [
        { name: "palette", type: '"twilight" | "dawn" | "moonlight"', default: '"twilight"', description: "The hour of the sky and the light on the clouds. Twilight is violet with cream and blush, dawn is blue with peach, and moonlight is deep navy with cool white." },
        { name: "stars", type: "number", default: "0.9", description: "Brightness of the stars above the clouds, from 0 (none) to 1." },
        { name: "grain", type: "number", default: "0.07", description: "Strength of the paper grain from 0 to 1. Set to 0 for smooth paint." },
        ...landscapeProps,
      ],
    },
    accessibility: landscapeAccessibility,
  },
  hedgerow: {
    overview:
      "Hedgerow draws a country landscape in four inks. Clouds drift above the fields and a tree sways on the near hill. Turn on `interactive` to guide the breeze with a pointer or touch. The low horizon leaves open sky for content. Give the wrapper a height or let its children size it.",
    usage: `import { Hedgerow } from "@/components/expressive/shaders/hedgerow";

<Hedgerow interactive className="aspect-[17/10] w-full rounded-3xl" />`,
    props: {
      Hedgerow: [
        { name: "palette", type: '"summer" | "harvest" | "dusk"', default: '"summer"', description: "Colors for the sky and tree, paper, hedges and fields. Summer pairs a blue sky with cream clouds and coral hedges." },
        { name: "grain", type: "number", default: "0.22", description: "Strength of the paper texture from 0 to 1. Set to 0 for flat ink." },
        ...landscapeProps,
      ],
    },
    accessibility: landscapeAccessibility,
  },
  sunset: {
    overview:
      "Sunset draws a lake between layered mountain ridges. Move the pointer to place the sun and its reflection. Birds, clouds and ripples move independently. The scene fills its container, so set a height or let your content size it.",
    usage: `import { Sunset } from "@/components/expressive/shaders/sunset";

<Sunset palette="peach" elevation={0.4} interactive className="h-96 rounded-3xl" />`,
    props: {
      Sunset: [
        { name: "palette", type: '"peach" | "ember" | "lilac"', default: '"peach"', description: "Coordinates the colors of the sky, water and mountain layers." },
        { name: "elevation", type: "number", default: "0.4", description: "Resting sun height from the horizon (0) to high in the sky (1)." },
        { name: "radius", type: "number", default: "80", description: "Sun radius in a 600-unit tall scene, capped at 23% of its width." },
        ...landscapeProps,
      ],
    },
    accessibility: landscapeAccessibility,
  },
  aurora: {
    overview:
      "Aurora draws a moving curtain of light above a mountain forest. Move horizontally to bend the curtain and vertically to raise or lower it. The stars and pines follow the seed. Set a height on the wrapper or place content inside.",
    usage: `import { Aurora } from "@/components/expressive/shaders/aurora";

<Aurora
  colors={["#44fbf3", "primary-fixed", "#a382ff"]}
  intensity={0.85}
  interactive
  className="h-96 rounded-3xl"
/>`,
    props: {
      Aurora: [
        { name: "colors", type: "[ShaderColor, ShaderColor, ShaderColor]", default: '["#44fbf3", "#6bffa3", "#a382ff"]', description: "Three CSS colors or theme roles from left to right." },
        { name: "intensity", type: "number", default: "0.8", description: "How far the light extends above its lower edge, from 0 to 1." },
        ...landscapeProps,
      ],
    },
    accessibility: landscapeAccessibility,
  },
  meadow: {
    overview:
      "Meadow layers wildflowers in front of a windmill and rolling hills. Move through the flowers to part the stems around your pointer. The breeze moves the clouds, sails and flowers together. Set a height on the wrapper or place content inside.",
    usage: `import { Meadow } from "@/components/expressive/shaders/meadow";

<Meadow
  flowers={["#fffde6", "#ff653a", "tertiary-container"]}
  wind={0.5}
  interactive
  className="h-96 rounded-3xl"
/>`,
    props: {
      Meadow: [
        { name: "flowers", type: "ShaderColor[]", description: "Petal colors as CSS colors or theme roles. Defaults to cream, coral, gold and pink." },
        { name: "wind", type: "number", default: "0.6", description: "Strength of the breeze, from 0 to 1." },
        ...landscapeProps,
      ],
    },
    accessibility: landscapeAccessibility,
  },
  "mesh-gradient": {
    overview:
      "A soft, drifting gradient built from your theme's color roles, for heroes, feature cards, empty states and splash screens. Each blob is a radial gradient on its own slow orbit, so it re-colors with the theme (light, dark, any seed) and stays cheap: nothing is blurred. Children render on top. Add `grain` to hide banding and give it texture, `warp` for organic, liquid edges, and `interactive` to let the top blob chase the pointer.",
    usage: `import { MeshGradient } from "@/components/expressive/shaders/mesh-gradient";

export function Hero() {
  return (
    <MeshGradient
      colors={["tertiary-container", "primary", "tertiary", "secondary", "primary-container"]}
      background="primary-container"
      grain={0.2}
      interactive
      className="flex min-h-[28rem] items-end rounded-shape-extra-large p-10"
    >
      <h1 className="text-display-large text-on-primary-container">Make it yours</h1>
    </MeshGradient>
  );
}`,
    guides: [
      {
        title: "Picking colors",
        intro: [
          "`colors` takes color roles (`primary`, `tertiary-container`, `on-surface`…) or any CSS color, bottom to top, one blob per color. Roles follow the theme, so the same gradient works in light and dark mode and with any seed.",
          "Mix a few saturated roles (`primary`, `tertiary`) with containers for depth, and pick a `background` close to the lightest of them so the gaps between blobs don't read as holes.",
        ],
        code: `// Quiet: containers over a surface
<MeshGradient colors={["primary-container", "secondary-container", "tertiary-container"]} background="surface-container" />

// Brand colors outside the theme are fine too
<MeshGradient colors={["#ff6b35", "#f7c59f", "#2ec4b6"]} background="#fdfffc" />`,
        tips: [
          "`seed` rearranges the blobs. The layout is deterministic, so the server and the browser render the same frame.",
          "Text on top needs contrast against every blob it can drift under: put it on a surface chip, or use colors from one tonal family.",
        ],
      },
    ],
    props: {
      MeshGradient: [
        { name: "colors", type: "ShaderColor[]", default: '["primary-container", "tertiary-container", "secondary-container", "primary-fixed-dim", "tertiary-fixed-dim"]', description: "Blob colors, bottom to top: color roles or CSS colors. One blob per color." },
        { name: "background", type: "ShaderColor", default: '"surface-container"', description: "The color under the blobs." },
        { name: "speed", type: "number", default: "1", description: "Drift speed. 0 holds still." },
        { name: "warp", type: "number", default: "0", description: "Organic distortion of the blob edges, 0 to 1. Runs a turbulence filter each frame, so leave it off on very large surfaces." },
        { name: "grain", type: "number", default: "0", description: "Film grain on top (a Grain overlay), 0 to 1." },
        { name: "seed", type: "number", default: "1", description: "Rearranges the blobs." },
        { name: "interactive", type: "boolean", default: "false", description: "The top blob springs toward the pointer and back into its orbit when the pointer leaves." },
        { name: "playing", type: "boolean", default: "true", description: "Pause the drift without unmounting." },
        motionProp,
        className,
      ],
    },
    accessibility: [
      "The gradient layer is decorative and `aria-hidden`; children stay in the accessibility tree as normal.",
      "Under `prefers-reduced-motion: reduce` or `motion=\"none\"` the gradient renders one still frame and the pointer blob stays put.",
      "The animation pauses while the gradient is off screen or the tab is hidden.",
    ],
    notes: [
      "Preview: installs with the Expressive CLI only, and props may still change.",
    ],
  },
  "topo-waves": {
    overview:
      "A living topographic map in pure SVG. Contours are traced over a slowly shifting height field (seeded 3D noise, marching squares), so they nest like a real survey map and never cross. `terrain` stacks the elevation bands along your color ramp, each casting a short shadow like cut paper; `lines` keeps only the contours, every fourth one heavier. With `interactive`, a hill rises under the pointer, ringed by its own contours.",
    usage: `import { TopoWaves } from "@/components/expressive/shaders/topo-waves";

export function Section() {
  return (
    <TopoWaves
      variant="terrain"
      colors={["surface-container-high", "primary-container", "primary-fixed-dim", "primary"]}
      background="surface-container-low"
      interactive
      className="flex min-h-[26rem] items-end rounded-shape-extra-large p-10"
    >
      <h2 className="text-display-medium text-on-surface">Topographic depth</h2>
    </TopoWaves>
  );
}`,
    props: {
      TopoWaves: [
        { name: "variant", type: '"terrain" | "lines"', default: '"terrain"', description: "Filled elevation bands like a paper relief map, or contour lines only. `\"ribbons\"` still works as the old name for `terrain`." },
        { name: "colors", type: "ShaderColor[]", default: "tones of primary", description: "The elevation ramp from low ground to the peaks, mixed in oklab. Keep neighbors close in hue: mixing distant hues (teal into amber) passes through olive." },
        { name: "background", type: "ShaderColor", default: '"surface-container-low"', description: "Ground under the lowest contour." },
        { name: "lines", type: "number", default: "14", description: "Number of contour levels (4 to 28)." },
        { name: "amplitude", type: "number", default: "1", description: "Relief (0.2 to 2): steeper terrain packs the contours closer together." },
        { name: "scale", type: "number", default: "1", description: "Size of the hills, 0.5 (small and busy) to 2 (broad and calm)." },
        { name: "grain", type: "number", default: "0.08", description: "Optional subtle film grain overlay." },
        { name: "speed", type: "number", default: "1", description: "How fast the terrain shifts. 0 holds still." },
        { name: "seed", type: "number", default: "1", description: "Deterministic terrain seed." },
        { name: "interactive", type: "boolean", default: "false", description: "Raises a hill under the pointer that settles back when it leaves." },
        { name: "playing", type: "boolean", default: "true", description: "Pause playback without unmounting." },
        motionProp,
        className,
      ],
    },
    accessibility: [
      "The map is `aria-hidden` and `pointer-events: none`; foreground content keeps normal focus and contrast.",
      "Holds one static composition under `prefers-reduced-motion: reduce` or `motion=\"none\"`.",
      "Automatically pauses off screen and in background tabs.",
    ],
    notes: [
      "Preview: installs with the Expressive CLI only, and props may still change.",
    ],
  },
  "dot-field": {
    overview:
      "A precision kinetic matrix of dots, diamonds or crosses in pure SVG. Traveling diagonal wave crests gently breathe scale and opacity across the grid, while an interactive `userSpaceOnUse` radial gradient spotlight swells, repels and tints nearby nodes around your cursor.",
    usage: `import { DotField } from "@/components/expressive/shaders/dot-field";

export function Banner() {
  return (
    <DotField
      shape="dots"
      color="outline-variant"
      accent="primary"
      background="surface-container-low"
      interactive
      className="flex min-h-[24rem] items-center justify-center rounded-shape-extra-large p-10"
    >
      <h2 className="text-display-medium text-on-surface">Kinetic precision</h2>
    </DotField>
  );
}`,
    props: {
      DotField: [
        { name: "shape", type: '"dots" | "diamonds" | "crosses"', default: '"dots"', description: "Glyph repeated across the matrix." },
        { name: "color", type: "ShaderColor", default: '"outline-variant"', description: "Base color of resting grid nodes." },
        { name: "accent", type: "ShaderColor", default: '"primary"', description: "Highlight color inside the spotlight and aura." },
        { name: "background", type: "ShaderColor", default: '"surface-container-low"', description: "Backdrop color behind the field." },
        { name: "spacing", type: "number", default: "28", description: "Target distance between nodes in CSS pixels (18 to 64)." },
        { name: "wave", type: "number", default: "0.65", description: "Ambient diagonal wave amplitude (0 to 1)." },
        { name: "radius", type: "number", default: "160", description: "Spotlight and magnetic repel radius in CSS pixels." },
        { name: "speed", type: "number", default: "1", description: "Wave speed. 0 holds still." },
        { name: "interactive", type: "boolean", default: "false", description: "Swells, pushes and illuminates nodes around the pointer." },
        { name: "playing", type: "boolean", default: "true", description: "Pause playback without unmounting." },
        motionProp,
        className,
      ],
    },
    accessibility: [
      "The SVG grid is `aria-hidden`; children render above it with full keyboard and screen-reader semantics.",
      "Freezes to a clean static dot grid under `prefers-reduced-motion: reduce` or `motion=\"none\"`.",
      "Automatically caps node count on ultra-wide screens and pauses off screen.",
    ],
    notes: [
      "Preview: installs with the Expressive CLI only, and props may still change.",
    ],
  },
  "warp-grid": {
    overview:
      "A wireframe flight in pure SVG. The camera skims low over a valley floor between rolling hills, projected in true perspective and drawn far to near so each hill hides what's behind it, toward a sun setting into the haze on the horizon. With `interactive`, the pointer steers: the camera strafes, banks and rises to follow it.",
    usage: `import { WarpGrid } from "@/components/expressive/shaders/warp-grid";

export function Stage() {
  return (
    <WarpGrid
      color="primary-fixed-dim"
      glow="tertiary-fixed-dim"
      background="on-primary-fixed"
      interactive
      className="flex min-h-[28rem] items-end rounded-shape-extra-large p-10"
    >
      <h1 className="text-display-large text-primary-fixed">Spatial horizon</h1>
    </WarpGrid>
  );
}`,
    props: {
      WarpGrid: [
        { name: "color", type: "ShaderColor", default: '"primary-fixed-dim"', description: "Grid lines; also tints the sky and the haze." },
        { name: "glow", type: "ShaderColor", default: '"tertiary-fixed-dim"', description: "The sun on the horizon." },
        { name: "background", type: "ShaderColor", default: '"on-primary-fixed"', description: "Sky and ground. Works light or dark." },
        { name: "density", type: "number", default: "16", description: "Grid density (8 to 28)." },
        { name: "horizon", type: "number", default: "0.42", description: "Horizon height, 0.2 to 0.65 of the way down." },
        { name: "relief", type: "number", default: "1", description: "Height of the hills either side of the valley, 0 (a flat plane) to 2." },
        { name: "grain", type: "number", default: "0.1", description: "Optional subtle film grain overlay." },
        { name: "speed", type: "number", default: "1", description: "Flight speed. 0 holds still." },
        { name: "interactive", type: "boolean", default: "false", description: "Steers the camera with the pointer." },
        { name: "playing", type: "boolean", default: "true", description: "Pause playback without unmounting." },
        motionProp,
        className,
      ],
    },
    accessibility: [
      "The vector grid is `aria-hidden` and non-interactive to assistive tech; children stay accessible on top.",
      "Holds one static frame with `prefers-reduced-motion: reduce` or `motion=\"none\"`.",
      "Pauses automatically while off screen or in hidden tabs.",
    ],
    notes: [
      "Preview: installs with the Expressive CLI only, and props may still change.",
    ],
  },
  grain: {
    overview:
      "Film grain over whatever is behind it: gradients, photos, flat color. It's one tileable SVG noise texture, rendered once and repeated, then blended with `overlay` so colors keep their hue and the average brightness stays the same. `animated` makes it flicker like film by jumping a composited layer between offsets, so even full-screen grain costs almost nothing.",
    usage: `import { Grain } from "@/components/expressive/shaders/grain";

<div className="relative overflow-hidden rounded-shape-extra-large bg-linear-to-br from-primary to-tertiary">
  <Grain opacity={0.25} />
  <p className="relative p-8 text-headline-medium text-on-primary">Texture without an image</p>
</div>`,
    props: {
      Grain: [
        { name: "opacity", type: "number", default: "0.16", description: "Strength, 0 to 1." },
        { name: "size", type: "number", default: "1", description: "Grain size in CSS pixels. Larger is coarser." },
        { name: "blend", type: '"overlay" | "soft-light" | "multiply" | "screen" | "normal"', default: '"overlay"', description: "How the grain mixes with what's under it." },
        { name: "animated", type: "boolean", default: "false", description: "Flicker like film." },
        { name: "fps", type: "number", default: "12", description: "Flicker rate in frames per second; film is 12 to 24." },
        motionProp,
        className,
      ],
    },
    accessibility: [
      "The grain is `aria-hidden` and `pointer-events: none`, so it never blocks clicks or selection.",
      "The flicker stops under `prefers-reduced-motion: reduce` or `motion=\"none\"`, and while the grain is off screen.",
    ],
    notes: [
      "Grain fills its nearest positioned ancestor (`absolute inset-0`). Give the parent `relative`, and `relative` on content that should sit above the grain.",
      "Preview: installs with the Expressive CLI only, and props may still change.",
    ],
  },
  liquid: {
    overview:
      "Warps whatever it wraps, as if it sat under moving water: headings, logos, Material shapes, images, whole cards. `ambient` ripples all the time; `hover` ripples while the pointer is over it; `pointer` turns the pointer into a liquid lens that swells with its speed and settles when it stops. The content stays real DOM, so it's still selectable, clickable and read by screen readers.",
    usage: `import { Liquid } from "@/components/expressive/shaders/liquid";

<Liquid trigger="pointer" strength={18}>
  <h1 className="text-display-large text-primary">Flow state</h1>
</Liquid>`,
    guides: [
      {
        title: "Choosing a trigger",
        intro: [
          "Ambient distortion makes text harder to read, so keep it for display type, logos and decoration. For anything people need to read, prefer `hover` or `pointer`: at rest the filter comes off entirely and the text is pixel-sharp.",
        ],
        code: `// Decoration that's always alive
<Liquid scale={220} strength={10}><Logo /></Liquid>

// A headline that ripples where the pointer touches it
<Liquid trigger="pointer" radius={120}><h2>Touch the water</h2></Liquid>

// A card that wobbles while hovered
<Liquid trigger="hover" strength={8}><Card>…</Card></Liquid>`,
        tips: [
          "`scale` is the size of one ripple in CSS pixels: small values shimmer, large values roll.",
          "`strength` is roughly how far pixels travel. Past about 30px most content falls apart.",
        ],
      },
    ],
    props: {
      Liquid: [
        { name: "trigger", type: '"ambient" | "hover" | "pointer"', default: '"ambient"', description: "Always on, while hovered, or a lens that follows the pointer." },
        { name: "strength", type: "number", default: "14", description: "Roughly how far pixels travel, in CSS pixels." },
        { name: "scale", type: "number", default: "140", description: "Size of one ripple, in CSS pixels." },
        { name: "speed", type: "number", default: "1", description: "Flow speed." },
        { name: "radius", type: "number", default: "140", description: "With `trigger=\"pointer\"`: lens radius, in CSS pixels." },
        { name: "seed", type: "number", default: "3", description: "A different ripple pattern." },
        { name: "playing", type: "boolean", default: "true", description: "Pause the ambient flow." },
        motionProp,
        className,
      ],
    },
    accessibility: [
      "Only pixels move: the wrapped content keeps its semantics, focus order and hit areas.",
      "With `hover` and `pointer` nothing is filtered at rest. With reduced motion or `motion=\"none\"` they never activate, and `ambient` holds one still frame.",
    ],
    notes: [
      "Chromium, Firefox and Safari all render it; Safari draws SVG filters on the CPU, so keep ambient liquid to display-sized content there.",
      "Preview: installs with the Expressive CLI only, and props may still change.",
    ],
  },
  goo: {
    overview:
      "Gooey metaballs, two ways. `GooBlobs` is a backdrop of Material shapes (cookies, bursts, flowers, clovers) that drift, melt into each other when they meet, pull apart, and morph from one shape into the next on Expressive's springs; with `interactive`, the pointer becomes a blob that joins in. `Goo` wraps your own elements so that anything overlapping inside it fuses: FAB menus that bud off the main button, loaders, toggles, chips.",
    usage: `import { Goo, GooBlobs } from "@/components/expressive/shaders/goo";

<GooBlobs interactive className="h-80 rounded-shape-extra-large bg-surface-container-low" />

<Goo strength={10}>
  <div className="size-16 rounded-shape-full bg-primary" />
  <div className={cn("size-12 rounded-shape-full bg-tertiary transition-transform spring-spatial-slow", open && "translate-x-20")} />
</Goo>`,
    guides: [
      {
        title: "Gooey FAB menus",
        intro: [
          "Wrap the FAB and its items in `Goo` and animate the items out with the spring utilities: they stretch away from the button and snap free. Pass `crisp` so icons and labels are drawn sharp on top of the goo.",
        ],
        code: `<Goo crisp strength={8} className="relative">
  {items.map((item, i) => (
    <Fab
      key={item.label}
      size="small"
      aria-label={item.label}
      className="absolute inset-0 m-auto transition-transform spring-spatial-default"
      style={{ transform: open ? \`translateY(\${-(i + 1) * 64}px)\` : undefined }}
    >
      {item.icon}
    </Fab>
  ))}
  <Fab aria-label="Actions" onClick={() => setOpen(!open)}><PlusIcon /></Fab>
</Goo>`,
        tips: [
          "Goo works on alpha: solid, filled shapes merge best. Thin strokes and small text dissolve, so keep them out or use `crisp`.",
          "`strength` is the blur radius in CSS pixels: how far apart two shapes start reaching for each other.",
        ],
      },
    ],
    props: {
      GooBlobs: [
        { name: "shapes", type: "MaterialShapeName[]", default: '["cookie-9", "circle", "soft-burst", "flower", "clover-4", "puffy"]', description: "Shapes the blobs take, and morph between." },
        { name: "colors", type: "ShaderColor[]", default: '["primary", "tertiary-fixed-dim", "primary-container", "primary-fixed-dim", "tertiary-container"]', description: "Blob colors, handed out in turn. Where two colors merge, the bridge blends between them." },
        { name: "count", type: "number", default: "6", description: "How many blobs." },
        { name: "background", type: "ShaderColor", description: "The color under the blobs. Transparent by default." },
        { name: "strength", type: "number", default: "0.5", description: "How eagerly blobs merge, 0 to 1." },
        { name: "morphEvery", type: "number", default: "3.5", description: "Seconds between shape morphs; 0 turns morphing off." },
        { name: "speed", type: "number", default: "1", description: "Drift speed." },
        { name: "interactive", type: "boolean", default: "false", description: "A blob grows under the pointer and melts away when it leaves." },
        { name: "seed", type: "number", default: "1", description: "Rearranges the blobs." },
        { name: "playing", type: "boolean", default: "true", description: "Pause without unmounting." },
        motionProp,
        className,
      ],
      Goo: [
        { name: "strength", type: "number", default: "10", description: "Blur radius in CSS pixels: how far apart things start to stick." },
        { name: "crisp", type: "boolean", default: "false", description: "Draw the original content back on top of the goo, so text and icons stay sharp." },
        className,
      ],
    },
    accessibility: [
      "`GooBlobs` is decorative and `aria-hidden`; children render on top as normal content.",
      "`Goo` only changes pixels: wrapped buttons keep their roles, names, focus rings and hit areas.",
      "With reduced motion or `motion=\"none\"`, `GooBlobs` shows one still frame and doesn't morph.",
    ],
    notes: [
      "Preview: installs with the Expressive CLI only, and props may still change.",
    ],
  },
  halftone: {
    overview:
      "Print-style halftone over anything: photos, illustrations, gradients (an animated MeshGradient works), even text. The content is re-drawn as a screen of dots or lines that grow where it's darker, at the classic 45° angle or square. Ink can be any color role, so it follows the theme, or `source` keeps the content's own colors in each dot for a pop-art look. It's a single SVG filter with no animation loop: if the content doesn't move, it costs nothing.",
    usage: `import { Halftone } from "@/components/expressive/shaders/halftone";

<div className="overflow-hidden rounded-shape-extra-large">
  <Halftone size={7} color="primary" background="surface-container-lowest">
    <img src="/portrait.jpg" alt="Ada, smiling" className="aspect-square w-full object-cover" />
  </Halftone>
</div>`,
    guides: [
      {
        title: "Getting a good screen",
        intro: [
          "Halftone reads luminance, so it needs contrast to work with. Photos with a clear subject and gradients that run from light to dark give the most legible results; flat mid-tones turn into an even field of dots.",
        ],
        code: `// Engraving
<Halftone pattern="lines" angle={45} size={5} color="on-surface"><img … /></Halftone>

// Colored dots on paper
<Halftone color="source" size={10} background="surface-container-lowest"><Illustration /></Halftone>

// Push toward pure ink and paper
<Halftone contrast={1.6}><img … /></Halftone>`,
        tips: [
          "`size` is the dot pitch in CSS pixels. Below 4 it reads as a texture, above 14 as a graphic pattern.",
          "Without `background`, the paper is transparent and the page shows between the dots.",
          "Round the corners on a wrapping element with `overflow-hidden`: a filter paints after the element's own clipping, so rounding the Halftone itself leaves square paper.",
          "In dark mode, light ink on dark paper would print a negative. `invert` (auto by default) notices the light ink and inks the light tones instead, so the picture still reads the right way round.",
        ],
      },
    ],
    props: {
      Halftone: [
        { name: "size", type: "number", default: "8", description: "Distance between dots or lines, in CSS pixels." },
        { name: "pattern", type: '"dots" | "lines"', default: '"dots"', description: "A dot screen or a line screen." },
        { name: "angle", type: "0 | 45", default: "45", description: "Screen angle. 45° is the classic print angle." },
        { name: "color", type: 'ShaderColor | "source"', default: '"on-surface"', description: "Ink: a color role, a CSS color, or `source` to keep the content's colors." },
        { name: "background", type: "ShaderColor", description: "Paper behind the dots. Transparent by default." },
        { name: "contrast", type: "number", default: "1", description: "Tone contrast around mid gray; higher pushes toward pure ink and paper." },
        { name: "invert", type: 'boolean | "auto"', default: '"auto"', description: "Ink the light tones instead of the dark ones, for light ink on dark paper. `auto` decides from the ink's lightness (the paper's with `color=\"source\"`), so the picture survives dark mode." },
        className,
      ],
    },
    accessibility: [
      "Only pixels change: images keep their `alt` text and text stays selectable and readable by screen readers.",
      "A halftoned image carries less detail than the original. Don't rely on it for information people must see, and keep body text out of it.",
    ],
    notes: [
      "Preview: installs with the Expressive CLI only, and props may still change.",
    ],
  },
  chromatic: {
    overview:
      "Chromatic aberration that reacts: content splits into color fringes as the pointer sweeps across it, as you lean into it on hover, or as the page scrolls fast, then springs back together on Expressive's motion. `tint` peeks two theme colors out from behind the content, which works for text and icons on any background; `rgb` slides the red and blue channels apart, for photos and anything with its own background. At rest the filter comes off, so text is pixel-sharp.",
    usage: `import { Chromatic } from "@/components/expressive/shaders/chromatic";

<Chromatic>
  <h1 className="text-display-large">Velocity</h1>
</Chromatic>

<Chromatic variant="rgb" trigger="hover" amount={10}>
  <img src="/cover.jpg" alt="Album cover" />
</Chromatic>`,
    props: {
      Chromatic: [
        { name: "trigger", type: '"pointer" | "hover" | "scroll" | "ambient"', default: '"pointer"', description: "Pointer speed across it, leaning toward the pointer on hover, page scroll speed, or an always-on wobble." },
        { name: "amount", type: "number", default: "6", description: "The furthest the color copies move apart, in CSS pixels." },
        { name: "variant", type: '"tint" | "rgb"', default: '"tint"', description: "Theme-colored fringes behind the content, or a red/blue channel split." },
        { name: "colors", type: "[ShaderColor, ShaderColor]", default: '["primary", "tertiary"]', description: "With `variant=\"tint\"`: the two fringe colors." },
        { name: "speed", type: "number", default: "1", description: "With `trigger=\"ambient\"`: wobble speed." },
        { name: "playing", type: "boolean", default: "true", description: "Pause the ambient wobble." },
        motionProp,
        className,
      ],
    },
    accessibility: [
      "The split is purely visual; the content keeps its semantics and stays sharp at rest.",
      "With reduced motion or `motion=\"none\"`, interactive triggers never split and `ambient` holds a still offset.",
      "Keep `amount` small on text people need to read: fringes past 8px make letterforms harder to recognize.",
    ],
    notes: [
      "`rgb` on dark text over a transparent background shows no color (black has no channels to split); use `tint` there.",
      "Preview: installs with the Expressive CLI only, and props may still change.",
    ],
  },
};
