import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";
import Ajv from "ajv";
import { afterAll, beforeAll, expect, it } from "vitest";
import { build } from "tsup";
import schema from "../../../apps/www/public/schema.json";
import options from "../tsup.config";

const registry = fileURLToPath(new URL("../../../apps/www/public/r", import.meta.url));
const root = mkdtempSync(join(tmpdir(), "expressive-test-"));
// Keep the bundle near its dependencies without racing the release build in dist.
const outDir = mkdtempSync(join(process.cwd(), "node_modules/expressive-test-"));
beforeAll(async () => {
  await build({ ...options, config: false, outDir, silent: true });
});
afterAll(() => {
  rmSync(root, { recursive: true });
  rmSync(outDir, { recursive: true });
});

function project() {
  const cwd = mkdtempSync(join(root, "app-"));
  writeFileSync(join(cwd, "package.json"), "{}");
  writeFileSync(join(cwd, "index.css"), "@import 'tailwindcss' source('./src');\n");
  writeFileSync(join(cwd, "tsconfig.json"), '{"compilerOptions":{"paths":{"@/*":["./src/*"]}}}');
  function run(...args: string[]) {
    const result = spawnSync(process.execPath, [join(outDir, "index.js"), ...args], {
      cwd, encoding: "utf8", env: { ...process.env, PATH: "", NO_COLOR: "1" }, timeout: 10_000,
    });
    expect(result.error).toBeUndefined();
    return result;
  }
  function ok(...args: string[]) {
    const result = run(...args);
    expect(result.status, result.stderr).toBe(0);
    return result;
  }
  const read = (file: string) => readFileSync(join(cwd, file), "utf8");
  const init = () => ok("init", "-y", "--no-install", "-r", registry);
  return { cwd, run, ok, init, read };
}

it("discovers items before setup and compares the transformed files after add", () => {
  const { cwd, ok, run, init, read } = project();
  expect(ok("search", "BUTTON", "-r", registry).stdout).toContain("icon-button [deprecated]");
  expect(ok("list", "--type", "shader", "-r", registry).stdout).toContain("grain [preview]");
  expect(ok("list", "--group", "ai", "-r", registry).stdout).toContain("voice-orb");
  expect(ok("info", "button", "-r", registry).stdout).toContain("not installed");
  init();
  const config = JSON.parse(read("expressive.json"));
  expect(config.$schema).toBe(schema.$id);
  expect(new Ajv().validate(schema, config)).toBe(true);
  delete config.theme.motionScheme;
  delete config.$schema;
  writeFileSync(join(cwd, "expressive.json"), JSON.stringify(config));
  const before = readdirSync(cwd, { recursive: true });
  const plan = ok("add", "--all", "--dry-run");
  expect(plan.stdout).toContain("blocks/sign-in.tsx");
  expect(plan.stderr).toContain("icon-button is deprecated");
  expect(plan.stderr).toMatch(/In preview.*: .*grain/);
  expect(readdirSync(cwd, { recursive: true })).toEqual(before);
  expect(ok("add", "--group", "actions", "-y", "--no-install").stdout).toContain("Plan");
  const path = "src/components/expressive/button.tsx";
  expect(read(path)).toContain("@/lib/expressive/utils");
  expect(ok("list", "--installed").stdout).toContain("button");
  const info = ok("info", "button").stdout;
  for (const text of ["motion", "ripple", "clsx@", "Status: clean", 'import { Button } from "@/components/expressive/button"']) {
    expect(info).toContain(text);
  }
  expect(ok("diff", "--exit-code").stdout).toContain("0 modified");
  writeFileSync(join(cwd, path), read(path) + "// local\n");
  expect(ok("add", "button", "-y", "--no-install").stderr).toContain("Skipped");
  expect(ok("diff", "button").stdout).toContain("+// local");
  expect(ok("list", "--modified").stdout).toContain("button");
  expect(ok("info", "button").stdout).toContain("Status: modified");
  const stat = run("diff", "--stat", "--exit-code");
  expect(stat.status).toBe(1);
  expect(stat.stdout).toContain(path + "  +1 -0");
  expect(stat.stdout).not.toContain("// local");
}, 30_000);

