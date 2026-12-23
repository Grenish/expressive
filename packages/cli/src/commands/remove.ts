import { existsSync, readdirSync, readFileSync, unlinkSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { type Config, readConfig } from "../utils/config";
import { hash, type Lock, pathKey, readLock, saveLock } from "../utils/lock";
import { CliError, logger } from "../utils/logger";
import { result } from "../utils/output";
import { confirm, isInteractive } from "../utils/prompt";
import { checkedPath } from "../utils/safety";
import { qualify } from "../utils/sources";
import { readText } from "../utils/write";

const ignored = new Set([".git", ".next", "node_modules", "dist", "build", ".turbo", ".output", "coverage", "vendor"]);

function moduleKey(path: string) {
  return path.replace(/\.(?:[cm]?[jt]sx?|css)$/i, "").replace(/\/index$/, "");
}

function importers(cwd: string, config: Config, removed: Set<string>, lock: Lock) {
  const targets = new Set<string>();
  const paths = new Set<string>();
  const used = new Set<string>();
  for (const item of lock.values()) {
    if (removed.has(item.name)) {
      for (const file of item.files) {
        paths.add(pathKey(cwd, file.destination));
        targets.add(moduleKey(pathKey(cwd, file.destination)));
      }
    } else if (item.dependencies.some((dep) => removed.has(dep))) used.add(item.name);
  }
  function scan(dir: string) {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const file = join(dir, entry.name);
      if (entry.isDirectory() && !ignored.has(entry.name)) scan(file);
      if (!entry.isFile() || !/\.(?:[cm]?[jt]sx?|css|mdx|astro|vue|svelte)$/.test(file) || paths.has(pathKey(cwd, file))) continue;
      const source = readFileSync(file, "utf8");
      const imports = /(?:\bfrom|\bimport|\brequire|@import)\s*(?:\(\s*)?["'`]([^"'`\s]+)["'`]/g;
      for (const match of source.matchAll(imports)) {
        const spec = match[1]!.replace(/([?#]).*$/, "");
        const candidates = [resolve(dirname(file), spec)];
        for (const [target, alias] of Object.entries(config.aliases)) {
          const prefix = alias.replace(/\/$/, "") + "/";
          if (spec.startsWith(prefix)) candidates.push(resolve(cwd, config.dirs[target as keyof Config["aliases"]], spec.slice(prefix.length)));
        }
        if (candidates.some((path) => targets.has(moduleKey(pathKey(cwd, path))))) used.add(relative(cwd, file));
      }
    }
  }
  scan(resolve(cwd));
  return [...used];
}

function unusedHelpers(lock: Lock, removed: Set<string>) {
  const helpers = new Set<string>();
  let changed = true;
  while (changed) {
    changed = false;
    for (const name of [...removed, ...helpers]) {
      for (const dep of lock.get(name)!.dependencies) {
        const item = lock.get(dep);
        if (!item?.internal || item.direct || helpers.has(dep) || removed.has(dep)) continue;
        if ([...lock.values()].some((other) => !removed.has(other.name) && !helpers.has(other.name)
          && other.dependencies.includes(dep))) continue;
        helpers.add(dep);
        changed = true;
      }
    }
  }
  return [...helpers];
}

export async function remove(names: string[], { cwd, dryRun = false, prune }: { cwd: string; dryRun?: boolean; prune?: boolean }) {
  const config = readConfig(cwd);
  const lock = readLock(cwd, config);
  const removed = new Set(names.map((name) => qualify(config.registry, name, cwd)));
  for (const name of removed) {
    if (!lock.has(name)) throw new CliError(name + " is not tracked. Run update " + name + " --adopt first.");
  }
  const helpers = unusedHelpers(lock, removed);
  if (helpers.length) {
    logger.info("Unused internal dependencies: " + helpers.join(", ") + " (remove with --prune)");
    if (prune || (!dryRun && isInteractive() && await confirm({ message: "Remove unused internal dependencies?" }))) {
      helpers.forEach((name) => removed.add(name));
    }
  }
  const used = importers(cwd, config, removed, lock);
  if (used.length) throw new CliError("Still used by " + used.join(", ") + ". Remove those imports or dependents first.");
  const files: string[] = [];
  const modified: string[] = [];
  for (const name of removed) {
    for (const { destination, hash: base } of lock.get(name)!.files) {
      const file = checkedPath(cwd, destination);
      if (!existsSync(file)) continue;
      if (hash(readText(file)) !== base) {
        modified.push(destination);
        logger.warn(destination + " has local edits.");
        if (!dryRun && (!isInteractive() || !await confirm({ message: "Delete modified " + destination + "?" }))) {
          throw new CliError("Keep " + destination + ". Confirm deletion in a terminal.");
        }
      }
      files.push(destination);
      logger.step("Remove " + destination);
    }
  }
  if (!dryRun) {
    for (const file of files) unlinkSync(checkedPath(cwd, file));
    for (const name of removed) lock.delete(name);
    saveLock(cwd, lock);
  }
  result({ items: [...removed], files, modified, helpers, dryRun });
}
