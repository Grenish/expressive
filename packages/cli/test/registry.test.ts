import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createServer, type RequestListener, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, it, vi } from "vitest";
import { fetchItem, resolveTree } from "../src/utils/registry";

const registry = "https://example.invalid/r";
afterEach(() => vi.unstubAllGlobals());

it("fetches siblings in parallel once, including shared dependencies and cycles", async () => {
  const deps: Record<string, string[]> = { a: ["shared", "b"], b: ["shared", "a"], shared: [] };
  const calls: string[] = [];
  const fetch = vi.fn(async (url: string, options: RequestInit) => {
    expect(options.signal).toBeInstanceOf(AbortSignal);
    const name = url.slice(registry.length + 1, -5);
    calls.push(name);
    return Response.json({ name, files: [], dependencies: [], registryDependencies: deps[name] });
  });
  vi.stubGlobal("fetch", fetch);
  const result = resolveTree(registry, ["a", "b", "a"], ".");
  expect(calls).toEqual(["a", "b"]);
  expect((await result).map((item) => item.name)).toEqual(["shared", "b", "a"]);
  expect(calls).toEqual(["a", "b", "shared"]);
});

it("fetches a large set a few at a time, and carries on after a failure", async () => {
  let open = 0;
  let most = 0;
  vi.stubGlobal("fetch", vi.fn(async (url: string) => {
    most = Math.max(most, ++open);
    await new Promise((resolve) => setTimeout(resolve, 1));
    open--;
    const name = url.slice(registry.length + 1, -5);
    if (name === "item-3") return new Response(null, { status: 503 });
    return Response.json({ name, files: [], dependencies: [], registryDependencies: [] });
  }));
  const names = Array.from({ length: 60 }, (_, i) => `item-${i}`);
  await expect(resolveTree(registry, names, ".")).rejects.toThrow(/503/);
  const others = names.filter((name) => name !== "item-3");
  expect((await resolveTree(registry, others, ".")).map((item) => item.name)).toEqual(others);
  expect(most).toBe(8);
});

it("distinguishes timeouts, network errors, HTTP failures and missing items", async () => {
  vi.stubGlobal("fetch", vi.fn()
    .mockRejectedValueOnce(new DOMException("Timeout", "TimeoutError"))
    .mockRejectedValueOnce(new TypeError("fetch failed"))
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(new Response(null, { status: 404 }))
    .mockResolvedValueOnce(Response.json([{ name: "button" }])));
  for (const message of [/timed out/, /Network error/, /503/, /404.*Did you mean "button"/]) {
    await expect(fetchItem(registry, "buton", ".")).rejects.toThrow(message);
  }
});

it("isolates private headers across namespace boundaries and refuses redirects and reflected secrets", async () => {
  const cwd = mkdtempSync(join(tmpdir(), "expressive-registry-"));
  const secret = "private-token-value";
  const received: string[] = [];
  const listen = async (handler: RequestListener) => {
    const server = createServer(handler);
    await new Promise<void>((ready) => server.listen(0, "127.0.0.1", ready));
    servers.push(server);
    return "http://127.0.0.1:" + (server.address() as AddressInfo).port;
  };
  const servers: Server[] = [];
  const item = (name: string, registryDependencies: string[] = []) => ({
    name, type: "component", description: name, files: [], dependencies: [], registryDependencies,
  });
  try {
    const other = await listen((req, res) => {
      received.push(req.headers.authorization ?? "none");
      res.end(JSON.stringify(item("external")));
    });
    const url = await listen((req, res) => {
      if (req.headers.authorization !== "Bearer " + secret) return res.writeHead(401).end();
      if (req.url === "/redirect.json") return res.writeHead(302, { location: other + "/external.json" }).end();
      if (req.url === "/echo.json") return res.end(JSON.stringify({ ...item("echo"), description: secret }));
      if (req.url === "/internal.json") return res.end(JSON.stringify(item("internal")));
      res.end(JSON.stringify(item("card", ["internal", "@other/external"])));
    });
    const config = {
      registry, framework: "vite", css: "index.css", motion: "css", rsc: false,
      theme: { seed: "#000000", variant: "expressive", contrast: 0, font: { brand: "A", plain: "B" }, shape: "soft" },
      dirs: { components: "components", lib: "lib", tokens: "tokens", styles: "." }, aliases: {},
      registries: { "@team": { url, headers: { Authorization: "Bearer ${EXPRESSIVE_TEST_KEY}" } }, "@other": other },
    };
    writeFileSync(join(cwd, "expressive.json"), JSON.stringify(config));
    vi.stubEnv("EXPRESSIVE_TEST_KEY", "");
    await expect(fetchItem(registry, "@team/card", cwd)).rejects.toThrow("EXPRESSIVE_TEST_KEY");
    vi.stubEnv("EXPRESSIVE_TEST_KEY", secret);
    const items = await resolveTree(registry, ["@team/card"], cwd);
    expect(items.map((item) => item.name)).toEqual(["@team/internal", "@other/external", "@team/card"]);
    await expect(fetchItem(registry, "@team/redirect", cwd)).rejects.toThrow(/302/);
    await expect(fetchItem(registry, "@team/echo", cwd)).rejects.toThrow("Registry returned a configured credential.");
    expect(received).toEqual(["none"]);
    expect(JSON.stringify(items)).not.toContain(secret);
  } finally {
    for (const server of servers) server.close();
    vi.unstubAllEnvs();
    rmSync(cwd, { recursive: true });
  }
});
