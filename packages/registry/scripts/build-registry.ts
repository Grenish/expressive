import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { groups, shaders, componentStatuses } from "../../../apps/www/lib/site";
import { manifest } from "../registry";
import { compileRegistry } from "./compile-registry";

const root = fileURLToPath(new URL("..", import.meta.url));
const outDir = process.argv[2] ?? join(root, "../../apps/www/public/r");
mkdirSync(outDir, { recursive: true });

const { items, index } = compileRegistry(root, manifest.map((item) => {
  const { name, type } = item;
  const group = groups.find((group) => group.items.includes(name))?.title
    ?? (shaders.includes(name) ? "Shaders" : type === "block" ? "Blocks" : "Libraries");
  const status = item.cliOnly ? "preview" : componentStatuses(name).find((tag) => tag === "new" || tag === "deprecated");
  return { ...item, group, status };
}));

for (const item of items) {
  writeFileSync(join(outDir, item.name + ".json"), JSON.stringify(item, null, 2) + "\n");
}
writeFileSync(join(outDir, "index.json"), JSON.stringify(index, null, 2) + "\n");
console.log(`registry: ${manifest.length} items → ${outDir}`);
