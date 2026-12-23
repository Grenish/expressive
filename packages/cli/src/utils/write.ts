import { existsSync, lstatSync, realpathSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve, isAbsolute, sep } from "node:path";
import prompts from "prompts";
import type { Config } from "./config";
import { CliError, logger } from "./logger";
import type { RegistryItem } from "./registry";
import { targetPath, transform } from "./transform";

export interface WriteOptions {
  overwrite?: boolean;
  yes?: boolean;
}

// Check existing ancestors too: a directory or a dangling file link could redirect a write.
export function projectPath(cwd: string, path: string) {
  const root = realpathSync(cwd);
  const absolute = resolve(root, path);
  const inside = (file: string) => {
    const rel = relative(root, file);
    return !isAbsolute(rel) && rel.split(sep)[0] !== "..";
  };
  if (!inside(absolute)) throw new CliError("Path outside project: " + path);
  let part = root;
  for (const segment of relative(root, absolute).split(sep)) {
    part = join(part, segment);
    const stat = lstatSync(part, { throwIfNoEntry: false });
    if (!stat) break;
    if (stat.isSymbolicLink() && (!existsSync(part) || !inside(realpathSync(part)))) {
      throw new CliError("Unsafe symbolic link: " + part);
    }
  }
  return absolute;
}

export function renderItem(item: RegistryItem, config: Config) {
  return item.files.map((file) => {
    const path = targetPath(config, file.target, file.path);
    return { path, content: transform(file.content, path, config) };
  });
}

export function inspectItem(cwd: string, item: RegistryItem, config: Config) {
  const files = renderItem(item, config).map(({ path, content }) => {
    const absolute = projectPath(cwd, path);
    const local = existsSync(absolute) ? readFileSync(absolute, "utf8") : undefined;
    return { path, content, local };
  });
  const installed = files.some((file) => file.local !== undefined);
  const modified = files.some((file) => file.local !== file.content);
  return { files, status: !installed ? "not installed" : modified ? "modified" : "clean" };
}

/** Write an item's files. Unchanged files are skipped; changed ones need confirmation. */
export async function writeItem(cwd: string, item: RegistryItem, config: Config, options: WriteOptions) {
  const written: string[] = [];
  const skipped: string[] = [];
  for (const { path, content } of renderItem(item, config)) {
    const absolute = projectPath(cwd, path);
    if (existsSync(absolute)) {
      const current = readFileSync(absolute, "utf8");
      if (current === content) continue;
      if (!options.overwrite) {
        if (options.yes) {
          logger.warn(`Skipped ${path} (modified locally; pass --overwrite to replace)`);
          skipped.push(path);
          continue;
        }
        const { replace } = await prompts({
          type: "confirm",
          name: "replace",
          message: `${path} has local changes. Overwrite?`,
          initial: false,
        });
        if (!replace) {
          skipped.push(path);
          continue;
        }
      }
    }
    mkdirSync(dirname(absolute), { recursive: true });
    writeFileSync(absolute, content);
    written.push(path);
  }
  return { written, skipped };
}