it("validates theme changes before writing and preserves user edits across engine switches", () => {
  const { cwd, ok, run, init, read } = project();
  init();
  const original = read("expressive.json");
  const css = read("index.css");
  for (const [flag, value] of [["seed", "xyz"], ["variant", "constructor"], ["contrast", "NaN"], ["contrast", "-1.1"], ["shape", "round"]] as const) {
    const result = run("theme", "--" + flag, value);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("theme." + flag);
  }
  expect(read("expressive.json")).toBe(original);
  expect(read("index.css")).toBe(css);
  const switched = ok("theme", "--font", "Inter", "--brand-font", "Geist", "--motion", "motion", "--no-install", "-r", registry);
  expect(switched.stderr).not.toContain("Skipped");
  expect(read("index.css")).toContain('--ex-font-brand: "Geist"');
  expect(read("index.css")).toContain('--ex-font-plain: "Inter"');
  const motion = "src/lib/expressive/tokens/motion.ts";
  expect(read(motion)).toContain('adapters/motion";');
  writeFileSync(join(cwd, motion), read(motion) + "// keep\n");
  ok("theme", "--motion", "gsap", "--no-install", "--plain-font", "Lato", "--contrast", "-1");
  expect(read(motion)).toContain("// keep");
  expect(read("index.css")).toContain('--ex-font-plain: "Lato"');
}, 20_000);

it("switches engines in a reformatted file, and leaves a custom adapter and the project alone", () => {
  const { cwd, ok, run, init, read } = project();
  init();
  const motion = "src/lib/expressive/tokens/motion.ts";
  // What Prettier leaves behind with singleQuote and no semicolons.
  writeFileSync(join(cwd, motion), read(motion).replace(/^(export \{ adapter \} from )"(.*)";$/m, "$1'$2'"));
  const switched = ok("theme", "--motion", "gsap", "--no-install");
  expect(switched.stderr).not.toContain("Skipped");
  expect(read(motion)).toContain("export { adapter } from '@/lib/expressive/adapters/gsap'");
  expect(JSON.parse(read("expressive.json")).motion).toBe("gsap");

  writeFileSync(join(cwd, motion), "export { adapter } from './custom';");
  const before = [read("expressive.json"), read("index.css"), readdirSync(cwd, { recursive: true })];
  expect(run("theme", "--motion", "motion", "--no-install").stderr).toContain("custom adapter export");
  expect(read(motion)).toBe("export { adapter } from './custom';");
  expect([read("expressive.json"), read("index.css"), readdirSync(cwd, { recursive: true })]).toEqual(before);
}, 20_000);

it("installs into a shared package outside the project", () => {
  const { cwd, ok, init, read } = project();
  init();
  const config = JSON.parse(read("expressive.json"));
  const shared = `../${basename(cwd)}-ui/src`;
  config.dirs.components = shared;
  config.aliases.components = "@acme/ui";
  writeFileSync(join(cwd, "expressive.json"), JSON.stringify(config));
  ok("add", "button", "-y", "--no-install");
  expect(read(shared + "/button.tsx")).toContain('from "@acme/ui/ripple"');
  expect(ok("list", "--installed").stdout).toContain("button");
  expect(ok("diff", "--exit-code").stdout).toContain("0 modified");
}, 20_000);

