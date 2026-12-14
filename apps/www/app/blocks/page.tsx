import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { Metadata } from "next";
import Link from "next/link";
import { BlocksGallery, type BlockEntry } from "@/components/blocks-gallery";
import { ArrowUpRightIcon } from "@phosphor-icons/react/ssr";
import { BlockStack, Collection } from "@/components/collection";
import { collectionAction, collectionTitle } from "@/components/landing/tokens";
import { Icon } from "@/components/icons";
import { BLOCKS, type BlockMeta } from "@/lib/blocks";
import { highlight } from "@/lib/highlight";
import { GITHUB_URL } from "@/lib/links";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata("/blocks");

function rewriteForUser(source: string) {
  return source
    .replaceAll("@/registry/tokens/", "@/lib/expressive/tokens/")
    .replaceAll("@/registry/lib/", "@/lib/expressive/")
    .replaceAll("@/registry/components/", "@/components/expressive/");
}

function usageSnippet(block: BlockMeta) {
  return `import { ${block.exportName} } from "@/components/expressive/blocks/${block.slug}";\n\nexport default function Page() {\n  return <${block.exportName} />;\n}`;
}

async function loadBlocks(): Promise<BlockEntry[]> {
  return Promise.all(
    BLOCKS.map(async (block) => {
      const raw = await readFile(join(process.cwd(), "../../packages/registry/src", block.sourcePath), "utf8");
      const code = rewriteForUser(raw).trimEnd();
      const usage = usageSnippet(block);
      const [highlightedCode, highlightedUsage] = await Promise.all([highlight(code, "tsx"), highlight(usage, "tsx")]);
      return { ...block, code, highlightedCode, usage, highlightedUsage };
    }),
  );
}

export default async function BlocksPage() {
  const entries = await loadBlocks();

  return (
    <Collection index>
      <header className="relative isolate overflow-hidden rounded-[2rem] bg-[#ffdfeb] px-6 py-8 text-[#561332] sm:rounded-[2.5rem] sm:p-11 lg:px-16 lg:py-12 dark:bg-[#40162b] dark:text-[#ffdfeb]">
        <h1 className={collectionTitle}>Blocks</h1>
        <p className="mt-4 max-w-[28rem] text-base leading-snug text-pretty opacity-80 sm:w-[55%] sm:text-xl">
          Ready-to-use screens built with Expressive. Try each layout, change its theme, and copy the source.
        </p>
        <div className="mt-6 flex flex-wrap gap-2">
          <Link href="/docs/installation" className={`${collectionAction} bg-[#561332] text-white hover:bg-[#771443] dark:bg-[#ffdfeb] dark:text-[#561332]`}>
            Get started <Icon name="arrow" className="size-4" />
          </Link>
          <a href={`${GITHUB_URL}/issues/new?template=block_request.yml`} className={`${collectionAction} bg-black/8 hover:bg-black/15 dark:bg-white/10 dark:hover:bg-white/15`}>
            Request a block <ArrowUpRightIcon weight="bold" aria-hidden className="size-4" />
          </a>
        </div>
        <BlockStack className="absolute right-[4%] bottom-0 -z-10 w-[43%] max-w-[32rem] max-sm:top-7 max-sm:w-[26%]" />
      </header>
      <BlocksGallery blocks={entries} />
    </Collection>
  );
}
