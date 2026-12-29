"use client";

import * as React from "react";
import Link from "next/link";
import { AiChatboxBlock } from "@/registry/components/blocks/ai-chatbox";
import { AiCopilotBlock } from "@/registry/components/blocks/ai-copilot";
import { AnalyticsDashboardBlock } from "@/registry/components/blocks/analytics-dashboard";
import { CalendarSchedulerBlock } from "@/registry/components/blocks/calendar-scheduler";
import { FileManagerBlock } from "@/registry/components/blocks/file-manager";
import { MessengerBlock } from "@/registry/components/blocks/messenger";
import { MusicPlayerBlock } from "@/registry/components/blocks/music-player";
import { OnboardingBlock } from "@/registry/components/blocks/onboarding";
import { PhotoGalleryBlock } from "@/registry/components/blocks/photo-gallery";
import { SettingsBlock } from "@/registry/components/blocks/settings";
import { SignInBlock } from "@/registry/components/blocks/sign-in";
import { SignUpBlock } from "@/registry/components/blocks/sign-up";
import { TeamChatBlock } from "@/registry/components/blocks/team-chat";
import { VoiceAssistantBlock } from "@/registry/components/blocks/voice-assistant";
import { Button } from "@/registry/components/button";
import { ConnectedButton, ConnectedButtonGroup } from "@/registry/components/button-group";
import { colorRoles, toKebab } from "@/registry/tokens/colors";
import { cn } from "@/registry/lib/utils";
import { BlockCode, type BlockEntry } from "@/components/block-code";
import { CopyButton } from "@/components/copy-button";
import { track } from "@/lib/analytics";
import { Icon } from "@/components/icons";
import { StatusBadge } from "@/components/docs/status-badge";
import { GalleryFilter } from "@/components/gallery-filter";
import { spec } from "@/components/landing/tokens";
import { type BlockMeta, type BlockSlug } from "@/lib/blocks";
import { usePlayground } from "@/lib/playground";
import { titles } from "@/lib/site";

/** Status tags for blocks. They follow the same rule as components and clear together with them: see `lib/site.ts`. */
const blockStatuses: Partial<Record<BlockSlug, "new" | "updated" | "fixed">> = { messenger: "new", "team-chat": "new" };

function BlockStatus({ slug, size }: { slug: BlockSlug; size?: "sm" | "md" }) {
  const status = blockStatuses[slug];
  return status ? <StatusBadge status={status} size={size} data-md-skip="" /> : null;
}

type Viewport = "desktop" | "tablet" | "mobile";
type ViewMode = "preview" | "code";
type CliTool = "expressive" | "shadcn";

const VIEWPORT_WIDTH: Record<Viewport, string> = {
  desktop: "max-w-full",
  tablet: "max-w-[768px]",
  mobile: "max-w-[390px]",
};

function SettingsPreview({ className }: { className?: string }) {
  const { theme } = usePlayground();
  return <SettingsBlock appSeed={theme.colors.seed} className={className} />;
}

function OnboardingPreview({ className }: { className?: string }) {
  const { theme } = usePlayground();
  return <OnboardingBlock appSeed={theme.colors.seed} className={className} />;
}

function renderBlock(slug: BlockSlug, className?: string) {
  switch (slug) {
    case "settings":
      return <SettingsPreview className={className} />;
    case "sign-in":
      return <SignInBlock className={className} />;
    case "sign-up":
      return <SignUpBlock className={className} />;
    case "ai-chatbox":
      return <AiChatboxBlock className={className} />;
    case "voice-assistant":
      return <VoiceAssistantBlock demoVoiceUrl="/sona" className={className} />;
    case "ai-copilot":
      return <AiCopilotBlock className={className} />;
    case "analytics-dashboard":
      return <AnalyticsDashboardBlock className={className} />;
    case "file-manager":
      return <FileManagerBlock className={className} />;
    case "calendar-scheduler":
      return <CalendarSchedulerBlock className={className} />;
    case "music-player":
      return <MusicPlayerBlock className={className} />;
    case "onboarding":
      return <OnboardingPreview className={className} />;
    case "photo-gallery":
      return <PhotoGalleryBlock className={className} />;
    case "messenger":
      return <MessengerBlock className={className} />;
    case "team-chat":
      // The site has its own search on ⌘K.
      return <TeamChatBlock shortcut={null} className={className} />;
  }
}