it("rejects invalid configs, unknown names and unsafe registry destinations", () => {
  const { cwd, run, init, read } = project();
  expect(run("add", "button").stderr).toContain("init");
  init();
  expect(run("add", "buton", "--no-install").stderr).toContain('Did you mean "button"?');
  for (const command of [["add", "--dry-run"], ["list"]]) {
    const result = run(...command, "--group", "missing");
    expect(result.status).toBe(1);
    expect(result.stderr).toMatch(/Unknown group "missing"\. Use one of: .*Actions/);
  }
  const local = join(cwd, "registry");
  mkdirSync(local);
  const item = JSON.parse(readFileSync(join(registry, "button.json"), "utf8"));
  item.registryDependencies = [];
  item.files[0].path = "../../../../escape.ts";
  writeFileSync(join(local, "button.json"), JSON.stringify(item));
  expect(run("add", "button", "-r", local, "--no-install").stderr).toContain("Unsafe registry path");
  expect(existsSync(join(root, "escape.ts"))).toBe(false);
  const config = JSON.parse(read("expressive.json"));
  config.theme.font.brand = 4;
  writeFileSync(join(cwd, "expressive.json"), JSON.stringify(config));
  expect(run("list").stderr).toContain("theme.font.brand");
  writeFileSync(join(cwd, "expressive.json"), "{");
  const error = run("theme");
  expect(error.stderr).toContain("expressive.json: Invalid JSON");
  expect(error.stderr).not.toContain("    at ");
}, 20_000);

it("emits one JSON result, including parser errors and package manager noise", () => {
  const { cwd, ok, run } = project();
  const bin = join(cwd, "npm");
  writeFileSync(bin, "#!/bin/sh\necho package-manager-output\n: > npm-ran\n", { mode: 0o755 });
  writeFileSync(join(cwd, "package-lock.json"), "{}");
  const init = spawnSync(process.execPath, [join(outDir, "index.js"), "--json", "init", "-r", registry], {
    cwd, encoding: "utf8", env: { ...process.env, PATH: cwd, CI: "1" }, timeout: 10_000,
  });
  expect(init.status, init.stderr).toBe(0);
  expect(existsSync(join(cwd, "npm-ran"))).toBe(true);
  expect(JSON.parse(init.stdout).items).toContain("motion");
  for (const command of [["list"], ["search", "button"], ["info", "button"], ["add", "button", "--no-install"],
    ["theme", "--motion", "motion", "--no-install"], ["theme", "export"],
    ["theme", "export", "--format", "css"], ["audit"], ["diff"], ["update", "--dry-run"], ["remove", "button", "--dry-run"]]) {
    const output = JSON.parse(ok(...command, "--json").stdout);
    expect(output).not.toHaveProperty("error");
    if (command[0] === "diff") expect(output.changed).toBe(0);
    if (command[0] === "update") expect(output.files.every((file: { action: string }) => file.action === "clean")).toBe(true);
  }
  const doctor = run("doctor", "--json");
  expect(doctor.status).toBe(1);
  expect(JSON.parse(doctor.stdout)).toMatchObject({ ok: false, checks: expect.arrayContaining([{ id: "lock", status: "pass", message: expect.stringContaining("tracks") }]) });
  for (const command of [["info"], ["list", "--bad"], ["info", "../bad"], ["theme", "--contrast", "bad"]]) {
    const failure = run("--json", ...command);
    expect(failure.status).toBe(1);
    expect(JSON.parse(failure.stdout)).toHaveProperty("error");
  }
}, 30_000);

