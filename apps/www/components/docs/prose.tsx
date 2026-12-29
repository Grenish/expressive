import Image from "next/image";
import Link from "next/link";
import { CopyPage } from "@/components/copy-page";
import { Icon } from "@/components/icons";
import { JsonLd } from "@/components/seo/json-ld";
import { spec } from "@/components/landing/tokens";
import { OnThisPage } from "@/components/docs/toc";
import { Specimen } from "@/components/docs/specimen";
import { StatusBadge } from "@/components/docs/status-badge";
import type { DocStatus } from "@/lib/site";
import { type NavLink, neighbours, sectionOf, sectionArt } from "@/lib/docs-nav";
import { PAGES, markdownPath, pageJsonLd } from "@/lib/seo";
import { Shape } from "@/registry/components/shape";
import { cn } from "@/registry/lib/utils";

const slug = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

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
  actions,
  shortcuts,
  specs,
  preview,
  statuses,
  children,
}: {
  href: string;
  eyebrow?: string;
  title: string;
  /** Shown beside the title. */
  statuses?: DocStatus[];
  lead: React.ReactNode;
  actions?: React.ReactNode;
  shortcuts?: React.ReactNode;
  /** Short facts shown as a spec strip under the lead, e.g. a component's files and install command. */
  specs?: [label: string, value: React.ReactNode][];
  /** A live example, shown on the specimen canvas under the header. */
  preview?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { prev, next } = neighbours(href);
  const seo = PAGES[href];
  const section = sectionOf(href);
  const art = section && sectionArt[section.title];
  // Search indexes only the article (data-pagefind-body); the Markdown copy drops anything marked data-md-skip.
  return (
    <article
      className="flex min-w-0 flex-col"
      data-pagefind-body=""
      data-pagefind-filter={seo?.section ? `section:${seo.section}` : undefined}
    >
      {seo && <JsonLd data={pageJsonLd(href)} />}
      <header className={cn("relative isolate flex flex-col gap-4 overflow-hidden rounded-[1.75rem] p-5 sm:rounded-[2.25rem] sm:p-8 lg:p-9", art?.surface)}>
        <div className="flex flex-wrap items-center justify-between gap-2" data-pagefind-ignore="all" data-md-skip="">
          <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm font-semibold">
            {href !== "/docs" && (
              <>
                <Link href="/docs" prefetch={false} className="focus-ring rounded-sm opacity-70 hover:opacity-100">Docs</Link>
                <span aria-hidden="true" className="opacity-40">/</span>
              </>
            )}
            {art && <Shape name={art.current} className={cn("size-4", art.color)} />}
            {eyebrow}
          </nav>
          {seo && <CopyPage href={markdownPath(href)} className="bg-white/55 text-inherit dark:bg-black/20" />}
        </div>
        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_17%] items-center gap-3 sm:grid-cols-[minmax(0,1fr)_24%] sm:gap-x-6 sm:pe-[3%]">
          <div className="min-w-0 sm:self-end">
            <h1 className={cn(
              "font-display font-extrabold tracking-[-0.02em] text-balance wrap-anywhere",
              href === "/docs" ? "text-[clamp(2rem,7vw,5.25rem)]" : "text-[clamp(2rem,5vw,4.25rem)]",
              "leading-[1.02]",
            )}>
              {title}
            </h1>
            {statuses && statuses.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5" data-md-skip="">
                {statuses.map((status) => <StatusBadge key={status} status={status} size="md" />)}
              </div>
            )}
          </div>
          {art?.sculpture && (
            <div aria-hidden="true" data-md-skip="" className="relative col-start-2 row-start-1 aspect-square w-full max-w-44 justify-self-center sm:row-span-2">
              <Image
                src={`/landing/${art.sculpture}.webp`} width={660} height={660} alt="" unoptimized draggable={false}
                className="size-full select-none motion-safe:transition-transform motion-safe:spring-spatial-slow motion-safe:hover:scale-110 motion-safe:hover:rotate-12"
              />
              <Image src="/landing/bead.webp" width={180} height={180} alt="" unoptimized className="absolute -left-[12%] top-0 w-[19%]" />
              <Image src="/landing/glint.webp" width={660} height={660} alt="" unoptimized className="absolute -right-[16%] bottom-0 w-[31%]" />
            </div>
          )}
          <p className="col-span-full max-w-xl text-base leading-snug tracking-[-0.015em] text-pretty text-current/80 sm:col-span-1 sm:self-start sm:text-lg">
            {lead}
          </p>
        </div>
        {actions}
      </header>
      {shortcuts}
      <DocsBody prev={prev} next={next}>
        {specs && (
          <dl
            data-pagefind-ignore="all"
            data-md-skip=""
            className="grid rounded-3xl bg-on-surface/5 px-5 py-2 divide-on-surface/10 max-sm:divide-y sm:grid-flow-col sm:auto-cols-fr sm:divide-x"
          >
            {specs.map(([label, value]) => (
              <div key={label} className="flex min-w-0 items-baseline gap-4 py-2.5 sm:flex-col sm:gap-1 sm:px-4 sm:py-3 sm:first:ps-0 sm:last:pe-0">
                <dt className={cn(spec, "w-24 shrink-0 text-on-surface-variant sm:w-auto")}>{label}</dt>
                <dd className="font-mono text-[13px] leading-5 break-words text-on-surface">{value}</dd>
              </div>
            ))}
          </dl>
        )}
        {preview}
        <div className="flex flex-col gap-5">{children}</div>
      </DocsBody>
    </article>
  );
}

