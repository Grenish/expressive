import type { MaterialShapeName } from "@/registry/tokens/material-shapes";

export type ChangeCategory = "components" | "registry" | "docs" | "fixes";
export type ChangeKind = "added" | "improved" | "fixed" | "stopped";

export interface ChangeItem {
  kind: ChangeKind;
  category: ChangeCategory;
  title: string;
  /** Inline summary supporting `code` and [links](/path) syntax via `rich()`. */
  description: string;
}

export interface ChangelogRelease {
  id: string;
  /** ISO date for `<time dateTime>`. */
  date: string;
  /** Human-readable date shown on the timeline rail. */
  displayDate: string;
  title: string;
  /** Optional version or milestone pill (e.g. `"Latest"`, `"v0.0.1"`). */
  tag?: string;
  /** Material shape mark on the timeline rail. */
  shape: MaterialShapeName;
  summary: string;
  changes: ChangeItem[];
  /** Quick-jump links to highlighted pages or components in this update. */
  highlights?: Array<{ label: string; href: string }>;
}

export const CHANGELOG_CATEGORIES: Array<{ value: "all" | ChangeCategory; label: string }> = [
  { value: "all", label: "All updates" },
  { value: "components", label: "Components" },
  { value: "registry", label: "Registry & CLI" },
  { value: "docs", label: "Docs & site" },
  { value: "fixes", label: "Fixes" },
];

