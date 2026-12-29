"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUpRightIcon } from "@phosphor-icons/react/ssr";
import { Miniature, useNear } from "@/components/block-preview";
import { StatusBadge } from "@/components/docs/status-badge";
import { GalleryFilter } from "@/components/gallery-filter";
import { type BlockSlug, blockGallery, blockStatuses } from "@/lib/blocks";
import { sectionArt } from "@/lib/docs-nav";
import { cn } from "@/registry/lib/utils";

/** These are in the first HTML. The rest are drawn once they come near. */
const FIRST = 6;

const categories = [...new Set(blockGallery.map((block) => block.categoryLabel))];

function Tile({ slug, category, eager }: { slug: BlockSlug; category: string; eager: boolean }) {
  const { ref, near } = useNear<HTMLDivElement>("900px 0px", eager);
  return (
    <div
      ref={ref}
      data-md-skip=""
      data-pagefind-ignore="all"
      className={cn("@container relative aspect-[1.4] overflow-hidden rounded-[1.75rem] transition-[border-radius] spring-spatial-fast group-hover:rounded-[2.5rem]", sectionArt[category]!.surface)}
    >
      {/* Larger than the tile and cut off by it, so the text in it can be read. */}
      <div className="@container absolute top-[11%] left-[8%] h-full w-full motion-safe:transition-transform motion-safe:spring-spatial-default motion-safe:group-hover:-translate-x-[3%] motion-safe:group-hover:-translate-y-[4%]">
        {near && <Miniature slug={slug} zoom={1.3} className="rounded-tl-[2.5rem] shadow-elevation-5" />}
      </div>
    </div>
  );
}

export function BlocksGallery({ taglines }: { taglines: Record<string, string> }) {
  const [category, setCategory] = React.useState("All");
  const visible = blockGallery.filter((block) => category === "All" || block.categoryLabel === category);

  // The blocks used to be sections of this page. Old links to them (/blocks#music-player) go on.
  const router = useRouter();
  React.useEffect(() => {
    const follow = () => {
      const slug = window.location.hash.slice(1);
      if (blockGallery.some((block) => block.slug === slug)) router.replace(`/blocks/${slug}`);
    };
    follow();
    window.addEventListener("hashchange", follow);
    return () => window.removeEventListener("hashchange", follow);
  }, [router]);

  return (
    <div className="flex flex-col gap-6">
      <div data-md-skip="" data-pagefind-ignore="all" className="flex flex-wrap items-center justify-between gap-3">
        <GalleryFilter label="Block category" categories={categories} value={category} onChange={setCategory} />
        <span role="status" className="text-sm text-current/65">{visible.length} {visible.length === 1 ? "block" : "blocks"}</span>
      </div>
      <ul className="grid gap-x-5 gap-y-9 md:grid-cols-2 xl:grid-cols-3">
        {visible.map(({ slug, title, categoryLabel }, i) => {
          const status = blockStatuses[slug];
          return (
            <li key={slug} className="group relative min-w-0">
              <Tile slug={slug} category={categoryLabel} eager={i < FIRST} />
              <div className="mt-4 flex items-start justify-between gap-3 px-1">
                <div>
                  <h2 className="flex flex-wrap items-center gap-x-2 font-display text-2xl font-bold tracking-tight">
                    {/* Covers the whole tile. It can't go around it: the block inside has links of its own. */}
                    <Link href={`/blocks/${slug}`} prefetch={false} className="outline-none after:absolute after:inset-0 after:rounded-[1.75rem] focus-visible:after:outline-(length:--ex-focus-ring-width) focus-visible:after:outline-offset-4 focus-visible:after:outline-(--ex-focus-ring-color) focus-visible:after:outline-solid">
                      {title}
                    </Link>
                    {status && <StatusBadge status={status} data-md-skip="" />}
                  </h2>
                  <p className="mt-1 text-sm text-pretty text-current/70">{taglines[slug]}</p>
                </div>
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-on-surface/6 transition-colors group-hover:bg-on-surface group-hover:text-surface">
                  <ArrowUpRightIcon aria-hidden weight="bold" className="size-5" />
                </span>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
