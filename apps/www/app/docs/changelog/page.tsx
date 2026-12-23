import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { changelog } from "@/lib/changelog";
import { ChangelogFeed } from "@/components/docs/changelog-feed";
import { C, Callout, DocsPage, TextLink } from "@/components/docs/prose";

export const metadata: Metadata = pageMetadata("/docs/changelog");

export default function ChangelogPage() {
  const latest = changelog[0];
  const totalChanges = changelog.reduce((sum, release) => sum + release.changes.length, 0);

  return (
    <DocsPage
      href="/docs/changelog"
      eyebrow="Getting started"
      title="Changelog"
      lead="Every release, component overhaul, registry milestone and bug fix in Expressive — newest first."
      specs={[
        ["Latest", latest?.displayDate ?? "—"],
        ["Releases", `${changelog.length} updates`],
        ["Entries", `${totalChanges} changes`],
        ["Compare", "expressive diff <name>"],
      ]}
    >
      <Callout title="Pulling updates into your project">
        Compare a local component with the latest registry using{" "}
        <C>npx @grenishrai/expressive diff &lt;name&gt;</C>. Preview the merge with{" "}
        <C>npx @grenishrai/expressive update &lt;name&gt; --dry-run</C>. See the{" "}
        <TextLink href="/docs/cli">CLI reference</TextLink> for details.
      </Callout>

      <div className="pt-2">
        <ChangelogFeed releases={changelog} />
      </div>
    </DocsPage>
  );
}