it("builds a team registry, merges changes and stages every conflict before writing", () => {
  const { cwd, ok, run, init, read } = project();
  init();
  const source = join(cwd, "src/components");
  mkdirSync(source, { recursive: true });
  const manifest = ["billing", "badge"].map((name) => ({
    name, type: "component", description: name, files: [{ path: "components/" + name + ".tsx", target: "components" }],
  }));
  const build = () => JSON.parse(ok("registry", "build", "--json").stdout);
  const write = (file: string, text: string) => writeFileSync(join(cwd, file), text);
  write("registry.json", JSON.stringify({ items: manifest }));
  write("src/components/billing.tsx", "one\ntwo\nthree\nfour\n");
  write("src/components/badge.tsx", "original");
  expect(build().items).toEqual(["billing", "badge"]);
  const config = JSON.parse(read("expressive.json"));
  config.registries = { "@team": "./public/r" };
  write("expressive.json", JSON.stringify(config));
  expect(new Ajv().validate(schema, config)).toBe(true);
  ok("add", "@team/billing", "@team/badge", "button", "--no-install");
  const path = "src/components/expressive/billing.tsx";
  const badge = "src/components/expressive/badge.tsx";
  const state = () => JSON.parse(ok("diff", "@team/billing", "--json").stdout).items[0].files[0].state;
  write(path, read(path).replace("one", "local"));
  expect(state()).toBe("local");
  ok("update", "@team/billing", "--no-install");
  write("src/components/billing.tsx", "one\ntwo\nthree\nnew\n");
  write("src/components/badge.tsx", "updated");
  build();
  expect(state()).toBe("both");
  expect(JSON.parse(ok("diff", "@team/badge", "--json").stdout).items[0].files[0].state).toBe("upstream");
  ok("update", "--dry-run");
  expect(read(badge)).toBe("original");
  ok("update", "--no-install");
  expect(read(path)).toBe("local\ntwo\nthree\nnew\n");
  expect(read(badge)).toBe("updated");
  expect(state()).toBe("local");
  write("src/components/billing.tsx", "conflicting\ntwo\nthree\nnew\n");
  write("src/components/badge.tsx", "later");
  build();
  const lock = read(".expressive-lock.json");
  const conflict = run("update", "@team/badge", "@team/billing", "--json", "--no-install");
  expect(conflict.status).toBe(1);
  expect(JSON.parse(conflict.stdout).conflicts).toContain(path);
  expect(read(badge)).toBe("updated");
  expect(read(".expressive-lock.json")).toEqual(lock);
  expect(run("remove", "@team/billing").status).toBe(1);
  ok("add", "@team/billing", "--overwrite", "--no-install");
  expect(state()).toBe("clean");
  expect(run("add", "badge", "--overwrite", "--no-install").stderr).toContain("belongs to @team/badge");
  write("registry.json", JSON.stringify([{ ...manifest[0], type: "other" }]));
  expect(run("registry", "build").status).toBe(1);
  write("registry.json", JSON.stringify([{ ...manifest[0], name: "../outside" }]));
  expect(run("registry", "build").status).toBe(1);
}, 30_000);

it("adopts old copies and refuses to delete imports, shared dependencies or unowned files", () => {
  const { cwd, ok, run, init, read } = project();
  init();
  ok("add", "button", "--no-install");
  rmSync(join(cwd, ".expressive-lock.json"));
  ok("update", "button", "--adopt", "--no-install");
  expect(run("remove", "ripple").stderr).toContain("button");
  const path = "src/components/expressive/button.tsx";
  const own = join(cwd, "src/components/expressive/custom.tsx");
  writeFileSync(own, "export { Button } from '@/components/expressive/button'");
  expect(run("remove", "button").stderr).toContain("custom.tsx");
  writeFileSync(own, "const lazy = import('./button.js')");
  expect(run("remove", "button").stderr).toContain("custom.tsx");
  writeFileSync(own, "// keep");
  ok("remove", "button", "--dry-run");
  expect(read(path)).toContain("Button");
  ok("remove", "button");
  expect(existsSync(join(cwd, path))).toBe(false);
  expect(readFileSync(own, "utf8")).toBe("// keep");
}, 20_000);

