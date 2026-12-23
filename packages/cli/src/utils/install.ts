import { readConfig } from "./config";
import { isInteractive } from "./prompt";
import { jsonMode } from "./output";
import { execa } from "execa";
import type { PackageManager } from "./project";
import { logger } from "./logger";
import { readPackageJson } from "./project";

export function missingDependencies(cwd: string, specs: string[]) {
  const pkg = readPackageJson(cwd);
  const existing = { ...pkg.dependencies, ...pkg.devDependencies };
  return [...new Set(specs)].filter((spec) => !(spec.replace(/(?<=.)@[^@]*$/, "") in existing));
}

export async function installDependencies(cwd: string, packageManager: PackageManager, specs: string[]) {
  const missing = missingDependencies(cwd, specs);
  if (missing.length === 0) return;

  logger.step(`Installing ${missing.join(", ")}`);
  const command = packageManager === "npm" ? "install" : "add";
  // Registry credentials must not be inherited by package lifecycle scripts.
  const { registry, registries } = readConfig(cwd);
  const env = { ...process.env };
  for (const match of JSON.stringify({ registry, registries }).matchAll(/\$\{([A-Za-z_]\w*)\}/g)) {
    delete env[match[1]!];
  }
  await execa(packageManager, [command, ...missing], {
    env, extendEnv: false,
    cwd, stdin: isInteractive() ? "inherit" : "ignore", stdout: jsonMode() ? process.stderr : "inherit", stderr: "inherit",
  });
}
