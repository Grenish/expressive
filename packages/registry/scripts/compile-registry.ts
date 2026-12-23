import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { ManifestItem } from "../registry";

interface Entry extends ManifestItem {
  group?: string;
  status?: "new" | "preview" | "deprecated";
}

export function compileRegistry(root: string, manifest: Entry[]) {
  const names = new Set(manifest.map((item) => item.name));
  if (names.size !== manifest.length) throw new Error("Duplicate registry item.");
  const items = manifest.map((item) => {
    for (const dep of item.registryDependencies ?? []) {
      if (!dep.startsWith("@") && !names.has(dep)) throw new Error(`${item.name}: unknown registry dependency "${dep}"`);
    }
    const files = item.files.map(({ path, target }) => {
      const content = readFileSync(join(root, "src", path), "utf8");
      const relative = path.split("/").slice(1).join("/") || path;
      return { path: relative, target, content, client: content.startsWith('"use client"') };
    });
    return {
      $schema: "https://expressive.grenishrai.pro/schema/registry-item.json",
      name: item.name, type: item.type, description: item.description, files,
      dependencies: item.dependencies ?? [], registryDependencies: item.registryDependencies ?? [],
    };
  });
  const index = items.map(({ name, type, description, files, dependencies, registryDependencies }, i) => {
    const { internal = false, group, status } = manifest[i]!;
    return {
      name, type, description, internal, group, status, dependencies, registryDependencies,
      files: files.map(({ path, target }) => ({ path, target })),
    };
  });
  return { items, index };
}
