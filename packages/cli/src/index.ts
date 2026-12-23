import { Command, CommanderError } from "commander";
import pkg from "../package.json" with { type: "json" };
import { registerAdd } from "./commands/add";
import { registerAudit } from "./commands/audit";
import { registerDiff } from "./commands/diff";
import { registerDoctor } from "./commands/doctor";
import { registerInfo } from "./commands/info";
import { registerInit } from "./commands/init";
import { registerList } from "./commands/list";
import { registerCommands } from "./commands/register";
import { registerTheme } from "./commands/theme";
import { logger } from "./utils/logger";
import { jsonMode, result } from "./utils/output";

const program = new Command()
  .name("expressive")
  .description("Material 3 Expressive–inspired components you own.")
  .option("--json", "write a single JSON result")
  .version(pkg.version);

if (jsonMode()) {
  program.exitOverride().configureOutput({ writeOut: () => {}, writeErr: () => {} });
}
registerInit(program);
registerAdd(program);
registerTheme(program);
registerList(program);
registerInfo(program);
registerDiff(program);
registerDoctor(program);
registerAudit(program);
registerCommands(program);

program.parseAsync().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  if (jsonMode()) {
    if (error instanceof CommanderError && error.exitCode === 0) return result({ version: pkg.version });
    result({ error: message });
  } else logger.error(message);
  process.exitCode = 1;
});