it("preserves JSONC and bridges shared roles once, including after theme changes", () => {
  const { cwd, ok, run, read } = project();
  writeFileSync(join(cwd, "components.json"), '{\r\n\t// existing registry\r\n\t"registries": { "@old": "keep" },\r\n}\r\n');
  expect(run("init", "--shadcn", "mix").stderr).toContain("must be register or bridge");
  ok("init", "--shadcn", "register");
  const registered = read("components.json");
  expect(registered).toContain("\t// existing registry\r\n");
  expect(registered).toContain('"@old": "keep"');
  expect(registered).toContain("/r/shadcn/{name}.json");
  expect(existsSync(join(cwd, "expressive.json"))).toBe(false);
  ok("init", "--shadcn", "register");
  expect(read("components.json")).toBe(registered);
  const bridge = () => ok("init", "--shadcn", "bridge", "-r", registry, "--no-install");
  bridge();
  const css = read("index.css");
  bridge();
  expect(read("index.css")).toBe(css);
  expect(read("expressive.css")).not.toMatch(/--color-primary:|@custom-variant dark/);
  writeFileSync(join(cwd, "expressive.json"), "// keep\n" + read("expressive.json"));
  ok("theme", "--seed", "#ff0000");
  expect(read("expressive.json")).toContain("// keep");
  expect(read("index.css").match(/--primary: var\(--ex-color-primary\)/g)).toHaveLength(1);
  expect(read("index.css")).toContain("--foreground: var(--ex-color-on-background)");

  // Without a choice, both libraries share one palette.
  const plain = project();
  writeFileSync(join(plain.cwd, "components.json"), "{}");
  plain.init();
  expect(plain.read("index.css")).toContain("--primary: var(--ex-color-primary)");
  expect(plain.read("components.json")).toBe("{}");
  plain.ok("theme", "--dark-selector", ".night");
  expect(plain.read("index.css")).toContain(":root, .night {\n  --primary: var(--ex-color-primary);");
  expect(plain.run("doctor").stdout).toContain("is up to date");
}, 20_000);

it("updates detected project skills and protects local changes", () => {
  const { cwd, ok, run, read } = project();
  for (const dir of [".claude", ".cursor", ".agents", ".codex"]) mkdirSync(join(cwd, dir));
  ok("init", "--skills", "--no-install", "-r", registry);
  const summary = JSON.parse(ok("skills", "--json").stdout);
  expect(summary.directories).toHaveLength(4);
  expect(summary.written).toBe(0);
  const skill = ".codex/skills/expressive/SKILL.md";
  const original = read(skill);
  expect(read(".agents/skills/expressive/references/components/actions.md")).toContain("### Props");
  writeFileSync(join(cwd, skill), "edited");
  expect(run("skills").stderr).toContain("--overwrite");
  expect(read(skill)).toBe("edited");
  ok("skills", "--overwrite");
  expect(read(skill)).toBe(original);
}, 20_000);

it("serves validated, read-only MCP calls over stdio", async () => {
  const { cwd, init, read } = project();
  init();
  const snapshot = () => readdirSync(cwd, { recursive: true, withFileTypes: true }).filter((file) => file.isFile())
    .map((file) => readFileSync(join(file.parentPath, file.name), "utf8"));
  const before = snapshot();
  const client = new Client({ name: "test", version: "1" });
  const transport = new StdioClientTransport({ command: process.execPath, args: [join(outDir, "index.js"), "mcp"], cwd });
  try {
    await client.connect(transport);
    const { tools } = await client.listTools();
    const requests = {
      search: { query: "button" }, info: { name: "button" }, docs: { name: "button" },
      source: { name: "button" }, install_plan: { names: ["button"] }, theme: { seed: "#123456" },
      doctor: {}, audit: { paths: ["src"] },
    };
    expect(tools.map((tool) => tool.name).sort()).toEqual(Object.keys(requests).sort());
    for (const [name, args] of Object.entries(requests)) {
      const response = await client.callTool({ name, arguments: args });
      expect(response.isError).toBeFalsy();
      const text = (response.content as { text: string }[])[0]!.text;
      if (name === "docs") expect(JSON.parse(text).markdown).toContain("### Props");
      if (name === "source") expect(JSON.parse(text)[0].content).toContain("@/registry/");
      if (name === "install_plan") expect(text).toContain("ripple");
      if (name === "theme") expect(text).toContain("#123456");
    }
    for (const args of [{ name: "../secret" }, { name: "button", cwd: ".." }, { name: 1 }]) {
      expect((await client.callTool({ name: "source", arguments: args })).isError).toBe(true);
    }
    expect((await client.callTool({ name: "audit", arguments: { paths: [".."] } })).isError).toBe(true);
    expect(snapshot()).toEqual(before);
    expect(read("index.css")).not.toContain("#123456");
  } finally {
    await client.close();
  }
}, 20_000);

