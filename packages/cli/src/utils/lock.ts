import { createHash, randomUUID } from "node:crypto";
import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import type { Config, Target } from "./config";
import { CliError } from "./logger";
import type { RegistryItem } from "./registry";
import { checkedPath, checkFiles, itemParts } from "./safety";
import { targetPath } from "./transform";

export const LOCK = ".expressive-lock.json";

export interface LockedFile {
  target: Target;
  path: string;
  /** Where the file is, from the directories in expressive.json. */
  destination: string;
  hash: string;
  base: string;
}

export interface LockedItem {
  name: string;
  internal: boolean;
  direct: boolean;
  dependencies: string[];
  files: LockedFile[];
}

export type Lock = Map<string, LockedItem>;

export function hash(text: string) {
  return createHash("sha256").update(text).digest("hex");
}

export function portable(path: string) {
  return path.replaceAll("\\", "/");
}

export function pathKey(cwd: string, path: string) {
  return portable(resolve(cwd, path)).toLowerCase();
}

export function readLock(cwd: string, config: Config): Lock {
  const file = checkedPath(cwd, LOCK);
  const lock: Lock = new Map();
  if (!existsSync(file)) return lock;
  try {
    const data = JSON.parse(readFileSync(file, "utf8"));
    if (data.version !== 1 || !Array.isArray(data.items)) throw new Error();
    const seen = new Set<string>();
    for (const item of data.items as LockedItem[]) {
      itemParts(item.name);
      if (lock.has(item.name) || !Array.isArray(item.dependencies) || typeof item.direct !== "boolean"
        || typeof item.internal !== "boolean") throw new Error();
      item.dependencies.forEach(itemParts);
      checkFiles(item, true);
      for (const file of item.files) {
        const path = targetPath(config, file.target, file.path);
        const key = pathKey(cwd, path);
        if (key === pathKey(cwd, config.css) || hash(file.base) !== file.hash || seen.has(key)) throw new Error();
        seen.add(key);
        // A project can move its folders by editing expressive.json. The lock follows.
        file.destination = portable(path);
      }
      lock.set(item.name, item);
    }
  } catch {
    throw new CliError(LOCK + " is damaged. Restore it from version control, or delete it and run update --adopt.");
  }
  return lock;
}

export function saveLock(cwd: string, lock: Lock) {
  const file = checkedPath(cwd, LOCK);
  const text = JSON.stringify({ version: 1, items: [...lock.values()] }, null, 2) + "\n";
  if (existsSync(file) && readFileSync(file, "utf8") === text) return;
  const temp = file + "." + randomUUID();
  writeFileSync(temp, text, { flag: "wx" });
  renameSync(temp, file);
}

export function lockedFile(file: RegistryItem["files"][number], destination: string, base: string): LockedFile {
  return { target: file.target, path: file.path, destination: portable(destination), hash: hash(base), base };
}

export function prepareItems(cwd: string, config: Config, items: RegistryItem[], lock: Lock) {
  const owners = new Map<string, string>();
  for (const item of lock.values()) {
    for (const file of item.files) owners.set(pathKey(cwd, file.destination), item.name);
  }
  const planned = new Set<string>();
  return items.map((item): LockedItem => {
    const old = lock.get(item.name);
    for (const file of item.files) {
      const path = targetPath(config, file.target, file.path);
      const key = pathKey(cwd, path);
      checkedPath(cwd, path);
      const owner = owners.get(key);
      if (owner && owner !== item.name) throw new CliError(path + " belongs to " + owner + ".");
      if (planned.has(key) || key === pathKey(cwd, config.css)) throw new CliError("Conflicting registry path: " + path);
      planned.add(key);
    }
    return {
      name: item.name,
      direct: old?.direct ?? false, internal: old?.internal ?? false,
      dependencies: item.registryDependencies, files: old?.files.slice() ?? [],
    };
  });
}

export function recordFile(item: LockedItem, file: LockedFile) {
  const index = item.files.findIndex((entry) => entry.destination === file.destination);
  if (index < 0) item.files.push(file);
  else item.files[index] = file;
}
