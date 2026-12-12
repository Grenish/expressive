import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BlockFullViewer, type BlockEntry } from "@/components/blocks-gallery";
import { BLOCKS, getBlock } from "@/lib/blocks";
import { highlight } from "@/lib/highlight";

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
  const raw = await readFile(join(process.cwd(), "../../packages/registry/src", block.sourcePath), "utf8");
  const code = raw
    .replaceAll("@/registry/tokens/", "@/lib/expressive/tokens/")
    .replaceAll("@/registry/lib/", "@/lib/expressive/")
    .replaceAll("@/registry/components/", "@/components/expressive/")
    .trimEnd();
  const usage = `import { ${block.exportName} } from "@/components/expressive/blocks/${block.slug}";\n\nexport default function Page() {\n  return <${block.exportName} />;\n}`;
  const [highlightedCode, highlightedUsage] = await Promise.all([highlight(code, "tsx"), highlight(usage, "tsx")]);

  const entry: BlockEntry = { ...block, code, highlightedCode, usage, highlightedUsage };
  const prev = BLOCKS[(index - 1 + BLOCKS.length) % BLOCKS.length]!;
  const next = BLOCKS[(index + 1) % BLOCKS.length]!;

  return (
    <BlockFullViewer
      block={entry}
      previous={{ slug: prev.slug, title: prev.title }}
      next={{ slug: next.slug, title: next.title }}
    />
  );
}
