import { JsonLd } from "@/components/seo/json-ld";
import { PAGES, pageJsonLd, pageMetadata } from "@/lib/seo";
import type { Metadata } from "next";
import { ShaderGallery, type ShaderSlug } from "@/components/shader-lab";
import { Collection } from "@/components/collection";
import { PackageCommand } from "@/components/package-command";
import { shaders, titles } from "@/lib/site";

export const metadata: Metadata = pageMetadata("/shaders");

export default function ShadersPage() {
  const items = shaders.map((slug) => ({
    slug: slug as ShaderSlug,
    title: titles[slug] ?? slug,
    tagline: PAGES[`/shaders/${slug}`]?.og.subtitle ?? "",
  }));
  return (
    <>
      <JsonLd data={pageJsonLd("/shaders")} />
      <Collection>
        <ShaderGallery items={items} install={<PackageCommand args={`add ${shaders.join(" ")}`} />} />
      </Collection>
    </>
  );
}
