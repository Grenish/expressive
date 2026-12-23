import { execa } from "execa";
import type { PackageManager } from "./project";
import { readConfig } from "./config";
import { CliError, logger } from "./logger";
import { readPackageJson } from "./project";
import { isInteractive, progress } from "./prompt";

export const packageName = (spec: string) => spec.replace(/(?<=.)@[^@]*$/, "");

export function missingDependencies(cwd: string, specs: string[]) {
  const pkg = readPackageJson(cwd);
  const existing = { ...pkg.dependencies, ...pkg.devDependencies };
  return [...new Set(specs)].filter((spec) => !(packageName(spec) in existing));
}

/** Run the package manager, keeping what it prints for when it fails. */
export async function installPackages(cwd: string, packageManager: PackageManager, specs: string[]) {
  const command = packageManager === "npm" ? "install" : "add";
  // Install scripts must not see registry credentials.
  const { registry, registries } = readConfig(cwd);
  const env = { ...process.env };
  for (const [, name] of JSON.stringify({ registry, registries }).matchAll(/\$\{([A-Za-z_]\w*)\}/g)) delete env[name!];
  try {
    await execa(packageManager, [command, ...specs], { cwd, env, extendEnv: false, stdin: "ignore", all: true });
  } catch (error) {
    const { all, shortMessage } = error as { all?: string; shortMessage?: string };
    throw new CliError(`Installing ${specs.join(", ")} failed.\n${all || shortMessage || error}`);
  }
}

export async function installDependencies(cwd: string, packageManager: PackageManager, specs: string[]) {
  const missing = missingDependencies(cwd, specs);
  if (missing.length === 0) return;

  const message = `Installing ${missing.join(", ")}`;
  if (!isInteractive()) logger.step(message);
  await progress(message, () => installPackages(cwd, packageManager, missing));
}
