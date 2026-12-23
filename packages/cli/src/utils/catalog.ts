import { existsSync } from "node:fs";
import { join } from "node:path";
import { CONFIG_FILE, type Config, DEFAULT_REGISTRY, readConfig } from "./config";
import { CliError } from "./logger";
import type { RegistryIndexEntry } from "./registry";
import { targetPath } from "./transform";

export interface CatalogOptions {
  cwd: string;
  registry?: string;
}

export function catalog(options: CatalogOptions) {
  const config = existsSync(join(options.cwd, CONFIG_FILE)) ? readConfig(options.cwd) : undefined;
  return { config, registry: options.registry ?? config?.registry ?? DEFAULT_REGISTRY };
}

export function itemType(entry: RegistryIndexEntry) {
  return entry.type === "component" && (entry.group === "Shaders" || entry.files.some((file) => file.path.startsWith("shaders/")))
    ? "shader" : entry.type;
}

export function groupName(entry: RegistryIndexEntry) {
  if (entry.group) return entry.group;
  switch (itemType(entry)) {
    case "shader": return "Shaders";
    case "block": return "Blocks";
    case "component": return "Components";
    default: return "Libraries";
  }
}

function matchesGroup(entry: RegistryIndexEntry, group: string) {
  const normalize = (value: string) => value.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "");
  return normalize(groupName(entry)) === normalize(group);
}

/** Public items in a group. A name that matches nothing lists the ones there are. */
export function groupItems(index: RegistryIndexEntry[], group: string) {
  const items = index.filter((entry) => !entry.internal);
  const matches = items.filter((entry) => matchesGroup(entry, group));
  if (!matches.length) {
    throw new CliError(`Unknown group "${group}". Use one of: ${[...new Set(items.map(groupName))].join(", ")}`);
  }
  return matches;
}

export function hasLocalFiles(cwd: string, config: Config, entry: RegistryIndexEntry) {
  return entry.files.some(({ target, path }) => existsSync(join(cwd, targetPath(config, target, path))));
}
