"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import type { BlockSlug } from "@/lib/blocks";
import { usePlayground } from "@/lib/playground";
import { cn } from "@/registry/lib/utils";

/*
 * The live blocks, each in a chunk of its own, so a page only loads the ones it
 * shows. `BlockPreview` fills its box, and `Miniature` draws a block at desktop
 * size and scales it down.
 */

const SettingsBlock = dynamic(() => import("@/registry/components/blocks/settings").then((m) => m.SettingsBlock));
const OnboardingBlock = dynamic(() => import("@/registry/components/blocks/onboarding").then((m) => m.OnboardingBlock));
const TeamChatBlock = dynamic(() => import("@/registry/components/blocks/team-chat").then((m) => m.TeamChatBlock));
const VoiceAssistantBlock = dynamic(() => import("@/registry/components/blocks/voice-assistant").then((m) => m.VoiceAssistantBlock));

type Preview = React.ComponentType<{ className?: string; framed?: boolean }>;

const previews: Record<BlockSlug, Preview> = {
  "sign-in": dynamic(() => import("@/registry/components/blocks/sign-in").then((m) => m.SignInBlock)),
  "sign-up": dynamic(() => import("@/registry/components/blocks/sign-up").then((m) => m.SignUpBlock)),
  "ai-chatbox": dynamic(() => import("@/registry/components/blocks/ai-chatbox").then((m) => m.AiChatboxBlock)),
  "ai-copilot": dynamic(() => import("@/registry/components/blocks/ai-copilot").then((m) => m.AiCopilotBlock)),
  "voice-assistant": ({ className }) => <VoiceAssistantBlock demoVoiceUrl="/sona" className={className} />,
  "analytics-dashboard": dynamic(() => import("@/registry/components/blocks/analytics-dashboard").then((m) => m.AnalyticsDashboardBlock)),
  "music-player": dynamic(() => import("@/registry/components/blocks/music-player").then((m) => m.MusicPlayerBlock)),
  "file-manager": dynamic(() => import("@/registry/components/blocks/file-manager").then((m) => m.FileManagerBlock)),
  "calendar-scheduler": dynamic(() => import("@/registry/components/blocks/calendar-scheduler").then((m) => m.CalendarSchedulerBlock)),
  "photo-gallery": dynamic(() => import("@/registry/components/blocks/photo-gallery").then((m) => m.PhotoGalleryBlock)),
  messenger: dynamic(() => import("@/registry/components/blocks/messenger").then((m) => m.MessengerBlock)),
  // In a miniature ⌘K belongs to the site's own search.
  "team-chat": ({ className, framed }) => <TeamChatBlock shortcut={framed ? undefined : null} className={className} />,
  // These two change colors themselves and start from the site's.
  settings: function Settings({ className }) {
    return <SettingsBlock appSeed={usePlayground().theme.colors.seed} className={className} />;
  },
  onboarding: function Onboarding({ className }) {
    return <OnboardingBlock appSeed={usePlayground().theme.colors.seed} className={className} />;
  },
};

/** Blocks that come as a card of their own drop its edges when they fill the box. */
const bare = "rounded-none border-0 shadow-none";
/** How each one fills a box. App shells take its height; the others can be longer, and the box scrolls. */
const fill: Record<BlockSlug, string> = {
  "sign-in": "min-h-full",
  "sign-up": "min-h-full",
  settings: "min-h-full",
  onboarding: "min-h-full",
  "voice-assistant": `min-h-full w-full ${bare}`,
  "music-player": `min-h-full w-full ${bare}`,
  "ai-chatbox": `h-full w-full ${bare}`,
  "ai-copilot": "h-full max-h-[52rem] w-full max-w-md",
  "analytics-dashboard": "h-full",
  "file-manager": "h-full",
  "calendar-scheduler": "h-full",
  "photo-gallery": "h-full",
  messenger: "h-full",
  "team-chat": "h-full",
};

/** The dotted canvas a panel sits on. */
const dots = "bg-surface-container-lowest bg-[radial-gradient(circle,var(--ex-color-outline-variant)_1px,transparent_1.25px)] bg-size-[20px_20px] bg-center";

/** The block, filling its box. `framed` when it has a document to itself. */
export function BlockPreview({ slug, framed }: { slug: BlockSlug; framed?: boolean }) {
  const Block = previews[slug];
  // Each block is a lazy chunk. Catch it here so loading one never bubbles up
  // to the route's loading.tsx and replaces the whole page (which hides every
  // tile, resets IntersectionObserver and loops through the remaining chunks).
  // Pass `framed` only to the ones that care, so it doesn't end up on an element.
  const content = (
    <React.Suspense fallback={null}>
      {slug === "team-chat" ? <Block framed={framed} className={fill[slug]} /> : <Block className={fill[slug]} />}
    </React.Suspense>
  );
  if (slug !== "ai-copilot") return content;
  return <div className={cn("flex h-full items-center justify-center p-4 sm:p-6", dots)}>{content}</div>;
}

/** Whether the element is near the window. A block that's far away is taken down, so it doesn't keep running. */
export function useNear<Element extends HTMLElement>(margin: string, initial = false) {
  const ref = React.useRef<Element>(null);
  const [near, setNear] = React.useState(initial);
  React.useEffect(() => {
    if (!ref.current) return;
    const observer = new IntersectionObserver(([entry]) => entry && setNear(entry.isIntersecting), { rootMargin: margin });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [margin]);
  return { ref, near };
}

/** How wide a block is drawn before it's scaled down, in px. Less makes everything in it larger. */
const drawn: Partial<Record<BlockSlug, number>> = { "sign-in": 1120, "sign-up": 1120, onboarding: 1120, settings: 1120, "ai-copilot": 720, "ai-chatbox": 920, "voice-assistant": 1040 };

/**
 * A block at desktop size, scaled down to the width of the `@container` around
 * it, times `zoom`. For looking at only: it can't be reached or pressed.
 */
export function Miniature({ slug, zoom = 1, ratio = 0.7, className }: { slug: BlockSlug; zoom?: number; ratio?: number; className?: string }) {
  const ref = React.useRef<HTMLDivElement>(null);
  const [scale, setScale] = React.useState<number>();
  const width = drawn[slug] ?? 1280;

  React.useLayoutEffect(() => {
    const element = ref.current?.parentElement;
    // Typed CSS division sizes the first paint. Older browsers measure.
    if (!element || CSS.supports("transform", "scale(calc(100cqw / 1px))")) return;
    const update = () => setScale((element.clientWidth * zoom) / width);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, [width, zoom]);

  return (
    <div
      ref={ref}
      inert
      aria-hidden="true"
      className={cn("absolute top-0 left-0 origin-top-left overflow-hidden bg-surface text-on-surface", className)}
      style={{ width, height: width * ratio, transform: `scale(${scale ?? `calc(${zoom} * 100cqw / ${width}px)`})` }}
    >
      <BlockPreview slug={slug} />
    </div>
  );
}
