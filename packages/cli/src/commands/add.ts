import type { Command } from "commander";
import { prepareItems, readLock, saveLock } from "../utils/lock";
import { result } from "../utils/output";
import { itemParts, namespacePattern } from "../utils/safety";
import { qualify } from "../utils/sources";
import { isInteractive } from "../utils/prompt";
import { groupItems } from "../utils/catalog";
import { readConfig } from "../utils/config";
import { installDependencies, missingDependencies } from "../utils/install";
import { CliError, logger } from "../utils/logger";
import { detectPackageManager } from "../utils/project";
import { itemMetadata, resolveTree } from "../utils/registry";
import { inspectItem, type WriteOptions, writeItem } from "../utils/write";

export interface AddOptions extends WriteOptions {
  cwd: string;
  install?: boolean;
  registry?: string;
  group?: string;
  all?: boolean;
  dryRun?: boolean;
}

export async function add(names: string[], options: AddOptions) {
  const config = readConfig(options.cwd);
  const registry = options.registry ?? config.registry;
  if (!names.length && !options.all && !options.group) throw new CliError("Specify an item, --group or --all.");
  const requested = new Set(names.map((name) => qualify(registry, name, options.cwd)));
  const index = await itemMetadata(registry, options.cwd, [...requested], Boolean(options.all || options.group));
  if (options.all || options.group) {
    const scope = namespacePattern.test(registry) ? registry : "";
    const primary = index.filter((entry) => itemParts(entry.name).namespace === scope);
    const selected = options.group ? groupItems(primary, options.group) : primary.filter((entry) => !entry.internal);
    for (const entry of selected) requested.add(entry.name);
  }
  const items = await resolveTree(registry, [...requested], options.cwd, index);
  const lock = readLock(options.cwd, config);
  const records = prepareItems(options.cwd, config, registry, items, lock);
  const dependencies = items.flatMap((item) => item.dependencies);
  const files = items.flatMap((item) => inspectItem(options.cwd, item, config).files);
  const created = files.filter((file) => file.local === undefined);
  const changed = files.filter((file) => file.local !== undefined && file.content !== file.local);
  logger.step((options.dryRun ? "Dry run" : "Plan") + ": " + items.map((item) => item.name).join(", "));
  logger.info([created.length + " new", changed.length + " modified", (files.length - created.length - changed.length) + " unchanged"].join(", "));
  if (options.install !== false) {
    const missing = missingDependencies(options.cwd, dependencies);
    if (missing.length) logger.info("npm: " + missing.join(", "));
  }
  const statusOf = (name: string) => index.find((entry) => entry.name === name && !entry.internal)?.status;
  for (const item of items) {
    if (statusOf(item.name) === "deprecated") logger.warn(item.name + " is deprecated. " + item.description);
  }
  const previews = items.map((item) => item.name).filter((name) => statusOf(name) === "preview");
  if (previews.length) logger.warn("In preview, so the API may change: " + previews.join(", "));
  const summary = {
    items: items.map((item) => item.name), dependencies: missingDependencies(options.cwd, dependencies),
    created: created.map((file) => file.path), changed: changed.map((file) => file.path),
    dryRun: Boolean(options.dryRun),
  };
  if (options.dryRun) {
    for (const file of created) logger.info("Create " + file.path);
    const action = options.overwrite ? "Replace" : options.yes || !isInteractive() ? "Skip" : "Confirm";
    for (const file of changed) logger.info(action + " " + file.path);
    return { ...summary, written: [], skipped: [] };
  }

  const written: string[] = [];
  const skipped: string[] = [];
  for (const [i, item] of items.entries()) {
    const record = records[i]!;
    record.direct ||= requested.has(item.name);
    record.internal ||= Boolean(index.find((entry) => entry.name === item.name)?.internal);
    const change = await writeItem(options.cwd, item, config, options, record);
    const previous = lock.get(item.name);
    if (change.skipped.length && previous) {
      record.dependencies = [...new Set([...previous.dependencies, ...record.dependencies])];
    }
    written.push(...change.written);
    skipped.push(...change.skipped);
    if (record.files.length) lock.set(item.name, record);
  }
  saveLock(options.cwd, lock);

  for (const path of written) logger.success(path);
  if (written.length === 0 && skipped.length === 0) logger.info("Everything is up to date.");

  if (options.install !== false) {
    await installDependencies(options.cwd, detectPackageManager(options.cwd), dependencies);
  }
  return { ...summary, written, skipped };
}

export function registerAdd(program: Command) {
  program
    .command("add")
    .description("add components to your project")
    .argument("[components...]", "components to add, e.g. button dialog")
    .option("--all", "add all public items")
    .option("--group <name>", "add a group, e.g. ai, shaders or blocks")
    .option("--dry-run", "show the plan without writing or installing anything")
    .option("-o, --overwrite", "overwrite files with local changes", false)
    .option("-y, --yes", "skip prompts", false)
    .option("--no-install", "don't install npm dependencies")
    .option("-r, --registry <url|path>", "registry to read from (defaults to expressive.json)")
    .option("-c, --cwd <path>", "project directory", process.cwd())
    .action(async (names: string[], options: AddOptions) => {
      result(await add(names, options));
    });
}
