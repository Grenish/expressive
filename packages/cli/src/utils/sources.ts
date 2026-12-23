import { existsSync } from "node:fs";
import { join } from "node:path";
import { CONFIG_FILE, DEFAULT_REGISTRY, readConfig, type Config } from "./config";
import { CliError } from "./logger";
import { itemParts, namespacePattern } from "./safety";

export type Registries = Record<string, string | { url: string; headers?: Record<string, string> }>;

export function validateRegistries(registries: Registries) {
  if (!registries || typeof registries !== "object" || Array.isArray(registries)) throw new CliError("Invalid registries.");
  for (const [name, entry] of Object.entries(registries)) {
    const { url, headers = {} } = typeof entry === "string" ? { url: entry } : entry ?? {};
    if (!namespacePattern.test(name) || !url || typeof url !== "string" || !headers || typeof headers !== "object"
      || Array.isArray(headers) || Object.values(headers).some((value) => typeof value !== "string")) {
      throw new CliError("Invalid registry configuration.");
    }
  }
}

export function qualify(registry: string, name: string, config?: Config) {
  const { namespace, slug } = itemParts(name);
  const scope = namespace || (namespacePattern.test(registry) ? registry : "");
  if (scope === "@expressive" && !config?.registries?.[scope] && registry === DEFAULT_REGISTRY) return slug;
  return scope ? scope + "/" + slug : slug;
}

export function source(registry: string, cwd: string, namespace = "") {
  const scope = namespace || (namespacePattern.test(registry) ? registry : "");
  if (!scope) return { url: registry, headers: {} };
  const config = existsSync(join(cwd, CONFIG_FILE)) ? readConfig(cwd) : undefined;
  const entry = config?.registries?.[scope] ?? (scope === "@expressive" ? DEFAULT_REGISTRY : undefined);
  if (!entry) throw new CliError("Unknown registry " + scope + ". Configure registries in expressive.json.");
  return typeof entry === "string" ? { url: entry, headers: {} } : { url: entry.url, headers: entry.headers ?? {} };
}

export function requestOptions(entry: ReturnType<typeof source>) {
  const secrets = new Set<string>();
  function expand(template: string) {
    return template.replace(/\$\{([A-Za-z_]\w*)\}/g, (_, key: string) => {
      const value = process.env[key];
      if (!value) throw new CliError("Missing registry environment variable " + key + ".");
      secrets.add(value);
      return value;
    });
  }
  const url = expand(entry.url);
  const headers: Record<string, string> = Object.create(null);
  for (const [key, template] of Object.entries(entry.headers)) {
    if (/^(host|connection|content-length|transfer-encoding)$/i.test(key)) throw new CliError("Invalid registry header.");
    const value = expand(template);
    headers[key] = value;
    if (value) secrets.add(value);
  }
  if (/^https?:\/\//i.test(url)) {
    let parsed;
    try { parsed = new URL(url); } catch { throw new CliError("Invalid registry URL."); }
    if (parsed.username || parsed.password || parsed.search || parsed.hash) {
      throw new CliError("Use a registry base URL without credentials or query parameters. Configure headers in expressive.json.");
    }
  } else if (Object.keys(headers).length || /^[a-z]+:\/\//i.test(url)) {
    throw new CliError("Registry headers require an HTTP(S) URL.");
  }
  function parse(text: string) {
    const data = JSON.parse(text);
    // Reject reflected credentials even when the registry escaped them in JSON.
    const encoded = JSON.stringify(data);
    for (const secret of secrets) {
      if (encoded.includes(JSON.stringify(secret).slice(1, -1))) throw new CliError("Registry returned a configured credential.");
    }
    return data;
  }
  return { url, headers, parse };
}
