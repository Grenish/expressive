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
        ["Upgrade", "expressive diff"],
      ]}
    >
      <Callout title="Pulling updates into your project">
        Expressive is source-first: compare your local copies against the latest registry with{" "}
        <C>npx @grenishrai/expressive diff</C>, or update a single component with{" "}
        <C>npx @grenishrai/expressive add &lt;name&gt; --overwrite</C>. See the{" "}
        <TextLink href="/docs/cli">CLI reference</TextLink> for details.
      </Callout>

      <div className="pt-2">
        <ChangelogFeed releases={changelog} />
      </div>
    </DocsPage>
  );
}
