import Link from "next/link";
import { BlockSource } from "@/components/block-viewer";
import { Code } from "@/components/code";
import { DocGuides, DocInstall, DocLines, DocProps } from "@/components/docs/component-doc";
import { H2, P, rich } from "@/components/docs/prose";
import { blockDocs } from "@/lib/block-docs";
import { blockEntry } from "@/lib/block-files";
import type { BlockMeta } from "@/lib/blocks";
import { titles } from "@/lib/site";
import { manifest } from "@expressive/manifest";

/** A block's documentation, under its preview. A block without written docs still has its install command and source. */
export function BlockDoc({ block }: { block: BlockMeta }) {
  const doc = blockDocs[block.slug];
  const item = manifest.find(({ name, type }) => name === block.slug && type === "block")!;
  return (
    <>
      {doc && <P>{rich(doc.overview)}</P>}
      <DocLines title="What’s in it" lines={doc?.features} />

      <H2>Installation</H2>
      <DocInstall item={item} />

      <H2>Usage</H2>
      <Code code={doc?.usage ?? `import { ${block.exportName} } from "@/${block.displayPath.slice(0, -4)}";\n\nexport default function Page() {\n  return <${block.exportName} />;\n}`} />

      {doc && (
        <>
          <DocGuides guides={doc.guides} />
          <DocProps props={doc.props} />
          <DocLines title="Accessibility" lines={doc.accessibility} />
          <DocLines title="Notes" lines={doc.notes} />
        </>
      )}

      <H2>Built with</H2>
      <ul data-pagefind-ignore="all" className="flex flex-wrap gap-1.5">
        {block.components.map((slug) => (
          <li key={slug}>
            <Link href={`/docs/components/${slug}`} prefetch={false} className="state-layer focus-ring block rounded-full bg-on-surface/5 px-3.5 py-2 text-sm font-medium transition-colors hover:bg-on-surface/10">
              {titles[slug] ?? slug}
            </Link>
          </li>
        ))}
      </ul>

      <H2>Source</H2>
      <P>Every file the CLI writes into your project, with the default import paths. They&apos;re yours to change.</P>
      <BlockSource block={blockEntry(block)} />
    </>
  );
}
