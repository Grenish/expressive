"use client";

import * as React from "react";
import { BottomSheet, BottomSheetContent, BottomSheetTitle } from "@/registry/components/bottom-sheet";
import { CodeBlock, CodeLanguageIcon } from "@/registry/components/code-block";
import { Button } from "@/registry/components/button";
import { Loading } from "@/registry/components/loading";
import { Shape } from "@/registry/components/shape";
import { ShimmerText } from "@/registry/components/skeleton";
import { Tab, Tabs, TabsList, TabsPanel } from "@/registry/components/tabs";
import { useCopy } from "@/registry/lib/use-copy";
import { useComposedRef, useFluidPress } from "@/registry/lib/use-fluid";
import { cn } from "@/registry/lib/utils";
import type { MotionProp } from "@/registry/lib/use-motion";

/*
 * Artifact: a side panel for generated code, documents or live previews.
 *
 * On tablet and desktop widths (md and up) it docks beside the conversation
 * with a fixed `width`; below 768px it adapts into a modal BottomSheet with
 * swipe-to-dismiss. Header actions cover copy, download and close; when both
 * `preview` and `code` are supplied, Expressive's Tabs switch between them.
 *
 * Pair it with <ArtifactCard> inside a message to give the user an inline
 * entry point that opens or focuses the panel.
 */

const MOBILE_QUERY = "(max-width: 767.98px)";

