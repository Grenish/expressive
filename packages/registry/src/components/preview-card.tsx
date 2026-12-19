"use client";

import { PreviewCard as BasePreviewCard } from "@base-ui/react/preview-card";
import { cn } from "@/registry/lib/utils";
import type { MotionProp } from "@/registry/lib/use-motion";

/*
 * Preview card: a hover preview for a link or reference, built on Base UI.
 * Unlike a tooltip, it shows rich context on pointer hover without interrupting
 * keyboard or screen-reader navigation of the underlying link.
 *
 *   <PreviewCard>
 *     <PreviewCardTrigger href="https://m3.material.io">Material 3</PreviewCardTrigger>
 *     <PreviewCardContent>…</PreviewCardContent>
 *   </PreviewCard>
 */

export const PreviewCard = BasePreviewCard.Root;

export interface PreviewCardTriggerProps extends Omit<BasePreviewCard.Trigger.Props, "className"> {
  className?: string;
}

export function PreviewCardTrigger({ className, ...props }: PreviewCardTriggerProps) {
  return (
    <BasePreviewCard.Trigger
      data-slot="preview-card-trigger"
      className={cn(
        "focus-ring rounded-shape-extra-small text-primary underline decoration-primary/40 underline-offset-2 transition-colors spring-effects-fast hover:decoration-primary data-popup-open:decoration-primary",
        className,
      )}
      {...props}
    />
  );
}

export interface PreviewCardContentProps extends Omit<BasePreviewCard.Popup.Props, "className"> {
  side?: BasePreviewCard.Positioner.Props["side"];
  align?: BasePreviewCard.Positioner.Props["align"];
  sideOffset?: number;
  motion?: MotionProp;
  className?: string;
}

export function PreviewCardContent({
  className,
  side = "top",
  align = "center",
  sideOffset = 8,
  motion,
  children,
  ...props
}: PreviewCardContentProps) {
  return (
    <BasePreviewCard.Portal>
      <BasePreviewCard.Positioner side={side} align={align} sideOffset={sideOffset} collisionPadding={12} className="z-50">
        <BasePreviewCard.Popup
          data-slot="preview-card-content"
          data-motion={motion}
          className={cn(
            "w-72 max-w-[calc(100vw-2rem)] rounded-shape-large border border-outline-variant/60 bg-surface-container-high p-4 text-body-medium text-on-surface shadow-elevation-2 outline-none",
            "origin-(--transform-origin) transition-[transform,translate,scale,rotate,opacity] spring-spatial-fast",
            "data-starting-style:scale-95 data-starting-style:opacity-0 data-ending-style:scale-95 data-ending-style:opacity-0",
            className,
          )}
          {...props}
        >
          {children}
        </BasePreviewCard.Popup>
      </BasePreviewCard.Positioner>
    </BasePreviewCard.Portal>
  );
}
