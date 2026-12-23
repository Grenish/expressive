import { existsSync, readFileSync } from "node:fs";
import { DARK_SELECTOR, DEFAULT_REGISTRY } from "./config";
import { patchConfig, readJsonc } from "./jsonc";
import { CliError, logger } from "./logger";
import { isInteractive, select } from "./prompt";
import { checkedPath } from "./safety";

export async function shadcnMode(cwd: string, mode?: string, yes?: boolean) {
  const file = checkedPath(cwd, "components.json");
  if (!existsSync(file)) {
    if (mode) throw new CliError("Missing components.json.");
    return;
  }
  if (!mode && (yes || !isInteractive())) {
    // Without the bridge, the two libraries would each color half of the shared utilities.
    logger.step("Found components.json: sharing the Expressive palette with shadcn");
    mode = "bridge";
  } else if (!mode) {
    mode = await select({
      message: "Found components.json. How should Expressive work with shadcn?",
      options: [
        { value: "register", label: "Register @expressive in components.json only" },
        { value: "bridge", label: "Install alongside shadcn and share the Expressive palette" },
      ],
    });
  }
  if (mode === "bridge") return mode;
  if (mode !== "register") throw new CliError("--shadcn must be register or bridge.");
  const { registries } = readJsonc(readFileSync(file, "utf8"));
  const url = DEFAULT_REGISTRY + "/shadcn/{name}.json";
  if (registries !== undefined && (!registries || typeof registries !== "object" || Array.isArray(registries)
    || (Object.hasOwn(registries, "@expressive") && registries["@expressive"] !== url))) {
    throw new CliError("Check the existing registries in components.json before registering @expressive.");
  }
  patchConfig(file, { registries: { "@expressive": url } });
  logger.success("Registered @expressive in components.json");
  return mode;
}

export function shadcnStyles(css: string) {
  return css.replace(/^\s*--color-(primary|secondary|background):[^;]+;/gm, "")
    .replace(/^@custom-variant dark [^;]+;/m, "");
}

/** shadcn's color variables, pointed at the theme. */
export function colorBridge(darkSelector = DARK_SELECTOR) {
  const declarations = ["primary", "secondary", "background"].flatMap((role) => [
    `  --${role}: var(--ex-color-${role});`,
    `  --${role === "background" ? "" : role + "-"}foreground: var(--ex-color-on-${role});`,
  ]);
  return "\n:root, " + darkSelector + " {\n" + declarations.join("\n") + "\n}";
}
