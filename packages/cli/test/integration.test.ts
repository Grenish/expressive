import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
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
