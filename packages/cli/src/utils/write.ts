import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { confirm, isInteractive } from "./prompt";
import { shadcnStyles } from "./shadcn";
import { checkedPath } from "./safety";
import { type LockedItem, lockedFile, recordFile } from "./lock";
import type { Config } from "./config";
import { logger } from "./logger";
import type { RegistryItem } from "./registry";
import { targetPath, transform } from "./transform";

export interface WriteOptions {
  overwrite?: boolean;
  yes?: boolean;
  /** Leave files that already exist alone, without a warning. */
  keep?: boolean;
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
    const content = config.shadcn && file.target === "styles" && file.path === "expressive.css"
      ? shadcnStyles(file.content) : file.content;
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

/** Write an item's files. Unchanged files are skipped; changed ones need confirmation. */
export async function writeItem(cwd: string, item: RegistryItem, config: Config, options: WriteOptions, tracked: LockedItem) {
  const written: string[] = [];
  const skipped: string[] = [];
  for (const [i, { path, content }] of renderItem(item, config).entries()) {
    const file = lockedFile(item.files[i]!, path, content);
    const absolute = checkedPath(cwd, path);
    if (existsSync(absolute)) {
      const current = readText(absolute);
      if (current === content) {
        recordFile(tracked, file);
        continue;
      }
      if (options.keep) {
        skipped.push(path);
        continue;
      }
      if (!options.overwrite) {
        if (options.yes || !isInteractive()) {
          logger.warn(`Skipped ${path} (modified locally; pass --overwrite to replace)`);
          skipped.push(path);
          continue;
        }
        const replace = await confirm({
          message: `${path} has local changes. Overwrite?`,
          initial: false,
        });
        if (!replace) {
          skipped.push(path);
          continue;
        }
      }
    }
    writeText(absolute, content);
    recordFile(tracked, file);
    written.push(path);
  }
  return { written, skipped };
}
