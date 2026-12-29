import * as React from "react";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { Code } from "@/components/code";
import { PackageCommand } from "@/components/package-command";
import { InstallMethods } from "@/components/docs/install-methods";
import { C, Callout, H2, H3, LinkTiles, List, P, type PropRow, PropsTable, TextLink, rich } from "@/components/docs/prose";
import { componentDocs } from "@/lib/component-docs";
import { PAGES } from "@/lib/seo";
import { type ManifestItem, manifest } from "@expressive/manifest";
import { deprecatedComponents, groups, titles } from "@/lib/site";

/** Both ways to install a component or a block, and what each one brings along. */
export function DocInstall({ item }: { item: ManifestItem }) {
  const { name, files, registryDependencies: needs = [], dependencies = [], cliOnly } = item;
  const packages = dependencies.map((dep) => dep.replace(/(?<=.)@[^@]*$/, ""));
  const expressive = (
    <>
      <PackageCommand args={`add ${name}`} />
      <P>
        This copies <C>{files.map(({ path }) => path.split("/").pop()).join(", ")}</C> into your components folder
        {needs.length > 12 ? (
          `, along with the ${needs.length} components and helpers it uses from Expressive`
        ) : needs.length ? (
          <>
            , along with what it needs from Expressive (<C>{needs.join(", ")}</C>)
          </>
        ) : null}
        {packages.length ? (
          <>
            , and installs <C>{packages.join(", ")}</C>
          </>
        ) : null}
        .
      </P>
    </>
  );
  if (cliOnly) {
    return (
      <>
        <Callout title="Preview">
          {rich(
            "Shaders are in preview: they install with the Expressive CLI only, not from the shadcn registry yet, and their props may still change. Run `init` first if your project doesn't have an `expressive.json`.",
          )}
        </Callout>
        {expressive}
      </>
    );
  }
  return (
    <InstallMethods
      expressive={expressive}
      shadcn={
        <>
          <PackageCommand tool="shadcn" args={`add @expressive/${name}`} />
          <P>
            The same files land in <C>components/expressive/</C> and <C>lib/expressive/</C>, next to shadcn&apos;s, never over
            them. The first Expressive component also adds the theme to your global CSS. More in{" "}
            <TextLink href="/docs/installation#with-the-shadcn-cli">With the shadcn CLI</TextLink>.
          </P>
        </>
      }
    />
  );
}

/** How-tos, each under its own heading. */
export function DocGuides({ guides }: { guides?: Array<{ title: string; intro: string[]; code?: string; tips?: string[] }> }) {
  return guides?.map((guide) => (
    <React.Fragment key={guide.title}>
      <H2>{guide.title}</H2>
      {guide.intro.map((line) => (
        <P key={line}>{rich(line)}</P>
      ))}
      {guide.code && <Code code={guide.code} />}
      {guide.tips && (
        <List>
          {guide.tips.map((line) => (
            <li key={line}>{rich(line)}</li>
          ))}
        </List>
      )}
    </React.Fragment>
  ));
}

export function DocProps({ props }: { props: Record<string, PropRow[]> }) {
  return (
    <>
      <H2>Props</H2>
      {Object.entries(props).map(([name, rows]) => (
        <div key={name} className="flex flex-col gap-3">
          <H3>{name}</H3>
          <PropsTable rows={rows.map((row) => ({ ...row }))} />
        </div>
      ))}
    </>
  );
}

/** A heading with a list under it. Nothing without lines. */
export function DocLines({ title, lines }: { title: string; lines?: string[] }) {
  if (!lines?.length) return null;
  return (
    <>
      <H2>{title}</H2>
      <List>
        {lines.map((line) => (
          <li key={line}>{rich(line)}</li>
        ))}
      </List>
    </>
  );
}

/**
 * A component's documentation, from the overview to its source: the body of its
 * docs page, and of a shader's page under its full-screen view. `related` adds links
 * to neighbouring components (the docs page wants them; the shader viewer has
 * its own previous / next).
 */
export async function ComponentDoc({ slug, related = true }: { slug: string; related?: boolean }) {
  // From the manifest, not the docs' component list: shaders render this outside the docs.
  const item = manifest.find((component) => component.name === slug && component.type === "component");
  const doc = componentDocs[slug];
  if (!item || !doc) return null;

  const sources = await Promise.all(
    item.files.map(async (file) => ({
      path: file.path,
      // Show it the way the CLI writes it with the default paths.
      code: (await readFile(join(process.cwd(), "../../packages/registry/src", file.path), "utf8"))
        .replaceAll("@/registry/tokens/", "@/lib/expressive/tokens/")
        .replaceAll("@/registry/lib/", "@/lib/expressive/")
        .replaceAll("@/registry/components/", "@/components/expressive/"),
    })),
  );

  // Same-group siblings first, then the next two components in nav order, for internal linking.
  const order = groups.flatMap((g) => g.items);
  const siblings = groups.find((g) => g.items.includes(slug))?.items.filter((other) => other !== slug) ?? [];
  const after = [1, 2].map((step) => order[(order.indexOf(slug) + siblings.length + step) % order.length]!);
  const relatedItems = [...new Set([...siblings, ...after])]
    .filter((other) => other !== slug)
    .slice(0, 6)
    .map((other) => ({ slug: other, name: titles[other] ?? other, tagline: PAGES[`/docs/components/${other}`]?.og.subtitle ?? "" }));

  return (
    <>
      {deprecatedComponents[slug] && (
        <Callout title="Deprecated" tone="warning">
          {rich(deprecatedComponents[slug])}
        </Callout>
      )}
      <P>{rich(doc.overview)}</P>
      {doc.whenToUse && (
        <>
          <H2>When to use</H2>
          <P>{rich(doc.whenToUse)}</P>
        </>
      )}

      <H2>Installation</H2>
      <DocInstall item={item} />

      <H2>Usage</H2>
      <Code code={doc.usage} />

      <DocGuides guides={doc.guides} />
      <DocProps props={doc.props} />
      <DocLines title="Accessibility" lines={doc.accessibility} />
      <DocLines title="Notes" lines={doc.notes} />

      {related && (
        // Internal links: kept out of search so they don't add incidental matches.
        <div data-pagefind-ignore="all" className="mt-7 flex flex-col gap-5">
          <H2>Related components</H2>
          <LinkTiles
            items={relatedItems.map(({ slug: other, name, tagline }) => ({ href: `/docs/components/${other}`, title: name, description: tagline }))}
          />
        </div>
      )}

      <H2>Source</H2>
      <P>This is the file the CLI writes into your project, shown with the default import paths. It&apos;s yours to change.</P>
      {/* Full listings stay out of the search index (they'd swamp the rankings); the Markdown copy keeps them. */}
      <div data-pagefind-ignore="all" className="flex flex-col gap-5">
        {sources.map(({ path, code }) => (
          <Code key={path} code={code} title={path} scroll />
        ))}
      </div>
    </>
  );
}
