import { BLOCKS } from "@/lib/blocks";
import { ogImage } from "@/lib/og/render";

export const dynamicParams = false;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export function generateStaticParams() {
  return BLOCKS.map(({ slug }) => ({ slug }));
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return ogImage(`/blocks/${slug}`);
}
