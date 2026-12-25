import { mkdirSync, mkdtempSync, readFileSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import type { Config } from "../src/utils/config";
import { detectPackageManager, detectProject } from "../src/utils/project";
import { resolveTree } from "../src/utils/registry";
import { assertSchemeEngine } from "../src/utils/config";
import { buildThemeCss, writeThemeToCss } from "../src/utils/theme";
import { transform } from "../src/utils/transform";

const registry = fileURLToPath(new URL("../../../apps/www/public/r", import.meta.url));

const config = (overrides: Partial<Config> = {}): Config => ({
  registry,
  framework: "next",
  rsc: true,
  css: "app/globals.css",
  motion: "css",
  theme: { seed: "#6750A4", variant: "expressive", contrast: 0, font: { brand: "Inter", plain: "Inter" }, shape: "expressive" },
  dirs: { components: "src/components/expressive", lib: "src/lib/expressive", tokens: "src/lib/expressive/tokens", styles: "app" },
  aliases: { components: "@/components/expressive", lib: "@/lib/expressive", tokens: "@/lib/expressive/tokens" },
  ...overrides,
});

describe("transform", () => {
  const source = `"use client";\n\nimport { cn } from "@/registry/lib/utils";\nimport { Ripple } from "@/registry/components/ripple";\n`;

  it("rewrites registry imports to aliases", () => {
    const out = transform(source, "src/components/expressive/button.tsx", config());
    expect(out).toContain('from "@/lib/expressive/utils"');
    expect(out).toContain('from "@/components/expressive/ripple"');
    expect(out.startsWith('"use client"')).toBe(true);
  });

  it("uses relative imports without aliases and strips use client without RSC", () => {
    const out = transform(source, "src/components/expressive/button.tsx", config({ aliases: {}, rsc: false }));
    expect(out).toContain('from "../../lib/expressive/utils"');
    expect(out).toContain('from "./ripple"');
    expect(out).not.toContain("use client");
  });

  it("resolves lib imports from tokens nested under lib/expressive", () => {
    const theme = 'import { springToLinear } from "@/registry/lib/spring";\n';
    const out = transform(theme, "src/lib/expressive/tokens/theme.ts", config({ aliases: {} }));
    expect(out).toContain('from "../spring"');
  });

  it("points motion.ts at the configured engine", () => {
    const motion = 'export { adapter } from "@/registry/lib/adapters/css";\n';
    expect(transform(motion, "src/lib/expressive/tokens/motion.ts", config({ motion: "gsap" }))).toContain(
      'export { adapter } from "@/lib/expressive/adapters/gsap";',
    );
  });
});

describe("resolveTree", () => {
  it("returns dependencies before dependents, without duplicates", async () => {
    const items = await resolveTree(registry, ["button", "dialog"], process.cwd());
    const names = items.map((item) => item.name);
    expect(new Set(names).size).toBe(names.length);
    expect(names.indexOf("utils")).toBeLessThan(names.indexOf("button"));
    expect(names.indexOf("motion")).toBeLessThan(names.indexOf("ripple"));
    expect(names.indexOf("ripple")).toBeLessThan(names.indexOf("button"));
  });

  it("resolves the standalone file tree and its interaction helpers", async () => {
    const items = await resolveTree(registry, ["file-tree"], process.cwd());
    expect(items.map((item) => item.name)).toEqual(expect.arrayContaining(["motion", "ripple", "styles", "utils"]));
    expect(items.at(-1)?.name).toBe("file-tree");
  });

  it("installs the voice assistant with voice controls and transcript helpers", async () => {
    const items = await resolveTree(registry, ["voice-assistant"], process.cwd());
    expect(items.map((item) => item.name)).toEqual(expect.arrayContaining(["voice-orb", "voice-input", "message", "use-copy"]));
    expect(items.at(-1)?.name).toBe("voice-assistant");
  });

  it("installs onboarding after its chips, progress, shapes and color tokens", async () => {
    const items = await resolveTree(registry, ["onboarding"], process.cwd());
    const names = items.map((item) => item.name);
    for (const dependency of ["alert", "button", "chip", "progress", "shape", "switch", "text-field", "tokens", "material-shapes"]) {
      expect(names).toContain(dependency);
      expect(names.indexOf(dependency)).toBeLessThan(names.indexOf("onboarding"));
    }
    expect(names.at(-1)).toBe("onboarding");
  });

  it("resolves block items and their component dependencies", async () => {
    const items = await resolveTree(
      registry,
      ["sign-in", "ai-chatbox", "music-player", "settings", "file-manager", "calendar-scheduler", "photo-gallery"],
      process.cwd(),
    );
    const names = items.map((item) => item.name);
    expect(names).toContain("sign-in");
    expect(names).toContain("ai-chatbox");
    expect(names).toContain("music-player");
    expect(names).toContain("settings");
    expect(names).toContain("file-manager");
    expect(names).toContain("calendar-scheduler");
    expect(names).toContain("photo-gallery");
    for (const dependency of ["tokens", "switch", "shape", "text-field"]) {
      expect(names).toContain(dependency);
      expect(names.indexOf(dependency)).toBeLessThan(names.indexOf("settings"));
    }
    for (const dependency of ["breadcrumb", "toolbar", "side-sheet", "table", "navigation-rail", "checkbox", "progress"]) {
      expect(names).toContain(dependency);
      expect(names.indexOf(dependency)).toBeLessThan(names.indexOf("file-manager"));
    }
    for (const dependency of ["calendar", "date-picker", "select", "switch", "side-sheet", "dialog", "alert-dialog"]) {
      expect(names).toContain(dependency);
      expect(names.indexOf(dependency)).toBeLessThan(names.indexOf("calendar-scheduler"));
    }
    for (const dependency of ["carousel", "progress", "navigation-rail", "navigation-bar", "toolbar", "dialog", "alert-dialog", "slider", "checkbox", "chip"]) {
      expect(names).toContain(dependency);
      expect(names.indexOf(dependency)).toBeLessThan(names.indexOf("photo-gallery"));
    }
    expect(names.indexOf("text-field")).toBeLessThan(names.indexOf("sign-in"));
    expect(names.indexOf("model-selector")).toBeLessThan(names.indexOf("ai-chatbox"));
    expect(names.indexOf("slider")).toBeLessThan(names.indexOf("music-player"));
    expect(names.indexOf("button-group")).toBeLessThan(names.indexOf("music-player"));
    expect(names.indexOf("chip")).toBeLessThan(names.indexOf("music-player"));
    expect(names.indexOf("tabs")).toBeLessThan(names.indexOf("music-player"));
    expect(names.indexOf("list")).toBeLessThan(names.indexOf("music-player"));
  });
});

describe("writeThemeToCss", () => {
  it("adds the import and theme once, and replaces the theme on rerun", () => {
    const cwd = mkdtempSync(join(tmpdir(), "expressive-"));
    const file = join(cwd, "globals.css");
    writeFileSync(file, '@import "tailwindcss";\n\nbody { margin: 0; }\n');
    const base = config({ css: "globals.css", dirs: { ...config().dirs, styles: "." } });

    writeThemeToCss(cwd, base);
    writeThemeToCss(cwd, { ...base, theme: { ...base.theme, seed: "#B3261E" } });
    const css = readFileSync(file, "utf8");

    expect(css.match(/@import "\.\/expressive\.css";/g)).toHaveLength(1);
    expect(css.match(/expressive:theme:start/g)).toHaveLength(1);
    expect(css).toContain("seed #B3261E");
    expect(css).toContain('--ex-font-brand: "Inter", ui-sans-serif');
    expect(css).toContain("body { margin: 0; }");
  });
});

describe("fluid motion", () => {
  it("rejects fluid on the CSS engine and allows it on Motion and GSAP", () => {
    expect(() => assertSchemeEngine("fluid", "css")).toThrow(/needs the Motion or GSAP engine/);
    expect(() => assertSchemeEngine("fluid", "motion")).not.toThrow();
    expect(() => assertSchemeEngine("fluid", "gsap")).not.toThrow();
    expect(() => assertSchemeEngine("gooey", "css")).toThrow(/"gooey" motion scheme needs/);
    expect(() => assertSchemeEngine("gooey", "motion")).not.toThrow();
    expect(() => assertSchemeEngine("expressive", "css")).not.toThrow();
  });

  it("writes the configured motion scheme into the theme", () => {
    const css = buildThemeCss({ ...config().theme, motionScheme: "fluid" });
    expect(css).toContain("--ex-motion-scheme: fluid;");
    expect(buildThemeCss(config().theme)).toContain("--ex-motion-scheme: expressive;");
  });
});

describe("detectProject", () => {
  it("detects Laravel (ignoring vendor/ CSS) and defaults to resources/js/", () => {
    const cwd = mkdtempSync(join(tmpdir(), "expressive-laravel-"));
    writeFileSync(
      join(cwd, "package.json"),
      JSON.stringify({ devDependencies: { "laravel-vite-plugin": "^1.0.0", vite: "^6.0.0", tailwindcss: "^4.0.0" } }),
    );
    mkdirSync(join(cwd, "vendor/pkg"), { recursive: true });
    writeFileSync(join(cwd, "vendor/pkg/ignored.css"), '@import "tailwindcss";\n');
    mkdirSync(join(cwd, "resources/css"), { recursive: true });
    writeFileSync(join(cwd, "resources/css/app.css"), '@import "tailwindcss";\n');
    mkdirSync(join(cwd, "resources/js"), { recursive: true });

    const info = detectProject(cwd);
    expect(info.framework).toBe("laravel");
    expect(info.rsc).toBe(false);
    expect(info.css).toBe("resources/css/app.css");
    expect(info.defaultDir).toBe("resources/js/");
    expect(info.tailwindV4).toBe(true);
  });

  it("detects Next.js, Vite, TanStack Start, React Router, and Astro", () => {
    const cases: Array<[Record<string, string>, string]> = [
      [{ next: "^16.0.0" }, "next"],
      [{ "@tanstack/react-start": "^1.0.0", vite: "^6.0.0" }, "tanstack-start"],
      [{ "@react-router/dev": "^7.0.0", vite: "^6.0.0" }, "react-router"],
      [{ astro: "^5.0.0" }, "astro"],
      [{ vite: "^6.0.0" }, "vite"],
    ];
    for (const [deps, expected] of cases) {
      const cwd = mkdtempSync(join(tmpdir(), `expressive-${expected}-`));
      writeFileSync(join(cwd, "package.json"), JSON.stringify({ dependencies: deps }));
      expect(detectProject(cwd).framework).toBe(expected);
    }
  });
});

describe("project discovery", () => {
  it("inherits package and relative configs, breaks cycles and uses the nearest lockfile", () => {
    const root = mkdtempSync(join(tmpdir(), "expressive-workspace-"));
    const cwd = join(root, "apps/web");
    const pkg = join(root, "node_modules/@workspace/config");
    mkdirSync(pkg, { recursive: true });
    mkdirSync(cwd, { recursive: true });
    writeFileSync(join(root, "yarn.lock"), "");
    writeFileSync(join(root, "base.json"), '{"extends":"./apps/web/tsconfig","compilerOptions":{"baseUrl":"apps/web"}}');
    writeFileSync(join(pkg, "tsconfig.json"), '{"compilerOptions":{"paths":{"~/*":["src/*"]}}}');
    writeFileSync(join(cwd, "tsconfig.json"), '{"extends":["../../base","@workspace/config"]}');
    symlinkSync(join(cwd, "missing"), join(cwd, "broken.css"));
    expect(detectProject(cwd)).toMatchObject({ packageManager: "yarn", alias: { prefix: "~/", dir: "src/" } });
    writeFileSync(join(cwd, "package-lock.json"), "");
    writeFileSync(join(root, "base.json"), '{"compilerOptions":{"paths":{"@/*":["./apps/web/*"]}}}');
    writeFileSync(join(cwd, "tsconfig.json"), '{"extends":"../../base.json"}');
    expect(detectProject(cwd)).toMatchObject({ packageManager: "npm", alias: { prefix: "@/", dir: "" } });
  });

  it("ignores a lockfile above the repository", () => {
    const home = mkdtempSync(join(tmpdir(), "expressive-home-"));
    const cwd = join(home, "app");
    mkdirSync(join(cwd, ".git"), { recursive: true });
    vi.stubEnv("npm_config_user_agent", "pnpm/11.0.0");
    writeFileSync(join(home, "yarn.lock"), "");
    expect(detectPackageManager(cwd)).toBe("pnpm");
    vi.unstubAllEnvs();
  });
});

it.each([
  "@import 'tailwindcss' source('../src') prefix(tw) layer(base);",
  '@import "tailwindcss" layer(base);',
  '@charset "UTF-8";',
  "/* @import 'tailwindcss'; */",
  "@import './expressive.css';",
])("places exactly one import before rules after %s", (header) => {
  const cwd = mkdtempSync(join(tmpdir(), "expressive-css-"));
  const file = join(cwd, "app.css");
  writeFileSync(file, header + "\nbody {}");
  const base = config({ css: "app.css", dirs: { ...config().dirs, styles: "." } });
  writeThemeToCss(cwd, base);
  const once = readFileSync(file, "utf8");
  writeThemeToCss(cwd, base);
  expect(readFileSync(file, "utf8")).toBe(once);
  expect(once.match(/expressive\.css/g)).toHaveLength(1);
  expect(once.indexOf("expressive.css")).toBeLessThan(once.indexOf("body"));
  if (header.startsWith("@")) expect(once.startsWith(header)).toBe(true);
});
