"use client";

import { Popover as BasePopover } from "@base-ui/react/popover";
import { cn } from "@/registry/lib/utils";
import type { MotionProp } from "@/registry/lib/use-motion";

/*
 * Popover: a small surface anchored to a trigger, for content that's more than
 * a tooltip but less than a dialog: a filter panel, a share sheet, details on
 * demand. Unlike a menu it can hold anything, including form fields.
 *
 *   <Popover>
 *     <PopoverTrigger render={<Button variant="outlined" />}>Share</PopoverTrigger>
 *     <PopoverContent>
 *       <PopoverTitle>Share link</PopoverTitle>
 *       <PopoverDescription>Anyone with the link can view.</PopoverDescription>
 *     </PopoverContent>
 *   </Popover>
 *
 * Base UI handles focus (it moves into the popup and back to the trigger on
 * close), Escape and outside-click dismissal. Material 3 has no popover of
 * its own; this one borrows the menu's container, corners and motion.
 */

export const Popover = BasePopover.Root;
export const PopoverTrigger = BasePopover.Trigger;
export const PopoverClose = BasePopover.Close;

export interface PopoverContentProps extends Omit<BasePopover.Popup.Props, "className"> {
  side?: BasePopover.Positioner.Props["side"];
  align?: BasePopover.Positioner.Props["align"];
  sideOffset?: number;
  motion?: MotionProp;
  className?: string;
}

export function PopoverContent({ className, side = "bottom", align = "center", sideOffset = 8, motion, ...props }: PopoverContentProps) {
  return (
    <BasePopover.Portal>
      <BasePopover.Positioner side={side} align={align} sideOffset={sideOffset} collisionPadding={8} className="z-50 outline-none">
        <BasePopover.Popup
          data-slot="popover"
          data-motion={motion}
          className={cn(
            "flex max-h-(--available-height) w-80 max-w-(--available-width) flex-col gap-2 overflow-y-auto rounded-shape-large bg-surface-container p-4 text-body-medium text-on-surface-variant shadow-elevation-2 outline-none",
            "origin-(--transform-origin) transition-[transform,translate,scale,rotate,opacity] spring-spatial-fast",
            "data-starting-style:scale-90 data-starting-style:opacity-0 data-ending-style:scale-95 data-ending-style:opacity-0 data-instant:transition-none",
            className,
          )}
          {...props}
        />
      </BasePopover.Positioner>
    </BasePopover.Portal>
  );
}

export function PopoverTitle({ className, ...props }: Omit<BasePopover.Title.Props, "className"> & { className?: string }) {
  return <BasePopover.Title data-slot="popover-title" className={cn("text-title-medium text-on-surface", className)} {...props} />;
}

export function PopoverDescription({ className, ...props }: Omit<BasePopover.Description.Props, "className"> & { className?: string }) {
  return <BasePopover.Description data-slot="popover-description" className={cn("text-body-medium text-on-surface-variant", className)} {...props} />;
}
