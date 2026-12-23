import { createTwoFilesPatch } from "diff";
import { merge } from "node-diff3";
import { hasLocalFiles } from "../utils/catalog";
import { readConfig } from "../utils/config";
import { installDependencies, missingDependencies } from "../utils/install";
import { lockedFile, portable, prepareItems, readLock, recordFile, saveLock } from "../utils/lock";
import { CliError, logger } from "../utils/logger";
import { result } from "../utils/output";
import { detectPackageManager } from "../utils/project";
import { isInteractive, select } from "../utils/prompt";
import { fetchIndex, itemMetadata, resolveTree } from "../utils/registry";
import { checkedPath } from "../utils/safety";
import { qualify } from "../utils/sources";
import { inspectItem, writeText } from "../utils/write";

interface UpdateOptions {
  cwd: string;
  registry?: string;
  dryRun?: boolean;
  install?: boolean;
  adopt?: boolean;
}

export function reconcile(base: string | undefined, local: string | undefined, upstream: string, adopt = false) {
  if (local === upstream) return { action: base === undefined ? "adopt" : "clean", content: local };
  if (base === undefined) {
    if (local === undefined) return { action: "create", content: upstream };
    return { action: adopt ? "adopt" : "conflict", content: local };
  }
  if (local === base) return { action: "update", content: upstream };
  if (upstream === base) return { action: "keep", content: local };
  if (local !== undefined) {
    const lines = (text: string) => text.split(/(?<=\n)/);
    const merged = merge(lines(local), lines(base), lines(upstream));
    if (!merged.conflict) return { action: "merge", content: merged.result.join("") };
  }
  return { action: "conflict", content: local };
}

export async function update(names: string[], options: UpdateOptions) {
  const { cwd, dryRun = false } = options;
  const config = readConfig(cwd);
  const registry = options.registry ?? config.registry;
  const lock = readLock(cwd, config);
  const requested = names.length ? names.map((name) => qualify(registry, name, cwd)) : [...lock.keys()];
  if (!names.length && options.adopt) {
    for (const entry of await fetchIndex(registry, cwd)) {
      if (hasLocalFiles(cwd, config, entry) && !lock.has(entry.name)) requested.push(entry.name);
    }
  }
  if (!requested.length) throw new CliError("No tracked items. Run update --adopt to track the components you already have.");
  const items = await resolveTree(registry, requested, cwd);
  const records = prepareItems(cwd, config, items, lock);
  const index = await itemMetadata(registry, cwd, items.map((item) => item.name));
  const files = [];
  const writes = new Map<string, string>();
  const conflicts: string[] = [];
  for (const [i, item] of items.entries()) {
    const record = records[i]!;
    const inspected = inspectItem(cwd, item, config);
    if (!lock.has(item.name) && requested.includes(item.name)) {
      if (inspected.status === "not installed") throw new CliError("Run add " + item.name + " first.");
      record.direct = true;
    }
    record.internal ||= Boolean(index.find((entry) => entry.name === item.name)?.internal);
    const destinations = new Set(inspected.files.map((file) => portable(file.path)));
    for (const { destination } of record.files) {
      if (destinations.has(destination)) continue;
      logger.warn(destination + " is no longer in the registry. Review it manually.");
      files.push({ item: item.name, path: destination, action: "obsolete" });
    }
    for (const [j, { path, content, local }] of inspected.files.entries()) {
      const base = record.files.find((file) => file.destination === portable(path))?.base;
      const change = reconcile(base, local, content, options.adopt);
      const patch = change.action === "clean" ? undefined
        : createTwoFilesPatch(path, "registry/" + path, local ?? "", change.action === "merge" ? change.content! : content);
      if (patch) logger.info(patch);
      if (change.action === "conflict") {
        if (!dryRun && isInteractive()) {
          change.action = await select({
            message: path + " has conflicting changes.",
            options: [{ value: "keep", label: "Keep my copy" }, { value: "update", label: "Use registry version" }],
          });
          if (change.action === "update") change.content = content;
        } else conflicts.push(path);
      }
      if (change.content !== undefined && change.content !== local) writes.set(path, change.content);
      if (change.action !== "clean") logger.step(change.action + " " + path);
      files.push({ item: item.name, path, action: change.action, patch });
      recordFile(record, lockedFile(item.files[j]!, path, content));
    }
    lock.set(item.name, record);
  }
  const dependencies = missingDependencies(cwd, items.flatMap((item) => item.dependencies));
  if (dependencies.length) logger.info("npm: " + dependencies.join(", "));
  if (conflicts.length) {
    const error = "Conflicts in " + conflicts.join(", ") + ". Resolve manually or run update in a terminal.";
    logger.error(error);
    process.exitCode = 1;
    return result({ error, dryRun, files, conflicts, dependencies, written: [] });
  }
  if (!dryRun) {
    for (const [path, content] of writes) {
      writeText(checkedPath(cwd, path), content);
    }
    saveLock(cwd, lock);
    if (options.install !== false) await installDependencies(cwd, detectPackageManager(cwd), dependencies);
  }
  logger.success(`${writes.size} file(s) ${dryRun ? "would change" : "updated"}.`);
  result({ dryRun, files, conflicts, dependencies, written: dryRun ? [] : [...writes.keys()] });
}
