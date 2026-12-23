import { existsSync, mkdirSync, readFileSync, realpathSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { hash } from "../utils/lock";
import { CliError, logger } from "../utils/logger";
import { confirm, isInteractive } from "../utils/prompt";
import { checkedPath } from "../utils/safety";
import { skillFiles } from "../utils/skill";

export function agentDirs(cwd: string) {
  return [".claude", ".cursor", ".agents", ".codex"].filter((dir) =>
    statSync(join(cwd, dir), { throwIfNoEntry: false })?.isDirectory());
}

export async function skills({ cwd, overwrite, yes }: { cwd: string; overwrite?: boolean; yes?: boolean }) {
  const dirs = agentDirs(cwd);
  if (!dirs.length) throw new CliError("Create .agents, .claude, .cursor or .codex in your project first.");
  if (realpathSync(cwd) === realpathSync(homedir())) throw new CliError("Pass --cwd with a project directory.");
  const files = skillFiles();
  const writes = new Map<string, string>();
  for (const dir of dirs) {
    const target = join(dir, "skills", "expressive");
    const marker = checkedPath(cwd, join(target, ".expressive-hashes.json"));
    const previous = existsSync(marker) ? JSON.parse(readFileSync(marker, "utf8")) : {};
    const next: Record<string, string> = {};
    for (const [name, text] of Object.entries(files)) {
      const path = join(target, name);
      const file = checkedPath(cwd, path);
      const current = existsSync(file) ? readFileSync(file, "utf8") : undefined;
      next[name] = hash(text);
      if (current === text) continue;
      if (!overwrite && (current === undefined ? previous[name] : hash(current) !== previous[name])) {
        if (yes || !isInteractive() || !await confirm({ message: "Replace local changes in " + path + "?" })) {
          throw new CliError(path + " has local changes. Review them before using skills --overwrite.");
        }
      }
      writes.set(file, text);
    }
    const metadata = JSON.stringify(next, null, 2) + "\n";
    if (!existsSync(marker) || readFileSync(marker, "utf8") !== metadata) writes.set(marker, metadata);
  }
  for (const [file, text] of writes) {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, text);
  }
  logger.success("Expressive skill ready in " + dirs.join(", "));
  return { directories: dirs, written: writes.size };
}

/** Whether `init` should install the skill: by flag, or by asking when the project has agent folders. */
export async function askSkills(options: { cwd: string; skills?: boolean; yes?: boolean }) {
  if (options.skills !== undefined) return options.skills;
  if (options.yes || !isInteractive() || !agentDirs(options.cwd).length) return false;
  return confirm({ message: "Install the Expressive skill for your coding agents?" });
}
