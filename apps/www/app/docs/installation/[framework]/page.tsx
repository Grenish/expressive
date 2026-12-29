import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Code } from "@/components/code";
import { FrameworkLogo } from "@/components/docs/framework-cards";
import { InstallMethods } from "@/components/docs/install-methods";
import { Callout, DocsPage, H2, List, P, rich } from "@/components/docs/prose";
import { Icon } from "@/components/icons";
import { PackageCommand } from "@/components/package-command";
import { FRAMEWORK_GUIDES, getFrameworkGuide } from "@/lib/install-guides";
import { pageMetadata } from "@/lib/seo";
import { cn } from "@/registry/lib/utils";

export const dynamicParams = false;

export function generateStaticParams() {
  return FRAMEWORK_GUIDES.map((guide) => ({ framework: guide.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ framework: string }>;
}): Promise<Metadata> {
  const { framework } = await params;
  const guide = getFrameworkGuide(framework);
  if (!guide) return {};
  return pageMetadata(`/docs/installation/${guide.slug}`);
}

export default async function FrameworkInstallationPage({
  params,
}: {
  params: Promise<{ framework: string }>;
}) {
  const { framework } = await params;
  const guide = getFrameworkGuide(framework);
  if (!guide) notFound();

  const index = FRAMEWORK_GUIDES.findIndex((item) => item.slug === guide.slug);
  const prevGuide = index > 0 ? FRAMEWORK_GUIDES[index - 1] : undefined;
  const nextGuide = index < FRAMEWORK_GUIDES.length - 1 ? FRAMEWORK_GUIDES[index + 1] : undefined;
  const href = `/docs/installation/${guide.slug}`;

  return (
    <DocsPage
      href={href}
      eyebrow="Installation"
      title={guide.slug === "manual" ? "Manual installation" : `Install in ${guide.name}`}
      lead={guide.lead}
      specs={[
        ["Framework", guide.name],
        ["CSS entry", guide.cssEntry],
        ["Components", guide.componentsDir],
        ["RSC", guide.rsc],
      ]}
    >
      {/* Quick framework switcher */}
      <nav
        aria-label="Framework installation guides"
        data-md-skip=""
        data-pagefind-ignore="all"
        className="flex flex-wrap items-center gap-1.5"
      >
        <Link
          href="/docs/installation"
          prefetch={false}
          className="state-layer focus-ring inline-flex h-8 items-center gap-1.5 rounded-shape-full border border-outline-variant/70 bg-surface-container-low px-3 text-label-medium text-on-surface-variant hover:border-outline hover:text-on-surface"
        >
          <Icon name="back" className="size-3.5" />
          All frameworks
        </Link>
        {FRAMEWORK_GUIDES.map((item) => {
          const active = item.slug === guide.slug;
          return (
            <Link
              key={item.slug}
              href={`/docs/installation/${item.slug}`}
              prefetch={false}
              aria-current={active ? "page" : undefined}
              className={cn(
                "state-layer focus-ring inline-flex h-8 items-center gap-1.5 rounded-shape-full px-3 text-label-medium transition-colors spring-effects-fast",
                active
                  ? "bg-primary text-on-primary"
                  : "border border-outline-variant/70 bg-surface-container-low text-on-surface-variant hover:border-outline hover:text-on-surface",
              )}
            >
              <FrameworkLogo slug={item.slug} className="size-3.5" />
              {item.name}
            </Link>
          );
        })}
      </nav>

      {guide.callout && (
        <Callout title={guide.callout.title}>{rich(guide.callout.body)}</Callout>
      )}

      {guide.steps.map((step, i) => (
        <section key={step.title} className="mt-6 flex flex-col gap-4 first:mt-2">
          <H2>{`${i + 1}. ${step.title}`}</H2>
          {step.description && <P>{rich(step.description)}</P>}

          {step.installMethods && (
            <InstallMethods
              expressive={
                <>
                  <PackageCommand args={step.installMethods.expressiveArgs} />
                  {step.installMethods.expressiveNote && <P>{rich(step.installMethods.expressiveNote)}</P>}
                </>
              }
              shadcn={
                <>
                  <PackageCommand tool="shadcn" args={step.installMethods.shadcnArgs} />
                  {step.installMethods.shadcnNote && <P>{rich(step.installMethods.shadcnNote)}</P>}
                </>
              }
            />
          )}

          {step.packageCommand && (
            <PackageCommand tool={step.packageCommand.tool} args={step.packageCommand.args} />
          )}

          {step.codes?.map((block, i) => (
            <Code key={`${step.title}-${i}`} title={block.title} lang={block.lang} code={block.code} />
          ))}

          {step.bullets && (
            <List>
              {step.bullets.map((item) => (
                <li key={item}>{rich(item)}</li>
              ))}
            </List>
          )}

          {step.callout && (
            <Callout title={step.callout.title} tone={step.callout.tone}>
              {rich(step.callout.body)}
            </Callout>
          )}
        </section>
      ))}

      {/* Previous / Next framework pagination */}
      <nav
        aria-label="Pagination"
        data-pagefind-ignore="all"
        data-md-skip=""
        className="mt-12 grid gap-3 border-t border-outline-variant/60 pt-8 pb-12 sm:grid-cols-2"
      >
        <Link
          href={prevGuide ? `/docs/installation/${prevGuide.slug}` : "/docs/installation"}
          className="focus-ring group flex flex-col gap-1 rounded-shape-medium border border-outline-variant/70 px-4 py-3.5 transition-colors hover:border-outline hover:bg-surface-container-low"
        >
          <span className="flex items-center gap-1.5 text-label-medium text-on-surface-variant">
            <Icon name="arrow" className="size-3.5 rotate-180 transition-transform spring-spatial-fast group-hover:-translate-x-0.5" />
            Previous
          </span>
          <span className="text-title-medium text-on-surface">{prevGuide ? prevGuide.name : "Installation overview"}</span>
        </Link>
        <Link
          href={nextGuide ? `/docs/installation/${nextGuide.slug}` : "/docs/cli"}
          className="focus-ring group flex flex-col gap-1 rounded-shape-medium border border-outline-variant/70 px-4 py-3.5 transition-colors hover:border-outline hover:bg-surface-container-low sm:items-end sm:text-right"
        >
          <span className="flex items-center gap-1.5 text-label-medium text-on-surface-variant">
            Next
            <Icon name="arrow" className="size-3.5 transition-transform spring-spatial-fast group-hover:translate-x-0.5" />
          </span>
          <span className="text-title-medium text-on-surface">{nextGuide ? nextGuide.name : "CLI reference"}</span>
        </Link>
      </nav>
    </DocsPage>
  );
}