/** Inline light CSS role override when a preview is pinned to light on a dark page. */
function useSchemeOverride(pinned: boolean | null) {
  const { state, theme } = usePlayground();
  const dark = pinned ?? state.dark;
  const forced = pinned !== null && pinned !== state.dark;
  const style = React.useMemo<React.CSSProperties | undefined>(() => {
    if (!forced || dark) return undefined;
    const vars: Record<string, string> = { colorScheme: "light" };
    for (const role of colorRoles) vars[`--ex-color-${toKebab(role)}`] = theme.colors.light[role];
    return vars as React.CSSProperties;
  }, [forced, dark, theme]);

  return { dark, forced, style, pageDark: state.dark };
}

function InstallBar({ slug }: { slug: BlockSlug }) {
  const [tool, setTool] = React.useState<CliTool>("expressive");
  const command =
    tool === "expressive"
      ? `npx @grenishrai/expressive add ${slug}`
      : `npx shadcn@latest add @expressive/${slug}`;

  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2">
      <ConnectedButtonGroup
        aria-label="CLI tool"
        size="xs"
        value={[tool]}
        onValueChange={(next) => {
          const picked = next[0] as CliTool | undefined;
          if (picked) setTool(picked);
        }}
      >
        <ConnectedButton value="expressive">Expressive</ConnectedButton>
        <ConnectedButton value="shadcn">shadcn</ConnectedButton>
      </ConnectedButtonGroup>
      <div className="flex min-w-0 items-center gap-2 rounded-full bg-on-surface/6 ps-3.5 pe-1 py-0.5 font-mono text-[12px] text-on-surface">
        <code className="max-w-[16rem] truncate sm:max-w-[24rem]">{command}</code>
        <CopyButton value={command} label={`Copy ${tool} install command`} className="size-7" />
      </div>
    </div>
  );
}

/** The dotted canvas panel blocks sit on. */
const canvas = "bg-surface-container-lowest/60 bg-[radial-gradient(circle,var(--ex-color-outline-variant)_1px,transparent_1.25px)] bg-size-[20px_20px] bg-center";

/**
 * How each block sits on its stage: the class it renders with on desktop, the
 * stage's height there (reserved while the preview loads, so the page doesn't
 * jump), and the width its miniature is drawn at before it's scaled down.
 */
const STAGE: Record<BlockSlug, { className?: string; height: number; width: number }> = {
  "sign-in": { height: 790, width: 1280 },
  "sign-up": { height: 800, width: 1280 },
  "ai-chatbox": { className: "h-[42rem]", height: 736, width: 1280 },
  "voice-assistant": { className: "min-h-[44rem]", height: 768, width: 1280 },
  "ai-copilot": { height: 704, width: 1280 },
  "analytics-dashboard": { className: "h-[46rem]", height: 736, width: 1280 },
  "file-manager": { className: "h-[46rem]", height: 736, width: 1280 },
  "calendar-scheduler": { className: "h-[46rem]", height: 736, width: 1280 },
  "photo-gallery": { className: "h-[46rem]", height: 736, width: 1280 },
  messenger: { className: "h-[46rem]", height: 736, width: 1280 },
  "team-chat": { className: "h-[46rem]", height: 736, width: 1280 },
  settings: { height: 790, width: 1280 },
  onboarding: { className: "min-h-[48rem]", height: 768, width: 1280 },
  "music-player": { height: 891, width: 1440 },
};

const mounts: Record<BlockMeta["category"], string> = {
  authentication: "bg-[#e9e1ff] dark:bg-[#30264c]",
  ai: "bg-[#ccf5e6] dark:bg-[#133e35]",
  dashboard: "bg-[#fff0bc] dark:bg-[#493717]",
  media: "bg-[#ffdfeb] dark:bg-[#4f2032]",
  application: "bg-[#dceaff] dark:bg-[#1c324e]",
  productivity: "bg-[#ffdfcd] dark:bg-[#4d2a1b]",
};

const pad = (n: number) => String(n).padStart(2, "0");

/** True once the element comes near the viewport, and from then on. */
function useNearViewport(ref: React.RefObject<HTMLElement | null>, force: boolean) {
  const [near, setNear] = React.useState(false);
  React.useEffect(() => {
    const el = ref.current;
    if (near || force || !el) return;
    const observer = new IntersectionObserver(([entry]) => entry?.isIntersecting && setNear(true), { rootMargin: "800px 0px" });
    observer.observe(el);
    return () => observer.disconnect();
  }, [force, near, ref]);
  return near || force;
}

