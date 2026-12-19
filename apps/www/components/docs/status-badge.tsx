import type { DocStatus } from "@/lib/site";
import { cn } from "@/registry/lib/utils";

const styles: Record<DocStatus, { label: string; className: string }> = {
  new: { label: "New", className: "bg-tertiary-container text-on-tertiary-container" },
  updated: { label: "Updated", className: "bg-primary-container text-on-primary-container" },
  fixed: { label: "Fixed", className: "border border-outline-variant bg-surface-container-low text-on-surface-variant" },
  // Early and CLI-only: tonal, a step quieter than "New".
  preview: { label: "Preview", className: "bg-secondary-container text-on-secondary-container" },
  // Quiet on purpose: an outline in the muted text color, so it informs without pulling the eye.
  deprecated: { label: "Deprecated", className: "border border-outline-variant text-on-surface-variant" },
};

/** Shared status label for docs and block previews. */
export function StatusBadge({
  status,
  size = "sm",
  className,
  ...props
}: { status: DocStatus; size?: "sm" | "md"; className?: string } & Omit<React.ComponentProps<"span">, "children">) {
  const { label, className: tone } = styles[status];
  return (
    <span
      {...props}
      data-status={status}
      className={cn(
        "inline-flex shrink-0 items-center rounded-shape-full whitespace-nowrap",
        size === "sm" ? "px-1.5 py-px text-label-small" : "px-2.5 py-1 text-label-medium",
        tone,
        className,
      )}
    >
      {label}
    </span>
  );
}