/** Shared reading column, section index and pagination for guides and shader references. */
export function DocsBody({ children, prev, next, top }: {
  children: React.ReactNode;
  prev?: NavLink;
  next?: NavLink;
  top?: string;
}) {
  return (
    <div className="mt-8 grid min-w-0 gap-8 xl:grid-cols-[minmax(0,1fr)_13rem] xl:gap-9">
      <div className="mx-auto flex w-full min-w-0 max-w-3xl flex-col gap-8">
        {children}
        {(prev || next) && (
          <nav
            aria-label="Pagination"
            data-pagefind-ignore="all"
            data-md-skip=""
            className="mt-6 grid gap-3 border-t border-on-surface/10 pt-8 pb-12 sm:grid-cols-2"
          >
            {prev && <PageLink link={prev} direction="previous" />}
            {next && <PageLink link={next} direction="next" />}
          </nav>
        )}
      </div>
      <aside data-pagefind-ignore="all" data-md-skip="" className="sticky top-28 hidden max-h-[calc(100dvh-8rem)] self-start overflow-y-auto [scrollbar-width:none] xl:block [&::-webkit-scrollbar]:hidden">
        <OnThisPage top={top} />
      </aside>
    </div>
  );
}

/** A previous/next link: a card with its direction and title. */
function PageLink({ link, direction }: { link: NavLink; direction: "previous" | "next" }) {
  const isNext = direction === "next";
  return (
    <Link
      href={link.href}
      className={cn(
        "focus-ring group flex flex-col gap-1 rounded-3xl bg-on-surface/5 px-5 py-4 transition-colors hover:bg-on-surface/10",
        isNext && "sm:col-start-2 sm:items-end sm:text-right",
      )}
    >
      <span className="flex items-center gap-1.5 text-label-medium text-on-surface-variant">
        {!isNext && <Icon name="arrow" className="size-3.5 rotate-180 transition-transform spring-spatial-fast group-hover:-translate-x-0.5" />}
        {isNext ? "Next" : "Previous"}
        {isNext && <Icon name="arrow" className="size-3.5 transition-transform spring-spatial-fast group-hover:translate-x-0.5" />}
      </span>
      <span className="font-display text-lg font-bold tracking-tight">{link.title}</span>
    </Link>
  );
}

/** Section heading with a hover anchor; "On this page" lists these. */
export function H2({ children }: { children: string }) {
  const id = slug(children);
  return (
    <h2 id={id} className="group mt-9 scroll-mt-28 font-display text-[1.75rem] leading-tight font-extrabold tracking-[-0.02em] sm:text-[2rem] first:mt-0">
      <a href={`#${id}`} className="focus-ring relative rounded-shape-small">
        {children}
        <span
          aria-hidden="true"
          data-md-skip=""
          data-pagefind-ignore=""
          className="ml-2 font-sans text-title-medium text-outline opacity-0 transition-opacity group-hover:opacity-100"
        >
          #
        </span>
      </a>
    </h2>
  );
}

