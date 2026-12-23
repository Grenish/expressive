import type { Command } from "commander";
import { createTwoFilesPatch, diffLines } from "diff";
import pc from "picocolors";
import { type CatalogOptions, hasLocalFiles } from "../utils/catalog";
import { readConfig } from "../utils/config";
import { logger } from "../utils/logger";
import { fetchIndex, fetchItem } from "../utils/registry";
import { inspectItem } from "../utils/write";

interface DiffOptions extends CatalogOptions {
  stat?: boolean;
  exitCode?: boolean;
}

export async function diff(name: string | undefined, options: DiffOptions) {
  const { cwd } = options;
  const config = readConfig(cwd);
  const registry = options.registry ?? config.registry;
  const index = name ? [] : await fetchIndex(registry, cwd);
  const names = name ? [name] : index.filter((entry) => hasLocalFiles(cwd, config, entry)).map((entry) => entry.name);
  const items = await Promise.all(names.map((key) => fetchItem(registry, key, cwd, name ? undefined : index)));
  let changed = 0;
  for (const item of items) {
    const { files, status } = inspectItem(cwd, item, config);
    if (status === "clean") {
      logger.success(name ? `${name} matches the registry.` : `${item.name}: clean`);
      continue;
    }
    changed++;
    logger.step(`${item.name}: ${status}`);
    for (const { path, content, local } of files) {
      if (local === content) continue;
      if (local === undefined) {
        logger.warn(`${path} is not installed`);
        continue;
      }
      if (options.stat) {
        let added = 0;
        let removed = 0;
        for (const part of diffLines(content, local)) {
          if (part.added) added += part.count;
          if (part.removed) removed += part.count;
        }
        logger.info(`${path}  +${added} -${removed}`);
        continue;
      }
      const patch = createTwoFilesPatch(`registry/${path}`, path, content, local);
      for (const line of patch.split("\n")) {
        console.log(line.startsWith("+") ? pc.green(line) : line.startsWith("-") ? pc.red(line) : line);
      }
    }
  }
  if (!name) logger.info(`${items.length - changed} clean, ${changed} modified`);
  if (changed && options.exitCode) process.exitCode = 1;
}

export function registerDiff(program: Command) {
  program.command("diff")
    .description("compare one item or every installed item with the registry")
    .argument("[component]", "component name")
    .option("--stat", "show file and line counts instead of patches")
    .option("--exit-code", "exit with code 1 if differences are found")
    .option("-r, --registry <url|path>", "registry to read from")
    .option("-c, --cwd <path>", "project directory", process.cwd())
    .action((name: string | undefined, options: DiffOptions) => diff(name, options));
}
