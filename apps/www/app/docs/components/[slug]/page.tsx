import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Code } from "@/components/code";
import { Specimen } from "@/components/docs/specimen";
import { Demo, type DemoName } from "@/components/demos";
import { ComponentDoc } from "@/components/docs/component-doc";
import { DocsPage, rich } from "@/components/docs/prose";
import { componentDocs } from "@/lib/component-docs";
import { PAGES, pageMetadata } from "@/lib/seo";
import { componentStatuses, components, groups, titles } from "@/lib/site";

// Every component page is built ahead. Any other name is a 404, without rendering anything.
export const dynamicParams = false;

export function generateStaticParams() {
  return components.map((item) => ({ slug: item.name }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  return PAGES[`/docs/components/${slug}`] ? pageMetadata(`/docs/components/${slug}`) : {};
}

export default async function ComponentPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const item = components.find((component) => component.name === slug);
  const doc = componentDocs[slug];
  if (!item || !doc) notFound();

  const group = groups.find((g) => g.items.includes(slug))?.title;

  return (
    <DocsPage
      href={`/docs/components/${slug}`}
      eyebrow={group}
      title={titles[slug] ?? slug}
      lead={rich(item.description)}
      statuses={componentStatuses(slug)}
      preview={
        <Specimen usage={<Code code={doc.usage} scroll className="rounded-none!" />}>
          <Demo name={slug as DemoName} />
        </Specimen>
      }
    >
      <ComponentDoc slug={slug} />
    </DocsPage>
  );
}