export const changelog: ChangelogRelease[] = [
  {
    id: "a-pause-for-now",
    date: "2026-12-30",
    displayDate: "December 30, 2026",
    title: "A pause, for now",
    tag: "Latest",
    shape: "ghostish",
    summary:
      "I didn’t want to write this one. Expressive is open source and completely free, but keeping this site running isn’t, and it takes more with everything I add. I’ve come to realize that I can’t support it for long if I keep building, and building, and building. So I’m stopping for a few days, maybe a few weeks: no development, and no updates to this site. I’ve put so much of myself into it that this makes me really sad. But it isn’t goodbye. The [December 29 update](/docs/changelog#messenger-team-chat-and-text-marker) is the last one until I’m back. Expressive is still open source and free, and everything you’ve installed is yours to keep. Thank you for being here. It means more than I can say.",
    changes: [
      {
        kind: "stopped",
        category: "components",
        title: "New components, blocks and shaders",
        description: "Nothing new for now. I’ll pick it up where I left off.",
      },
      {
        kind: "stopped",
        category: "docs",
        title: "Updates to this site",
        description: "The docs and demos stay as they are during the pause.",
      },
      {
        kind: "stopped",
        category: "fixes",
        title: "Bug fixes",
        description:
          "These wait too. If something breaks, please still [open an issue](https://github.com/Grenish/expressive/issues), so I can find it when I’m back.",
      },
    ],
  },
  {
    id: "messenger-team-chat-and-text-marker",
    date: "2026-12-29",
    displayDate: "December 29, 2026",
    title: "Everything for a chat, and a pen for your words",
    tag: "New",
    shape: "heart",
    summary:
      "People can now talk to each other in your app: with message bubbles, a field that takes photos, files and voice messages, and reactions that act out what they mean. Two new blocks put it all together, a messenger and a team chat. Text marker highlights, circles and strikes out words like a pen, and every block has a page of its own with docs. Thanks to [@MazenElsaeed](https://github.com/MazenElsaeed) for suggesting Text marker and a Scroll area without a scrollbar, and for reporting two of the bugs fixed here in [issue #45](https://github.com/Grenish/expressive/issues/45).",
    highlights: [
      { label: "Messenger", href: "/blocks/messenger" },
      { label: "Team chat", href: "/blocks/team-chat" },
      { label: "Message bubble", href: "/docs/components/message-bubble" },
      { label: "Message input", href: "/docs/components/message-input" },
      { label: "Reaction button", href: "/docs/components/reaction-button" },
      { label: "Text marker", href: "/docs/components/text-marker" },
    ],
    changes: [
      {
        kind: "added",
        category: "components",
        title: "Messenger block",
        description:
          "[Messenger](/blocks/messenger) is a whole messaging app, with chats, groups, calls and contacts. Every chat wears a color scheme of its own, and an avatar opens from a circle into its Material shape while that person is online. It starts with sample chats; add `onSend` and `connect` to use your own server.",
      },
      {
        kind: "added",
        category: "components",
        title: "Team chat block",
        description:
          "[Team chat](/blocks/team-chat) gives a team or community spaces, channels, threads and voice rooms, with polls, an activity list and a quick switcher on ⌘K or Ctrl+K. In a voice room, the shape behind a person grows with their voice. Rooms show who’s talking, and the sound comes from your own call provider.",
      },
      {
        kind: "added",
        category: "components",
        title: "Message bubble",
        description:
          "[Message bubble](/docs/components/message-bubble) is for people talking to each other. Bubbles are grouped by sender, with avatars, replies, reactions and delivery status. Typing dots grow into the message when it arrives, and pressing a quote goes to the message it answers. For a chat with an assistant, there’s still [Message](/docs/components/message).",
      },
      {
        kind: "added",
        category: "components",
        title: "Photos in full screen",
        description:
          "Several photos in a [Message bubble](/docs/components/message-bubble) form a grid, and more than four show how many are left. Press one and it grows out of the chat to fill the screen. Swipe or use the arrow keys for the next one, and pull it down to close it.",
      },
      {
        kind: "added",
        category: "components",
        title: "Message input",
        description:
          "The field grows with the text and takes photos, videos and files from a menu, the clipboard or a drop anywhere on the chat. [Message input](/docs/components/message-input) also mentions people, answers a message and records voice messages. On a touch screen, Enter starts a new line and the button sends.",
      },
      {
        kind: "added",
        category: "components",
        title: "Reaction button",
        description:
          "Press for a like. Hover, or hold on a phone, for love, haha, wow, sad and angry. In a [Reaction button](/docs/components/reaction-button) the icon melts into the one you choose and acts it out: the laugh laughs and the heart beats. Make your own from any Material shape, a face and a color.",
      },
      {
        kind: "added",
        category: "components",
        title: "Text marker",
        description:
          "Highlight, underline, circle or strike out words in a sentence. The ink of a [Text marker](/docs/components/text-marker) draws itself when it scrolls into view and follows words onto the next line. There are 11 marks, and changing the `variant` melts one into another.",
      },
      {
        kind: "added",
        category: "docs",
        title: "A page for every block",
        description:
          "Open a [block](/blocks) to use it at full size, or see it as it looks on a tablet or a phone, in your own colors or right-to-left. Its docs are below: what it can do, how to connect your data, every prop, accessibility and the source.",
      },
      {
        kind: "added",
        category: "registry",
        title: "96 components and 14 blocks",
        description:
          "Run `npx @grenishrai/expressive add messenger`, or `npx shadcn@latest add @expressive/messenger` in a shadcn/ui project, to install a block with everything it needs.",
      },
      {
        kind: "improved",
        category: "components",
        title: "Scroll area without a scrollbar",
        description:
          "Set `scrollbar={false}` on a [Scroll area](/docs/components/scroll-area) to leave the scrollbar out. It scrolls the same, and `fade` still shows that there’s more.",
      },
      {
        kind: "improved",
        category: "components",
        title: "Know when a Snackbar is gone",
        description:
          "Pass `onClose` when you show a [Snackbar](/docs/components/snackbar). It runs once the message is gone, which is the moment to really delete what “Undo” could still bring back.",
      },
      {
        kind: "fixed",
        category: "fixes",
        title: "Squircle and cut corners",
        description:
          "Hover, focus and press effects now follow `corner-squircle` and `corner-cut`. They used to stay round and miss the [corners](/docs/shape#corner-styles).",
      },
      {
        kind: "fixed",
        category: "fixes",
        title: "Right-to-left",
        description:
          "The scrollbar and fade of a horizontal [Scroll area](/docs/components/scroll-area) move the right way. Long file names in [File upload](/docs/components/file-upload) are no longer scrambled, and pressing the timeline in the [Music player](/blocks/music-player) goes to the right moment.",
      },
      {
        kind: "fixed",
        category: "fixes",
        title: "Scrolling that jumped away",
        description:
          "[Conversation](/docs/components/conversation) no longer snaps back to the latest message when you press something that takes you to an older one. Lyrics in the [Music player](/blocks/music-player) scroll by themselves without moving the page.",
      },
    ],
  },
  {
    id: "search-task-queue-and-paper-crane",
    date: "2026-12-28",
    displayDate: "December 28, 2026",
    title: "13 new components, eight shaders and shadcn without setup",
    shape: "clover-8",
    summary:
      "Search an app or run any command from the keyboard, drop files into a zone that reaches for them, or turn a wheel to find a color. An assistant can ask before it starts, and take the next message while it’s still busy. A card from your page can fold itself into a paper crane and fly a lap. Expressive is now in shadcn’s registry directory as well, so any shadcn/ui project can add a component with one command.",
    highlights: [
      { label: "Search", href: "/docs/components/search" },
      { label: "Command palette", href: "/docs/components/command-palette" },
      { label: "File upload", href: "/docs/components/file-upload" },
      { label: "Color picker", href: "/docs/components/color-picker" },
      { label: "Questionnaire", href: "/docs/components/questionnaire" },
      { label: "Task queue", href: "/docs/components/task-queue" },
      { label: "Paper Crane", href: "/shaders/paper-crane" },
      { label: "Milky Way", href: "/shaders/milky-way" },
    ],
    changes: [
      {
        kind: "added",
        category: "components",
        title: "Search",
        description:
          "[Search](/docs/components/search) is a bar that opens into results as people type. On a phone it grows into a full-screen view, and on larger screens the results hang under the bar. It matches and sorts your `items` itself, or shows what your server finds with `filter={false}`.",
      },
      {
        kind: "added",
        category: "components",
        title: "Command palette",
        description:
          "Press ⌘K or Ctrl+K, type a few letters and press Enter. The [Command palette](/docs/components/command-palette) holds every action and page of an app, and a command can open another page of commands, such as a list of themes.",
      },
      {
        kind: "added",
        category: "components",
        title: "File upload",
        description:
          "Drop, pick or paste files. The edge of the [File upload](/docs/components/file-upload) drop zone swells toward a file held over it, and every file is its own progress bar that can be canceled, retried or removed. Send files right away with `upload`, or collect them for a form.",
      },
      {
        kind: "added",
        category: "components",
        title: "Color picker",
        description:
          "Turn a soft wheel to find a color. The rim swells toward your finger and the wheel turns along. [Color picker](/docs/components/color-picker) is a form field that opens it in a dialog, with `alpha` for opacity, and `ColorDial` is the wheel on its own.",
      },
      {
        kind: "added",
        category: "components",
        title: "OTP field",
        description:
          "One slot per character for a sign-in code, a PIN or an invite code, with pasting and autofill. Set `status` on an [OTP field](/docs/components/otp-field) while you check the code: the slots breathe while loading, hop when it’s right and shake when it isn’t.",
      },
      {
        kind: "added",
        category: "components",
        title: "Rating",
        description:
          "Empty marks are small dots, and each one turns and grows into a star as the [Rating](/docs/components/rating) sweeps past. Press or drag, allow half steps, or use hearts, suns and any other Material shape instead of stars.",
      },
      {
        kind: "added",
        category: "components",
        title: "Stepper",
        description:
          "Show where someone is in a checkout or a setup. In a [Stepper](/docs/components/stepper), one blob marks the step. It has as many sides as the step’s number, and fills the line as it runs to the next one.",
      },
      {
        kind: "added",
        category: "components",
        title: "Swipe actions",
        description:
          "Swipe a row a little to uncover its actions, or all the way to do the first one. In a group of [Swipe actions](/docs/components/swipe-actions) the neighbors come along a little, until the row snaps free.",
      },
      {
        kind: "added",
        category: "components",
        title: "Rolling number and Empty state",
        description:
          "[Rolling number](/docs/components/rolling-number) rolls to a new value digit by digit, in any currency, unit or language. [Empty state](/docs/components/empty-state) fills a place with nothing to show with a small character that looks at the pointer, and morphs when the `scene` changes.",
      },
      {
        kind: "added",
        category: "components",
        title: "Questionnaire",
        description:
          "Let an assistant ask before it starts. A [Questionnaire](/docs/components/questionnaire) shows one question at a time, answered with choices, picture cards or text, then folds into a short list of the answers. Questions and answers are plain data, so a tool call can fill it in.",
      },
      {
        kind: "added",
        category: "components",
        title: "Mentions",
        description:
          "Type “@” for a file, a person or a page, and “/” for a command. [Mentions](/docs/components/mentions) opens a list at the caret of a [Prompt input](/docs/components/prompt-input), a [Text field](/docs/components/text-field) or your own textarea, and the text stays plain text.",
      },
      {
        kind: "added",
        category: "components",
        title: "Task queue",
        description:
          "Keep typing while an agent is busy. Messages wait in a [Task queue](/docs/components/task-queue) above the prompt, where they can be edited, put in another order, sent right away or taken out. Set `queue` on a [Prompt input](/docs/components/prompt-input) to use it.",
      },
      {
        kind: "added",
        category: "components",
        title: "Paper Crane shader",
        description:
          "Wrap a card in [Paper Crane](/shaders/paper-crane) and change `state`: it folds itself into a paper crane, takes off, circles the page and unfolds into the same card again. The creases are those of a real crane, with your card printed on the paper.",
      },
      {
        kind: "added",
        category: "components",
        title: "Milky Way shader",
        description:
          "[Milky Way](/shaders/milky-way) is our galaxy as a background. Change `view` and you fly out past the stars, until the band across the sky is a thin line that tilts open into the whole spiral. A press sends a shooting star.",
      },
      {
        kind: "added",
        category: "components",
        title: "Umbra shader",
        description:
          "[Umbra](/shaders/umbra) is a light behind ribbons of liquid ink, with edges that break into red and blue. The light follows the pointer and stirs the ink. Hold to close the ink over it, and let go to release it.",
      },
      {
        kind: "added",
        category: "components",
        title: "Five more shaders",
        description:
          "[Cloudscape](/shaders/cloudscape) is a bank of clouds at twilight, and [Hedgerow](/shaders/hedgerow) a country landscape in four inks. [Guilloché](/shaders/guilloche) engraves a word like a banknote, [ASCII Reach](/shaders/ascii-reach) draws two hands that almost touch, and [Ethereal](/shaders/ethereal) layers soft bands of light.",
      },
      {
        kind: "added",
        category: "registry",
        title: "In shadcn’s registry directory",
        description:
          "Expressive is listed in [shadcn’s registry directory](https://ui.shadcn.com/docs/directory). Run `npx shadcn@latest add @expressive/button` in any shadcn/ui project, with no `init` and nothing to add to `components.json`. [Installation](/docs/installation#with-the-shadcn-cli) shows how to search it, too.",
      },
      {
        kind: "added",
        category: "registry",
        title: "92 components and 34 shaders",
        description:
          "Run `npx @grenishrai/expressive add search` to install one with its dependencies. Shaders are still in preview and install with the Expressive CLI only.",
      },
      {
        kind: "fixed",
        category: "fixes",
        title: "Alert and Code block on their own",
        description:
          "Adding only [Alert](/docs/components/alert) to a shadcn/ui project, or [Code block](/docs/components/code-block) to a project without Base UI, left out a part they need and broke the build. Both now bring everything along.",
      },
    ],
  },
  {
    id: "carousel-dots-and-value",
    date: "2026-12-26",
    displayDate: "December 26, 2026",
    title: "A Carousel you can steer, and words that melt into each other",
    shape: "pill",
    summary:
      "The Carousel can show dots, tell your app which item is in focus and move to any item you choose. Labels on outlined pickers no longer hide what’s behind them, and floating labels line up in right-to-left text fields. Thanks to [@MazenElsaeed](https://github.com/MazenElsaeed) for suggesting and reporting all of this in [issue #35](https://github.com/Grenish/expressive/issues/35). Morphing now melts one word into another too, in a button or in the middle of a sentence.",
    highlights: [
      { label: "Carousel", href: "/docs/components/carousel" },
      { label: "Morphing", href: "/docs/components/morphing" },
      { label: "Menu", href: "/docs/components/menu" },
      { label: "Date picker", href: "/docs/components/date-picker" },
      { label: "Text field", href: "/docs/components/text-field" },
    ],
    changes: [
      {
        kind: "added",
        category: "components",
        title: "Carousel dots",
        description:
          "Add `indicators` to a [Carousel](/docs/components/carousel) to show where the row is and jump along it. The dots sit in the middle, or across from the buttons with `indicators=\"start\"`. There is one for each place the row comes to rest, so every dot goes somewhere.",
      },
      {
        kind: "added",
        category: "components",
        title: "Know and set the item in focus",
        description:
          "`onValueChange` tells you which item someone brought into focus, whether they swiped, dragged or used a button. Set `value` to glide the row to an item from anywhere on the page, or `defaultValue` to choose where it starts.",
      },
      {
        kind: "added",
        category: "components",
        title: "Morphing from word to word",
        description:
          "Leave the icon out of [Morphing](/docs/components/morphing) and change `word`: the old word melts into the new one. Similar words keep the letters they share, so Save only squeezes out a “d” to become Saved. The width follows, so a button grows and shrinks with its label.",
      },
      {
        kind: "added",
        category: "components",
        title: "Words that take turns",
        description:
          "Give [Morphing](/docs/components/morphing) a list of words and it melts from one to the next, for a headline with a changing word. It takes on the font and baseline of the sentence around it. Screen readers get the whole list once, not every turn.",
      },
      {
        kind: "improved",
        category: "components",
        title: "Carousel buttons keep up",
        description:
          "Press Next twice quickly and the [Carousel](/docs/components/carousel) moves two items. It also stays on the same item when its width changes, such as when a phone turns.",
      },
      {
        kind: "improved",
        category: "components",
        title: "Rounder menus",
        description:
          "The first and last items in a [Menu](/docs/components/menu) now follow the menu’s curve, as they do in Select. [Split button](/docs/components/split-button) menus match.",
      },
      {
        kind: "improved",
        category: "components",
        title: "Morphing with an icon",
        description:
          "An icon still melts into a word the way it did. If `word` changes while it’s showing, it now melts into the new one instead of switching at once.",
      },
      {
        kind: "fixed",
        category: "fixes",
        title: "Labels on outlined pickers",
        description:
          "The label of an outlined [Date picker](/docs/components/date-picker) or [Time picker](/docs/components/time-picker) had a patch of color behind it. The border now has a real gap, so any background shows through. You can drop `labelBackground`, which no longer does anything there.",
      },
      {
        kind: "fixed",
        category: "fixes",
        title: "Text field labels in right-to-left layouts",
        description:
          "A floating label in a [Text field](/docs/components/text-field) drifted away from the start of the field in right-to-left layouts. It now lines up with the text, and with the gap in the border, in every variant.",
      },
    ],
  },
  {
    id: "gooey-and-tactile-motion",
    date: "2026-12-25",
    displayDate: "December 25, 2026",
    title: "Icons that melt into words, and two new kinds of motion",
    shape: "ghostish",
    summary:
      "Morphing never cuts an icon up anymore: it leaps, turns liquid and pops into letters. Two motion schemes join the other three. Gooey makes tabs, navigation and menus stretch, snap and run back together like thick liquid, and tactile is quick and crisp for tools people click all day.",
    highlights: [
      { label: "Morphing", href: "/docs/components/morphing" },
      { label: "Gooey motion", href: "/docs/motion#gooey" },
      { label: "Motion schemes", href: "/docs/motion" },
    ],
    changes: [
      {
        kind: "added",
        category: "components",
        title: "Gooey motion",
        description:
          "Set the [motion scheme](/docs/motion#gooey) to `gooey` and an indicator no longer slides. A drop pulls out of it, a neck stretches behind and snaps, and what was left is swallowed. Tabs, the navigation bar, rail and drawer, the sidebar and the [FAB menu](/docs/components/fab-menu) all stick this way. It needs the Motion or GSAP engine.",
      },
      {
        kind: "added",
        category: "components",
        title: "Tactile motion",
        description:
          "`tactile` moves like a good mechanical key, for dashboards, editors and other tools people click all day. It settles almost twice as fast as `expressive` and runs on every engine, plain CSS included. Compare all five schemes side by side on the [Motion](/docs/motion) page.",
      },
      {
        kind: "improved",
        category: "components",
        title: "Morphing is liquid",
        description:
          "In [Morphing](/docs/components/morphing), the icon crouches, leaps and melts, then beads into drops that pop into letters in a wave. Going back, the letters run together into the icon. How far things leap and bounce follows the motion scheme, and icons with several colors keep them as they melt.",
      },
      {
        kind: "improved",
        category: "components",
        title: "Updating Morphing",
        description:
          "The props are the same, but `duration` now defaults to 1150 ms instead of 950. The icon leaps up to about a third of the text's height, so leave that much room above it if a parent hides its overflow.",
      },
      {
        kind: "added",
        category: "registry",
        title: "New schemes in the CLI",
        description:
          "Run `npx @grenishrai/expressive theme --scheme tactile`, or `--scheme gooey --motion motion`, to switch a project over. `init` offers both, and picks the Motion engine for gooey.",
      },
      {
        kind: "improved",
        category: "registry",
        title: "Your springs, everywhere",
        description:
          "Springs changed with `createTheme` now reach the motion that runs in scripts too, such as the ripple, morphing shapes and the [Carousel](/docs/components/carousel). The `emphasized` easing is now Material's real curve, not a copy of `standard`.",
      },
      {
        kind: "fixed",
        category: "fixes",
        title: "Alerts on the Motion engine",
        description:
          "An [Alert](/docs/components/alert) that appeared after the page had loaded stayed invisible with the Motion engine. It now shows, and on every engine it grows with its content instead of keeping the height it opened with.",
      },
    ],
  },
  {
    id: "time-and-date-pickers",
    date: "2026-12-24",
    displayDate: "December 24, 2026",
    title: "Time and date pickers made of something softer",
    shape: "cookie-12",
    summary:
      "Pick a time by dragging the hands of a clock that bends, bulges and turns from day to night. Pick a date by winding through the months, painting across the days, or just typing it. Both open in a dialog, and nothing reaches the field until you press OK. Eight new shaders join them, among them a phoenix written in your own words that burns to ash and rises again, and a nebula whose light flows from a ring into a planet, hills and a river.",
    highlights: [
      { label: "Time picker", href: "/docs/components/time-picker" },
      { label: "Date picker", href: "/docs/components/date-picker" },
      { label: "Calendar", href: "/docs/components/calendar" },
      { label: "ASCII Phoenix", href: "/shaders/ascii-phoenix" },
      { label: "Nebula", href: "/shaders/nebula" },
      { label: "ASCII Yin Yang", href: "/shaders/ascii-yin-yang" },
      { label: "ASCII Loong", href: "/shaders/ascii-loong" },
      { label: "Dither", href: "/shaders/dither" },
    ],
    changes: [
      {
        kind: "added",
        category: "components",
        title: "Time picker",
        description:
          "[Time picker](/docs/components/time-picker) is a field that opens a clock in a dialog, and sits beside [Date picker](/docs/components/date-picker) in a form. The face has one lobe per choice, the hands bend as they swing, and the handle has as many sides as the number it points at. A sun or moon in the middle shows which half of the day you're in.",
      },
      {
        kind: "added",
        category: "components",
        title: "Type a time without leaving the clock",
        description:
          "The hour and minute above the dial take typing at any moment: `0930` sets half past nine, `A` and `P` pick the half of the day, and the arrow keys step. Set `min`, `max` and `minuteStep` for opening hours, `hourCycle` for 12 or 24 hours, and use `TimeDial` for a clock that stays open.",
      },
      {
        kind: "added",
        category: "components",
        title: "Nebula shader",
        description:
          "[Nebula](/shaders/nebula) is a background of soft light in deep space: a glowing ring, the edge of a planet, misty dunes or a river to the horizon. Change `shape` and one flows into the next. The light leans toward the pointer, and a press splits it into a rainbow.",
      },
      {
        kind: "added",
        category: "components",
        title: "ASCII Phoenix",
        description:
          "[ASCII Phoenix](/shaders/ascii-phoenix) burns to a heap of ash when you press it, and bursts back out of the fire. Set `state` to `idle` and it flies a lap, lands on its pyre and settles in to preen, stretch and cry fire. Set it to `flying` and it leaps off again.",
      },
      {
        kind: "added",
        category: "components",
        title: "ASCII Yin Yang",
        description:
          "[ASCII Yin Yang](/shaders/ascii-yin-yang) opens with a burst that throws fire and water across the page as two comets, until they spiral into one wheel and the eight trigrams land around it. Each half has its own words, and a press makes them trade places.",
      },
      {
        kind: "added",
        category: "components",
        title: "Four more ASCII shaders",
        description:
          "Fill them with your own words. [ASCII Loong](/shaders/ascii-loong) is a Chinese dragon that weaves through clouds, chases the pointer and breathes fire when you press. [ASCII Koi](/shaders/ascii-koi) swims after you above its own shadow, [ASCII Rose](/shaders/ascii-rose) opens petal by petal, and [ASCII Donut](/shaders/ascii-donut) tumbles in icing and sprinkles.",
      },
      {
        kind: "added",
        category: "components",
        title: "Dither shader",
        description:
          "[Dither](/shaders/dither) paints rolling dunes, clouds or a ringed planet in chunky pixels, blending only the colors you choose. The pointer raises a ridge, lights the clouds or becomes the planet's sun, and a press sends a ring through the pixels.",
      },
      {
        kind: "added",
        category: "registry",
        title: "79 components and 26 shaders",
        description:
          "Run `npx @grenishrai/expressive add time-picker` to install one with its dependencies. Shaders are still in preview and install with the Expressive CLI only. ASCII Koi uses a CC BY 4.0 model by nurulaini, so [credit the author](/shaders/ascii-koi#docs) wherever you use it.",
      },
      {
        kind: "improved",
        category: "components",
        title: "A new date picker",
        description:
          "[Date picker](/docs/components/date-picker) now opens in a dialog, with the date in large numbers that roll as they change and take typing: `10311987`, or `jul` for the month. Months go around the sun, so winding past December takes you into the next year. Drag to move a day, paint a range or pull one of its ends.",
      },
      {
        kind: "improved",
        category: "components",
        title: "Updating Date picker",
        description:
          "The props are the same, but `onValueChange` now waits for OK. `DateRangePicker` calls it once with both ends, no longer as each end is picked, and one day on its own is saved as a range that starts and ends on it. `locale` now covers the dialog as well as the field, and the new `labels` prop translates its buttons.",
      },
      {
        kind: "improved",
        category: "components",
        title: "Days with a shape",
        description:
          "The picked day in a [Calendar](/docs/components/calendar) has as many sides as its month and rolls to the next day you pick, while the days around it jump aside. Days from the neighbouring months are smaller, and easier to read than when they were faded.",
      },
      {
        kind: "fixed",
        category: "fixes",
        title: "Disabled days around a month",
        description:
          "Days from the neighbouring months that can’t be picked now look disabled in [Calendar](/docs/components/calendar). They used to look the same as the ones that can.",
      },
      {
        kind: "improved",
        category: "docs",
        title: "Shaders by category",
        description:
          "[Shaders](/shaders) now shows the newest first, grouped into ASCII, scenes, backgrounds, type and effects.",
      },
      {
        kind: "fixed",
        category: "fixes",
        title: "Hydration warnings",
        description:
          "[Aurora](/shaders/aurora), [Echo](/shaders/echo), [Meadow](/shaders/meadow), [Neon script](/shaders/neon-script) and [Gauge](/docs/components/gauge) could log a hydration mismatch when the server and the browser disagreed on a number's last digit. They now round it first.",
      },
    ],
  },
  {
    id: "combobox-morphing-and-ascii-shaders",
    date: "2026-12-23",
    displayDate: "December 23, 2026",
    title: "Combobox, Gauge, AI image generation & a new diff",
    shape: "puffy",
    summary:
      "Search a long list as you type, follow an AI image from noise to finished, or review a model’s edits one change at a time. Put a live reading on a springy dial, or step a number up and down. Unfold an icon into a word, or fill a turning brain or hand with your own text. Thanks to [@MazenElsaeed](https://github.com/MazenElsaeed) for suggesting Combobox, Number field, loading buttons and several fixes in issues [#24](https://github.com/Grenish/expressive/issues/24) and [#27](https://github.com/Grenish/expressive/issues/27).",
    highlights: [
      { label: "Combobox", href: "/docs/components/combobox" },
      { label: "Number field", href: "/docs/components/number-field" },
      { label: "Gauge", href: "/docs/components/gauge" },
      { label: "Image generation", href: "/docs/components/image-generation" },
      { label: "Generative diff", href: "/docs/components/generative-diff" },
      { label: "Morphing", href: "/docs/components/morphing" },
      { label: "ASCII Brain", href: "/shaders/ascii-brain" },
      { label: "ASCII Hand", href: "/shaders/ascii-hand" },
    ],
    changes: [
      {
        kind: "added",
        category: "components",
        title: "Combobox",
        description:
          "Type to narrow a long list, then pick with the arrow keys and Enter. [Combobox](/docs/components/combobox) supports groups, icons and loading messages. Set `multiple` to collect choices as removable chips, or `filter={null}` to let your server do the searching.",
      },
      {
        kind: "added",
        category: "components",
        title: "Number field",
        description:
          "Type a quantity, price or temperature, or step it with − and +. [Number field](/docs/components/number-field) repeats while you hold a button and stops at `min` and `max`. Set `format` for currencies and units, and `controls=\"split\"` to put the buttons on either side.",
      },
      {
        kind: "added",
        category: "components",
        title: "Loading, success and error buttons",
        description:
          "Set `status` on a [Button](/docs/components/button) to follow a request. Its icon turns into a morphing Material shape while loading, then settles into a check mark, or shakes into an error mark that can be pressed to try again. Add `statusText` to change the label at each step, or set `loading` when there's no result to show.",
      },
      {
        kind: "added",
        category: "components",
        title: "Gauge",
        description:
          "Show speed, charge, temperature, load or any other reading on a dial. The needle in [Gauge](/docs/components/gauge) keeps its speed between updates, so live values move in one sweep. Color parts of the scale with `zones`, set `sweep` for a half dial, and put any of the 35 [Material shapes](/docs/components/shape) behind the number.",
      },
      {
        kind: "added",
        category: "components",
        title: "Image generation",
        description:
          "Follow an AI image from noise to finished. [Image generation](/docs/components/image-generation) shows partial images as they stream in, step progress or the elapsed time, and buttons to cancel, try again and download.",
      },
      {
        kind: "added",
        category: "components",
        title: "Morphing",
        description:
          "[Morphing](/docs/components/morphing) unfolds an icon into a word one letter at a time, then folds it back. Use any SVG icon, your own logo or one of the 35 [Material shapes](/docs/components/shape). Let it loop, or change `show` to turn it around partway.",
      },
      {
        kind: "added",
        category: "components",
        title: "ASCII Brain and ASCII Hand shaders",
        description:
          "[ASCII Brain](/shaders/ascii-brain) and [ASCII Hand](/shaders/ascii-hand) are 3D figures set in your own words. They turn slowly, and with `interactive` they take a moment before following the pointer. Rotate the hand, curl its fingers or change the colors in the live controls.",
      },
      {
        kind: "added",
        category: "registry",
        title: "78 components and 18 shaders",
        description:
          "Run `npx @grenishrai/expressive add combobox` to install one with its dependencies. The new components are in the shadcn registry too. Shaders are still in preview and install with the Expressive CLI only. ASCII Hand uses a CC BY 4.0 model by DJMaesen, so [credit the author](/shaders/ascii-hand#docs) wherever you use it.",
      },
      {
        kind: "improved",
        category: "components",
        title: "Generative diff finds the changes for you",
        description:
          "Pass the text `before` and `after`, and [Generative diff](/docs/components/generative-diff) shows what changed. Code gets line numbers, marks on the changed words and folds for the rest. Prose shows edits in the running text. Accept or reject one change at a time or all at once, and `onChange` returns the merged text. Set `streaming` to show an edit while the model writes it.",
      },
      {
        kind: "improved",
        category: "components",
        title: "Updating Generative diff",
        description:
          "The props are new, so change your code when you update. `before` and `after` replace `edits`, and `onChange` replaces `onDecision`. A change without a decision is now left out of `decisions` instead of marked `pending`. The component also installs the `diff` package.",
      },
      {
        kind: "improved",
        category: "components",
        title: "Rounder Select menus",
        description:
          "The first and last options in a [Select](/docs/components/select) menu now follow the menu’s curve, and selected options round on every side. Combobox menus match.",
      },
      {
        kind: "improved",
        category: "docs",
        title: "Scrollbars that match the theme",
        description:
          "Scrollbars across the site are now slim pills in your theme’s colors. They fill out on hover and turn primary while you drag. Sidebars show theirs only while you use them, and On this page no longer has one. Touch screens and high contrast mode keep the system’s scrollbars.",
      },
      {
        kind: "fixed",
        category: "fixes",
        title: "Slider dot at 100%",
        description:
          "The dot at the end of a [Slider](/docs/components/slider) track now disappears when the handle reaches it. It used to stay on top of the filled track in sizes `md` and up. Range and centered sliders had the same problem at the start, and that is fixed too.",
      },
      {
        kind: "fixed",
        category: "fixes",
        title: "Square FAB in a collapsed navigation rail",
        description:
          "The FAB in the [Navigation rail](/docs/components/navigation-rail) example and the [Analytics dashboard](/blocks/analytics-dashboard) block is square again when the rail is collapsed. The hidden label was still taking up 12px.",
      },
      {
        kind: "fixed",
        category: "fixes",
        title: "Centered avatar initials",
        description:
          "Initials in [Avatar](/docs/components/avatar) no longer sit slightly too high. The `+3` counter in an avatar group is centered too.",
      },
    ],
  },
  {
    id: "field-fills-and-motion-fixes",
    date: "2026-12-20",
    displayDate: "December 20, 2026",
    title: "Field colors, chevron animations and rounded corners",
    shape: "gem",
    summary:
      "Thanks to [@nochilli](https://github.com/nochilli) for reporting these bugs in [issue #22](https://github.com/Grenish/expressive/issues/22). Focused fields keep their theme color, chevrons animate again, and rounded controls keep their shape during a press.",
    highlights: [
      { label: "Text field", href: "/docs/components/text-field" },
      { label: "Select", href: "/docs/components/select" },
      { label: "Settings", href: "/blocks/settings" },
      { label: "Onboarding", href: "/blocks/onboarding" },
    ],
    changes: [
      {
        kind: "fixed",
        category: "fixes",
        title: "Soft fields keep their fill on focus",
        description:
          "The `soft` and `pill` variants of [Text field](/docs/components/text-field) no longer turn pure white in light mode or pure black in dark mode when focused. The fill stays the same and the ring thickens, matching [Select](/docs/components/select). Invalid fields keep their error tint while focused.",
      },
      {
        kind: "fixed",
        category: "fixes",
        title: "Select chevron rotates on open and close",
        description:
          "The [Select](/docs/components/select) chevron now rotates as the menu opens and closes.",
      },
      {
        kind: "fixed",
        category: "fixes",
        title: "Pill shapes stay round when pressed",
        description:
          "The section buttons in [Settings](/blocks/settings) and role icons in [Onboarding](/blocks/onboarding) keep rounded corners throughout a press or selection. Each starting radius now matches half the control’s height.",
      },
      {
        kind: "improved",
        category: "components",
        title: "Smoother motion across components and blocks",
        description:
          "We also updated transitions in 27 other components, including [Accordion](/docs/components/accordion), [Collapsible](/docs/components/collapsible) and [FAB menu](/docs/components/fab-menu), plus the [Music player](/blocks/music-player) and [Photo gallery](/blocks/photo-gallery) blocks. They now animate Tailwind 4’s separate `rotate`, `scale` and `translate` properties.",
      },
      {
        kind: "improved",
        category: "registry",
        title: "Update your copies",
        description:
          "Run `npx @grenishrai/expressive diff select` to compare your copy of Select with the registry. Save local edits before running `npx @grenishrai/expressive add select --overwrite`. Replace `select` with the name of the item you want to update.",
      },
    ],
  },
  {
    id: "blocks-file-tree-and-docs",
    date: "2026-12-14",
    displayDate: "December 14, 2026",
    title: "Six new blocks, File tree and redesigned docs",
    shape: "clover-4",
    summary:
      "Browse 12 complete screens, inspect every file a block installs and try new ways to show AI activity. The redesigned docs bring live examples, code and controls together.",
    highlights: [
      { label: "Blocks", href: "/blocks" },
      { label: "File tree", href: "/docs/components/file-tree" },
      { label: "Voice assistant", href: "/blocks/voice-assistant" },
      { label: "AI playground", href: "/docs/ai#ai-playground" },
      { label: "Loading", href: "/docs/components/loading" },
      { label: "Shaders", href: "/shaders" },
    ],
    changes: [
      {
        kind: "added",
        category: "components",
        title: "Six new blocks",
        description:
          "Schedule events with [Calendar & scheduler](/blocks/calendar-scheduler), organize uploads in [File manager](/blocks/file-manager) and browse albums in [Photo gallery](/blocks/photo-gallery). [Onboarding](/blocks/onboarding) keeps answers as you revisit steps, [Settings](/blocks/settings) previews theme changes, and [Voice assistant](/blocks/voice-assistant) supports speech, typing, live captions and transcript replay.",
      },
      {
        kind: "added",
        category: "components",
        title: "File tree",
        description:
          "Navigate nested folders with the arrow keys or type a filename to jump to it. [File tree](/docs/components/file-tree) lets you control selection and expansion independently. Press Space to select a file or Enter to open it.",
      },
      {
        kind: "added",
        category: "registry",
        title: "73 components and 12 blocks",
        description:
          "The Expressive and shadcn registries now include File tree and all six new blocks with their dependencies. Try `npx @grenishrai/expressive add file-manager` or copy the shadcn command from [Blocks](/blocks).",
      },
      {
        kind: "improved",
        category: "docs",
        title: "Navigation and live examples",
        description:
          "The [docs](/docs) now share the homepage’s artwork and navigation. Expand a sidebar group, follow your reading progress in On this page, or switch between Preview and Usage. Each example has its own light and dark mode controls.",
      },
      {
        kind: "added",
        category: "docs",
        title: "Browse a block’s source files",
        description:
          "Filter the [gallery](/blocks) by category and open Code to explore the usage example, block source and shared dependencies. Pick a file to view highlighted code, wrap long lines or copy the source. The selected file stays open when you go full screen.",
      },
      {
        kind: "improved",
        category: "docs",
        title: "Shader gallery and controls",
        description:
          "Filter all 16 [shaders](/shaders) by category, pause the Silk preview or copy one command to install the collection. Each shader’s [documentation](/shaders/ascii-peaks#docs) shows a live sample and links to the full-screen controls. Reset restores the original settings.",
      },
      {
        kind: "improved",
        category: "components",
        title: "AI activity and reasoning",
        description:
          "[Chain of thought](/docs/components/chain-of-thought) adds `compact`, `cards` and `focus` layouts. Focus keeps running and failed steps visible, and `onRetry` lets people retry a failed step. [Reasoning](/docs/components/reasoning) adds `ghost`, `card` and `peek`. Peek follows the newest lines as they stream in.",
      },
      {
        kind: "improved",
        category: "components",
        title: "Tool calls and plans",
        description:
          "[Tool call](/docs/components/tool-call) and [Plan](/docs/components/plan) use neutral backgrounds and small status icons. Completed calls show their name and duration. Plans show a step counter, a progress line and a strikethrough for skipped steps.",
      },
      {
        kind: "improved",
        category: "components",
        title: "Voice orb ribbon",
        description:
          "Set `variant=\"ribbon\"` on [Voice orb](/docs/components/voice-orb) for a loop of strands that twists with speech. Move the pointer to tilt it or tap to send a ripple around the loop. The [voice assistant demo](/blocks/voice-assistant) includes prerecorded replies.",
      },
      {
        kind: "improved",
        category: "components",
        title: "Alert emphasis and motion",
        description:
          "Choose `tonal`, `filled` or `outlined` for [Alert](/docs/components/alert). Info alerts stay neutral across themes. New alerts spring open and fold away before `onDismiss` runs. Set `dismissible` to let the alert hide itself.",
      },
      {
        kind: "improved",
        category: "components",
        title: "Calendar range selection",
        description:
          "After picking a start date in [Calendar](/docs/components/calendar) or `DateRangePicker`, hover or use the arrow keys to preview a range within `min` and `max`. The highlight wraps across weeks with rounded ends. Set `rangePreview={false}` to disable the preview.",
      },
      {
        kind: "improved",
        category: "components",
        title: "Loading and progress indicators",
        description:
          "[Loading](/docs/components/loading) and [Progress](/docs/components/progress) draw clearer gaps between the active arc and its track. Wavy bars keep their shape during indeterminate tasks. With reduced motion enabled, spinning arcs and bouncing dots use a gentle fade.",
      },
      {
        kind: "improved",
        category: "docs",
        title: "Interactive playgrounds and update badges",
        description:
          "Try all six [Loading](/docs/components/loading) styles, adjust size and shape, and copy the resulting JSX. Drag the [Progress](/docs/components/progress) slider or switch to indeterminate mode. Both pages carry the Updated badge. The [AI playground](/docs/ai#ai-playground) now uses Expressive Select to switch examples.",
      },
      {
        kind: "added",
        category: "docs",
        title: "Loading states across the site",
        description:
          "Skeletons and morphing indicators appear while docs, galleries and full-screen previews load. Search and the block source viewer also show when they’re waiting for content.",
      },
      {
        kind: "fixed",
        category: "fixes",
        title: "Range and progress display",
        description:
          "A one-day calendar range no longer draws a partial band. Wavy rings start at the top, and completed progress rings hide the last track dot. Loading keeps the displayed and announced values within 0–100 and falls back to the default morph sequence when given an empty list.",
      },
    ],
  },
  {
    id: "select-and-ai-tools",
    date: "2026-12-13",
    displayDate: "December 13, 2026",
    title: "Multi-select, reasoning effort & 11 new AI components",
    shape: "soft-burst",
    summary:
      "Choose several labels in one field, set reasoning effort per model, and follow an assistant’s work from the first tool call to the final reply.",
    highlights: [
      { label: "Select", href: "/docs/components/select" },
      { label: "Model selector", href: "/docs/components/model-selector" },
      { label: "Chain of thought", href: "/docs/components/chain-of-thought" },
      { label: "Voice orb", href: "/docs/components/voice-orb" },
      { label: "AI kit", href: "/docs/ai" },
    ],
    changes: [
      {
        kind: "improved",
        category: "components",
        title: "Multiple selection and field styles",
        description:
          "[Select](/docs/components/select) now shows multiple choices as wrapping chips. Set `multiple` to keep the menu open between picks. Options can include icons, and the field shares five styles, three sizes and two label placements with [Text field](/docs/components/text-field).",
      },
      {
        kind: "improved",
        category: "components",
        title: "Model search and reasoning effort",
        description:
          "Search [Model selector](/docs/components/model-selector) by name or provider. Set `efforts` on each model to offer its supported levels. [Chatbox](/blocks/ai-chatbox) and [Copilot](/blocks/ai-copilot) pass the selected level to `onSend`. Descriptions and capability filters are opt-in with `showDetails`.",
      },
      {
        kind: "added",
        category: "components",
        title: "Live progress and parallel tasks",
        description:
          "[Chain of thought](/docs/components/chain-of-thought) groups searches, tool calls and sources into a collapsible timeline. [Agent swarm](/docs/components/agent-swarm) lets you inspect results, cancel a job or retry a single worker.",
      },
      {
        kind: "added",
        category: "components",
        title: "Voice interfaces",
        description:
          "Drive [Voice orb](/docs/components/voice-orb) with live audio and switch between idle, connecting, listening, thinking and speaking. Choose a fog color, stir it with the pointer or press to scatter it. [Live transcript](/docs/components/live-transcript) pairs speaker labels with word highlights and a seekable waveform.",
      },
      {
        kind: "added",
        category: "components",
        title: "Editing and version history",
        description:
          "Revise a selection with [Inline assistant](/docs/components/inline-assistant), accept or reject individual changes in [Generative diff](/docs/components/generative-diff), and compare or restore drafts with [Checkpoint](/docs/components/checkpoint).",
      },
      {
        kind: "added",
        category: "components",
        title: "Conversation and model comparisons",
        description:
          "Fork a conversation at any message with [Conversation branch](/docs/components/conversation-branch). [Model arena](/docs/components/model-arena) sends one prompt to several models so you can compare replies side by side.",
      },
      {
        kind: "added",
        category: "components",
        title: "Memory and token budgets",
        description:
          "Edit or temporarily exclude saved preferences with [AI memory](/docs/components/ai-memory). [Context meter](/docs/components/context-meter) helps you reserve space for the reply and remove sources that put a prompt over budget.",
      },
      {
        kind: "fixed",
        category: "fixes",
        title: "Reasoning effort survives model switches",
        description:
          "When a model lacks your preferred level, the picker uses that model’s default and restores your preference when you switch back. Models without adjustable effort hide the control.",
      },
      {
        kind: "improved",
        category: "components",
        title: "Shader motion and performance",
        description:
          "[Echo](/shaders/echo) introduces waves one at a time from the bottom. [Silk](/shaders/silk) reuses its folds and [ASCII Peaks](/shaders/ascii-peaks) repeats a single terrain tile to reduce rendering work on wide screens.",
      },
      {
        kind: "improved",
        category: "docs",
        title: "Updated badges and featured shaders",
        description:
          "The sidebar and page titles mark recently revised components with an Updated badge. The [homepage shader preview](/#shaders) now features Mesh gradient, Silk, Echo and ASCII Peaks, with all 16 available in the [gallery](/shaders).",
      },
      {
        kind: "added",
        category: "docs",
        title: "Framework installation guides",
        description:
          "The [installation guide](/docs/installation) now includes separate instructions for Next.js, Vite, TanStack Start, Laravel, React Router and Astro, plus [manual setup](/docs/installation/manual).",
      },
      {
        kind: "improved",
        category: "registry",
        title: "Laravel project detection",
        description:
          "In [Laravel projects](/docs/installation/laravel), `expressive init` defaults to `resources/js` when that directory exists and no path alias is configured. The CSS scan skips `vendor` and `storage`.",
      },
    ],
  },
  {
    id: "blocks-and-shaders",
    date: "2026-12-12",
    displayDate: "December 12, 2026",
    title: "Blocks, SVG shaders & landing refresh",
    shape: "gem",
    summary:
      "Launched Expressive's ready-to-use Blocks gallery with six full screens, introduced 16 interactive pure-SVG shaders in preview, refined ModelSelector and frontier AI presets, and refreshed the homepage.",
    highlights: [
      { label: "Blocks gallery", href: "/blocks" },
      { label: "Music player", href: "/blocks/music-player" },
      { label: "Analytics dashboard", href: "/blocks/analytics-dashboard" },
      { label: "AI chatbox", href: "/blocks/ai-chatbox" },
      { label: "Shaders gallery", href: "/shaders" },
      { label: "Model selector", href: "/docs/components/model-selector" },
    ],
    changes: [
      {
        kind: "added",
        category: "components",
        title: "Six ready-to-use Blocks",
        description:
          "Launched [Blocks](/blocks) with six drop-in screens built strictly from Expressive components and Material 3 tokens: [Sign in](/blocks/sign-in) (`sign-in`), [Sign up](/blocks/sign-up) (`sign-up`), [AI chatbox](/blocks/ai-chatbox) (`ai-chatbox`), [AI copilot panel](/blocks/ai-copilot) (`ai-copilot`), [Analytics dashboard](/blocks/analytics-dashboard) (`analytics-dashboard`), and [Music player](/blocks/music-player) (`music-player`) featuring shape-morphing vinyl artwork, a live 5-band Web Audio equalizer, sleep timer, filterable queue, and synced lyrics.",
      },
      {
        kind: "added",
        category: "components",
        title: "16 interactive SVG shaders (preview)",
        description:
          "Added a pure-SVG [Shaders](/shaders) preview collection backed by shared `shader` and `scenery` helpers that pause offscreen and respect `prefers-reduced-motion`: scenes and backgrounds ([ASCII Peaks](/shaders/ascii-peaks), [Echo](/shaders/echo), [Silk](/shaders/silk), [Sunset](/shaders/sunset), [Aurora](/shaders/aurora), [Meadow](/shaders/meadow), [Mesh gradient](/shaders/mesh-gradient), [Topo waves](/shaders/topo-waves), [Dot field](/shaders/dot-field), [Warp grid](/shaders/warp-grid)), [Neon script](/shaders/neon-script) lettering, and surface effects ([Grain](/shaders/grain), [Liquid](/shaders/liquid), [Goo](/shaders/goo), [Halftone](/shaders/halftone), [Chromatic](/shaders/chromatic)).",
      },
      {
        kind: "added",
        category: "registry",
        title: "Block registry type & CLI-only preview items",
        description:
          "Added `type: \"block\"` support to `@grenishrai/expressive` and `registry:block` output to the shadcn registry so every block installs with all component dependencies in one command, added `cliOnly` filtering for preview shaders, and updated generated agent skill docs to index the Shaders group.",
      },
      {
        kind: "added",
        category: "docs",
        title: "Interactive /blocks & /shaders galleries",
        description:
          "Shipped [Blocks](/blocks) with category filters, desktop/tablet/mobile viewport sizing, inline light/dark switching, `Preview / Code` tabs, dual CLI install bars, and full-viewport `/blocks/[slug]` previews, plus [Shaders](/shaders) with a live full-screen parameter lab and component docs at `/shaders/[slug]`.",
      },
      {
        kind: "improved",
        category: "components",
        title: "ModelSelector layout & frontier AI presets",
        description:
          "Widened the [ModelSelector](/docs/components/model-selector) menu (`w-[22.5rem]`), aligned capability badges inline with the model title alongside a dedicated checkmark column, and updated [AI kit](/docs/ai) showcases and blocks to feature named frontier models (`Gemini 4 Carbon / Neon / Argon`, `Claude Opus / Sonnet 5.5`, and `GPT-6.3 Astra`).",
      },
      {
        kind: "improved",
        category: "docs",
        title: "Homepage & site navigation refresh",
        description:
          "Refreshed the landing page with sculptural artwork, an interactive component `Samples` showcase, a live `ShaderPoster` preview band, and direct top-level navigation links to [Blocks](/blocks) and [Shaders](/shaders).",
      },
      {
        kind: "fixed",
        category: "fixes",
        title: "Chart final X-axis label collision",
        description:
          "Updated [Chart](/docs/components/chart) tick thinning so the latest X-axis tick label always renders while automatically dropping the preceding regular tick when the two labels would overlap.",
      },
    ],
  },
  {
    id: "component-craft-overhaul",
    date: "2026-12-10",
    displayDate: "December 10, 2026",
    title: "Component craft & creative variants",
    tag: "61 components",
    shape: "flower",
    summary:
      "Introduced Expressive's zero-dependency Chart component alongside a broad polish pass across core interactive components — modern text fields, nine creative tab designs, styled collapsibles, tonal cards, unified icon buttons, split-track sliders, and keyline carousels.",
    highlights: [
      { label: "Chart", href: "/docs/components/chart" },
      { label: "Text field", href: "/docs/components/text-field" },
      { label: "Collapsible", href: "/docs/components/collapsible" },
      { label: "Card", href: "/docs/components/card" },
      { label: "Tabs", href: "/docs/components/tabs" },
      { label: "Button", href: "/docs/components/button" },
      { label: "Slider", href: "/docs/components/slider" },
      { label: "Carousel", href: "/docs/components/carousel" },
    ],
    changes: [
      {
        kind: "added",
        category: "components",
        title: "Expressive Chart component",
        description:
          "Added [Chart](/docs/components/chart) — a zero-dependency responsive SVG suite (`AreaChart`, `LineChart`, `BarChart`, `DonutChart`, `Sparkline` and interactive `ChartLegend`) themed from HCT color roles with Material 3 shape markers, pill-capped bars, gapped donut segments, keyboard scrubbing, live screen-reader announcements and `sr-only` data tables.",
      },
      {
        kind: "improved",
        category: "components",
        title: "AI component kit polish",
        description:
          "Refined all ten [AI components](/docs/ai): elevated focus-framed [PromptInput](/docs/components/prompt-input) with pill suggestions, fixed prose link bleed on [InlineCitation](/docs/components/sources) inside [Message](/docs/components/message), opaque tonal surfaces for [ToolCall](/docs/components/tool-call), [Plan](/docs/components/plan), [Reasoning](/docs/components/reasoning) and [ArtifactCard](/docs/components/artifact), segmented `Preview / Code` tabs on [Artifact](/docs/components/artifact), capability badges and pill triggers on [ModelSelector](/docs/components/model-selector), and a reactive aura halo on [VoiceInput](/docs/components/voice-input).",
      },
      {
        kind: "improved",
        category: "components",
        title: "Modern TextField",
        description:
          "Expanded [TextField](/docs/components/text-field) to five styles (`filled`, `outlined`, `soft`, `pill`, `underlined`) with `labelPlacement` (`inside` / `outside`), three sizes (`sm`, `md`, `lg`), a true transparent `<fieldset>` border notch on `outlined`, inline `prefix` and `suffix`, `clearable` action, automatic `passwordToggle`, live `tabular-nums` character counter (`showCount`), and scroll-safe multiline padding.",
      },
      {
        kind: "improved",
        category: "components",
        title: "Styled Collapsible variants",
        description:
          "Upgraded [Collapsible](/docs/components/collapsible) with five ready-to-use Material 3 Expressive styles (`filled`, `outlined`, `tonal`, `pill`, `ghost`) alongside the unstyled `plain` default, plus `icon`, `supportingText`, `meta`, animated `chevron` / `plus` indicators, and fluid press feedback.",
      },
      {
        kind: "improved",
        category: "components",
        title: "Expressive Card system",
        description:
          "Added `tonal`, `primary` and `tertiary` surface variants to [Card](/docs/components/card), concentric inset `CardMedia` with aspect ratios and overlays, `orientation=\"horizontal\"` with `CardBody`, `CardHeader` `leading`/`action` slots, `CardEyebrow`, `selected`/`disabled` states, fixed spring press corner morphing, and pointer ripples.",
      },
      {
        kind: "improved",
        category: "components",
        title: "Nine creative Tabs designs",
        description:
          "Added seven new visual variants to [Tabs](/docs/components/tabs) — `pill`, `segmented`, `floating`, `morph`, sculpted concave `folder` tabs, `wavy` sine-wave indicators, and rolling 35-shape `shape` markers — plus full `orientation=\"vertical\"` support.",
      },
      {
        kind: "improved",
        category: "components",
        title: "Unified Button & icon sizes",
        description:
          "Folded icon buttons into [Button](/docs/components/button) via `size=\"icon\"` (`icon-xs` to `icon-xl`, `standard` variant, narrow/default/wide widths). `IconButton` and `ToggleIconButton` stay exported as backward-compatible aliases.",
      },
      {
        kind: "improved",
        category: "components",
        title: "Split-track Slider, keyline Carousel & continuous NavigationRail",
        description:
          "Upgraded [Slider](/docs/components/slider) with five sizes (`xs`–`xl`), real 6px handle gaps, `centered` mode, discrete `stops`, `valueIndicator`, and inset icons; rebuilt [Carousel](/docs/components/carousel) on M3 keyline masking with drag-and-fling springs; and smoothed [NavigationRail](/docs/components/navigation-rail) expand/collapse transitions.",
      },
      {
        kind: "improved",
        category: "docs",
        title: "Specimen previews & dual CLI tabs",
        description:
          "Updated component pages with an interactive dot-grid specimen canvas (with inline light/dark toggle) and side-by-side Expressive CLI / shadcn CLI install methods.",
      },
    ],
  },
  {
    id: "ai-components-kit",
    date: "2026-12-08",
    displayDate: "December 8, 2026",
    title: "AI components kit & docs redesign",
    tag: "60 components",
    shape: "sunny",
    summary:
      "Introduced a complete Material 3 Expressive kit for chat and agentic interfaces alongside a redesigned landing page, refreshed documentation frame, and Next.js 16.5.1 upgrade.",
    highlights: [
      { label: "AI kit overview", href: "/docs/ai" },
      { label: "Conversation", href: "/docs/components/conversation" },
      { label: "Prompt input", href: "/docs/components/prompt-input" },
      { label: "Reasoning", href: "/docs/components/reasoning" },
      { label: "Tool call", href: "/docs/components/tool-call" },
      { label: "Artifact", href: "/docs/components/artifact" },
    ],
    changes: [
      {
        kind: "added",
        category: "components",
        title: "Ten AI components & five primitives",
        description:
          "Added [Conversation](/docs/components/conversation), [Message](/docs/components/message), [PromptInput](/docs/components/prompt-input), [ModelSelector](/docs/components/model-selector), [VoiceInput](/docs/components/voice-input), [Reasoning](/docs/components/reasoning), [ToolCall](/docs/components/tool-call), [Sources](/docs/components/sources), [Plan](/docs/components/plan), and [Artifact](/docs/components/artifact), plus [Collapsible](/docs/components/collapsible), [Popover](/docs/components/popover), [PreviewCard](/docs/components/preview-card), [ScrollArea](/docs/components/scroll-area), and [Skeleton](/docs/components/skeleton).",
      },
      {
        kind: "added",
        category: "docs",
        title: "Live AI assistant showcase",
        description:
          "Launched the [AI components](/docs/ai) overview page featuring an interactive end-to-end agent workspace with streaming traces, tool approvals, citations, and a responsive artifact sheet.",
      },
      {
        kind: "improved",
        category: "docs",
        title: "Redesigned landing page & docs frame",
        description:
          "Rebuilt the homepage with an interactive hero collage and seed color switcher, refined docs typography and hairline structure, and added morphing Material shape markers to sidebar sections.",
      },
      {
        kind: "fixed",
        category: "fixes",
        title: "Next.js 16.5.1 security update",
        description: "Upgraded the documentation app to Next.js `16.5.1` and aligned Sharp dependency pinning.",
      },
    ],
  },
  {
    id: "shadcn-registry",
    date: "2026-12-07",
    displayDate: "December 7, 2026",
    title: "shadcn CLI registry & date picker fixes",
    tag: "Registry",
    shape: "cookie-9",
    summary:
      "Published every Expressive component and token bundle as a native shadcn registry, allowing existing shadcn projects to adopt Expressive components with one command.",
    highlights: [
      { label: "Installation", href: "/docs/installation" },
      { label: "Date picker", href: "/docs/components/date-picker" },
      { label: "Motion", href: "/docs/motion" },
    ],
    changes: [
      {
        kind: "added",
        category: "registry",
        title: "shadcn registry distribution",
        description:
          "Published all components in shadcn registry format at `/r/shadcn/<name>.json` (`npx shadcn add @expressive/button`). Files install cleanly into `components/expressive` and `lib/expressive` while mapping shadcn CSS variables to Material color roles.",
      },
      {
        kind: "improved",
        category: "registry",
        title: "Context-based motion adapter switching",
        description:
          "Switched shadcn motion adapters to configure engines through `MotionAdapterContext` so subsequent `shadcn add` commands never overwrite custom motion settings.",
      },
      {
        kind: "fixed",
        category: "fixes",
        title: "DatePicker defaultMonth handling",
        description:
          "Fixed [DatePicker](/docs/components/date-picker) and `DateRangePicker` so `calendarProps.defaultMonth` is respected when no date is selected instead of resetting to the current month.",
      },
    ],
  },
  {
    id: "expressive-expansion",
    date: "2026-10-20",
    displayDate: "October 20, 2026",
    title: "26 new components & agent skills",
    tag: "45 components",
    shape: "clover-4",
    summary:
      "More than doubled the component library from 19 to 45 components and shipped official agent skills and migration guides for MUI and shadcn/ui.",
    highlights: [
      { label: "Agent skills", href: "/docs/agent-skills" },
      { label: "Why Expressive", href: "/docs/why" },
      { label: "Button group", href: "/docs/components/button-group" },
      { label: "Sidebar", href: "/docs/components/sidebar" },
      { label: "Table", href: "/docs/components/table" },
    ],
    changes: [
      {
        kind: "added",
        category: "components",
        title: "26 new M3 Expressive components",
        description:
          "Shipped [ButtonGroup](/docs/components/button-group), [SplitButton](/docs/components/split-button), [FabMenu](/docs/components/fab-menu), [Menu](/docs/components/menu), [Select](/docs/components/select), [Calendar](/docs/components/calendar), [DatePicker](/docs/components/date-picker), [Tabs](/docs/components/tabs), [Toolbar](/docs/components/toolbar), [NavigationDrawer](/docs/components/navigation-drawer), [Breadcrumb](/docs/components/breadcrumb), [Pagination](/docs/components/pagination), [Sidebar](/docs/components/sidebar), [List](/docs/components/list), [Divider](/docs/components/divider), [BottomSheet](/docs/components/bottom-sheet), [SideSheet](/docs/components/side-sheet), [Table](/docs/components/table), [Accordion](/docs/components/accordion), [Avatar](/docs/components/avatar), [Carousel](/docs/components/carousel), [CodeBlock](/docs/components/code-block), [Badge](/docs/components/badge), [Toast](/docs/components/toast), [Alert](/docs/components/alert), and [AlertDialog](/docs/components/alert-dialog).",
      },
      {
        kind: "added",
        category: "registry",
        title: "Agent skills package",
        description:
          "Published installable `expressive` and `expressive-contributor` skills via `npx skills add Grenish/expressive` with auto-generated component reference tables.",
      },
      {
        kind: "added",
        category: "docs",
        title: "Why Expressive & Agent skills guides",
        description:
          "Added [Why Expressive](/docs/why) with side-by-side comparisons and migration tables from MUI and shadcn/ui, plus the [Agent skills](/docs/agent-skills) setup guide.",
      },
    ],
  },
  {
    id: "docs-search-llms",
    date: "2026-10-18",
    displayDate: "October 18, 2026",
    title: "Docs search, llms.txt & social cards",
    shape: "soft-burst",
    summary:
      "Made every documentation page searchable offline, machine-readable for AI assistants, and shareable with per-route Open Graph artwork.",
    highlights: [
      { label: "Introduction", href: "/docs" },
      { label: "CLI reference", href: "/docs/cli" },
    ],
    changes: [
      {
        kind: "added",
        category: "docs",
        title: "Pagefind search, Markdown copies & llms.txt",
        description:
          "Added client-side search (`⌘K`), per-page `.md` exports with one-click copy, `llms.txt` and `llms-full.txt` bundles, dynamic per-page Open Graph cards, and a spring-animated `On this page` table of contents.",
      },
      {
        kind: "improved",
        category: "docs",
        title: "Phosphor icons & package-manager tabs",
        description:
          "Adopted Phosphor icons across the docs site, added `npm` / `pnpm` / `yarn` / `bun` tabs to every CLI command, and added contributing guidelines and GitHub templates.",
      },
    ],
  },
  {
    id: "initial-release",
    date: "2026-10-16",
    displayDate: "October 16, 2026",
    title: "Initial release",
    tag: "v0.0.1",
    shape: "arch",
    summary:
      "First public release of Expressive and the `@grenishrai/expressive` CLI: seed-based Material 3 color generation, spring physics, 35 morphing shapes, and 19 foundational React 19 + Tailwind CSS v4 components.",
    highlights: [
      { label: "Color", href: "/docs/color" },
      { label: "Shape", href: "/docs/shape" },
      { label: "Motion", href: "/docs/motion" },
      { label: "Theming", href: "/docs/theming" },
    ],
    changes: [
      {
        kind: "added",
        category: "registry",
        title: "@grenishrai/expressive CLI v0.0.1",
        description:
          "Released the source-first CLI with `init`, `add`, `theme`, `diff`, and `list` commands to copy Material 3 Expressive components directly into React 19 + Tailwind CSS v4 projects.",
      },
      {
        kind: "added",
        category: "components",
        title: "Core tokens, 35 shapes & 19 components",
        description:
          "Shipped HCT dynamic [Color](/docs/color) (9 schemes, light/dark, contrast), 15 [Typography](/docs/typography) roles with emphasized weights, 35 morphing [Shapes](/docs/shape), [Motion](/docs/motion) spring schemes (CSS, Motion and GSAP adapters), [Loading](/docs/components/loading) indicators, and 19 accessible Base UI components.",
      },
      {
        kind: "added",
        category: "docs",
        title: "Documentation & live theme customizer",
        description:
          "Launched the interactive docs site where changing seed color, scheme variant, contrast, or motion updates every page and demo live.",
      },
    ],
  },
];
