import { JsonLd } from "@/components/seo/json-ld";
import { PAGES, pageJsonLd, pageMetadata } from "@/lib/seo";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BlockViewer } from "@/components/block-viewer";
import { BlockDoc } from "@/components/docs/block-doc";
import { DocsBody } from "@/components/docs/prose";
import { PackageCommand } from "@/components/package-command";
import { BLOCKS, blockGallery } from "@/lib/blocks";

export const dynamicParams = false;

export function generateStaticParams() {
  return BLOCKS.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  if (!BLOCKS.some((block) => block.slug === slug)) notFound();
  return pageMetadata(`/blocks/${slug}`);
}

export default async function BlockPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const index = blockGallery.findIndex((block) => block.slug === slug);
  if (index < 0) notFound();
  const at = (offset: number) => blockGallery[(index + offset + blockGallery.length) % blockGallery.length]!;
  const block = at(0);
  const reference = ({ title, slug }: typeof block) => ({ title, href: `/blocks/${slug}#docs` });
  return (
    <>
      <JsonLd data={pageJsonLd(`/blocks/${slug}`)} />
      <BlockViewer
        key={block.slug}
        block={block}
        lead={PAGES[`/blocks/${slug}`]!.og.subtitle}
        install={<PackageCommand args={`add ${slug}`} />}
        previous={at(-1)}
        next={at(1)}
        docs={
          <DocsBody prev={reference(at(-1))} next={reference(at(1))} top="#docs">
            <div className="flex flex-col gap-5">
              <BlockDoc block={block} />
            </div>
          </DocsBody>
        }
      />
    </>
  );
}
