import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { execa } from "execa";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { add } from "../src/commands/add";
import { runAudit } from "../src/commands/audit";
import { runDoctor } from "../src/commands/doctor";
import { init } from "../src/commands/init";

vi.mock("execa", () => ({ execa: vi.fn(async () => ({})) }));

const registry = fileURLToPath(new URL("../../../apps/www/public/r", import.meta.url));
const root = mkdtempSync(join(tmpdir(), "expressive-checks-"));
afterAll(() => rmSync(root, { recursive: true }));

const packages = ["react", "tailwindcss", "@base-ui/react", "@material/material-color-utilities", "class-variance-authority", "clsx", "motion", "tailwind-merge"];
const versions: Record<string, string> = { react: "^19.0.0", tailwindcss: "^4.1.0" };

let cwd: string;
const read = (file: string) => readFileSync(join(cwd, file), "utf8");
function write(file: string, content: string) {
  mkdirSync(dirname(join(cwd, file)), { recursive: true });
  writeFileSync(join(cwd, file), content);
}
function edit(file: string, change: (content: string) => string) {
  const next = change(read(file));
  expect(next).not.toBe(read(file));
  write(file, next);
}
const editConfig = (change: (config: any) => void) =>
  edit("expressive.json", (json) => {
    const config = JSON.parse(json);
    change(config);
    return JSON.stringify(config);
  });

/** A project with everything in place. */
beforeEach(async () => {
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.mocked(execa).mockClear();
  cwd = mkdtempSync(join(root, "app-"));
  write("package.json", JSON.stringify({ dependencies: Object.fromEntries(packages.map((name) => [name, versions[name] ?? "*"])) }));
  write("package-lock.json", "{}");
  write("src/index.css", '@import "tailwindcss";\n');
  write("tsconfig.json", '{"compilerOptions":{"paths":{"@/*":["./src/*"]}}}');
  await init({ cwd, yes: true, install: false, registry, motion: "motion" });
  await add(["button"], { cwd, yes: true, install: false });
});

