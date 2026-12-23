import { result } from "../utils/output";
import { type Command, Option } from "commander";
import pc from "picocolors";
import { catalog, type CatalogOptions, groupItems, groupName, hasLocalFiles, itemType } from "../utils/catalog";
import { logger } from "../utils/logger";
import { fetchIndex, fetchItem } from "../utils/registry";
import { inspectItem } from "../utils/write";

interface ListOptions extends CatalogOptions {
  group?: string;
  type?: string;
  installed?: boolean;
  modified?: boolean;
}

export async function list(options: ListOptions, query?: string) {
  const { cwd } = options;
  const { config, registry } = catalog(options);
  const index = await fetchIndex(registry, cwd);
  const entries = (options.group ? groupItems(index, options.group) : index).filter((entry) => !entry.internal
    && (!options.type || itemType(entry) === options.type)
    && (!query || [entry.name, entry.description, groupName(entry)].some((text) => text.toLowerCase().includes(query.toLowerCase()))));

  const rows = await Promise.all(entries.map(async (entry) => {
    const installed = config && hasLocalFiles(cwd, config, entry);
    if ((options.installed || options.modified) && !installed) return;
    if (options.modified && config) {
      const item = await fetchItem(registry, entry.name, cwd, index);
      if (inspectItem(cwd, item, config).status !== "modified") return;
    }
    const label = entry.name + (entry.status ? ` [${entry.status}]` : "");
    return { label, installed, entry };
  }));
  const groups = new Map<string, NonNullable<typeof rows[number]>[]>();
  let width = 0;
  for (const row of rows) {
    if (!row) continue;
    width = Math.max(width, row.label.length);
    const group = groupName(row.entry);
    if (!groups.has(group)) groups.set(group, []);
    groups.get(group)!.push(row);
  }
  result({ items: rows.flatMap((row) => row ? [{
    name: row.entry.name, type: itemType(row.entry), group: groupName(row.entry), description: row.entry.description,
    installed: Boolean(row.installed), status: row.entry.status ?? null,
  }] : []) });
  if (!groups.size) logger.info("No matching items.");
  for (const [group, items] of groups) {
    logger.info(pc.bold(group));
    for (const { label, installed, entry } of items) {
      logger.info(`${installed ? pc.green("●") : pc.dim("○")} ${pc.bold(label.padEnd(width))}  ${pc.dim(entry.description)}`);
    }
  }
}

export function registerList(program: Command) {
  program.command("list")
    .description("list available items by group")
    .addOption(new Option("--type <type>", "item type").choices(["component", "block", "shader", "lib"]))
    .option("--group <name>", "filter by group")
    .option("--installed", "only installed items")
    .option("--modified", "only installed items with local differences")
    .option("-r, --registry <url|path>", "registry to read from")
    .option("-c, --cwd <path>", "project directory", process.cwd())
    .action((options: ListOptions) => list(options));

  program.command("search")
    .description("search item names, descriptions and groups")
    .argument("<query>")
    .option("-r, --registry <url|path>", "registry to read from")
    .option("-c, --cwd <path>", "project directory", process.cwd())
    .action((query: string, options: ListOptions) => list(options, query));
}
