import { fileURLToPath } from "node:url";
import type { NextConfig } from "next";
import { EVENTS_PATH } from "./lib/analytics";

const SITE_URL = "https://expressive.grenishrai.pro";

// Analytics is off unless both are set (see lib/analytics.ts). One without the other would lose every event silently.
const posthogHost = process.env.NEXT_PUBLIC_POSTHOG_HOST?.replace(/\/$/, "");
if (Boolean(posthogHost) !== Boolean(process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN)) {
  throw new Error("Set both NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN and NEXT_PUBLIC_POSTHOG_HOST, or neither.");
}

const config: NextConfig = {
  // Components are imported straight from packages/registry/src.
  turbopack: { root: fileURLToPath(new URL("../..", import.meta.url)) },
  outputFileTracingRoot: fileURLToPath(new URL("../..", import.meta.url)),
  async rewrites() {
    // Only the endpoint that receives events, not the rest of PostHog's API.
    return posthogHost ? [{ source: `${EVENTS_PATH}/e`, destination: `${posthogHost}/e/` }] : [];
  },
  async headers() {
    const noindex = [{ key: "X-Robots-Tag", value: "noindex" }];
    return [
      // Installed voice assistant demos decode these public recordings with Web Audio.
      { source: "/sona/:path*", headers: [{ key: "Access-Control-Allow-Origin", value: "*" }] },
      // Machine-readable files: crawlable, but not search results.
      { source: "/r/:path*", headers: noindex },
      { source: "/blocks/source/:path*", headers: noindex },
      { source: "/pagefind/:path*", headers: noindex },
      // Markdown copies of pages (for AI tools) point search engines at the HTML original.
      { source: "/:path(.*)\\.md", headers: [{ key: "Link", value: `<${SITE_URL}/:path>; rel="canonical"` }] },
      { source: "/index.md", headers: [{ key: "Link", value: `<${SITE_URL}>; rel="canonical"` }] },
    ];
  },
};

export default config;