describe("doctor", () => {
  /** The checks that didn't pass, by id. */
  async function problems(fix = false) {
    const { ok, checks } = await runDoctor({ cwd, fix });
    const found = Object.fromEntries(checks.filter((check) => check.status !== "pass").map(({ id, ...check }) => [id, check]));
    expect(ok).toBe(!Object.values(found).some((check) => check.status === "fail"));
    return found;
  }

  it("passes a healthy project, also after a formatter ran over it", async () => {
    expect(await problems()).toEqual({});
    edit("src/index.css", (css) => css.replaceAll('"', "'").replaceAll("  --", "    --"));
    expect(await problems()).toEqual({});
  });

  it("checks React and Tailwind, preferring the installed version", async () => {
    edit("package.json", (json) => json.replace("^19.0.0", "^18.3.0").replace("^4.1.0", "latest"));
    expect(await problems()).toMatchObject({
      react: { status: "fail", message: "React ^18.3.0 is too old" },
      tailwind: { status: "warn", message: expect.stringContaining('"latest"') },
    });
    write("node_modules/react/package.json", '{"name":"react","version":"19.2.0"}');
    write("node_modules/tailwindcss/package.json", '{"name":"tailwindcss","version":"3.4.0"}');
    expect(await problems()).toMatchObject({ tailwind: { status: "fail", message: "Tailwind CSS 3.4.0 is too old" } });
  });

  it("moves expressive.css after Tailwind and restores a deleted theme", async () => {
    const healthy = read("src/index.css");
    write("src/index.css", '@import "./expressive.css";\n@import "tailwindcss";\n');
    expect(await problems()).toMatchObject({
      styles: { status: "fail", hint: expect.stringContaining("doctor --fix") },
      theme: { status: "fail" },
    });
    expect(await problems(true)).toMatchObject({ styles: { status: "fixed" }, theme: { status: "fixed" } });
    expect(read("src/index.css")).toBe(healthy);
    expect(await problems()).toEqual({});
  });

  it("warns about a theme that doesn't match expressive.json", async () => {
    editConfig((config) => (config.theme.seed = "#0B57D0"));
    expect(await problems()).toMatchObject({ theme: { status: "warn" } });
    expect(await problems(true)).toMatchObject({ theme: { status: "fixed" } });
    expect(read("src/index.css")).toContain("#0B57D0");
  });

  it("leaves duplicated theme markers to the user", async () => {
    edit("src/index.css", (css) => `${css}\n/* expressive:theme:start */\n.mine {}\n`);
    const before = read("src/index.css");
    expect(await problems(true)).toMatchObject({ theme: { status: "fail", message: expect.stringContaining("2 theme start and 1 theme end") } });
    expect(read("src/index.css")).toBe(before);
  });

  it("finds aliases that don't lead to the files", async () => {
    write("tsconfig.json", '{"compilerOptions":{"paths":{"@/*":["./app/*"]}}}');
    expect(await problems()).toMatchObject({ aliases: { message: expect.stringContaining('points at app/components/expressive') } });
    write("tsconfig.json", "{}");
    expect(await problems()).toMatchObject({ aliases: { message: expect.stringContaining("No path in tsconfig.json") } });
  });

  it("wires the motion engine again", async () => {
    const adapter = "src/lib/expressive/adapters/motion.ts";
    const tokens = "src/lib/expressive/tokens/motion.ts";
    rmSync(join(cwd, adapter));
    edit(tokens, (source) => `${source.replace("adapters/motion", "adapters/css")}// mine\n`);
    expect(await problems()).toMatchObject({ motion: { status: "fail", message: `${adapter} is missing` } });
    expect(await problems(true)).toMatchObject({ motion: { status: "fixed" } });
    expect(read(adapter)).toContain("motion");
    expect(read(tokens)).toContain('adapters/motion"');
    expect(read(tokens)).toContain("// mine");
    // The switch is a setting. Only the added line is a local edit.
    const lock = JSON.parse(read(".expressive-lock.json"));
    const motion = lock.items.find((item: { name: string }) => item.name === "motion");
    expect(motion.files.find((file: { path: string }) => file.path === "motion.ts").base).toContain('adapters/motion"');
  });

  it("points out files the lock doesn't know, and a damaged lock", async () => {
    rmSync(join(cwd, ".expressive-lock.json"));
    expect(await problems()).toMatchObject({ lock: { status: "warn", hint: expect.stringContaining("update --adopt") } });
    write(".expressive-lock.json", "{");
    expect(await problems()).toMatchObject({ lock: { status: "fail", message: expect.stringContaining("is damaged") } });
  });

  it("installs only packages the components import, at the registry's versions", async () => {
    // Strings in the source that look like the end of an import.
    write("src/components/expressive/mine.tsx", 'export const from = "not-a-package";\nexport function f(a = "nope") {}\nimport type {\n  A,\n} from "clsx";\nimport "node:fs";\n');
    edit("package.json", (json) => json.replace(/"(motion|clsx|@base-ui\/react)":"\*",/g, ""));
    expect(await problems()).toMatchObject({ dependencies: { message: "Missing packages: @base-ui/react, clsx, motion" } });
    await problems(true);
    const [command, args] = vi.mocked(execa).mock.calls[0] as unknown as [string, string[]];
    expect(command).toBe("npm");
    expect(args).toEqual(["install", expect.stringMatching(/^@base-ui\/react@/), expect.stringMatching(/^clsx@/), expect.stringMatching(/^motion@/)]);
  });

  it("still checks the versions without a usable config", async () => {
    write("expressive.json", "{");
    const { ok, checks } = await runDoctor({ cwd });
    expect(ok).toBe(false);
    expect(checks.map(({ id, status }) => [id, status])).toEqual([["config", "fail"], ["react", "pass"], ["tailwind", "pass"]]);
  });
});

