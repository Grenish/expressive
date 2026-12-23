import type { Command } from "commander";
import { catalog, type CatalogOptions } from "../utils/catalog";
import { logger } from "../utils/logger";
import { resolveTree } from "../utils/registry";
import { inspectItem } from "../utils/write";

export async function info(name: string, options: CatalogOptions) {
  const { config, registry } = catalog(options);
  const items = await resolveTree(registry, [name], options.cwd);
  const item = items.at(-1)!;
  const local = config && inspectItem(options.cwd, item, config);
  const files = local?.files.map((file) => file.path) ?? item.files.map((file) => file.target + "/" + file.path);
  const dependencies = new Set(items.flatMap((dep) => dep.dependencies));
  logger.step(item.name);
  logger.info(item.description);
  logger.info(`Files: ${files.join(", ")}`);
  logger.info(`Expressive: ${items.slice(0, -1).map((dep) => dep.name).join(", ") || "none"}`);
  logger.info(`npm: ${[...dependencies].join(", ") || "none"}`);
  logger.info(`Status: ${local?.status ?? "not installed"}`);

  const file = item.files[0];
  if (!file) return;
  const alias = file.target !== "styles" && config?.aliases[file.target];
  const path = alias ? alias.replace(/\/$/, "") + "/" + file.path
    : config ? "./" + files[0]!.replaceAll("\\", "/") : "@/" + file.target + "/expressive/" + file.path;
  if (file.target === "styles") return logger.info(`import "${path}";`);
  const symbol = name.split("-").map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join("")
    + (item.type === "block" ? "Block" : "");
  const exports = [...file.content.matchAll(/^export (?:const|function|class) (\w+)/gm)].map((match) => match[1]);
  const binding = exports.includes(symbol) ? symbol : exports[0];
  logger.info(`import ${binding ? "{ " + binding + " }" : "* as Item"} from "${path.replace(/\.tsx?$/, "")}";`);
}

export function registerInfo(program: Command) {
  program.command("info")
    .description("show files, dependencies, local status and an example import")
    .argument("<item>")
    .option("-r, --registry <url|path>", "registry to read from")
    .option("-c, --cwd <path>", "project directory", process.cwd())
    .action((name: string, options: CatalogOptions) => info(name, options));
}
