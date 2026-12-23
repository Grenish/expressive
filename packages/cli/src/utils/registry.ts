import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { checkDependencies, checkedPath, checkFiles, itemParts, namespacePattern } from "./safety";
import { qualify, requestOptions, source } from "./sources";
import { CliError } from "./logger";
import type { Target } from "./config";

export interface RegistryFile {
  path: string;
  target: Target;
  content: string;
  client: boolean;
}

export interface RegistryItem {
  name: string;
  type: "lib" | "token" | "component" | "block" | "style";
  description: string;
  files: RegistryFile[];
  dependencies: string[];
  registryDependencies: string[];
}

export interface RegistryIndexEntry {
  name: string;
  type: RegistryItem["type"];
  description: string;
  internal: boolean;
  group?: string;
  status?: "new" | "preview" | "deprecated";
  dependencies?: string[];
  registryDependencies: string[];
  files: Array<{ path: string; target: Target }>;
}

class NotFound extends CliError {}

/** Adding a whole group asks for a hundred files. All at once, some would use up their timeout waiting for a connection. */
const MAX_REQUESTS = 8;
let active = 0;
const waiting: Array<() => void> = [];

/** Runs `task` once fewer than MAX_REQUESTS others are running, so its timeout starts with its own request. */
async function inTurn<T>(task: () => Promise<T>): Promise<T> {
  if (active >= MAX_REQUESTS) await new Promise<void>((resolve) => waiting.push(resolve));
  else active++;
  try {
    return await task();
  } finally {
    const next = waiting.shift();
    if (next) next();
    else active--;
  }
}

async function load<T>(registry: string, file: string, cwd: string, namespace = ""): Promise<T> {
  const { url, headers, private: isPrivate } = requestOptions(source(registry, cwd, namespace));
  const remote = /^https?:\/\//i.test(url);
  try {
    if (!remote) return JSON.parse(readFileSync(checkedPath(resolve(cwd, url), file), "utf8"));
    return await inTurn(async () => {
      const path = url.includes("{name}") ? url.replace("{name}", file.slice(0, -5)) : url.replace(/\/$/, "") + "/" + file;
      // A public registry can move. A private one can't send its credentials somewhere else.
      const response = await fetch(path, { headers, redirect: isPrivate ? "manual" : "follow", signal: AbortSignal.timeout(15_000) });
      if (response.status >= 300 && response.status < 400) {
        throw new CliError(`The registry redirects (${response.status}), which isn't followed with credentials. Configure its final URL.`);
      }
      if (response.status === 404) throw new NotFound(`Not found in registry (404): ${file}`);
      if (!response.ok) throw new CliError(`Registry request failed (${response.status}): ${file}`);
      if (!response.body) throw new CliError("Empty registry response.");
      const reader = response.body.getReader();
      const chunks: Uint8Array[] = [];
      let size = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > 16 * 1024 * 1024) {
          await reader.cancel();
          throw new CliError("Registry response exceeds 16 MiB.");
        }
        chunks.push(value);
      }
      return JSON.parse(Buffer.concat(chunks).toString("utf8"));
    });
  } catch (error) {
    if (error instanceof CliError) throw error;
    if (error instanceof SyntaxError) throw new CliError("Invalid registry JSON in " + file);
    if (!remote) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") throw new NotFound("Not found in registry: " + file);
      throw new CliError("Cannot read registry file: " + file);
    }
    if (error instanceof Error && ["TimeoutError", "AbortError"].includes(error.name)) {
      throw new CliError("Registry request timed out: " + file);
    }
    throw new CliError("Network error reaching registry. Check your connection and registry URL.");
  }
}

function checkMetadata(item: RegistryItem | RegistryIndexEntry) {
  if (item.description !== undefined && typeof item.description !== "string") throw new CliError("Invalid registry description.");
  if (item.type !== undefined && !["lib", "token", "component", "block", "style"].includes(item.type)) {
    throw new CliError("Invalid registry item type.");
  }
  if (/[\x00-\x08\x0b-\x1f\x7f-\x9f]/.test(item.description ?? "")) throw new CliError("Invalid registry description.");
}

