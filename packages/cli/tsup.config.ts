import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { fileURLToPath } from "node:url";
import { defineConfig } from "tsup";

// Ship the exact generated skill with the CLI, including the component docs used by MCP.
const root = fileURLToPath(new URL("../../skills/expressive", import.meta.url));
const skill = Object.fromEntries(readdirSync(root, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile() && /\.(md|yaml)$/.test(entry.name))
  .map((entry) => {
    const file = join(entry.parentPath, entry.name);
    return [file.slice(root.length + 1).replaceAll("\\", "/"), readFileSync(file, "utf8")];
  }));

export default defineConfig({
  entry: ["src/index.ts"],
  format: ["esm"],
  target: "node20",
  clean: true,
  banner: { js: "#!/usr/bin/env node" },
  // Keep the MCP protocol and JSON Schema dependencies out of the startup path.
  splitting: true,
  minify: true,
  define: { EXPRESSIVE_SKILL: JSON.stringify(gzipSync(JSON.stringify(skill)).toString("base64")) },
  noExternal: [
    /^@\/registry/, "@material/material-color-utilities", "node-diff3", /^@modelcontextprotocol\/sdk/,
    /^zod/, /^ajv/, "fast-uri", "fast-deep-equal", "json-schema-traverse", "require-from-string",
    "eventsource-parser", "eventsource", "pkce-challenge", "jose", "cross-spawn",
  ],
  esbuildOptions(options) {
    options.alias = { "@/registry": fileURLToPath(new URL("../registry/src", import.meta.url)) };
  },
});
