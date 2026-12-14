import type { Metadata } from "next";
import { ShaderGallery, type ShaderSlug } from "@/components/shader-lab";
import { Collection } from "@/components/collection";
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
    <Collection>
      <ShaderGallery items={items} install={<PackageCommand args={`add ${shaders.join(" ")}`} />} />
    </Collection>
  );
}
