import type { Metadata } from "next";
import { BlockFrame } from "@/components/block-frame";
import { BLOCKS, type BlockSlug, getBlock } from "@/lib/blocks";

/*
 * A block with nothing around it. The block's page shows this in an iframe, so
 * its dialogs, sheets and menus stay inside the frame, and at phone size it
 * really is on a phone-sized screen.
 */

export const dynamicParams = false;

export function generateStaticParams() {
  return BLOCKS.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  return { title: getBlock(slug)?.title, robots: { index: false }, alternates: { canonical: `/blocks/${slug}` } };
}

export default async function BlockFramePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <BlockFrame slug={slug as BlockSlug} />;
}
