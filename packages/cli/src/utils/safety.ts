import { lstatSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { CliError } from "./logger";
import type { RegistryItem } from "./registry";

export const namespacePattern = /^@[a-zA-Z0-9][\w.-]*$/;

export function itemParts(name: string) {
  if (typeof name !== "string" || !/^(?:@[\w-][\w.-]*\/)?[\w-][\w.-]*$/.test(name) || name.length > 200) {
    throw new CliError("Invalid registry item name.");
  }
  const [namespace, slug] = name.includes("/") ? name.split("/") : ["", name];
  if (slug!.toLowerCase() === "index" || (namespace && !namespacePattern.test(namespace)) || !safeSegment(slug!)) {
    throw new CliError("Invalid registry item name.");
  }
  return { namespace: namespace!, slug: slug! };
}

function safeSegment(part: string) {
  return /^[\w-][\w.-]*$/.test(part) && !part.endsWith(".") && !/^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(part);
}

export function checkPath(path: string) {
  if (typeof path !== "string" || !path.split("/").every(safeSegment)) throw new CliError("Unsafe registry path.");
}

// Check existing parents too. A symlink inside a configured directory could redirect a read or write.
export function checkedPath(cwd: string, path: string) {
  const file = resolve(cwd, path);
  const root = resolve(cwd);
  for (let dir = file; dir !== root && dir !== dirname(dir); dir = dirname(dir)) {
    const stat = lstatSync(dir, { throwIfNoEntry: false });
    if (stat && (stat.isSymbolicLink() || (dir === file && (!stat.isFile() || stat.nlink > 1)))) {
      throw new CliError("Unsafe file or symlink: " + path);
    }
  }
  return file;
}

export function checkFiles(item: { files: { path: string; target: string; content?: string }[] }, index = false) {
  if (!Array.isArray(item.files)) throw new CliError("Invalid registry files.");
  for (const file of item.files) {
    checkPath(file?.path);
    if (!["components", "lib", "styles", "tokens"].includes(file.target)
      || (file.target === "styles" ? !file.path.endsWith(".css") : !/\.(?:[cm]?[jt]sx?|css)$/.test(file.path))
      || (!index && (typeof file.content !== "string" || file.content.includes("\0")))) throw new CliError("Unsafe registry path or content.");
  }
}

export function checkDependencies(item: Pick<RegistryItem, "dependencies" | "registryDependencies">) {
  // Only pass package names with optional versions to a package manager. No flags, URLs or local specs.
  const spec = /^(?:@[\w][\w.-]*\/)?[\w][\w.-]*(?:@[\w~^*<>=][\w.*+-]*)?$/;
  if (!Array.isArray(item.dependencies) || !Array.isArray(item.registryDependencies)
    || item.dependencies.some((dep) => typeof dep !== "string" || !spec.test(dep))) {
    throw new CliError("Invalid registry dependencies.");
  }
  item.registryDependencies.forEach(itemParts);
}
