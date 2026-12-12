import { ogImage } from "@/lib/og/render";
import { shaders } from "@/lib/site";

// Prerendered once per shader at build time.
export function generateStaticParams() {
  return shaders.map((slug) => ({ slug }));
}
export const dynamicParams = false;

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Expressive: a live SVG shader for React";

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return ogImage(`/shaders/${slug}`);
}