describe("audit", () => {
  async function audit(source: string, file = "src/page.tsx") {
    write(file, source);
    return (await runAudit({ cwd, paths: [file] })).findings;
  }
  const rules = async (source: string, file?: string) => (await audit(source, file)).map((finding) => finding.rule);

  it("skips Expressive's own files and the generated theme", async () => {
    write("src/page.tsx", '<Button className="rounded-shape-large bg-primary text-on-primary" />');
    write("node_modules/x/index.js", '"bg-red-500"');
    expect(await runAudit({ cwd })).toEqual({ filesScanned: 2, findings: [] });
  });

  it("points at the exact place and suggests a role", async () => {
    expect(await audit('export const a = 1;\n<p className="p-2 hover:text-red-600 bg-white/80" />')).toEqual([
      { file: "src/page.tsx", line: 2, column: 25, rule: "palette-color", message: "text-red-600 ignores the theme and dark mode", suggestion: "text-error" },
      { file: "src/page.tsx", line: 2, column: 38, rule: "palette-color", message: "bg-white ignores the theme and dark mode", suggestion: "bg-surface or bg-surface-container" },
    ]);
  });

  it.each([
    ["raw-color", '<p className="bg-[#fff]" />'],
    ["raw-color", '<p className="border-[rgb(0,0,0)]" />'],
    ["raw-color", '<p style={{ backgroundColor: "#ff0000" }} />'],
    ["raw-color", '<path fill="#123456" />'],
    ["raw-shape", '<p className="rounded-lg" />'],
    ["raw-shape", '<p className="rounded-t-[12px]" />'],
    ["raw-motion", '<p className="duration-300" />'],
    ["raw-motion", '<p className="ease-in-out" />'],
    ["color-pair", '<p className="bg-primary text-on-secondary" />'],
    ["color-pair", '<p className="bg-surface text-on-primary-container" />'],
    ["color-pair", '<p className={`bg-primary ${size} text-on-surface`} />'],
    ["color-pair", '<p className="bg-surface hover:bg-tertiary hover:text-on-primary" />'],
  ])("%s: %s", async (rule, source) => {
    expect(await rules(source)).toEqual([rule]);
  });

  it("checks CSS files", async () => {
    expect(await rules(".a { color: #fff; }\n.b { @apply rounded-xl; }\n:root { --brand: #fff; }", "src/a.css")).toEqual(["raw-color", "raw-shape"]);
  });

  it.each([
    '<p className="rounded-shape-large rounded-full rounded-none rounded-[inherit] rounded-(--r)" />',
    '<p className="bg-primary-container text-on-primary-container bg-primary/50 border-outline" />',
    '<p className="bg-surface-container text-on-surface-variant" />',
    '<p className="bg-primary-fixed-dim text-on-primary-fixed-variant" />',
    '<p className="bg-inverse-surface text-inverse-on-surface" />',
    '<p className="spring-spatial-fast duration-(--x) ease-linear" />',
    '<a href="#fff">#ffffff</a>',
    '<p className={`p-2 ${on ? "text-on-primary" : "text-on-surface"} ${on ? "bg-primary" : ""}`} />',
    "// text-red-500 is what we used before",
    "/* bg-white */",
    'const url = "https://x.dev/red-500"; const name = "my-bg-red-500";',
    'export const viewport = { themeColor: "#ffffff" };',
    '// expressive-audit-ignore: brand color\n<p className="bg-[#1DB954]" />',
    '<p className="bg-[#1DB954]" /> {/* expressive-audit-ignore */}',
    '/* expressive-audit-ignore-file: a brand logo */\n\n\n<path fill="#1DB954" />',
  ])("accepts %s", async (source) => {
    expect(await audit(source)).toEqual([]);
  });

  it("reports fluid and gooey motion only on the CSS engine", async () => {
    const source = '<Button motion="fluid" />\n<div data-motion="gooey" />';
    expect(await rules(source)).toEqual([]);
    editConfig((config) => (config.motion = "css"));
    expect(await rules(source)).toEqual(["fluid-engine", "fluid-engine"]);
  });

  it("rejects a path that doesn't exist", async () => {
    await expect(runAudit({ cwd, paths: ["nope"] })).rejects.toThrow("nope doesn't exist");
  });
});