it("keeps unused helpers by default and prunes them on request", () => {
  const { cwd, init, ok } = project();
  init();
  const helper = join(cwd, "src/lib/expressive/use-copy.ts");
  ok("add", "code-block", "--no-install");
  ok("remove", "code-block");
  expect(existsSync(helper)).toBe(true);
  ok("add", "code-block", "--no-install");
  ok("remove", "code-block", "--prune");
  expect(existsSync(helper)).toBe(false);
}, 15_000);

it("rejects package-manager arguments, and follows the project's own symlinks", () => {
  const { cwd, init, run, read } = project();
  init();
  const config = JSON.parse(read("expressive.json"));
  config.registries = { "@team": "./team" };
  writeFileSync(join(cwd, "expressive.json"), JSON.stringify(config));
  mkdirSync(join(cwd, "team"));
  const item = JSON.parse(readFileSync(join(registry, "button.json"), "utf8"));
  item.registryDependencies = [];
  item.dependencies = ["--prefix=../outside"];
  writeFileSync(join(cwd, "team/button.json"), JSON.stringify(item));
  expect(run("add", "@team/button").stderr).toContain("Invalid registry dependencies");
  item.dependencies = [];
  writeFileSync(join(cwd, "team/button.json"), JSON.stringify(item));
  mkdirSync(join(cwd, "shared"));
  symlinkSync(join(cwd, "shared"), join(cwd, "src/components"));
  expect(run("add", "@team/button", "--no-install").status).toBe(0);
  expect(existsSync(join(cwd, "shared/expressive/button.tsx"))).toBe(true);
  // How `npx skills` links agents to one copy.
  mkdirSync(join(cwd, ".agents/skills/expressive"), { recursive: true });
  mkdirSync(join(cwd, ".claude/skills"), { recursive: true });
  symlinkSync(join(cwd, ".agents/skills/expressive"), join(cwd, ".claude/skills/expressive"));
  expect(run("skills").status).toBe(0);
  expect(read(".claude/skills/expressive/SKILL.md")).toBe(read(".agents/skills/expressive/SKILL.md"));
  expect(run("skills").status).toBe(0);
});

it("keeps tracking after folders, aliases, line endings or the registry change", () => {
  const { cwd, ok, run, init, read } = project();
  init();
  ok("add", "button", "--no-install");
  const write = (file: string, text: string) => writeFileSync(join(cwd, file), text);

  // Everything the CLI reads can be moved by editing expressive.json.
  mkdirSync(join(cwd, "src/ui"));
  renameSync(join(cwd, "src/components/expressive"), join(cwd, "src/ui/m3"));
  write("expressive.json", read("expressive.json").replace("src/components/expressive", "src/ui/m3").replace("@/components/expressive", "@/ui/m3"));
  ok("update", "--no-install");
  expect(read("src/ui/m3/button.tsx")).toContain("@/ui/m3/ripple");
  expect(ok("diff", "--exit-code").stdout).toContain("0 modified");

  // Git on Windows.
  const button = "src/ui/m3/button.tsx";
  write(button, read(button).replaceAll("\n", "\r\n"));
  expect(ok("diff", "--exit-code").stdout).toContain("0 modified");

  const moved = join(cwd, "moved");
  cpSync(registry, moved, { recursive: true, filter: (path) => !path.includes("shadcn") });
  const item = JSON.parse(readFileSync(join(moved, "button.json"), "utf8"));
  item.files[0].content += "// upstream\n";
  write("moved/button.json", JSON.stringify(item));
  ok("update", "button", "-r", moved, "--no-install");
  expect(read(button)).toMatch(/\r\n\/\/ upstream\r\n$/);
  expect(read(button).replaceAll("\r\n", "")).not.toContain("\n");

  write(".expressive-lock.json", "{");
  expect(run("add", "chip", "--no-install").stderr).toContain("update --adopt");
}, 30_000);

