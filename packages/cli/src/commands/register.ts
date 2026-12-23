import type { Command } from "commander";
import { result } from "../utils/output";
import { remove } from "./remove";
import { skills } from "./skills";
import { update } from "./update";

export function registerCommands(program: Command) {
  function project(command: Command) {
    return command.option("-c, --cwd <path>", "project directory", process.cwd());
  }
  project(program.command("update [items...]"))
    .description("merge upstream changes into tracked source")
    .option("-r, --registry <url|path>", "registry to read from")
    .option("--dry-run", "preview changes only")
    .option("--adopt", "track existing files against today's registry, keeping edits")
    .option("--no-install", "skip npm packages")
    .action(update);
  project(program.command("remove <items...>"))
    .description("remove unused, tracked files")
    .option("--dry-run", "preview changes only")
    .option("--prune", "also remove unused internal dependencies")
    .action(remove);
  project(program.command("skills"))
    .description("install or update the Expressive skill for project agents")
    .option("--overwrite", "replace locally edited skill files")
    .action(async (options) => result(await skills(options)));
  project(program.command("registry").command("build [manifest]"))
    .description("compile a registry.json manifest and src/ into registry JSON")
    .option("-o, --output <path>", "output directory", "public/r")
    .action(async (manifest, options) => (await import("./build")).buildRegistry(manifest ?? "registry.json", options));
  project(program.command("mcp"))
    .description("serve read-only MCP tools on stdio")
    .option("-r, --registry <url|path>", "registry to read from")
    .action(async (options) => (await import("./mcp")).mcp(options));
}
