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
