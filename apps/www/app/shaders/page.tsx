import type { Metadata } from "next";
import Link from "next/link";
import { ShaderGallery, type ShaderSlug } from "@/components/shader-lab";
import { SiteHeader } from "@/components/site-header";
import { StatusBadge } from "@/components/docs/status-badge";
import { PackageCommand } from "@/components/package-command";
import { PAGES, fullTitle, getPage } from "@/lib/seo";
import { shaders, titles } from "@/lib/site";

const page = getPage("/shaders");

export const metadata: Metadata = {
  title: page.title,
  description: page.description,
  alternates: { canonical: page.path },
  openGraph: { url: page.path, title: fullTitle(page), description: page.description },
  twitter: { card: "summary_large_image", title: fullTitle(page), description: page.description },
};

export default function ShadersPage() {
  const items = shaders.map((slug) => ({
    slug: slug as ShaderSlug,
    title: titles[slug] ?? slug,
    tagline: PAGES[`/shaders/${slug}`]?.og.subtitle ?? "",
  }));
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-7xl flex-col gap-10 px-4 pt-12 pb-20 lg:px-6 lg:pt-16">
        <div className="flex flex-col items-start gap-5">
          <StatusBadge status="preview" size="md" />
          <h1 className="font-display text-display-small font-semibold tracking-tight text-on-surface sm:text-display-medium">Shaders</h1>
          <p className="max-w-2xl text-body-large text-on-surface-variant">
            Move the sun, bend the northern lights, or brush through wildflowers. Open any SVG shader to try it full screen and adjust its controls.
            Each one pauses offscreen and respects reduced motion.
          </p>
          <div className="flex w-full max-w-xl flex-col gap-2">
            <PackageCommand args={`add ${shaders.join(" ")}`} />
            <p className="text-body-small text-on-surface-variant">
              Shaders install with the Expressive CLI only while they&apos;re in preview.{" "}
              <Link href="/docs/cli" className="focus-ring rounded-shape-small text-primary underline-offset-4 hover:underline">
                How the CLI works
              </Link>
            </p>
          </div>
        </div>
        <ShaderGallery items={items} />
      </main>
    </>
  );
}
