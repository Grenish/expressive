import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { applyEdits, modify, parse, type ParseError } from "jsonc-parser";
import { CliError } from "./logger";

export function readJsonc(text: string) {
  const errors: ParseError[] = [];
  const data = parse(text, errors, { allowTrailingComma: true });
  if (errors.length || !data || typeof data !== "object" || Array.isArray(data)) throw new CliError("Invalid JSON.");
  return data;
}

/** Change a JSON file and keep its comments and layout. With `exact`, settings that `values` leaves out of an object are removed. */
export function patchConfig(file: string, values: object, exact = false) {
  if (!existsSync(file)) return writeFileSync(file, JSON.stringify(values, null, 2) + "\n");
  const original = readFileSync(file, "utf8");
  let text = original;
  const indent = text.match(/\n([ \t]+)"/)?.[1] ?? "  ";
  const formattingOptions = { insertSpaces: !indent.includes("\t"), tabSize: indent.length, eol: text.includes("\r\n") ? "\r\n" : "\n" };
  function patch(old: Record<string, unknown>, next: object, path: string[]) {
    // Top-level settings stay: `init` doesn't know about registries, for example.
    for (const key of exact && path.length ? Object.keys(old) : []) {
      if (!Object.hasOwn(next, key)) text = applyEdits(text, modify(text, [...path, key], undefined, {}));
    }
    for (const [key, value] of Object.entries(next)) {
      if (JSON.stringify(value) === JSON.stringify(old[key])) continue;
      const field = [...path, key];
      if (value && typeof value === "object" && !Array.isArray(value) && old[key] && typeof old[key] === "object") {
        patch(old[key] as Record<string, unknown>, value, field);
      } else {
        text = applyEdits(text, modify(text, field, value, old[key] === undefined ? { formattingOptions } : {}));
      }
    }
  }
  patch(readJsonc(text), values, []);
  if (text !== original) writeFileSync(file, text);
}
