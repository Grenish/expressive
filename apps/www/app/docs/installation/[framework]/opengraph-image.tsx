import { FRAMEWORK_GUIDES } from "@/lib/install-guides";
import { ogImage } from "@/lib/og/render";

export function generateStaticParams() {
  return FRAMEWORK_GUIDES.map((guide) => ({ framework: guide.slug }));
}
export const dynamicParams = false;

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Expressive installation guide";

export default async function Image({ params }: { params: Promise<{ framework: string }> }) {
  const { framework } = await params;
  return ogImage(`/docs/installation/${framework}`);
}
