import { registerCommands } from "./commands/register";
import { jsonMode, result } from "./utils/output";
import { Command, CommanderError } from "commander";
import pkg from "../package.json" with { type: "json" };
import { registerAdd } from "./commands/add";
import { registerDiff } from "./commands/diff";
import { registerInfo } from "./commands/info";
import { registerInit } from "./commands/init";
import { registerList } from "./commands/list";
import { registerTheme } from "./commands/theme";
import { CliError, logger } from "./utils/logger";

const program = new Command()
  .name("expressive")
  .description("Material 3 Expressive–inspired components you own.")
  .option("--json", "write a single JSON result")
  .version(pkg.version);

if (jsonMode()) {
  program.exitOverride().configureOutput({ writeOut: () => {}, writeErr: () => {} });
}
registerCommands(program);

registerInit(program);
registerAdd(program);
registerTheme(program);
registerList(program);
registerInfo(program);
registerDiff(program);

program.parseAsync().catch((error: unknown) => {
  const message = error instanceof CliError || error instanceof CommanderError ? error.message
    : error instanceof SyntaxError ? "Invalid JSON." : "Command failed. Check your files and package manager.";
  if (jsonMode()) {
    if (error instanceof CommanderError && error.exitCode === 0) return result({ version: pkg.version });
    result({ error: message });
  } else logger.error(message);
  process.exitCode = 1;
});