it("adopts a whole project, and drops settings a new init doesn't have", () => {
  const { cwd, ok, run, init, read } = project();
  init();
  ok("add", "button", "chip", "--no-install");
  rmSync(join(cwd, ".expressive-lock.json"));
  writeFileSync(join(cwd, "src/components/expressive/chip.tsx"), "// mine");
  expect(run("update").stderr).toContain("update --adopt");
  ok("update", "--adopt", "--no-install");
  expect(read("src/components/expressive/chip.tsx")).toBe("// mine");
  const lock = JSON.parse(read(".expressive-lock.json"));
  expect(lock.items.map((item: { name: string }) => item.name)).toEqual(expect.arrayContaining(["button", "chip", "styles", "motion"]));

  writeFileSync(join(cwd, "tsconfig.json"), "{}");
  const config = JSON.parse(read("expressive.json"));
  writeFileSync(join(cwd, "expressive.json"), JSON.stringify({ ...config, registries: { "@acme": "./acme" } }));
  init();
  expect(JSON.parse(read("expressive.json"))).toMatchObject({ aliases: {}, registries: { "@acme": "./acme" } });
  expect(JSON.parse(read("expressive.json")).aliases).toEqual({});
}, 30_000);

it("says what went wrong", () => {
  const { cwd, run } = project();
  expect(run("registry", "build", "nope.json").stderr).toContain("nope.json");
  writeFileSync(join(cwd, "registry.json"), JSON.stringify({ items: [{ name: "x", type: "component", description: "", files: [], registryDependencies: ["y"] }] }));
  expect(run("registry", "build").stderr).toContain('unknown registry dependency "y"');
}, 15_000);
it("sets up a theme from a link, then exports, checks and audits it", () => {
  const { cwd, ok, run, read } = project();
  mkdirSync(join(cwd, "src"));
  writeFileSync(join(cwd, "package.json"), '{"dependencies":{"react":"^19.0.0","tailwindcss":"^4.0.0"}}');
  ok("init", "-y", "--no-install", "-r", registry, "--from", "https://expressive.grenishrai.pro/?seed=0B57D0&variant=vibrant&font=Inter&scheme=standard&motion=css", "--shape", "soft");
  const config = JSON.parse(read("expressive.json"));
  expect(config.theme).toMatchObject({ seed: "#0B57D0", variant: "vibrant", font: { brand: "Inter", plain: "Inter" }, motionScheme: "standard", shape: "soft" });
  expect(ok("theme", "--fluid", "wobble=0.2", "--dark-selector", ".night").stdout).toContain("meets WCAG AA");
  expect(new Ajv().validate(schema, JSON.parse(read("expressive.json")))).toBe(true);
  expect(read("index.css")).toContain("--ex-fluid-wobble: 0.2;");

  // Only the tokens go to stdout, so they can be piped into another tool.
  expect(JSON.parse(ok("theme", "export", "-c", cwd).stdout)).toHaveProperty("color.light.primary");
  expect(ok("theme", "export", "--format", "css").stdout).toContain(".night {");
  ok("theme", "export", "--mode", "dark", "--out", "tokens/dark.json");
  expect(JSON.parse(read("tokens/dark.json"))).toHaveProperty("color.primary");
  expect(run("theme", "export", "--format", "css", "--mode", "dark").status).toBe(1);

  const doctor = run("doctor");
  expect(doctor.status).toBe(1);
  expect(doctor.stdout).toContain("Missing packages: ");
  expect(doctor.stderr).toContain("1 problem found");
  expect(ok("audit").stdout).toContain("No problems");
  writeFileSync(join(cwd, "src/page.tsx"), '<p className="text-red-500" />');
  const audit = run("audit");
  expect(audit.status).toBe(1);
  expect(audit.stdout).toContain("1:15");
  expect(audit.stdout).toContain("Use text-error");
}, 20_000);