function useIsMobile() {
  const [mobile, setMobile] = React.useState(false);
  React.useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia(MOBILE_QUERY);
    setMobile(mq.matches);
    const onChange = (event: MediaQueryListEvent) => setMobile(event.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  return mobile;
}

function triggerDownload(filename: string, content: string) {
  try {
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  } catch {
    // Environments without Blob URL support (e.g. restricted webviews) simply no-op.
  }
}

export type ArtifactTab = "preview" | "code";

export interface ArtifactLabels {
  copy?: string;
  copied?: string;
  download?: string;
  close?: string;
  preview?: string;
  code?: string;
}

export interface ArtifactProps extends Omit<React.ComponentProps<"aside">, "title"> {
  /** Whether the panel is open. Defaults to `true` for standalone usage. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Called when the close button or mobile sheet dismissal closes the panel. */
  onClose?: () => void;
  /** Artifact title, e.g. `"pricing-card.tsx"` or `"Quarterly chart"`. */
  title: React.ReactNode;
  /** Secondary line under the title, e.g. `"React · v2"` or `"SVG"`. */
  subtitle?: React.ReactNode;
  /** Leading icon. Defaults to a language icon or Expressive shape. */
  icon?: React.ReactNode;
  /** Source code shown in the Code tab, copied by Copy and saved by Download. */
  code?: string;
  /** Optional pre-highlighted HTML for the Code tab's CodeBlock. */
  html?: string;
  /** Language passed to CodeBlock and used for the default icon/extension. */
  language?: string;
  /** File name for the built-in download button. */
  filename?: string;
  /** Live preview rendered in the Preview tab (or as the sole body when `code` is omitted). */
  preview?: React.ReactNode;
  /** Controlled active tab when both `preview` and `code` are present. */
  tab?: ArtifactTab;
  defaultTab?: ArtifactTab;
  onTabChange?: (tab: ArtifactTab) => void;
  /** Custom download handler. When omitted and `code` is set, downloads `code` as a file. */
  onDownload?: () => void;
  /** Extra controls placed before copy/download/close in the header. */
  actions?: React.ReactNode;
  /** Docked panel width on desktop (CSS length). Defaults to `"28rem"`. */
  width?: string;
  /** Show line numbers inside the Code tab. */
  lineNumbers?: boolean;
  /** Wrap long lines inside the Code tab. */
  wrap?: boolean;
  /** Marks the artifact as still generating, using the tertiary morphing loader. */
  streaming?: boolean;
  motion?: MotionProp;
  labels?: ArtifactLabels;
}

export function Artifact({
  open = true,
  onOpenChange,
  onClose,
  title,
  subtitle,
  icon,
  code,
  html,
  language,
  filename,
  preview,
  tab: tabProp,
  defaultTab,
  onTabChange,
  onDownload,
  actions,
  width = "28rem",
  lineNumbers = true,
  wrap = false,
  streaming = false,
  motion,
  labels,
  className,
  style,
  children,
  ...props
}: ArtifactProps) {
  const isMobile = useIsMobile();
  const { copied, copy } = useCopy();

  const previewNode = preview ?? children;
  const hasPreview = previewNode !== undefined && previewNode !== null;
  const hasCode = code !== undefined;
  const hasTabs = hasPreview && hasCode;

  const fallbackTab: ArtifactTab = defaultTab ?? (hasPreview ? "preview" : "code");
  const [innerTab, setInnerTab] = React.useState<ArtifactTab>(fallbackTab);
  const activeTab: ArtifactTab = tabProp ?? innerTab;

  const handleTabChange = (next: string) => {
    const resolved: ArtifactTab = next === "code" ? "code" : "preview";
    if (tabProp === undefined) setInnerTab(resolved);
    onTabChange?.(resolved);
  };

  const handleClose = () => {
    onOpenChange?.(false);
    onClose?.();
  };

  const resolvedFilename =
    filename ??
    (typeof title === "string" && title.trim() ? title.trim() : `artifact.${language?.toLowerCase() ?? "txt"}`);

  const handleDownload = () => {
    if (onDownload) {
      onDownload();
      return;
    }
    if (code !== undefined) triggerDownload(resolvedFilename, code);
  };

  const canClose = onClose !== undefined || onOpenChange !== undefined;
  const canDownload = onDownload !== undefined || code !== undefined;
  const copyLabel = copied ? (labels?.copied ?? "Copied") : (labels?.copy ?? "Copy");
  const downloadLabel = labels?.download ?? "Download";
  const closeLabel = labels?.close ?? "Close artifact";
  const previewLabel = labels?.preview ?? "Preview";
  const codeLabel = labels?.code ?? "Code";

  const accessibleTitle = typeof title === "string" ? title : "Artifact";

  const panelBody = (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Header */}
      <div
        data-slot="artifact-header"
        className="flex min-h-14 shrink-0 items-center gap-2.5 border-b border-outline-variant/60 ps-4 pe-2 py-2"
      >
        <span
          aria-hidden="true"
          className="flex size-8 shrink-0 items-center justify-center rounded-shape-medium bg-tertiary-container text-on-tertiary-container"
        >
          {icon ??
            (streaming ? (
              <Loading
                variant="morph"
                size={20}
                role="presentation"
                aria-hidden="true"
                className="[&_[data-slot=shape]]:text-on-tertiary-container"
              />
            ) : language ? (
              <CodeLanguageIcon language={language} className="size-4.5" />
            ) : (
              <Shape name="soft-burst" className="size-4.5 text-on-tertiary-container" />
            ))}
        </span>
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="truncate text-title-small text-on-surface">
            <ShimmerText tone="tertiary" active={streaming} motion={motion}>
              {title}
            </ShimmerText>
          </div>
          {subtitle && <div className="truncate text-body-small text-on-surface-variant">{subtitle}</div>}
        </div>
        <div className="flex shrink-0 items-center gap-0.5">
          {actions}
          {hasCode && (
            <>
              <Button
                size="icon-xs"
                variant="standard"
                motion={motion}
                aria-label={copyLabel}
                title={copyLabel}
                onClick={() => copy(code)}
              >
                <svg
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                  fill="currentColor"
                  className={cn("size-4.5 transition-[transform,translate,scale,rotate,opacity] spring-spatial-fast", copied && "scale-50 opacity-0")}
                >
                  <path d="M9 18q-.82 0-1.41-.59Q7 16.83 7 16V4q0-.82.59-1.41Q8.18 2 9 2h9q.82 0 1.41.59Q20 3.18 20 4v12q0 .83-.59 1.41Q18.82 18 18 18Zm0-2h9V4H9v12Zm-4 6q-.82 0-1.41-.59Q3 20.83 3 20V6h2v14h11v2Zm4-6V4v12Z" />
                </svg>
                <svg
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                  fill="currentColor"
                  className={cn("absolute size-4.5 text-primary transition-[transform,translate,scale,rotate,opacity] spring-spatial-fast", !copied && "scale-50 opacity-0")}
                >
                  <path d="M9.55 17.65 4.2 12.3l1.43-1.4 3.92 3.92 8.82-8.82 1.43 1.4Z" />
                </svg>
              </Button>
              <span aria-live="polite" className="sr-only">
                {copied ? (labels?.copied ?? "Copied") : ""}
              </span>
            </>
          )}
          {canDownload && (
            <Button size="icon-xs" variant="standard" motion={motion} aria-label={downloadLabel} title={downloadLabel} onClick={handleDownload}>
              <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" className="size-4.5">
                <path d="m12 16-5-5 1.4-1.45 2.6 2.6V4h2v8.15l2.6-2.6L17 11Zm-6 4q-.82 0-1.41-.59Q4 18.83 4 18v-3h2v3h12v-3h2v3q0 .83-.59 1.41Q18.83 20 18 20Z" />
              </svg>
            </Button>
          )}
          {canClose && (
            <Button size="icon-xs" variant="standard" motion={motion} aria-label={closeLabel} title={closeLabel} onClick={handleClose}>
              <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" className="size-4.5">
                <path d="M6.4 19 5 17.6l5.6-5.6L5 6.4 6.4 5l5.6 5.6L17.6 5 19 6.4 13.4 12l5.6 5.6-1.4 1.4-5.6-5.6Z" />
              </svg>
            </Button>
          )}
        </div>
      </div>

      {/* Body: Preview / Code tabs, or a single view when only one is provided */}
      {hasTabs ? (
        <Tabs
          value={activeTab}
          onValueChange={(next) => handleTabChange(String(next))}
          className="flex min-h-0 flex-1 flex-col"
        >
          <div className="border-b border-outline-variant/60 bg-surface-container-low px-3 py-2">
            <TabsList variant="segmented" motion={motion} aria-label="Artifact view" className="w-full">
              <Tab value="preview">{previewLabel}</Tab>
              <Tab value="code">{codeLabel}</Tab>
            </TabsList>
          </div>
          <TabsPanel value="preview" className="min-h-0 flex-1 overflow-auto p-4">
            {previewNode}
          </TabsPanel>
          <TabsPanel value="code" className="min-h-0 flex-1 overflow-auto p-3">
            <CodeBlock
              code={code}
              html={html}
              language={language}
              lineNumbers={lineNumbers}
              wrap={wrap}
              className="rounded-shape-medium bg-surface-container"
            />
          </TabsPanel>
        </Tabs>
      ) : hasCode ? (
        <div data-slot="artifact-body" className="min-h-0 flex-1 overflow-auto p-3">
          <CodeBlock
            code={code}
            html={html}
            language={language}
            lineNumbers={lineNumbers}
            wrap={wrap}
            className="rounded-shape-medium bg-surface-container"
          />
        </div>
      ) : (
        <div data-slot="artifact-body" className="min-h-0 flex-1 overflow-auto p-4">
          {previewNode}
        </div>
      )}
    </div>
  );

  // Phones: adapt into Expressive's modal BottomSheet with swipe-to-dismiss.
  if (isMobile) {
    return (
      <BottomSheet
        open={open}
        onOpenChange={(next) => {
          onOpenChange?.(next);
          if (!next) onClose?.();
        }}
      >
        <BottomSheetContent motion={motion} className="max-h-[88dvh]">
        <BottomSheetTitle className="sr-only">{accessibleTitle}</BottomSheetTitle>
        <div data-slot="artifact" data-state={open ? "open" : "closed"} className="-mx-6 flex min-h-0 flex-1 flex-col">
          {panelBody}
        </div>
      </BottomSheetContent>
      </BottomSheet>
    );
  }

  return (
    <aside
      data-slot="artifact"
      data-state={open ? "open" : "closed"}
      data-streaming={streaming ? "" : undefined}
      data-motion={motion}
      aria-label={accessibleTitle}
      aria-hidden={!open || undefined}
      inert={!open || undefined}
      style={{ "--ex-artifact-width": width, ...style } as React.CSSProperties}
      className={cn(
        "flex shrink-0 overflow-hidden rounded-shape-large border border-outline-variant/70 bg-surface-container-low text-on-surface shadow-elevation-1",
        // Width springs on the effects curve so the neighbouring conversation doesn't reflow twice.
        "transition-[width,opacity,border-color] spring-effects-default",
        open ? "w-(--ex-artifact-width) max-w-full opacity-100" : "w-0 border-transparent opacity-0",
        className,
      )}
      {...props}
    >
      <div className="flex min-h-0 w-(--ex-artifact-width) max-w-full flex-col">{panelBody}</div>
    </aside>
  );
}

