import { gunzipSync } from "node:zlib";
import { CliError } from "./logger";
import { itemParts } from "./safety";

declare const EXPRESSIVE_SKILL: string;

export function skillFiles(): Record<string, string> {
  return JSON.parse(gunzipSync(Buffer.from(EXPRESSIVE_SKILL, "base64")).toString());
}

export function componentDocs(name: string) {
  const { namespace, slug } = itemParts(name);
  if (namespace && namespace !== "@expressive") throw new CliError("Docs cover the bundled Expressive catalog only.");
  const marker = `<a id="${slug}"></a>`;
  for (const [file, text] of Object.entries(skillFiles())) {
    if (!file.startsWith("references/components/") && file !== "references/blocks.md") continue;
    const start = text.indexOf(marker);
    if (start !== -1) return text.slice(start + marker.length).split('<a id="')[0]!.trim();
  }
  throw new CliError("No bundled docs for " + name + ".");
}
