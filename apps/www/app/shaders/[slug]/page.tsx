import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ShaderViewer, type ShaderSlug } from "@/components/shader-lab";
import { ComponentDoc } from "@/components/docs/component-doc";
import { DocsBody, rich } from "@/components/docs/prose";
import { PackageCommand } from "@/components/package-command";
import { PAGES, fullTitle } from "@/lib/seo";
import { manifest } from "@expressive/manifest";
import { shaders, titles } from "@/lib/site";

export const dynamicParams = false;

export function generateStaticParams() {
  return shaders.map((slug) => ({ slug }));
}

const info = (slug: string) => ({
  slug: slug as ShaderSlug,
  title: titles[slug] ?? slug,
  tagline: PAGES[`/shaders/${slug}`]?.og.subtitle ?? "",
});

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const page = PAGES[`/shaders/${slug}`];
  if (!page) return {};
  const title = fullTitle(page);
  return {
    title: page.title,
    description: page.description,
    alternates: { canonical: page.path },
    openGraph: { type: "article", url: page.path, title, description: page.description },
    twitter: { card: "summary_large_image", title, description: page.description },
  };
}

export default async function ShaderPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const index = shaders.indexOf(slug);
  if (index < 0) notFound();
  const at = (offset: number) => info(shaders[(index + offset + shaders.length) % shaders.length]!);
  const { title, tagline } = info(slug);
  const previous = at(-1);
  const next = at(1);
  const reference = (item: typeof next) => ({ title: item.title, href: `/shaders/${item.slug}#docs` });
  const description = manifest.find((item) => item.name === slug)?.description ?? "";
  return (
    <ShaderViewer
      slug={slug as ShaderSlug}
      title={title}
      tagline={tagline}
      lead={rich(description)}
      install={<PackageCommand args={`add ${slug}`} />}
      docs={
        <DocsBody prev={reference(previous)} next={reference(next)} top="#docs">
          <div className="flex flex-col gap-5">
            <ComponentDoc slug={slug} related={false} />
          </div>
        </DocsBody>
      }
      previous={previous}
      next={next}
    />
  );
}
