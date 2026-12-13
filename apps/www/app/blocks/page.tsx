import type { Metadata } from "next";
import Link from "next/link";
import { BlocksGallery } from "@/components/blocks-gallery";
import { Icon } from "@/components/icons";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { BLOCKS } from "@/lib/blocks";
import { blockEntry } from "@/lib/block-files";
import { GITHUB_URL } from "@/lib/links";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata("/blocks");

export default function BlocksPage() {
  const entries = BLOCKS.map(blockEntry);

  return (
    <>
      <SiteHeader />
      <main data-pagefind-body="" className="mx-auto flex w-full max-w-7xl flex-col gap-12 px-4 pt-12 pb-20 lg:px-6 lg:pt-16">
        <header className="flex flex-col items-start gap-5">
          <h1 className="font-display text-display-small font-semibold tracking-tight text-on-surface sm:text-display-medium">Blocks</h1>
          <p className="max-w-2xl text-body-large text-pretty text-on-surface-variant">
            Whole screens built only from Expressive components. Try each one live, read its source, and install it with one command. They
            follow your seed color, so pick a new one in Customize and watch them all change.
          </p>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-label-large">
            <Link href="/docs/installation" className="focus-ring inline-flex items-center gap-1.5 rounded-shape-small text-primary underline-offset-4 hover:underline">
              Set up Expressive first
              <Icon name="arrow" className="size-4" />
            </Link>
            <a href={`${GITHUB_URL}/issues/new?template=block_request.yml`} className="focus-ring rounded-shape-small text-on-surface-variant underline-offset-4 hover:text-on-surface hover:underline">
              Request a block
            </a>
          </div>
        </header>

        <BlocksGallery blocks={entries} />
      </main>
      <SiteFooter className="mx-auto w-full max-w-7xl px-4 lg:px-6" />
    </>
  );
}
