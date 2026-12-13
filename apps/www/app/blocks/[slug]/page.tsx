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
  const block = getBlock(slug);
  if (!block) return {};
  return {
    title: `${block.title} block`,
    description: block.description,
    alternates: { canonical: `/blocks/${block.slug}` },
    openGraph: {
      url: `/blocks/${block.slug}`,
      title: `${block.title} block · Expressive`,
      description: block.description,
    },
  };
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
    <BlockFullViewer
      key={block.slug}
      block={entry}
      previous={{ slug: prev.slug, title: prev.title }}
      next={{ slug: next.slug, title: next.title }}
    />
  );
}
