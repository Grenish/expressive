import type { Command } from "commander";
import { matchesGroup } from "../utils/catalog";
import { readConfig } from "../utils/config";
import { installDependencies, missingDependencies } from "../utils/install";
import { CliError, logger } from "../utils/logger";
import { detectPackageManager } from "../utils/project";
import { fetchIndex, resolveTree } from "../utils/registry";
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
  // Older private registries may serve individual items without an index.
  const index = await fetchIndex(registry, options.cwd).catch((error) => {
    if (options.all || options.group) throw error;
    return [];
  });
  const requested = new Set(names);
  if (options.all || options.group) {
    const selected = index.filter((entry) => !entry.internal && (!options.group || matchesGroup(entry, options.group)));
    if (!selected.length) throw new CliError("No registry items matched " + (options.group ?? "--all"));
    for (const entry of selected) requested.add(entry.name);
  }
  const items = await resolveTree(registry, [...requested], options.cwd, index);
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
  for (const item of items) {
    const entry = index.find((entry) => entry.name === item.name);
    if (entry?.internal) continue;
    if (entry?.status === "deprecated") logger.warn(item.name + " is deprecated. " + item.description);
    if (entry?.status === "preview") logger.warn(item.name + " is in preview. Its API may change.");
  }
  if (options.dryRun) {
    for (const file of created) logger.info("Create " + file.path);
    const action = options.overwrite ? "Replace" : options.yes ? "Skip" : "Confirm";
    for (const file of changed) logger.info(action + " " + file.path);
    return { items, written: [] };
  }

  const written: string[] = [];
  let skipped = 0;
  for (const item of items) {
    const result = await writeItem(options.cwd, item, config, options);
    written.push(...result.written);
    skipped += result.skipped.length;
  }

  for (const path of written) logger.success(path);
  if (written.length === 0 && skipped === 0) logger.info("Everything is up to date.");

  if (options.install !== false) {
    await installDependencies(options.cwd, detectPackageManager(options.cwd), dependencies);
  }
  return { items, written };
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
      await add(names, options);
    });
}
