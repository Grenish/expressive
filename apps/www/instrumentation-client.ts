import posthog from "posthog-js";
import { track, trackSelectionCopy } from "@/lib/analytics";

const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN?.trim();
const host = process.env.NEXT_PUBLIC_POSTHOG_HOST?.trim();

// A block in its page's frame isn't another visit.
if (window.parent !== window) {
  // Nothing is sent from there.
} else if (token && host) {
  posthog.init(token, {
    // Proxied to NEXT_PUBLIC_POSTHOG_HOST by the rewrites in next.config.ts.
    api_host: "/ingest",
    ui_host: host.replace(".i.posthog.com", ".posthog.com"),
    // Also sends $pageview on load and on every client-side navigation, so never capture it by hand.
    defaults: "2026-08-30",
    // No cookies or browser storage. PostHog drops every event unless the project has "Cookieless tracking" on.
    cookieless_mode: "always",
    capture_exceptions: true,
    debug: process.env.NODE_ENV === "development",
  });

  // One listener covers every link that leaves the site. Query and hash are left out.
  document.addEventListener("click", (event) => {
    const link = event.target instanceof Element ? event.target.closest("a[href]") : null;
    if (!(link instanceof HTMLAnchorElement) || event.defaultPrevented) return;
    if (!/^https?:$/.test(link.protocol) || link.host === window.location.host) return;
    track("outbound_link_clicked", { url: link.origin + link.pathname, link_host: link.host });
  });

  document.addEventListener("copy", trackSelectionCopy);
} else if (process.env.NODE_ENV === "development") {
  const missing = token ? "NEXT_PUBLIC_POSTHOG_HOST" : "NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN";
  console.error(
    `${missing} variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once ${missing} is configured`,
  );
}