/* ------------------------------------------------------------ ArtifactCard */

export interface ArtifactCardProps extends Omit<React.ComponentProps<"button">, "title"> {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  language?: string;
  icon?: React.ReactNode;
  /** Highlights the card when its artifact is currently open in the side panel. */
  active?: boolean;
  /** Shows the morphing loader while the artifact is still being generated. */
  streaming?: boolean;
  motion?: MotionProp;
}

/** Inline clickable card inside a message that opens or focuses an <Artifact>. */
export function ArtifactCard({
  title,
  subtitle,
  language,
  icon,
  active = false,
  streaming = false,
  motion,
  disabled,
  className,
  ref,
  ...props
}: ArtifactCardProps) {
  const local = React.useRef<HTMLButtonElement>(null);
  useFluidPress(local, motion, !disabled);
  return (
    <button
      ref={useComposedRef(local, ref)}
      type="button"
      data-slot="artifact-card"
      data-active={active ? "" : undefined}
      data-streaming={streaming ? "" : undefined}
      data-motion={motion}
      disabled={disabled}
      aria-pressed={active}
      className={cn(
        "state-layer focus-ring group flex w-full max-w-sm cursor-pointer items-center gap-3 rounded-shape-large border p-3 text-start",
        "transition-[border-radius,background-color,border-color,box-shadow] spring-spatial-fast active:rounded-shape-extra-large",
        active
          ? "border-tertiary [background:color-mix(in_oklab,var(--ex-color-surface-container-low)_78%,var(--ex-color-tertiary-container))] text-on-surface shadow-elevation-1"
          : "border-outline-variant/70 bg-surface-container-low text-on-surface hover:border-outline hover:bg-surface-container hover:shadow-elevation-1",
        className,
      )}
      {...props}
    >
      <span
        aria-hidden="true"
        className={cn(
          "flex size-10 shrink-0 items-center justify-center rounded-shape-medium",
          active || streaming ? "bg-tertiary-container text-on-tertiary-container" : "bg-surface-container-high text-tertiary",
        )}
      >
        {icon ??
          (streaming ? (
            <Loading
              variant="morph"
              size={22}
              role="presentation"
              aria-hidden="true"
              className="[&_[data-slot=shape]]:text-on-tertiary-container"
            />
          ) : language ? (
            <CodeLanguageIcon language={language} className="size-5" />
          ) : (
            <Shape name="soft-burst" className="size-5" />
          ))}
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-title-small text-on-surface">
          <ShimmerText tone="tertiary" active={streaming} motion={motion}>
            {title}
          </ShimmerText>
        </span>
        {subtitle && <span className="truncate text-body-small text-on-surface-variant">{subtitle}</span>}
      </span>
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        fill="currentColor"
        className="size-5 shrink-0 text-on-surface-variant transition-transform spring-spatial-fast group-hover:translate-x-0.5"
      >
        <path d="M9.4 18 8 16.6l4.6-4.6L8 7.4 9.4 6l6 6Z" />
      </svg>
    </button>
  );
}
