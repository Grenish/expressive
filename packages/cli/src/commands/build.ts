import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import Ajv from "ajv";
import schema from "../../../../apps/www/public/schema/registry-item.json";
import { compileRegistry } from "../../../registry/scripts/compile-registry";
import { CliError, logger } from "../utils/logger";
import { checkDependencies, checkedPath, checkFiles, itemParts } from "../utils/safety";
import { result } from "../utils/output";

export function buildRegistry(manifest: string, options: { cwd: string; output: string }) {
  const file = resolve(options.cwd, manifest);
  const root = dirname(file);
  const input = JSON.parse(readFileSync(file, "utf8"));
  const entries: Parameters<typeof compileRegistry>[1] = Array.isArray(input) ? input : input?.items;
  if (!Array.isArray(entries) || !entries.length) throw new CliError("Expected a registry items array.");
  const seen = new Set<string>();
  for (const entry of entries) {
    if (itemParts(entry?.name).namespace || seen.has(entry.name.toLowerCase())) throw new CliError("Invalid or duplicate item.");
    seen.add(entry.name.toLowerCase());
    if (!Array.isArray(entry.files) || (entry.internal !== undefined && typeof entry.internal !== "boolean")
      || (entry.group !== undefined && typeof entry.group !== "string")
      || (entry.status !== undefined && !["new", "deprecated", "preview"].includes(entry.status))) {
      throw new CliError("Invalid registry entry " + entry.name);
    }
    checkDependencies({ dependencies: entry.dependencies ?? [], registryDependencies: entry.registryDependencies ?? [] });
    checkFiles(entry, true);
    for (const source of entry.files) checkedPath(root, "src/" + source.path);
  }
  const { items, index } = compileRegistry(root, entries);
  const ajv = new Ajv();
  const validate = ajv.compile(schema);
  const output = resolve(options.cwd, options.output);
  const files = new Map<string, unknown>();
  for (const item of items) {
    const name = item.name;
    if (!validate(item)) throw new CliError(name + ": " + ajv.errorsText(validate.errors));
    files.set(checkedPath(options.cwd, resolve(output, item.name + ".json")), item);
  }
  files.set(checkedPath(options.cwd, resolve(output, "index.json")), index);
  mkdirSync(output, { recursive: true });
  for (const [path, data] of files) writeFileSync(path, JSON.stringify(data, null, 2) + "\n");
  logger.success(`${items.length} items → ${output}`);
  result({ output, items: items.map((item) => item.name) });
}
