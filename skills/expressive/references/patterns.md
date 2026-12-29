# Patterns: building screens with Expressive

Recipes for common screens, with the reasoning behind each choice. Import paths use the default aliases; check
`expressive.json` or `components.json`. Icons are placeholders (`<InboxIcon />`): use whatever icon set the project
already has.

## Start from a block when one fits

Before composing a full screen from scratch, check whether one of Expressive's **14 installable blocks** already covers
it (full props and callbacks are in `references/blocks.md`):

- **Auth:** `sign-in` (`SignInBlock`), `sign-up` (`SignUpBlock`)
- **AI:** `ai-chatbox` (`AiChatboxBlock`), `ai-copilot` (`AiCopilotBlock`), `voice-assistant` (`VoiceAssistantBlock`)
- **App & productivity:** `analytics-dashboard` (`AnalyticsDashboardBlock`), `settings` (`SettingsBlock`),
  `file-manager` (`FileManagerBlock`), `calendar-scheduler` (`CalendarSchedulerBlock`), `onboarding` (`OnboardingBlock`),
  `messenger` (`MessengerBlock`), `team-chat` (`TeamChatBlock`)
- **Media:** `music-player` (`MusicPlayerBlock`), `photo-gallery` (`PhotoGalleryBlock`)

Each block ships working interactive demo state out of the box and exposes typed callbacks (`onSubmit`, `onSend`,
`onSave`, `onUpload`, `onSaveEvent`, `onRequest`, `onComplete`…) so you can wire your backend cleanly and edit the
copied `.tsx` file however you need.

## Window size classes

Material sizes layouts by window width, not device. Map the classes to Tailwind breakpoints once and stick to them:

| Class | Width | Navigation | Tailwind |
| --- | --- | --- | --- |
| Compact | < 600px | `NavigationBar` at the bottom (or a `ModalNavigationDrawer` for many destinations) | default (no prefix) |
| Medium | 600–839px | `NavigationRail` (collapsed) | `sm:` (640px) |
| Expanded+ | ≥ 840px | `NavigationRail` expanded, `NavigationDrawer`, or `Sidebar` | `lg:` (1024px) or a custom `--breakpoint-expanded: 840px` |

Tailwind's default `sm` / `lg` are close enough for most apps; define custom breakpoints in `@theme` if the design
needs Material's exact numbers.

## App shell with adaptive navigation

For **desktop-first workspaces** with collapsible sections, `⌘B` keyboard toggle, icon-rail collapse and an automatic
phone drawer, prefer `Sidebar` + `SidebarProvider` + `SidebarInset` (see `references/components/navigation.md#sidebar`).

For **consumer / mobile-first apps** following Material's bottom-bar ↔ rail adaptive layout:

```tsx
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { NavigationBar, NavigationBarItem } from "@/components/expressive/navigation-bar";
import { NavigationRail, NavigationRailItem } from "@/components/expressive/navigation-rail";
import { Fab } from "@/components/expressive/fab";

const destinations = [
  { href: "/", label: "Home", icon: <HomeIcon /> },
  { href: "/inbox", label: "Inbox", icon: <InboxIcon />, badge: 3 },
  { href: "/files", label: "Files", icon: <FolderIcon /> },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  return (
    <div className="flex min-h-dvh bg-surface text-on-surface">
      <NavigationRail
        className="hidden sm:flex"
        expanded={false}
        header={<Fab aria-label="Compose" icon={<EditIcon />} />}
      >
        {destinations.map((d) => (
          <NavigationRailItem key={d.href} render={<Link href={d.href} />} icon={d.icon} label={d.label} badge={d.badge} active={pathname === d.href} />
        ))}
      </NavigationRail>
      <main className="min-w-0 flex-1 pb-20 sm:pb-0">{children}</main>
      <NavigationBar className="fixed inset-x-0 bottom-0 sm:hidden">
        {destinations.map((d) => (
          <NavigationBarItem key={d.href} render={<Link href={d.href} />} icon={d.icon} label={d.label} badge={d.badge} active={pathname === d.href} />
        ))}
      </NavigationBar>
    </div>
  );
}
```

Why: one destination list, two presentations; the rail and bar share the item API. `active` sets
`aria-current="page"`. Items render as your router's `Link` through `render`, so client-side navigation and
prefetching keep working. Pad `main` so the fixed bar doesn't cover content.

