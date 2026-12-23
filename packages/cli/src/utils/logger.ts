import pc from "picocolors";

import { jsonMode } from "./output";

function print(message: string) {
  if (!jsonMode()) console.log(message);
}

export const logger = {
  info: (message: string) => print(message),
  step: (message: string) => print(`${pc.cyan("›")} ${message}`),
  success: (message: string) => print(`${pc.green("✔")} ${message}`),
  warn: (message: string) => console.warn(`${pc.yellow("!")} ${message}`),
  error: (message: string) => console.error(`${pc.red("✖")} ${message}`),
  dim: (message: string) => print(pc.dim(message)),
};

export class CliError extends Error {}
