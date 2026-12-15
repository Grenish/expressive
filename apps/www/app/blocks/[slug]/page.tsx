import { JsonLd } from "@/components/seo/json-ld";
import { pageJsonLd, pageMetadata } from "@/lib/seo";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BlockFullViewer } from "@/components/blocks-gallery";
import { BLOCKS, getBlock } from "@/lib/blocks";
import { blockEntry } from "@/lib/block-files";

export const dynamicParams = false;

export function generateStaticParams() {
  return BLOCKS.map((block) => ({ slug: block.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  if (!getBlock(slug)) notFound();
  return pageMetadata(`/blocks/${slug}`);
}

export default async function BlockPreviewPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const index = BLOCKS.findIndex((item) => item.slug === slug);
  if (index < 0) notFound();

  const block = BLOCKS[index]!;
  const entry = blockEntry(block);
  const prev = BLOCKS[(index - 1 + BLOCKS.length) % BLOCKS.length]!;
  const next = BLOCKS[(index + 1) % BLOCKS.length]!;

  return (
    <>
      <JsonLd data={pageJsonLd(`/blocks/${slug}`)} />
      <BlockFullViewer
        key={block.slug}
        block={entry}
        previous={{ slug: prev.slug, title: prev.title }}
        next={{ slug: next.slug, title: next.title }}
      />
    </>
  );
}