/** The real block, drawn at desktop size and scaled down to fit its tile. Inert: the tile is the link. */
function Miniature({ block }: { block: BlockMeta }) {
  const ref = React.useRef<HTMLDivElement>(null);
  const [scale, setScale] = React.useState<number | null>(null);
  const { width } = STAGE[block.slug];

  React.useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    // Typed CSS division can size the first paint. Keep ResizeObserver for older browsers.
    if (CSS.supports("transform", "scale(calc(100cqw / 1px))")) return;
    const update = () => setScale(el.clientWidth / width);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [width]);

  const panel = block.layout === "panel";
  return (
    <div ref={ref} className={cn("absolute inset-0", !panel && "overflow-hidden rounded-2xl bg-surface shadow-lg")}>
      <div
        inert
        aria-hidden="true"
        className={cn("origin-top-left", panel && "flex items-center justify-center")}
        style={{ width, height: (width * 10) / 16, transform: `scale(${scale ?? `calc(100cqw / ${width}px)`})` }}
      >
        {panel ? (
          <div className={cn("w-full", block.slug === "ai-copilot" ? "h-full max-w-md" : "max-w-5xl", block.slug === "ai-chatbox" && "h-full")}>
            {renderBlock(block.slug, block.slug === "music-player" ? undefined : "h-full")}
          </div>
        ) : (
          renderBlock(block.slug, "h-full")
        )}
      </div>
    </div>
  );
}

