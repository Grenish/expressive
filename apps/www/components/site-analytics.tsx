"use client";

import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { usePathname } from "next/navigation";

/** Counts visits. A block inside its page's frame isn't another visit. */
export function SiteAnalytics() {
  if (usePathname().endsWith("/frame")) return null;
  return (
    <>
      <Analytics />
      <SpeedInsights />
    </>
  );
}
