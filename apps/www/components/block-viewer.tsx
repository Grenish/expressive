"use client";

import * as React from "react";
import Link from "next/link";
import { BlockCode, type BlockEntry } from "@/components/block-code";
import { BlockStage } from "@/components/block-frame";
import { Miniature, useNear } from "@/components/block-preview";
import { StatusBadge } from "@/components/docs/status-badge";
import { Icon } from "@/components/icons";
import { collectionAction } from "@/components/landing/tokens";
import { ThemeControls } from "@/components/theme-controls";
import { ViewerDocs, useDocked, viewerBar, viewerPanel } from "@/components/viewer";
import { trackOnce } from "@/lib/analytics";
import { type BlockMeta, type BlockSlug, blockGallery, blockStatuses } from "@/lib/blocks";
import { sectionArt } from "@/lib/docs-nav";
import { usePlayground } from "@/lib/playground";
import { Button } from "@/registry/components/button";
import { ConnectedButton, ConnectedButtonGroup } from "@/registry/components/button-group";
import { Switch } from "@/registry/components/switch";
import { cn } from "@/registry/lib/utils";

const sizes = {
  desktop: { label: "Desktop", width: "100%" },
  tablet: { label: "Tablet", width: "820px" },
  mobile: { label: "Phone", width: "390px" },
} as const;
type Size = keyof typeof sizes;

const sections = [...new Set(blockGallery.map((block) => block.categoryLabel))].map((title) => ({
  title,
  links: blockGallery
    .filter((block) => block.categoryLabel === title)
    .map((block) => ({ title: block.title, href: `/blocks/${block.slug}#docs`, statuses: blockStatuses[block.slug] ? [blockStatuses[block.slug]!] : undefined })),
}));

function SizeButtons({ value, onChange, className }: { value: Size; onChange: (size: Size) => void; className?: string }) {
  return (
    <ConnectedButtonGroup aria-label="Preview size" size="sm" value={[value]} onValueChange={(next) => next[0] && onChange(next[0] as Size)} className={className}>
      {(Object.keys(sizes) as Size[]).map((size) => (
        <ConnectedButton key={size} value={size} aria-label={sizes[size].label} icon={<Icon name={size} />} />
      ))}
    </ConnectedButtonGroup>
  );
}

/**
 * A block as tall as the window, in a frame that can be a desktop, a tablet or a
 * phone, with its docs below. A block is an app with buttons in every corner, so
 * unlike a shader it stays clear of the bars, and it has a document of its own,
 * so its dialogs and sheets stay in the frame.
 */
