import { fileURLToPath } from "node:url";
import type { NextConfig } from "next";

const SITE_URL = "https://expressive.grenishrai.pro";
const POSTHOG_HOST = process.env.NEXT_PUBLIC_POSTHOG_HOST?.trim().replace(/\/+$/, "");

const config: NextConfig = {
  // Components are imported straight from packages/registry/src.
  turbopack: { root: fileURLToPath(new URL("../..", import.meta.url)) },
  outputFileTracingRoot: fileURLToPath(new URL("../..", import.meta.url)),
  async headers() {
    const noindex = [{ key: "X-Robots-Tag", value: "noindex" }];
    return [
      // Installed voice assistant demos decode these public recordings with Web Audio.
      { source: "/sona/:path*", headers: [{ key: "Access-Control-Allow-Origin", value: "*" }] },
      // Machine-readable files: crawlable, but not search results.
      { source: "/r/:path*", headers: noindex },
      { source: "/blocks/source/:path*", headers: noindex },
      // A block without its page, for the frame it's shown in.
      { source: "/blocks/:slug/frame", headers: noindex },
      { source: "/pagefind/:path*", headers: noindex },
      // Markdown copies of pages (for AI tools) point search engines at the HTML original.
      { source: "/:path(.*)\\.md", headers: [{ key: "Link", value: `<${SITE_URL}/:path>; rel="canonical"` }] },
      { source: "/index.md", headers: [{ key: "Link", value: `<${SITE_URL}>; rel="canonical"` }] },
    ];
  },
  // Reverse proxy for PostHog, so ad blockers don't drop events.
  async rewrites() {
    if (!POSTHOG_HOST) return [];
    const assetHost = POSTHOG_HOST.replace(".i.posthog.com", "-assets.i.posthog.com");
    return [
      { source: "/ingest/static/:path*", destination: `${assetHost}/static/:path*` },
      { source: "/ingest/array/:path*", destination: `${assetHost}/array/:path*` },
      { source: "/ingest/:path*", destination: `${POSTHOG_HOST}/:path*` },
    ];
  },
  // PostHog's API paths end in a slash, which Next.js would otherwise redirect. Do that for the rest of the site here.
  skipTrailingSlashRedirect: true,
  async redirects() {
    return [{ source: "/:path((?!ingest/).+)/", destination: "/:path", permanent: true }];
  },
};

export default config;
