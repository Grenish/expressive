import Link from "next/link";
import { CopyPage } from "@/components/copy-page";
import { Icon } from "@/components/icons";
import { JsonLd } from "@/components/seo/json-ld";
import { spec } from "@/components/landing/tokens";
import { Specimen } from "@/components/docs/specimen";
import { StatusBadge } from "@/components/docs/status-badge";
import type { DocStatus } from "@/lib/site";
import { type NavLink, neighbours, sectionOf, sectionShapes } from "@/lib/docs-nav";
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
  specs,
  preview,
  status,
  children,
}: {
  href: string;
  eyebrow?: string;
  title: string;
  /** Shown beside the title. */
  status?: DocStatus;
  lead: React.ReactNode;
  /** Short facts shown as a spec strip under the lead, e.g. a component's files and install command. */
  specs?: [label: string, value: React.ReactNode][];
  /** A live example, shown on the specimen canvas under the header. */
  preview?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { prev, next } = neighbours(href);
  const seo = PAGES[href];
  const section = sectionOf(href);
  const mark = section ? sectionShapes[section.title]?.[1] : undefined;
  // Search indexes only the article (data-pagefind-body); the Markdown copy drops anything marked data-md-skip.
  return (
    <article
      className="flex min-w-0 flex-col"
      data-pagefind-body=""
      data-pagefind-filter={seo?.section ? `section:${seo.section}` : undefined}
    >
      {seo && <JsonLd data={pageJsonLd(href)} />}
      <header className="flex flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-2" data-pagefind-ignore="all" data-md-skip="">
          <nav aria-label="Breadcrumb">
            <ol className="flex flex-wrap items-center gap-2 text-label-large text-on-surface-variant">
              {mark && <Shape name={mark} className="size-4 text-primary" />}
              {href !== "/docs" && (
                <li className="flex items-center gap-2">
                  <Link href="/docs" className="focus-ring rounded-shape-extra-small hover:text-on-surface">
                    Docs
                  </Link>
                  <span aria-hidden="true" className="text-outline">
                    /
                  </span>
                </li>
              )}
              {eyebrow && <li className="text-on-surface">{eyebrow}</li>}
            </ol>
          </nav>
          {seo && <CopyPage href={markdownPath(href)} className="-me-2" />}
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <h1 className="font-display text-[clamp(2.25rem,4.4vw,3.25rem)] leading-[1.02] font-bold tracking-[-0.035em] text-balance text-on-surface">
            {title}
          </h1>
          {status && <StatusBadge status={status} size="md" className="mt-1" data-md-skip="" />}
        </div>
        <p className="max-w-2xl text-[1.125rem] leading-7 text-pretty text-on-surface-variant">{lead}</p>
        {specs && (
          <dl
            data-pagefind-ignore="all"
            data-md-skip=""
            className="mt-1 grid divide-outline-variant/60 border-y border-outline-variant/60 max-sm:divide-y sm:grid-flow-col sm:auto-cols-fr sm:divide-x"
          >
            {specs.map(([label, value]) => (
              <div key={label} className="flex min-w-0 items-baseline gap-4 py-2.5 sm:flex-col sm:gap-1 sm:px-4 sm:py-3 sm:first:ps-0 sm:last:pe-0">
                <dt className={cn(spec, "w-24 shrink-0 text-on-surface-variant sm:w-auto")}>{label}</dt>
                <dd className="font-mono text-[13px] leading-5 break-words text-on-surface">{value}</dd>
              </div>
            ))}
          </dl>
        )}
      </header>
      {preview && (
        <div className="mt-8">
          <Specimen>{preview}</Specimen>
        </div>
      )}
      <div className="flex flex-col gap-5 pt-10">{children}</div>
      {(prev || next) && (
        <nav
          aria-label="Pagination"
          data-pagefind-ignore="all"
          data-md-skip=""
          className="mt-16 grid gap-3 border-t border-outline-variant/60 pt-8 pb-12 sm:grid-cols-2"
        >
          {prev && <PageLink link={prev} direction="previous" />}
          {next && <PageLink link={next} direction="next" />}
        </nav>
      )}
    </article>
  );
}

/** A previous/next link: a hairline card with its direction and title. */
function PageLink({ link, direction }: { link: NavLink; direction: "previous" | "next" }) {
  const isNext = direction === "next";
  return (
    <Link
      href={link.href}
      className={cn(
        "focus-ring group flex flex-col gap-1 rounded-shape-medium border border-outline-variant/70 px-4 py-3.5 transition-colors hover:border-outline hover:bg-surface-container-low",
        isNext && "sm:col-start-2 sm:items-end sm:text-right",
      )}
    >
      <span className="flex items-center gap-1.5 text-label-medium text-on-surface-variant">
        {!isNext && <Icon name="arrow" className="size-3.5 rotate-180 transition-transform spring-spatial-fast group-hover:-translate-x-0.5" />}
        {isNext ? "Next" : "Previous"}
        {isNext && <Icon name="arrow" className="size-3.5 transition-transform spring-spatial-fast group-hover:translate-x-0.5" />}
      </span>
      <span className="text-title-medium text-on-surface">{link.title}</span>
    </Link>
  );
}

/** Section heading with a hover anchor; "On this page" lists these. */
export function H2({ children }: { children: string }) {
  const id = slug(children);
  return (
    <h2 id={id} className="group mt-12 scroll-mt-24 font-display text-headline-small font-bold tracking-[-0.02em] text-on-surface first:mt-0">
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
    <h3 id={slug(children)} className="mt-4 scroll-mt-24 font-display text-title-large font-semibold tracking-tight text-on-surface">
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
  return <ul className="flex max-w-3xl list-disc flex-col gap-2 pl-6 text-body-large text-on-surface-variant marker:text-outline [&_strong]:text-on-surface">{children}</ul>;
}

export function Callout({ title, tone = "info", children }: { title?: string; tone?: "info" | "warning"; children: React.ReactNode }) {
  const warning = tone === "warning";
  return (
    <aside
      className={cn(
        "flex max-w-3xl gap-3 rounded-shape-medium border px-4 py-3.5 text-body-medium",
        "border-outline-variant/70 bg-surface-container-low",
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
    <div className="overflow-x-auto rounded-shape-medium border border-outline-variant/70">
      <table className="w-full min-w-[34rem] border-collapse text-left">
        <thead className="bg-surface-container-low">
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

/** A grid of hairline link cards: title, one line of description, an arrow that nudges on hover. */
export function LinkTiles({ items }: { items: { href: string; title: string; description: string }[] }) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((item) => (
        <li key={item.href}>
          <Link
            href={item.href}
            className="focus-ring group flex h-full flex-col gap-1 rounded-shape-medium border border-outline-variant/70 px-4 py-3.5 transition-colors hover:border-outline hover:bg-surface-container-low"
          >
            <span className="flex items-center justify-between gap-2 text-title-medium text-on-surface">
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