export function BlockViewer({ block, lead, install, docs, previous, next }: {
  block: BlockMeta;
  lead: React.ReactNode;
  /** The CLI command, rendered on the server. */
  install: React.ReactNode;
  /** The block's docs, rendered on the server. */
  docs: React.ReactNode;
  previous: { slug: BlockSlug; title: string };
  next: { slug: BlockSlug; title: string };
}) {
  const { slug, title, categoryLabel } = block;
  const status = blockStatuses[slug];
  const [size, setSize] = React.useState<Size>("desktop");
  const [rtl, setRtl] = React.useState(false);
  const [panel, setPanel] = React.useState(false);
  const { state, update } = usePlayground();
  const { ref: hero, docked } = useDocked();
  const miniature = useNear<HTMLDivElement>("0px");
  const controls = React.useRef<HTMLButtonElement>(null);
  React.useEffect(() => {
    if (docked) trackOnce(`block-docs:${slug}`, "block_docs_viewed", { block_slug: slug });
  }, [docked, slug]);

  const pill = "focus-ring pointer-events-auto flex h-9 items-center gap-1.5 rounded-shape-full bg-surface-container-lowest/95 ps-3.5 pe-2.5 text-label-large text-on-surface shadow-elevation-1 dark:bg-surface-container/95";

  return (
    <>
      <section id="preview" ref={hero} aria-label={`${title} preview`} className={cn("relative h-dvh w-full overflow-hidden", sectionArt[categoryLabel]!.surface)}>
        <header className="pointer-events-none absolute inset-x-0 top-0 z-30 flex items-start justify-between gap-3 p-2 sm:p-5">
          <div className={cn(viewerBar, "min-w-0 gap-2 pe-4")}>
            <Button size="icon" variant="standard" aria-label="All blocks" render={<Link href="/blocks" />} nativeButton={false}>
              <Icon name="back" />
            </Button>
            <h1 className="truncate font-display text-xl font-bold tracking-tight">{title}</h1>
            {status && <StatusBadge status={status} className="max-sm:hidden" />}
          </div>
          <SizeButtons value={size} onChange={setSize} className={cn(viewerBar, "max-lg:hidden")} />
          <nav aria-label="Blocks" className={cn(viewerBar, "gap-0.5")}>
            {/* On phones these are in the panel, to leave the title room. */}
            <Button size="icon" variant="standard" className="max-sm:hidden" aria-label={`Previous: ${previous.title}`} render={<Link href={`/blocks/${previous.slug}`} />} nativeButton={false}>
              <Icon name="back" />
            </Button>
            <Button size="icon" variant="standard" className="max-sm:hidden" aria-label={`Next: ${next.title}`} render={<Link href={`/blocks/${next.slug}`} />} nativeButton={false}>
              <Icon name="arrow" />
            </Button>
            <Button size="icon" variant="standard" aria-label="Dark theme" aria-pressed={state.dark} onClick={() => update({ dark: !state.dark })}>
              <Icon name={state.dark ? "sun" : "moon"} />
            </Button>
            <Button ref={controls} size="icon" variant={panel ? "tonal" : "standard"} aria-label="Controls" aria-pressed={panel} aria-controls="block-controls" onClick={() => setPanel(!panel)}>
              <Icon name="settings" />
            </Button>
          </nav>
        </header>

        <div className={cn("pointer-events-none absolute inset-x-0 bottom-0 flex h-14 items-center justify-center gap-2 transition-[right] spring-spatial-default sm:h-16", panel && "max-sm:hidden sm:right-[24.5rem]")}>
          <a href="#docs" className={pill}>
            Docs <Icon name="arrow" className="size-4 rotate-90" />
          </a>
          <a href="#source" className={pill}>
            Source <Icon name="code" className="size-4" />
          </a>
        </div>

        <aside
          id="block-controls"
          aria-label={`${title} controls`}
          hidden={!panel}
          onKeyDown={(event) => {
            if (event.key !== "Escape" || event.defaultPrevented) return;
            setPanel(false);
            controls.current?.focus();
          }}
          className={cn(viewerPanel, "z-20")}
        >
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight">Controls</h2>
            <p className="mt-1 text-sm text-current/70">See it at another size, or in your own colors.</p>
          </div>
          <div className="flex items-center justify-between gap-4 text-body-large max-md:hidden lg:hidden">
            Size
            <SizeButtons value={size} onChange={setSize} />
          </div>
          <label className="flex items-center justify-between gap-4 text-body-large">
            Right to left
            <Switch icons checked={rtl} onCheckedChange={setRtl} />
          </label>
          <ThemeControls />
          <div className="flex flex-col gap-3 border-t border-outline-variant pt-4">
            {install}
            <a href="#docs" className="focus-ring inline-flex items-center gap-1.5 self-start rounded-shape-small text-label-large text-primary">
              Props, usage and accessibility <Icon name="arrow" className="size-4 rotate-90" />
            </a>
          </div>
          <nav aria-label="More blocks" className="flex flex-wrap justify-between gap-2 sm:hidden">
            <Button size="sm" variant="tonal" render={<Link href={`/blocks/${previous.slug}`} />} nativeButton={false}>
              <Icon name="back" className="size-4" /> {previous.title}
            </Button>
            <Button size="sm" variant="tonal" render={<Link href={`/blocks/${next.slug}`} />} nativeButton={false}>
              {next.title} <Icon name="arrow" className="size-4" />
            </Button>
          </nav>
        </aside>

        {/* Last, so the keyboard gets to everything else without going through a whole app. */}
        <div className={cn("absolute inset-x-2 top-[4.5rem] bottom-14 transition-[right] spring-spatial-default sm:inset-x-5 sm:top-[5.75rem] sm:bottom-16", panel && "sm:right-[24.5rem]")}>
          <div style={{ maxWidth: sizes[size].width }} className="mx-auto h-full transition-[max-width] spring-spatial-default">
            <BlockStage slug={slug} title={title} rtl={rtl} className="h-full rounded-[1.5rem] shadow-elevation-4 sm:rounded-[1.75rem]" />
          </div>
        </div>
      </section>

      <ViewerDocs
        root={{ title: "Blocks", href: "/blocks" }}
        title={title}
        category={categoryLabel}
        status={status}
        lead={lead}
        section="Blocks"
        sections={sections}
        actions={
          <>
            <a href="#preview" onClick={() => setPanel(false)} className={`${collectionAction} bg-(--landing-ink) text-surface-container-lowest dark:text-surface`}>
              <Icon name="expand" className="size-4" /> Full screen
            </a>
            <a href="#source" className={`${collectionAction} bg-black/8 hover:bg-black/15 dark:bg-white/10 dark:hover:bg-white/15`}>
              <Icon name="code" className="size-4" /> Source
            </a>
          </>
        }
        preview={
          <div ref={miniature.ref} className="@container absolute inset-0">
            {miniature.near && <Miniature slug={slug} zoom={1.7} ratio={1} className="top-[9%] left-[7%] rounded-tl-[3rem] shadow-elevation-5" />}
          </div>
        }
      >
        {docs}
      </ViewerDocs>
    </>
  );
}

/** Every file the CLI writes, loaded once someone gets here. */
export function BlockSource({ block }: { block: BlockEntry }) {
  const [path, setPath] = React.useState(block.displayPath);
  const [loaded, setLoaded] = React.useState(false);
  const { ref, near } = useNear<HTMLDivElement>("0px");
  React.useEffect(() => {
    if (!near) return;
    setLoaded(true);
    trackOnce(`block-code:${block.slug}`, "block_code_viewed", { block_slug: block.slug, surface: "full_screen" });
  }, [near, block.slug]);

  // Links from before the source had its own place: ?view=code and ?file=lib/expressive/utils.ts.
  React.useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    const file = query.get("file");
    if (file && Object.hasOwn(block.files, file)) setPath(file);
    else if (query.get("view") !== "code") return;
    document.getElementById("source")?.scrollIntoView({ behavior: "instant" });
  }, [block.files]);

  return (
    <div ref={ref} data-md-skip="" data-pagefind-ignore="all" className="h-[min(75dvh,44rem)] min-h-80 overflow-hidden rounded-3xl border border-on-surface/10 bg-surface-container-lowest">
      {loaded && <BlockCode block={block} path={path} onPathChange={setPath} />}
    </div>
  );
}
