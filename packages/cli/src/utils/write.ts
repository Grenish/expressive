import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { Config } from "./config";
import { logger } from "./logger";
import { confirm, isInteractive } from "./prompt";
import type { RegistryItem } from "./registry";
import { targetPath, transform } from "./transform";

export interface WriteOptions {
  overwrite?: boolean;
  yes?: boolean;
  /** Leave files that already exist alone, without a warning. */
  keep?: boolean;
  /** Locally changed files to replace anyway. */
  replace?: Set<string>;
}

export function renderItem(item: RegistryItem, config: Config) {
  return item.files.map((file) => {
    const path = targetPath(config, file.target, file.path);
    return { path, content: transform(file.content, path, config) };
  });
}

export function inspectItem(cwd: string, item: RegistryItem, config: Config) {
  const files = renderItem(item, config).map(({ path, content }) => {
    const absolute = join(cwd, path);
    const local = existsSync(absolute) ? readFileSync(absolute, "utf8") : undefined;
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
export function writeItem(cwd: string, item: RegistryItem, config: Config, options: WriteOptions) {
  const written: string[] = [];
  const skipped: string[] = [];
  for (const { path, content } of renderItem(item, config)) {
    const absolute = join(cwd, path);
    if (existsSync(absolute)) {
      const current = readFileSync(absolute, "utf8");
      if (current === content || options.keep) continue;
      if (!options.overwrite && !options.replace?.has(path)) {
        logger.warn(`Skipped ${path} (modified locally; pass --overwrite to replace)`);
        skipped.push(path);
        continue;
      }
    }
    mkdirSync(dirname(absolute), { recursive: true });
    writeFileSync(absolute, content);
    written.push(path);
  }
  return { written, skipped };
}