## Page header

```tsx
<TopAppBar
  variant="medium"            // "small" for dense apps, "large" for top-level pages
  title="Inbox"
  subtitle="3 unread"
  navigation={<Button size="icon" variant="standard" aria-label="Back" render={<Link href="/" />} nativeButton={false}><BackIcon /></Button>}
  actions={<Button size="icon" variant="standard" aria-label="Search"><SearchIcon /></Button>}
/>
```

The title renders as the page's `<h1>`, so don't add another. It tints to `surface-container` once the page scrolls;
pass `scrollTarget` when a container scrolls instead of the window.

## Forms

```tsx
<form onSubmit={submit} className="flex max-w-md flex-col gap-4">
  <TextField label="Full name" name="name" required invalid={!!errors.name} errorText={errors.name} clearable />
  <TextField label="Email" name="email" type="email" supportingText="For receipts only" />
  <TextField label="Password" name="password" type="password" />
  <RadioGroup aria-labelledby="shipping-label" defaultValue="standard" name="shipping">
    <span id="shipping-label" className="text-title-small text-on-surface-variant">Shipping</span>
    <label className="flex items-center gap-3 text-body-large"><Radio value="standard" /> Standard</label>
    <label className="flex items-center gap-3 text-body-large"><Radio value="express" /> Express</label>
  </RadioGroup>
  <Combobox label="Country" name="country" items={countries} />
  <Select label="Topics" name="topics" multiple items={topics} />
  <DatePicker label="Delivery date" name="delivery" calendarProps={{ disabled: { before: new Date() } }} />
  <label className="flex items-center gap-3 text-body-large">
    <Checkbox name="terms" required /> I agree to the terms
  </label>
  <div className="flex justify-end gap-2">
    <Button variant="text" type="button" onClick={cancel}>Cancel</Button>
    <Button type="submit">Place order</Button>
  </div>
</form>
```

