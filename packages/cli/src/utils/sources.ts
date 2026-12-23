import { existsSync } from "node:fs";
import { join } from "node:path";
import { CONFIG_FILE, DEFAULT_REGISTRY, readConfig } from "./config";
import { CliError } from "./logger";
import { itemParts, namespacePattern } from "./safety";

export function qualify(registry: string, name: string, cwd: string, parent = "") {
  const { namespace, slug } = itemParts(name);
  const scope = namespace || parent || (namespacePattern.test(registry) ? registry : "");
  if (scope === "@expressive" && !namespacePattern.test(registry)) {
    const entry = source(registry, cwd, scope);
    if (entry.url === registry && !Object.keys(entry.headers).length) return slug;
  }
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
  /** An environment variable is in the request, so it must only reach the configured server. */
  let secret = false;
  function expand(template: string) {
    return template.replace(/\$\{([A-Za-z_]\w*)\}/g, (_, key: string) => {
      const value = process.env[key];
      if (!value) throw new CliError("Missing registry environment variable " + key + ".");
      secret = true;
      return value;
    });
  }
  const url = expand(entry.url);
  const headers: Record<string, string> = Object.create(null);
  for (const [key, template] of Object.entries(entry.headers)) {
    if (/^(host|connection|content-length|transfer-encoding)$/i.test(key)) throw new CliError("Invalid registry header.");
    headers[key] = expand(template);
  }
  if (/^https?:\/\//i.test(url)) {
    let parsed;
    try { parsed = new URL(url); } catch { throw new CliError("Invalid registry URL."); }
    if (url.includes("{name}") && new URL(url.replace("{name}", "index")).origin !== parsed.origin) {
      throw new CliError("Registry name placeholders must be in the URL path.");
    }
    if (parsed.username || parsed.password || parsed.search || parsed.hash) {
      throw new CliError("Use a registry base URL without credentials or query parameters. Configure headers in expressive.json.");
    }
  } else if (Object.keys(headers).length || /^[a-z]+:\/\//i.test(url)) {
    throw new CliError("Registry headers require an HTTP(S) URL.");
  }
  return { url, headers, private: secret || Object.keys(headers).length > 0 };
}