export async function fetchIndex(registry: string, cwd: string) {
  const index = await load<RegistryIndexEntry[]>(registry, "index.json", cwd);
  if (!Array.isArray(index)) throw new CliError("Invalid registry index.json. Expected an array.");
  for (const entry of index) {
    if (itemParts(entry?.name).namespace) throw new CliError("Invalid registry index name.");
    checkMetadata(entry);
    entry.files ??= [];
    entry.description ??= "";
    checkFiles(entry, true);
    checkDependencies({ dependencies: entry.dependencies ?? [], registryDependencies: entry.registryDependencies ?? [] });
    if (entry.status !== undefined && !["new", "deprecated", "preview"].includes(entry.status)) {
      throw new CliError("Invalid registry status.");
    }
    if (entry.group !== undefined && (typeof entry.group !== "string" || /[\x00-\x1f\x7f-\x9f]/.test(entry.group))) throw new CliError("Invalid registry group.");
    if (namespacePattern.test(registry)) entry.name = registry + "/" + entry.name;
  }
  return index;
}

/** Optional for older item-only registries. Fetch only the catalogs involved in this install. */
export async function itemMetadata(registry: string, cwd: string, names: string[], required = false) {
  const scopes = new Set(names.map((name) => itemParts(name).namespace || registry));
  if (required) scopes.add(registry);
  const catalogs = await Promise.all([...scopes].map(async (scope) => {
    try {
      return await fetchIndex(scope, cwd);
    } catch (error) {
      if (scope === registry && required) throw error;
      return [];
    }
  }));
  return catalogs.flat();
}

function distance(a: string, b: string) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (const char of a) {
    const next = [row[0]! + 1];
    for (let i = 0; i < b.length; i++) {
      next.push(Math.min(next[i]! + 1, row[i + 1]! + 1, row[i]! + Number(char !== b[i])));
    }
    row = next;
  }
  return row[b.length]!;
}

export async function fetchItem(registry: string, name: string, cwd: string, index?: RegistryIndexEntry[]) {
  const { namespace, slug } = itemParts(qualify(registry, name, cwd));
  try {
    const item = await load<RegistryItem>(registry, slug + ".json", cwd, namespace);
    if (item?.name !== slug) throw new CliError("Invalid registry item " + name + ".");
    checkMetadata(item);
    checkFiles(item);
    checkDependencies(item);
    item.name = namespace ? namespace + "/" + slug : slug;
    item.registryDependencies = item.registryDependencies.map((dep) => qualify(registry, dep, cwd, namespace));
    return item;
  } catch (error) {
    if (!(error instanceof NotFound)) throw error;
    const entries = (namespace ? undefined : index) ?? await fetchIndex(namespace || registry, cwd).catch(() => []);
    let best = Math.min(3, Math.ceil(name.length / 3));
    let suggestion;
    for (const entry of entries) {
      if (entry.name === name || Math.abs(name.length - entry.name.length) > best) continue;
      const score = distance(name.toLowerCase(), entry.name);
      if (score <= best) {
        best = score - 1;
        suggestion = entry.name;
      }
    }
    throw new CliError(error.message + (suggestion ? ` Did you mean "${suggestion}"?` : ""));
  }
}

/** Fetch concurrently, then walk in declaration order so network timing cannot change the write order. */
export async function resolveTree(registry: string, names: string[], cwd: string, index?: RegistryIndexEntry[]) {
  names = names.map((name) => qualify(registry, name, cwd));
  const items = new Map<string, RegistryItem>();
  const seen = new Set<string>();
  async function collect(name: string): Promise<void> {
    if (seen.has(name)) return;
    if (seen.size >= 2000) throw new CliError("Too many registry dependencies.");
    seen.add(name);
    const item = await fetchItem(registry, name, cwd, index);
    items.set(name, item);
    await Promise.all(item.registryDependencies.map(collect));
  }
  await Promise.all(names.map(collect));

  const ordered: RegistryItem[] = [];
  function visit(name: string) {
    const item = items.get(name);
    if (!item) return;
    items.delete(name);
    item.registryDependencies.forEach(visit);
    ordered.push(item);
  }
  names.forEach(visit);
  return ordered;
}
