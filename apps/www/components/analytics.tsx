"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { Analytics as VercelAnalytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { isOptedOut, startAnalytics, track } from "@/lib/analytics";

const unlessOptedOut = <Event,>(event: Event) => (isOptedOut() ? null : event);

/** Vercel counts visits and page speed; PostHog gets the events in lib/analytics.ts. */
export function Analytics() {
  const pathname = usePathname();
  const last = React.useRef<string>(undefined);

  React.useEffect(startAnalytics, []);
  React.useEffect(() => {
    // Strict Mode runs effects twice in development.
    if (last.current === pathname) return;
    last.current = pathname;
    track("$pageview");
  }, [pathname]);

  return (
    <>
      <VercelAnalytics beforeSend={unlessOptedOut} />
      <SpeedInsights beforeSend={unlessOptedOut} />
    </>
  );
}
