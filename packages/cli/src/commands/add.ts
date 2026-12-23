import type { Command } from "commander";
import pc from "picocolors";
import { groupItems, groupName, hasLocalFiles } from "../utils/catalog";
import { type Config, readConfig } from "../utils/config";
import { installDependencies, missingDependencies } from "../utils/install";
import { prepareItems, readLock } from "../utils/lock";
import { CliError, logger } from "../utils/logger";
import { result } from "../utils/output";
import { detectPackageManager } from "../utils/project";
import { isInteractive, progress, search } from "../utils/prompt";
import { itemMetadata, type RegistryIndexEntry, resolveTree } from "../utils/registry";
import { itemParts, namespacePattern } from "../utils/safety";
import { qualify } from "../utils/sources";
import { askToReplace, inspectItem, type WriteOptions, writeItems } from "../utils/write";

export interface AddOptions extends WriteOptions {
  cwd: string;
  install?: boolean;
  registry?: string;
  group?: string;
  all?: boolean;
  dryRun?: boolean;
}

/** Let someone pick from everything public, group by group, with what's installed marked. */
function pickItems(cwd: string, config: Config, index: RegistryIndexEntry[]) {
  const items = index.filter((entry) => !entry.internal && entry.status !== "deprecated");
  // Helpers come along with the components that need them, so they go last.
  const groups = [...new Set(items.map(groupName))].sort((a, b) => Number(a === "Libraries") - Number(b === "Libraries"));
  const width = Math.max(...items.map((entry) => entry.name.length));
  const options = groups.flatMap((group) =>
    items.filter((entry) => groupName(entry) === group).map((entry) => {
      const notes = [group, entry.status, hasLocalFiles(cwd, config, entry) && "installed"].filter(Boolean).join(" · ");
      // What's left of the line next to clack's own marks, so a long description doesn't wrap.
      const room = (process.stdout.columns || 80) - width - notes.length - 12;
      const { name, description } = entry;
      return {
        value: name,
        label: `${name.padEnd(width)}  ${pc.dim(notes)}`,
        hint: description.length > room ? `${description.slice(0, Math.max(0, room)).trimEnd()}…` : description,
        keywords: `${name} ${notes}`,
        description,
      };
    }));
  return search({ message: "What would you like to add?", options });
}

export async function add(names: string[], options: AddOptions) {
  const config = readConfig(options.cwd);
  const registry = options.registry ?? config.registry;
  const pick = !names.length && !options.all && !options.group;
  if (pick && !isInteractive()) throw new CliError("Specify an item, --group or --all.");
  names = names.map((name) => qualify(registry, name, options.cwd));
  const index = await itemMetadata(registry, options.cwd, names, Boolean(pick || options.all || options.group));
  // Without a namespace: only the default registry's items, not those of a namespace that is named next to --group.
  const scope = namespacePattern.test(registry) ? registry : "";
  const own = index.filter((entry) => itemParts(entry.name).namespace === scope);
  const requested = new Set(pick ? await pickItems(options.cwd, config, own) : names);
  if (options.all || options.group) {
    const selected = options.group ? groupItems(own, options.group) : own.filter((entry) => !entry.internal);
    for (const entry of selected) requested.add(entry.name);
  }
  const items = await progress("Reading the registry", () => resolveTree(registry, [...requested], options.cwd, index));
  // Stops here when a file belongs to another item.
  prepareItems(options.cwd, config, items, readLock(options.cwd, config));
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
    items: items.map((item) => item.name),
    dependencies: missingDependencies(options.cwd, dependencies),
    created: created.map((file) => file.path),
    changed: changed.map((file) => file.path),
    dryRun: Boolean(options.dryRun),
  };
  if (options.dryRun) {
    for (const file of created) logger.info("Create " + file.path);
    const action = options.overwrite ? "Replace" : options.yes || !isInteractive() ? "Skip" : "Confirm";
    for (const file of changed) logger.info(action + " " + file.path);
    return { ...summary, written: [], skipped: [] };
  }

  const replace = await askToReplace(options.cwd, items, config, options);
  const { written, skipped } = writeItems(options.cwd, items, config, { ...options, replace }, {
    direct: (name) => requested.has(name),
    internal: (name) => Boolean(index.find((entry) => entry.name === name)?.internal),
  });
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
    .argument("[components...]", "components to add, e.g. button dialog (none: pick from a list)")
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
