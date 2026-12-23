import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import type { Config } from "./config";
import { type LockedItem, lockedFile, prepareItems, readLock, recordFile, saveLock } from "./lock";
import { logger } from "./logger";
import { confirm, isInteractive } from "./prompt";
import type { RegistryItem } from "./registry";
import { checkedPath } from "./safety";
import { shadcnStyles } from "./shadcn";
import { targetPath, transform } from "./transform";

export interface WriteOptions {
  overwrite?: boolean;
  yes?: boolean;
  /** Leave files that already exist alone, without a warning. */
  keep?: boolean;
  /** Locally changed files to replace anyway. */
  replace?: Set<string>;
}

/** Git on Windows checks files out with CRLF, which isn't a local edit. */
export function readText(file: string) {
  return readFileSync(file, "utf8").replaceAll("\r\n", "\n");
}

/** Write a file, keeping the line endings it has. */
export function writeText(file: string, content: string) {
  const crlf = existsSync(file) && readFileSync(file, "utf8").includes("\r\n");
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, crlf ? content.replaceAll("\n", "\r\n") : content);
}

export function renderItem(item: RegistryItem, config: Config) {
  return item.files.map((file) => {
    const path = targetPath(config, file.target, file.path);
    const content = config.shadcn && file.target === "styles" && file.path === "expressive.css" ? shadcnStyles(file.content) : file.content;
    return { path, content: transform(content, path, config) };
  });
}

export function inspectItem(cwd: string, item: RegistryItem, config: Config) {
  const files = renderItem(item, config).map(({ path, content }) => {
    const absolute = checkedPath(cwd, path);
    const local = existsSync(absolute) ? readText(absolute) : undefined;
    return { path, content, local };
  });
  const installed = files.some((file) => file.local !== undefined);
  const modified = files.some((file) => file.local !== file.content);
  return { files, status: !installed ? "not installed" : modified ? "modified" : "clean" };
}

/** Ask about every locally changed file up front, so cancelling leaves the project as it was. */
export async function askToReplace(cwd: string, items: RegistryItem[], config: Config, options: WriteOptions) {
  const replace = new Set<string>();
  if (options.overwrite || options.yes || options.keep || !isInteractive()) return replace;
  for (const file of items.flatMap((item) => inspectItem(cwd, item, config).files)) {
    if (file.local === undefined || file.local === file.content) continue;
    if (await confirm({ message: `${file.path} has local changes. Overwrite?` })) replace.add(file.path);
  }
  return replace;
}

/** Write an item's files. Unchanged files are skipped; changed ones only go with `overwrite` or `replace`. */
function writeItem(cwd: string, item: RegistryItem, config: Config, options: WriteOptions, tracked: LockedItem) {
  const written: string[] = [];
  const skipped: string[] = [];
  for (const [i, { path, content }] of renderItem(item, config).entries()) {
    const absolute = checkedPath(cwd, path);
    const current = existsSync(absolute) ? readText(absolute) : undefined;
    if (current !== undefined && current !== content && !options.overwrite && !options.replace?.has(path)) {
      if (!options.keep) logger.warn(`Skipped ${path} (modified locally; pass --overwrite to replace)`);
      skipped.push(path);
      continue;
    }
    if (current !== content) {
      writeText(absolute, content);
      written.push(path);
    }
    recordFile(tracked, lockedFile(item.files[i]!, path, content));
  }
  return { written, skipped };
}

export interface TrackOptions {
  /** Items asked for by name, which `remove --prune` keeps. */
  direct?: (name: string) => boolean;
  /** Helpers that only come along with other items. */
  internal?: (name: string) => boolean;
}

/** Write items and record in the lock what each file is based on. */
export function writeItems(cwd: string, items: RegistryItem[], config: Config, options: WriteOptions, { direct, internal }: TrackOptions = {}) {
  const lock = readLock(cwd, config);
  const records = prepareItems(cwd, config, items, lock);
  const written: string[] = [];
  const skipped: string[] = [];
  for (const [i, item] of items.entries()) {
    const record = records[i]!;
    record.direct ||= direct?.(item.name) ?? false;
    record.internal ||= internal?.(item.name) ?? false;
    const files = writeItem(cwd, item, config, options, record);
    // A file that was kept may still need what its older version imports.
    const previous = lock.get(item.name);
    if (files.skipped.length && previous) record.dependencies = [...new Set([...previous.dependencies, ...record.dependencies])];
    if (record.files.length) lock.set(item.name, record);
    written.push(...files.written);
    skipped.push(...files.skipped);
  }
  saveLock(cwd, lock);
  return { written, skipped };
}