Rules:
- Every field has a visible `label` (placeholders aren't labels); errors go in `errorText` with `invalid` so they're announced.
- `TextField`, `Select` and `Combobox` share five styles (`filled`, `outlined`, `soft`, `pill`, `underlined`), three sizes (`sm`, `md`, `lg`) and `labelPlacement` (`inside` / `outside`). Pick one style and label placement per form.
- `TextField` supports `prefix`, `suffix`, `clearable`, automatic `passwordToggle` (on by default when `type="password"`), `showCount`, and `multiline` with `maxRows`. `Select` supports `multiple` (renders wrapping chips) and per-option `icon`.
- Use `Combobox` instead of `Select` once people would have to scroll to find an option, or when options come from an API (`loading`, and `filter={null}` for server search).
- One filled button per form, the rest lower emphasis; settings that apply instantly use `Switch`, choices submitted with a form use `Checkbox`.

## Settings screen

For a full account settings page with live theme preview, install `settings` (`SettingsBlock`). For a lightweight list:

```tsx
<List aria-label="Settings" className="rounded-shape-large bg-surface-container-low">
  <ListItem headline="Wi-Fi" supportingText="Home network" leading={<WifiIcon />} trailing={<Switch defaultChecked aria-label="Wi-Fi" />} />
  <ListItem headline="Notifications" leading={<BellIcon />} render={<Link href="/settings/notifications" />} trailing={<ChevronRightIcon />} />
</List>
```

A control in the trailing slot needs its own label, and an item with a trailing control must not also be a link or
button (nested interactive elements). Navigation rows use `render` and a chevron instead.

## List–detail

Segmented lists for the master pane (M3 Expressive's look), with `selected` on the open item:

```tsx
<List aria-label="Conversations" variant="segmented">
  {threads.map((t) => (
    <ListItem
      key={t.id}
      headline={t.from}
      supportingText={t.preview}
      leading={<Avatar src={t.avatar} alt={t.from} />}
      trailing={t.time}
      selected={t.id === openId}
      render={<Link href={`/inbox/${t.id}`} />}
    />
  ))}
</List>
```

Interactive items with `selected` get `aria-current`. Always pass `alt` to `Avatar` (required by the types, also used for initials fallback). On compact screens, show either the list or the detail, not both.

## AI interfaces (chat, copilot & voice)

If you want a ready-made layout, start from `ai-chatbox`, `ai-copilot`, or `voice-assistant` (`references/blocks.md`).
When composing from the 25 AI components (`references/components/ai.md`), follow Expressive's AI conventions:

- **Tertiary accent for active AI work:** thinking traces (`Reasoning`), running steps (`Plan`, `ChainOfThought`), and
  `ShimmerText` use the seed-derived `tertiary` role so active AI states stand apart from primary user actions across
  every light and dark theme.
- **Zero SDK or Markdown lock-in:** chat statuses (`submitted | streaming | ready | error`) and tool states
  (`pending | running | awaiting-approval | done | error | denied`) are independent of your SDK.
  Map tool events to these states before rendering. Render Markdown inside `MessageContent` with `streamdown`, `react-markdown`, or your own renderer.
- **Streaming-safe accessibility:** never attach `aria-live="polite"` to a token stream. Expressive components set
  `aria-busy` while streaming and announce only coarse transitions (reply started/finished, approval requested).
- **Full-page or side-sheet copilot:** the exact same `Conversation` + `Message` + `PromptInput` tree works full-height
  or inside a `SideSheet` for an embedded copilot.

```tsx
"use client";

import { Conversation, ConversationContent, ConversationScrollButton } from "@/components/expressive/conversation";
import { Message, MessageAvatar, MessageContent } from "@/components/expressive/message";
import {
  type PromptInputProps, PromptInput, PromptInputToolbar, PromptInputSubmit, PromptInputTextarea, PromptInputTools,
} from "@/components/expressive/prompt-input";
import { type ModelSelectorProps, ModelSelector } from "@/components/expressive/model-selector";
import { Reasoning, ReasoningContent, ReasoningTrigger } from "@/components/expressive/reasoning";
import {
  type ToolCallState, ToolCall, ToolCallApproval, ToolCallContent, ToolCallSection, ToolCallTrigger,
} from "@/components/expressive/tool-call";

type ChatTool = {
  name: string;
  input: unknown;
  output?: unknown;
} & (
  | { state: "awaiting-approval"; approve: () => void; deny: () => void }
  | { state: Exclude<ToolCallState, "awaiting-approval"> }
);

type ChatProps = {
  messages: {
    id: string;
    role: "user" | "assistant";
    text: string;
    streaming?: boolean;
    reasoning?: string;
    tool?: ChatTool;
  }[];
  models: ModelSelectorProps["models"];
  model: string;
  onModelChange: NonNullable<ModelSelectorProps["onValueChange"]>;
  renderMarkdown: (text: string) => React.ReactNode;
} & Pick<PromptInputProps, "status" | "onSubmit" | "onStop">;

export function ChatWorkspace({
  messages, status, models, model, onModelChange, renderMarkdown, onSubmit, onStop,
}: ChatProps) {
  return (
    <div className="flex h-dvh flex-col bg-surface text-on-surface">
      <Conversation status={status} className="min-h-0 flex-1">
        <ConversationContent>
          {messages.map((m) => (
            <Message key={m.id} from={m.role} streaming={m.streaming}>
              {m.role === "assistant" && <MessageAvatar alt="Assistant" shape="clover-4" />}
              <div className="flex min-w-0 flex-col gap-2">
                {m.reasoning && (
                  <Reasoning streaming={m.streaming} variant="peek">
                    <ReasoningTrigger />
                    <ReasoningContent>{m.reasoning}</ReasoningContent>
                  </Reasoning>
                )}
                {m.tool && (
                  <ToolCall state={m.tool.state}>
                    <ToolCallTrigger name={m.tool.name} />
                    <ToolCallContent>
                      <ToolCallSection label="Input" value={m.tool.input} />
                      {m.tool.output !== undefined && <ToolCallSection label="Output" value={m.tool.output} />}
                    </ToolCallContent>
                    {m.tool.state === "awaiting-approval" && (
                      <ToolCallApproval onApprove={m.tool.approve} onDeny={m.tool.deny} />
                    )}
                  </ToolCall>
                )}
                <MessageContent>{renderMarkdown(m.text)}</MessageContent>
              </div>
            </Message>
          ))}
        </ConversationContent>
        <ConversationScrollButton />
      </Conversation>

      <div className="mx-auto w-full max-w-3xl p-4">
        <PromptInput status={status} onSubmit={onSubmit} onStop={onStop}>
          <PromptInputTextarea aria-label="Message" placeholder="Ask anything…" />
          <PromptInputToolbar>
            <PromptInputTools>
              <ModelSelector models={models} value={model} onValueChange={onModelChange} />
            </PromptInputTools>
            <PromptInputSubmit />
          </PromptInputToolbar>
        </PromptInput>
      </div>
    </div>
  );
}
```

Choose the right specialist AI component as the workflow grows:
- **Search / tool timeline:** `ChainOfThought` (`compact`, `cards`, or `focus` layout with `onRetry`) + `Sources` / `InlineCitation`.
- **Multi-step execution:** `Plan` + `PlanStep` alongside `ToolCall`.
- **Generated code or previews:** `Artifact` (docks beside the chat on desktop, becomes a `BottomSheet` on phones).
- **Voice:** `VoiceInput` + `useMicrophoneLevel` for dictation; `VoiceOrb` (`variant="ribbon"` or `"fog"`) + `LiveTranscript` for full voice sessions.
- **Editing, versioning & comparison:** `InlineAssistant` + `GenerativeDiff`, `Checkpoint`, `ConversationBranch`, `ModelArena`, `ImageGeneration`, `ContextMeter`, `AiMemory`, `AgentSwarm`.

### Generate an image

Keep one job object and pass it straight to `ImageGeneration`. Only set `progress` when the model really counts steps;
without it the frame shows the elapsed time.

```tsx
"use client";

import { type ImageGenerationStatus, ImageGeneration } from "@/components/expressive/image-generation";

type ImageJob = {
  status: ImageGenerationStatus;
  prompt: string;
  step?: number;
  steps?: number;
  partial?: string;
  url?: string;
  error?: string;
};

export function GeneratedImage({ job, onRun, onStop }: { job: ImageJob; onRun: () => void; onStop: () => void }) {
  return (
    <ImageGeneration
      aspectRatio="2:3"
      status={job.status}
      progress={job.step !== undefined && job.steps ? job.step / job.steps : undefined}
      previewSrc={job.partial}
      src={job.url}
      alt={job.prompt}
      error={job.error}
      onCancel={onStop}
      onRetry={onRun}
      downloadName="image.jpg"
    />
  );
}
```

- Match `aspectRatio` to the size you ask the model for, so nothing is cropped.
- `onCancel` must stop the request and set `status` to `canceled`. The component doesn't do either.
- For streaming from OpenAI, see the guides in `references/components/ai.md#image-generation`.

### Review an AI edit

Give `GenerativeDiff` the full text before and after. It finds the changes, and `onChange` returns the text with the
accepted ones in it, so don't build a list of edits or merge anything yourself.

```tsx
"use client";

import { GenerativeDiff } from "@/components/expressive/generative-diff";

type EditReviewProps = {
  path: string;
  original: string;
  proposal: string;
  writing: boolean;
  onSave: (text: string) => void;
};

export function EditReview({ path, original, proposal, writing, onSave }: EditReviewProps) {
  return (
    <GenerativeDiff
      format="code"
      name={path}
      before={original}
      after={proposal}
      streaming={writing}
      onChange={(text, { pending }) => {
        if (pending === 0) onSave(text);
      }}
    />
  );
}
```

- Keep `before` the same until the review is over. Passing the saved text back in starts a new review.
- Leave out `format` for prose: it compares words and shows edits in the running text.
- If the model answers with find-and-replace pieces, apply them to a copy and pass that as `after`.
- If the stream fails partway, don't show the review: text that was never written would look removed.

## Charts and dashboards

For a complete KPI + revenue + breakdown + orders screen, start from `analytics-dashboard` (`AnalyticsDashboardBlock`).
When building custom dashboards, pair `Chart` (`AreaChart`, `LineChart`, `BarChart`, `DonutChart`, `Sparkline`,
`ChartLegend` in `references/components/containment.md#chart`) with `Card` and `Table`:

- `Chart` has zero external charting dependencies, derives series colors from your Material HCT roles, supports
  Material shape markers, keyboard scrubbing, and renders an `sr-only` data table automatically.
- Wrap dashboard grids so KPI cards sit on `bg-surface-container-low` (`Card variant="filled"` or `"outlined"`) and
  wide tables scroll inside their container.

## Data tables

Use `Table` for presentation and [TanStack Table](https://tanstack.com/table) for logic once you need more than a
static list: multi-sort, filtering, pagination, column visibility. The full integration example is in
`references/components/containment.md` under **Table → With TanStack Table**. Key points: `onSort` takes TanStack's
`getToggleSortingHandler()` directly (shift-click multi-sorts); map `false | "asc" | "desc"` to the `sort` prop; put
`numeric` in column `meta`; selected rows get `selected={row.getIsSelected()}`.

For a simple sortable list without TanStack, keep `sort` state in the component and sort before rendering; set
`sort="none"` on sortable columns that aren't active so they still render as buttons.

## Overlays: which one

| Situation | Use | Why |
| --- | --- | --- |
| Confirm a destructive action | `AlertDialog` | Can't be dismissed by an outside click, so the user decides; focus trapped; Escape cancels. |
| A short focused task or decision | `Dialog` with `DialogClose` buttons | Interrupts on purpose; focus trapped; Escape cancels. |
| Share targets, quick options, a picker on mobile | `BottomSheet` (with `snapPoints` for long content) | Reachable by thumb; swipe to dismiss. |
| Filters, inspector or AI copilot beside content on large screens | `SideSheet` | Keeps context visible. |
| Anchored panel with form controls or details | `Popover` | Flexible surface without blocking the page. |
| A list of actions from a button | `Menu` | Light, dismisses on choice, keyboard navigable. |
| Rich link or citation preview on hover | `PreviewCard` | Non-disruptive hover preview without stealing focus. |
| A hint for an icon button | `Tooltip` | Never the only place information lives (no touch hover). |

Overlays need a title component (`DialogTitle`, `AlertDialogTitle`, `BottomSheetTitle`, `SideSheetTitle`) for their accessible name.
Open them with their `Trigger` (`render={<Button />}` to style it) so focus returns to the trigger on close. If you
open one programmatically (controlled `open` with no trigger), use the popup's `finalFocus` prop to send focus
somewhere sensible when it closes.

## Feedback and notifications

| Message | Use |
| --- | --- |
| "Photo deleted" + Undo, "Saved" | `useSnackbar().show({ message, action })`: one at a time, bottom center. Material's choice. |
| Several notifications that can pile up, with titles, types or async progress | `useToast()`: `success`, `error`, `warning`, `info`, `promise`. |
| Something the user must act on before continuing | `AlertDialog` or `Dialog`, not a snackbar or toast (they disappear). |
| A condition that persists until it's fixed (sync failing, plan expiring) | `Alert` (`tonal`, `filled`, `outlined`; `dismissible`) inline, near what it's about. |
| Inline problem with a field | `TextField` `invalid` + `errorText`. |
| Page-level loading | `LinearProgress` under the app bar, `Skeleton` for layout, or `Loading` for a branded moment. |

Both providers (`SnackbarProvider`, `ToastProvider`) go once near the root, inside any theme provider. Their hooks
must be called from Client Components.

## Async buttons

```tsx
<Button disabled={pending} icon={pending ? <CircularProgress value={null} size={20} aria-label="Saving" /> : <SaveIcon />}>
  {pending ? "Saving…" : "Save"}
</Button>
```

Keep the label meaningful while pending; don't swap the whole button for a spinner (the width jumps and the name is lost).

## Per-tenant or user-picked theme

```tsx
const theme = useMemo(() => createTheme({ colors: { seed: tenant.brandColor, variant: "fidelity" } }), [tenant.brandColor]);
return <ThemeProvider theme={theme}>{children}</ThemeProvider>;
```

`fidelity` (or `content`) keeps the scheme close to the brand color; `expressive` reinterprets it more freely. Generate
once per seed (memoize); for a fixed brand use the CLI instead so the CSS is static.

## Next.js App Router notes

- Expressive component files carry `"use client"` when `rsc` is on, so Server Components can render them and pass
  serializable props. Event handlers and hooks (`useSnackbar`, `useToast`, controlled state) need a Client
  Component wrapper.
- Put `SnackbarProvider` / `ToastProvider` / `ThemeProvider` / `MotionAdapterContext` in a client `providers.tsx` used by `app/layout.tsx`.
- Load fonts with `next/font` and point the theme at the CSS variable (`theme --font "var(--font-x)"`).
- For dark mode without a flash, set the `.dark` class before paint (`next-themes` with `attribute="class"` and `suppressHydrationWarning` on `<html>`).
