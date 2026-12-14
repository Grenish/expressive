import "server-only";
import { manifest, type Target } from "@expressive/manifest";
import type { BlockMeta } from "@/lib/blocks";

const directories: Record<Target, string> = {
  components: "components/expressive",
  lib: "lib/expressive",
  tokens: "lib/expressive/tokens",
  styles: "app",
};

export function rewriteImports(source: string) {
  return source.replace(/@\/registry\/(tokens|lib|components)\//g, (_, target: Target) => `@/${directories[target]}/`);
}

const registry = new Map(manifest.map((item) => [item.name, item]));

/** Resolve once per block, including helpers shared by several components. */
export function blockEntry(block: BlockMeta) {
  const seen = new Set<string>();
  const files = new Map<string, string>();
  files.set("page.tsx", `usage/${block.slug}.tsx`);

  function visit(name: string) {
    if (seen.has(name)) return;
    seen.add(name);
    const item = registry.get(name);
    if (!item) throw new Error(`Unknown registry dependency: ${name}`);
    for (const { path, target } of item.files) {
      const relative = path.slice(path.indexOf("/") + 1);
      files.set(`${directories[target]}/${relative}`, path);
    }
    item.registryDependencies?.forEach(visit);
  }

  visit(block.slug);
  if (files.get(block.displayPath) !== block.sourcePath) throw new Error(`Missing block source: ${block.slug}`);
  return { ...block, files: Object.fromEntries(files) };
}