export function H3({ children }: { children: string }) {
  return (
    <h3 id={slug(children)} className="mt-4 scroll-mt-28 font-display text-title-large font-semibold tracking-tight text-on-surface">
      {children}
    </h3>
  );
}

export function P({ children }: { children: React.ReactNode }) {
  return <p className="max-w-3xl text-base leading-relaxed text-current/85 [&_strong]:text-on-surface">{children}</p>;
}

export function C({ children }: { children: React.ReactNode }) {
  return <code className="rounded-md bg-on-surface/7 px-1.5 py-0.5 font-mono text-[0.875em] text-on-surface">{children}</code>;
}

export function List({ children }: { children: React.ReactNode }) {
  return <ul className="flex max-w-3xl list-disc flex-col gap-2 pl-6 text-base leading-relaxed text-current/85 marker:text-primary [&_strong]:text-on-surface">{children}</ul>;
}

export function Callout({ title, tone = "info", children }: { title?: string; tone?: "info" | "warning"; children: React.ReactNode }) {
  const warning = tone === "warning";
  return (
    <aside
      className={cn(
        "flex max-w-3xl gap-3 rounded-shape-medium border px-4 py-3.5 text-body-medium",
        "border-on-surface/10 bg-on-surface/4",
        warning ? "text-on-surface" : "text-on-surface-variant",
      )}
    >
      <Icon name="info" className={cn("mt-0.5 size-5 shrink-0", warning ? "text-error" : "text-primary")} />
      <div className="flex flex-col gap-1">
        {title && <strong className="text-title-small text-on-surface">{title}</strong>}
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

/** Props as a reference table: the name, its type with what it does underneath, and the default. */
export function PropsTable({ rows }: { rows: PropRow[] }) {
  return (
    <div className="overflow-x-auto rounded-3xl border border-on-surface/10">
      <table className="w-full min-w-[34rem] border-collapse text-left">
        <thead className="bg-on-surface/5">
          <tr className={cn(spec, "text-on-surface-variant")}>
            <th scope="col" className="w-[28%] px-4 py-2.5 font-normal">
              Prop
            </th>
            <th scope="col" className="px-4 py-2.5 font-normal">
              Type
            </th>
            <th scope="col" className="w-[18%] px-4 py-2.5 font-normal">
              Default
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-outline-variant/60 border-t border-outline-variant/70">
          {rows.map((row) => (
            <tr key={row.name} className="align-top">
              <th scope="row" className="px-4 py-3.5 font-normal">
                <code className="font-mono text-[13px] font-medium break-words text-primary">{row.name}</code>
              </th>
              <td className="px-4 py-3.5">
                <div className="flex flex-col gap-1.5">
                  {row.type && <code className="font-mono text-[12.5px] leading-5 break-words text-on-surface">{row.type}</code>}
                  <p className="text-body-medium text-pretty text-on-surface-variant">{rich(row.description)}</p>
                </div>
              </td>
              <td className="px-4 py-3.5">
                {row.default ? <code className="font-mono text-[12.5px] leading-5 break-words text-on-surface">{row.default}</code> : <span className="text-outline">—</span>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** An inline example on the specimen canvas (dot grid, light/dark toggle). */
export function Preview({ children, className, label }: { children: React.ReactNode; className?: string; label?: string }) {
  return (
    <Specimen label={label} className={className}>
      {children}
    </Specimen>
  );
}

/** A grid of link cards: title, one line of description, an arrow that nudges on hover. */
export function LinkTiles({ items }: { items: { href: string; title: string; description: string }[] }) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {items.map((item) => (
        <li key={item.href}>
          <Link
            href={item.href}
            prefetch={false}
            className="focus-ring group flex h-full flex-col gap-1 rounded-3xl bg-on-surface/5 px-5 py-4 transition-colors hover:bg-on-surface/10"
          >
            <span className="flex items-center justify-between gap-2 font-display text-lg font-bold tracking-tight">
              {item.title}
              <Icon name="arrow" className="size-4 shrink-0 text-on-surface-variant transition-transform spring-spatial-fast group-hover:translate-x-0.5" />
            </span>
            <span className="text-body-small text-pretty text-on-surface-variant">{item.description}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
