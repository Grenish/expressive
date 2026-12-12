import Link from "next/link";
import { Icon } from "@/components/icons";
import { FRAMEWORK_GUIDES, type FrameworkSlug } from "@/lib/install-guides";
import { cn } from "@/registry/lib/utils";

/** Minimal monochrome SVG emblem for each supported framework guide. */
export function FrameworkLogo({ slug, className }: { slug: FrameworkSlug; className?: string }) {
  const cls = cn("size-6 shrink-0", className);
  switch (slug) {
    case "next":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" className={cls}>
          <circle cx="12" cy="12" r="9.5" stroke="currentColor" strokeWidth="1.75" />
          <path d="M8.5 16V8.5l8 10" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M15.5 8.5v4.75" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
        </svg>
      );
    case "vite":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" className={cls}>
          <path
            d="M20.5 5.2 12.6 19.6a.7.7 0 0 1-1.2 0L3.5 5.2a.7.7 0 0 1 .72-1.02l7.78 1.38 7.78-1.38a.7.7 0 0 1 .72 1.02Z"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          <path
            d="M14.6 3.6 9.8 11.4h3l-1.4 5.2 4.8-7.4h-2.9l1.3-5.6Z"
            fill="currentColor"
          />
        </svg>
      );
    case "tanstack-start":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" className={cls}>
          <ellipse cx="12" cy="12" rx="9" ry="3.8" stroke="currentColor" strokeWidth="1.65" />
          <ellipse cx="12" cy="12" rx="9" ry="3.8" transform="rotate(60 12 12)" stroke="currentColor" strokeWidth="1.65" />
          <ellipse cx="12" cy="12" rx="9" ry="3.8" transform="rotate(120 12 12)" stroke="currentColor" strokeWidth="1.65" />
          <circle cx="12" cy="12" r="2" fill="currentColor" />
        </svg>
      );
    case "laravel":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" className={cls}>
          <path
            d="m4 6.5 3.5-2 3.5 2v7l3.5 2 3.5-2v-3.5l2-1.15v5.8L14.5 18l-7-4V6.5L4 4.5v10l10.5 6 5.5-3.15"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M7.5 14v-7.5L11 4.5" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case "react-router":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" className={cls}>
          <circle cx="6" cy="15.5" r="2" fill="currentColor" />
          <circle cx="12" cy="8.5" r="2" fill="currentColor" />
          <circle cx="18" cy="15.5" r="2" fill="currentColor" />
          <circle cx="12" cy="15.5" r="1.5" fill="currentColor" opacity="0.55" />
          <path d="M7.5 13.8 10.6 10M13.4 10l3.1 3.8" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" />
        </svg>
      );
    case "astro":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" className={cls}>
          <path
            d="M8.4 16.5 11.4 5h1.2l3 11.5M9.5 13.5h5"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M10.2 18.2c.6 1.4 1.2 2.1 1.8 2.3.8-.5 1.7-1.4 2-2.6-1 .6-2.5.7-3.8.3Z"
            fill="currentColor"
          />
        </svg>
      );
    case "manual":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" className={cls}>
          <path
            d="m8.5 8-4 4 4 4M15.5 8l4 4-4 4M13.5 5.5l-3 13"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
  }
}

export function FrameworkCards() {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {FRAMEWORK_GUIDES.map((guide) => (
        <Link
          key={guide.slug}
          href={`/docs/installation/${guide.slug}`}
          className={cn(
            "state-layer focus-ring group flex items-center gap-4 rounded-shape-large border border-outline-variant/65 bg-surface-container-low p-4 sm:p-5",
            "transition-[background-color,border-color,border-radius] spring-spatial-fast hover:border-outline hover:bg-surface-container active:rounded-shape-medium",
          )}
        >
          <span className="grid size-12 shrink-0 place-items-center rounded-shape-medium bg-surface-container-high text-on-surface transition-colors spring-effects-fast group-hover:bg-primary-container group-hover:text-on-primary-container">
            <FrameworkLogo slug={guide.slug} />
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="font-display text-title-medium font-semibold text-on-surface">{guide.name}</span>
            <span className="truncate text-body-small text-on-surface-variant">{guide.tagline}</span>
          </span>
          <Icon
            name="arrow"
            className="size-4 shrink-0 text-on-surface-variant transition-transform spring-spatial-fast group-hover:translate-x-0.5 group-hover:text-on-surface"
          />
        </Link>
      ))}
    </div>
  );
}