function BlockIndex({ blocks, onJump }: { blocks: BlockEntry[]; onJump: (event: React.MouseEvent, slug: BlockSlug) => void }) {
  return (
    <section aria-labelledby="blocks-index">
      <h2 id="blocks-index" className="sr-only">
        All blocks
      </h2>
      <ul className="grid gap-x-5 gap-y-9 lg:grid-cols-2">
        {blocks.map((block) => (
          <li key={block.slug} className="group relative flex min-w-0 flex-col gap-4">
            <div className={cn("relative aspect-[16/10] overflow-hidden rounded-[1.75rem] sm:rounded-[2.25rem]", mounts[block.category])}>
              <div data-md-skip="" data-pagefind-ignore="all" className="@container absolute inset-[7%] motion-safe:transition-transform motion-safe:spring-spatial-default group-hover:scale-[1.035]">
                <Miniature block={block} />
              </div>
            </div>
            <div className="flex items-center justify-between gap-3 px-1">
              <div>
                <a
                  href={`#${block.slug}`}
                  onClick={(event) => onJump(event, block.slug)}
                  className="flex flex-wrap items-center gap-2 font-display text-2xl font-bold tracking-tight outline-none after:absolute after:inset-0 after:rounded-[2rem] focus-visible:after:outline-2 focus-visible:after:outline-offset-4 focus-visible:after:outline-primary sm:text-[1.75rem]"
                >
                  {block.title}
                  <BlockStatus slug={block.slug} />
                </a>
                <p className="mt-1 text-sm text-current/70">{block.categoryLabel} · {block.components.length} components</p>
              </div>
              <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-on-surface/6 transition-colors group-hover:bg-on-surface group-hover:text-surface">
                <Icon name="arrow" className="size-5 rotate-90" />
              </span>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function BlockShowcase({ block, index, total, mountAll }: { block: BlockEntry; index: number; total: number; mountAll: boolean }) {
  const [view, setView] = React.useState<ViewMode>("preview");
  const [path, setPath] = React.useState(block.displayPath);
  const [viewport, setViewport] = React.useState<Viewport>("desktop");
  const [pinnedDark, setPinnedDark] = React.useState<boolean | null>(null);
  const { dark, forced, style, pageDark } = useSchemeOverride(pinnedDark);
  const stageRef = React.useRef<HTMLDivElement>(null);
  const near = useNearViewport(stageRef, mountAll);
  const stage = STAGE[block.slug];
  const desktop = viewport === "desktop";

  return (
    <article id={block.slug} aria-labelledby={`${block.slug}-title`} className="flex scroll-mt-24 flex-col gap-5">
      <header className="grid gap-5 border-t border-on-surface/10 pt-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
        <div className="flex max-w-2xl flex-col gap-2">
          <div data-md-skip="" data-pagefind-ignore="all" className="flex flex-wrap items-center gap-3">
            <span className={cn(spec, "text-on-surface-variant")}>
              {pad(index + 1)} / {pad(total)}
            </span>
            <span className={cn(spec, "text-primary")}>{block.categoryLabel}</span>
            <BlockStatus slug={block.slug} size="md" />
            <a href="#gallery" className="focus-ring inline-flex items-center gap-1 rounded-full bg-on-surface/5 px-3 py-1 text-sm">
              Gallery <Icon name="arrow" className="size-3.5 -rotate-90" />
            </a>
          </div>
          <h2 id={`${block.slug}-title`} tabIndex={-1} className="font-display text-3xl font-extrabold tracking-tight outline-none sm:text-5xl">
            {block.title}
          </h2>
          <p className="text-base text-pretty text-current/75">{block.description}</p>
        </div>
        <InstallBar slug={block.slug} />
      </header>

      <div className="overflow-hidden rounded-[1.75rem] border border-on-surface/10">
        <div data-md-skip="" className="flex flex-wrap items-center justify-between gap-2 bg-on-surface/4 p-3 sm:px-4">
          <ConnectedButtonGroup
            aria-label={`View mode for ${block.title}`}
            size="xs"
            value={[view]}
            onValueChange={(next) => {
              const picked = next[0] as ViewMode | undefined;
              if (picked === "code" && view !== "code") track("block_code_viewed", { block_slug: block.slug, surface: "gallery" });
              if (picked) setView(picked);
            }}
          >
            <ConnectedButton value="preview" icon={<Icon name="eye" className="size-3.5" />}>
              Preview
            </ConnectedButton>
            <ConnectedButton value="code" icon={<Icon name="code" className="size-3.5" />}>
              Code
            </ConnectedButton>
          </ConnectedButtonGroup>

          <div className="flex flex-wrap items-center gap-2">
            {view === "preview" && (
              <ConnectedButtonGroup
                aria-label={`Viewport size for ${block.title}`}
                size="xs"
                value={[viewport]}
                onValueChange={(next) => {
                  const picked = next[0] as Viewport | undefined;
                  if (picked) setViewport(picked);
                }}
                className="hidden md:inline-flex"
              >
                <ConnectedButton value="desktop" aria-label="Desktop viewport (100%)">
                  <Icon name="desktop" className="size-3.5" />
                </ConnectedButton>
                <ConnectedButton value="tablet" aria-label="Tablet viewport (768px)">
                  <Icon name="tablet" className="size-3.5" />
                </ConnectedButton>
                <ConnectedButton value="mobile" aria-label="Mobile viewport (390px)">
                  <Icon name="mobile" className="size-3.5" />
                </ConnectedButton>
              </ConnectedButtonGroup>
            )}

            <div role="group" aria-label={`Color scheme for ${block.title}`} className="flex items-center gap-0.5">
              {([false, true] as const).map((value) => (
                <button
                  key={String(value)}
                  type="button"
                  aria-pressed={dark === value}
                  aria-label={value ? `Show ${block.title} in dark mode` : `Show ${block.title} in light mode`}
                  title={value ? "Dark mode" : "Light mode"}
                  onClick={() => setPinnedDark(value === pageDark ? null : value)}
                  className="state-layer focus-ring grid size-8 cursor-pointer place-items-center rounded-pill text-on-surface-variant transition-[border-radius,color] spring-spatial-fast [--ex-control-height:2rem] aria-pressed:bg-on-surface aria-pressed:text-surface"
                >
                  <Icon name={value ? "moon" : "sun"} className="size-4" />
                </button>
              ))}
            </div>

            <Button size="xs" variant="outlined" render={<Link href={view === "code" ? `/blocks/${block.slug}?file=${encodeURIComponent(path)}` : `/blocks/${block.slug}`} />} nativeButton={false} icon={<Icon name="expand" className="size-3.5" />}>
              Full screen
            </Button>
          </div>
        </div>

        {view === "preview" ? (
          <div
            ref={stageRef}
            data-md-skip=""
            style={{ ...style, minHeight: near ? undefined : stage.height }}
            className={cn(
              "relative text-on-surface",
              canvas,
              forced && dark && "dark",
              desktop && block.layout === "page" ? "p-0" : "p-4 sm:p-8",
            )}
          >
            {near && (
              <div
                className={cn(
                  "mx-auto w-full transition-[max-width] spring-spatial-default",
                  VIEWPORT_WIDTH[viewport],
                  block.layout === "panel" && desktop && (block.slug === "ai-copilot" ? "flex justify-center" : "max-w-5xl"),
                )}
              >
                <div
                  className={cn(
                    block.layout === "page" && !desktop && "overflow-hidden rounded-shape-extra-large border border-outline-variant/70 bg-surface shadow-elevation-2",
                    block.slug === "ai-copilot" && "w-full max-w-md",
                  )}
                >
                  {renderBlock(block.slug, block.slug === "music-player" ? undefined : stage.className)}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div style={style} className={cn(forced && dark && "dark")}>
            <BlockCode block={block} path={path} onPathChange={setPath} />
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <span className={cn(spec, "me-1.5 text-on-surface-variant")}>Built with</span>
        {block.components.map((slug) => (
          <React.Fragment key={slug}>
            {" "}
            <Link
              href={`/docs/components/${slug}`}
              className="state-layer focus-ring rounded-full bg-on-surface/5 px-3 py-1.5 text-sm font-medium transition-colors hover:bg-on-surface/10"
            >
              {titles[slug] ?? slug}
            </Link>
          </React.Fragment>
        ))}
      </div>
    </article>
  );
}

export function BlocksGallery({ blocks }: { blocks: BlockEntry[] }) {
  const [category, setCategory] = React.useState("All");
  const categories = [...new Set(blocks.map((block) => block.categoryLabel))];
  const visible = blocks.filter((block) => category === "All" || block.categoryLabel === category);

  // Previews load as they near the viewport; jumping to one loads them all first, so it lands in place.
  const [mountAll, setMountAll] = React.useState(false);
  const [target, setTarget] = React.useState<BlockSlug | null>(null);

  const jump = (event: React.MouseEvent, slug: BlockSlug) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    setMountAll(true);
    setTarget(slug);
  };

  // Deep links (/blocks#music-player) land the same way.
  React.useEffect(() => {
    const followHash = () => {
      const slug = window.location.hash.slice(1) as BlockSlug;
      if (blocks.some((block) => block.slug === slug)) {
        setCategory("All");
        setMountAll(true);
        setTarget(slug);
      }
    };
    followHash();
    window.addEventListener("hashchange", followHash);
    return () => window.removeEventListener("hashchange", followHash);
  }, [blocks]);

  React.useEffect(() => {
    if (!target) return;
    const frame = requestAnimationFrame(() => {
      document.getElementById(target)?.scrollIntoView({ block: "start" });
      document.getElementById(`${target}-title`)?.focus({ preventScroll: true });
      if (window.location.hash !== `#${target}`) window.history.pushState(null, "", `#${target}`);
      setTarget(null);
    });
    return () => cancelAnimationFrame(frame);
  }, [target]);

  return (
    <div className="flex flex-col gap-20">
      <div id="gallery" className="flex scroll-mt-24 flex-col gap-6">
        <div data-md-skip="" data-pagefind-ignore="all" className="flex flex-wrap items-center justify-between gap-3">
          <GalleryFilter label="Block category" categories={categories} value={category} onChange={(next) => {
            setCategory(next);
            if (window.location.hash) window.history.replaceState(null, "", window.location.pathname + window.location.search);
          }} />
          <span role="status" className="text-sm text-current/65">{visible.length} {visible.length === 1 ? "block" : "blocks"}</span>
        </div>
        <BlockIndex blocks={visible} onJump={jump} />
      </div>
      <div className="flex flex-col gap-20">
        {visible.map((block, i) => (
          <BlockShowcase key={block.slug} block={block} index={i} total={visible.length} mountAll={mountAll} />
        ))}
      </div>
    </div>
  );
}

export function BlockFullViewer({
  block,
  previous,
  next,
}: {
  block: BlockEntry;
  previous: { slug: BlockSlug; title: string };
  next: { slug: BlockSlug; title: string };
}) {
  const [view, setView] = React.useState<ViewMode>("preview");
  const [path, setPath] = React.useState(block.displayPath);
  const [pinnedDark, setPinnedDark] = React.useState<boolean | null>(null);
  const { dark, forced, style, pageDark } = useSchemeOverride(pinnedDark);
  React.useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    const requested = query.get("file");
    if (requested && Object.hasOwn(block.files, requested)) {
      setPath(requested);
      setView("code");
    } else if (query.get("view") === "code") {
      setView("code");
    }
  }, [block.files]);

  const cliCommand = `npx @grenishrai/expressive add ${block.slug}`;

  return (
    <div className={cn("site-canvas flex min-h-dvh flex-col bg-surface text-on-surface", view === "code" && "h-dvh")}>
      {/* Slim viewer toolbar */}
      <header className="sticky top-0 z-40 flex flex-wrap items-center justify-between gap-2 border-b border-on-surface/10 bg-surface-container-lowest/95 px-4 py-2.5 dark:bg-surface/95 backdrop-blur-md">
        <div className="flex items-center gap-2.5">
          <Button
            size="xs"
            variant="text"
            render={<Link href="/blocks" />}
            nativeButton={false}
            icon={<Icon name="back" className="size-4" />}
          >
            Blocks
          </Button>
          <span aria-hidden="true" className="text-outline-variant">/</span>
          <h1 className="font-display text-lg font-bold tracking-tight">{block.title}</h1>
          <BlockStatus slug={block.slug} />
          <span className="hidden rounded-full bg-on-surface/6 px-3 py-1 text-xs text-on-surface/75 md:inline-flex">
            {block.categoryLabel}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="hidden items-center gap-1.5 rounded-full bg-on-surface/5 ps-3 pe-1 py-0.5 font-mono text-[12px] text-on-surface xl:flex">
            <code>{cliCommand}</code>
            <CopyButton value={cliCommand} label="Copy install command" className="size-7" />
          </div>

          <ConnectedButtonGroup
            aria-label="View mode"
            size="xs"
            value={[view]}
            onValueChange={(picked) => {
              const value = picked[0] as ViewMode | undefined;
              if (value === "code" && view !== "code") track("block_code_viewed", { block_slug: block.slug, surface: "full_screen" });
              if (value) setView(value);
            }}
          >
            <ConnectedButton value="preview">Preview</ConnectedButton>
            <ConnectedButton value="code">Code</ConnectedButton>
          </ConnectedButtonGroup>

          <Button
            size="icon-xs"
            variant="standard"
            aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
            onClick={() => setPinnedDark(!dark === pageDark ? null : !dark)}
          >
            <Icon name={dark ? "sun" : "moon"} className="size-4" />
          </Button>

          <div className="flex items-center gap-1">
            <Button
              size="icon-xs"
              variant="outlined"
              aria-label={`Previous block: ${previous.title}`}
              render={<Link href={`/blocks/${previous.slug}${view === "code" ? "?view=code" : ""}`} />}
              nativeButton={false}
            >
              <Icon name="back" className="size-4" />
            </Button>
            <Button
              size="icon-xs"
              variant="outlined"
              aria-label={`Next block: ${next.title}`}
              render={<Link href={`/blocks/${next.slug}${view === "code" ? "?view=code" : ""}`} />}
              nativeButton={false}
            >
              <Icon name="arrow" className="size-4" />
            </Button>
          </div>
        </div>
      </header>

      {/* Main full-viewport stage */}
      <main
        style={style}
        className={cn(
          "flex flex-1 flex-col bg-surface text-on-surface",
          view === "code" && "min-h-0",
          forced && dark && "dark",
          view === "preview" &&
            block.slug === "ai-copilot" &&
            "items-center justify-center bg-surface-container-lowest/60 bg-[radial-gradient(circle,var(--ex-color-outline-variant)_1px,transparent_1.25px)] bg-size-[20px_20px] p-4 sm:p-6",
        )}
      >
        {view === "preview" ? (
          block.slug === "voice-assistant" ? (
            renderBlock(block.slug, "flex-1 rounded-none border-0")
          ) : block.slug === "ai-chatbox" ? (
            renderBlock(block.slug, "h-[calc(100dvh-3.5rem)] w-full rounded-none border-0 shadow-none")
          ) : block.slug === "music-player" ? (
            renderBlock(block.slug, "min-h-[calc(100dvh-3.5rem)] lg:h-[calc(100dvh-3.5rem)] w-full rounded-none border-0 shadow-none")
          ) : block.slug === "settings" ? (
            renderBlock(block.slug, "flex-1")
          ) : block.slug === "analytics-dashboard" ||
            block.slug === "file-manager" ||
            block.slug === "calendar-scheduler" ||
            block.slug === "messenger" ||
            block.slug === "photo-gallery" ||
            block.slug === "team-chat" ? (
            // An app shell: fill the space under the header, which wraps to two rows on phones.
            renderBlock(block.slug, "h-[calc(100dvh-6rem)] sm:h-[calc(100dvh-3.5rem)]")
          ) : block.slug === "ai-copilot" ? (
            <div className="flex w-full max-w-2xl flex-1 flex-col justify-center">
              {renderBlock(block.slug, "h-[calc(100dvh-6.5rem)] min-h-[42rem] max-w-none w-full")}
            </div>
          ) : (
            renderBlock(block.slug, "min-h-[calc(100dvh-3.5rem)] flex-1")
          )
        ) : (
          <BlockCode block={block} path={path} onPathChange={setPath} full />
        )}
      </main>
    </div>
  );
}
