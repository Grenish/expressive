import Link from "next/link";
import { CopyPage } from "@/components/copy-page";
import { Icon } from "@/components/icons";
import { JsonLd } from "@/components/seo/json-ld";
import { spec } from "@/components/landing/tokens";
import { type NavLink, neighbours } from "@/lib/docs-nav";
import { PAGES, markdownPath, pageJsonLd } from "@/lib/seo";
import { cn } from "@/registry/lib/utils";

const slug = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

/** Render `inline code` spans inside plain strings. */
/** Inline Markdown for doc strings: `code` and [links](https://…). */
export function rich(text: string) {
  return text.split(/(`[^`]+`|\[[^\]]+\]\([^)\s]+\))/g).map((part, i) => {
    if (part.startsWith("`")) return <C key={i}>{part.slice(1, -1)}</C>;
    const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(part);
    if (link) return <TextLink key={i} href={link[2]!}>{link[1]}</TextLink>;
    return part;
  });
}

export function DocsPage({
  href,
  eyebrow,
  title,
  lead,
  specs,
  preview,
  children,
}: {
  href: string;
  eyebrow?: string;
  title: string;
  lead: React.ReactNode;
  /** Short facts shown as chips under the lead, e.g. a component's files and install command. */
  specs?: [label: string, value: React.ReactNode][];
  /** A live example, shown large inside the hero slab. */
  preview?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { prev, next } = neighbours(href);
  const seo = PAGES[href];
  // Search indexes only the article (data-pagefind-body); the Markdown copy drops anything marked data-md-skip.
  return (
    <article
      className="flex min-w-0 flex-col gap-4"
      data-pagefind-body=""
      data-pagefind-filter={seo?.section ? `section:${seo.section}` : undefined}
    >
      {seo && <JsonLd data={pageJsonLd(href)} />}
      {/* Hero slab: the page's title on a primary-container field, with the live example inset. */}
      <header className="flex flex-col gap-8 rounded-shape-extra-large bg-primary-container p-6 text-on-primary-container sm:p-10">
        <div className="flex flex-wrap items-center justify-between gap-2" data-pagefind-ignore="all" data-md-skip="">
          <nav aria-label="Breadcrumb">
            <ol className="flex flex-wrap items-center gap-1.5 text-label-large">
              {href !== "/docs" && (
                <li className="flex items-center gap-1.5">
                  <Link href="/docs" className="focus-ring rounded-shape-extra-small opacity-80 hover:opacity-100">
                    Docs
                  </Link>
                  <span aria-hidden="true" className="opacity-60">
                    ·
                  </span>
                </li>
              )}
              {eyebrow && <li>{eyebrow}</li>}
            </ol>
          </nav>
          {seo && <CopyPage href={markdownPath(href)} className="text-on-primary-container" />}
        </div>
        <div className="flex flex-col gap-4">
          <h1 className="font-display text-[clamp(2.75rem,6vw,5.25rem)] leading-[0.9] font-extrabold tracking-[-0.04em] text-balance">{title}</h1>
          <p className="max-w-2xl text-title-large font-normal text-pretty opacity-90">{lead}</p>
        </div>
        {specs && (
          <dl data-pagefind-ignore="all" data-md-skip="" className="flex flex-wrap gap-2">
            {specs.map(([label, value]) => (
              <div key={label} className="flex max-w-full min-w-0 items-baseline gap-2 rounded-shape-medium bg-on-primary-container/10 px-3 py-1.5">
                <dt className="shrink-0 text-label-medium whitespace-nowrap opacity-75">{label}</dt>
                <dd className="truncate font-mono text-[13px]">{value}</dd>
              </div>
            ))}
          </dl>
        )}
        {preview && (
          <div data-md-skip="" className="relative rounded-shape-extra-large bg-surface px-4 py-8 text-on-surface sm:p-10">
            {preview}
          </div>
        )}
      </header>
      {/* The article body on its own panel. */}
      <div className="flex flex-col gap-5 rounded-shape-extra-large bg-surface-container-lowest px-5 pt-8 pb-12 sm:px-10 sm:pt-10">{children}</div>
      <nav aria-label="Pagination" data-pagefind-ignore="all" data-md-skip="" className="grid gap-2 pb-8 sm:grid-cols-2">
        {prev && <PageLink link={prev} direction="previous" wide={!next} />}
        {next && <PageLink link={next} direction="next" wide={!prev} />}
      </nav>
    </article>
  );
}

/** A previous/next tile: its direction and title. The next one is the tinted, heavier of the two. */
function PageLink({ link, direction, wide }: { link: NavLink; direction: "previous" | "next"; wide: boolean }) {
  const isNext = direction === "next";
  return (
    <Link
      href={link.href}
      className={cn(
        "state-layer focus-ring group flex min-h-36 flex-col justify-between gap-8 rounded-shape-extra-large p-6",
        isNext ? "bg-secondary-container text-on-secondary-container sm:items-end sm:text-right" : "bg-surface-container-low text-on-surface",
        wide && "sm:col-span-2",
        isNext && wide && "sm:items-start sm:text-left",
      )}
    >
      <span className={cn(spec, "flex items-center gap-2 opacity-75")}>
        {!isNext && <Icon name="arrow" className="size-4 rotate-180" />}
        {direction}
        {isNext && <Icon name="arrow" className="size-4" />}
      </span>
      <span className="font-display text-headline-medium font-semibold tracking-tight">{link.title}</span>
    </Link>
  );
}

/** Section heading with a hover anchor; "On this page" lists these. */
export function H2({ children }: { children: string }) {
  const id = slug(children);
  return (
    <h2 id={id} className="group mt-10 scroll-mt-24 font-display text-headline-medium font-bold tracking-tight text-on-surface first:mt-0">
      <a href={`#${id}`} className="focus-ring rounded-shape-small">
        {children}
        <span aria-hidden="true" data-md-skip="" data-pagefind-ignore="" className="ml-2 text-outline opacity-0 group-hover:opacity-100">
          #
        </span>
      </a>
    </h2>
  );
}

export function H3({ children }: { children: string }) {
  return (
    <h3 id={slug(children)} className="mt-6 scroll-mt-24 font-display text-title-large font-bold tracking-tight text-on-surface">
      {children}
    </h3>
  );
}

export function P({ children }: { children: React.ReactNode }) {
  return <p className="max-w-3xl text-body-large text-on-surface-variant [&_strong]:text-on-surface">{children}</p>;
}

export function C({ children }: { children: React.ReactNode }) {
  return <code className="rounded-shape-extra-small bg-surface-container-high px-1.5 py-0.5 font-mono text-[0.875em] text-on-surface">{children}</code>;
}

export function List({ children }: { children: React.ReactNode }) {
  return <ul className="flex max-w-3xl list-disc flex-col gap-2 pl-6 text-body-large text-on-surface-variant marker:text-primary [&_strong]:text-on-surface">{children}</ul>;
}

export function Callout({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <aside className="flex max-w-3xl gap-3 rounded-shape-large bg-secondary-container p-4 text-body-medium text-on-secondary-container">
      <Icon name="info" className="mt-0.5 size-5 shrink-0" />
      <div className="flex flex-col gap-1">
        {title && <strong className="text-title-small">{title}</strong>}
        <div>{children}</div>
      </div>
    </aside>
  );
}

export function TextLink({ href, children }: { href: string; children: React.ReactNode }) {
  const external = href.startsWith("http");
  const className = "focus-ring rounded-shape-extra-small text-primary underline decoration-primary/40 underline-offset-4 hover:decoration-primary";
  return external ? (
    <a href={href} className={className}>
      {children}
    </a>
  ) : (
    <Link href={href} className={className}>
      {children}
    </Link>
  );
}

export interface PropRow {
  name: string;
  type: string;
  default?: string;
  description: string;
}

/** Props as tonal list rows: name and default on top, the type under it, then what it does. */
export function PropsTable({ rows }: { rows: PropRow[] }) {
  return (
    <ul className="flex flex-col gap-1.5">
      {rows.map((row) => (
        <li key={row.name} className="flex flex-col gap-1.5 rounded-shape-large bg-surface-container-low px-5 py-4">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <code className="font-mono text-[14px] font-medium text-primary">{row.name}</code>
            {row.default && (
              <span className="flex items-baseline gap-1.5 text-label-medium text-on-surface-variant">
                default <code className="font-mono text-[12px] text-on-surface">{row.default}</code>
              </span>
            )}
          </div>
          {row.type && <code className="font-mono text-[12px] leading-5 text-on-surface">{row.type}</code>}
          <p className="text-body-medium text-pretty text-on-surface-variant">{rich(row.description)}</p>
        </li>
      ))}
    </ul>
  );
}

/** Component example, on a flat tonal tile like the landing page's component grid. */
export function Preview({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div data-md-skip="" className={cn("relative rounded-shape-extra-large bg-surface-container-low px-6 py-8 sm:p-10", className)}>
      {children}
    </div>
  );
}

/** A grid of flat link tiles: index number, title, one line of description. */
export function LinkTiles({ items }: { items: { href: string; title: string; description: string }[] }) {
  return (
    <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((item) => (
        <li key={item.href}>
          <Link
            href={item.href}
            className="state-layer focus-ring flex h-full flex-col rounded-shape-extra-large bg-surface-container-low p-5"
          >
            <span className="flex flex-col gap-1">
              <span className="font-display text-title-large font-semibold tracking-tight text-on-surface">{item.title}</span>
              <span className="text-body-medium text-on-surface-variant">{item.description}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
