import { ogImage } from "@/lib/og/render";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Expressive shaders: live SVG effects for React";

export default async function Image() {
  return ogImage("/shaders");
}
