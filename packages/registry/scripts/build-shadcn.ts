import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import postcss, { type ChildNode, type Container } from "postcss";
import { BLOCKS } from "../../../apps/www/lib/blocks";
import { titles as componentTitles } from "../../../apps/www/lib/site";
import { type ManifestItem, type Target, manifest } from "../registry";
import { createTheme, themeToCss } from "../src/tokens/theme";

/**
 * The same manifest as build-registry.ts, in the shadcn registry format, so
 * `npx shadcn@latest add @expressive/button` works in any shadcn project. The
 * name resolves through shadcn's registry directory, which points at
 * https://expressive.grenishrai.pro/r/shadcn/{name}.json.
 *
 * - Files land where the Expressive CLI puts them: components/expressive,
 *   lib/expressive and lib/expressive/tokens, so nothing collides with shadcn's
 *   own components/ui or lib/utils.
 * - `@/registry/*` imports are rewritten to those paths; shadcn then swaps `@/`
 *   for the project's alias.
 * - The `styles` item carries expressive.css and the default theme as shadcn
 *   `cssVars` / `css`, which shadcn merges into the project's Tailwind CSS file.
 * - Items marked `cliOnly` in the manifest are skipped: they install with the
 *   Expressive CLI only.
 */

const root = fileURLToPath(new URL("..", import.meta.url));
const outDir = process.argv[2] ?? join(root, "../../apps/www/public/r/shadcn");
const baseUrl = (process.env.SHADCN_REGISTRY_URL ?? "https://expressive.grenishrai.pro/r/shadcn").replace(/\/$/, "");
mkdirSync(outDir, { recursive: true });

/** Import paths, relative to the `@/` alias, and install targets (shadcn resolves `@components`/`@lib` from components.json). */
const dirs: Record<Exclude<Target, "styles">, { imports: string; target: string }> = {
  components: { imports: "components/expressive", target: "@components/expressive" },
  lib: { imports: "lib/expressive", target: "@lib/expressive" },
  tokens: { imports: "lib/expressive/tokens", target: "@lib/expressive/tokens" },
};

const itemTypes: Record<ManifestItem["type"], string> = {
  component: "registry:ui",
  block: "registry:block",
  lib: "registry:lib",
  token: "registry:lib",
  style: "registry:style",
};

/** The names the docs use, plus the public libraries, which have no page of their own. */
const titles = new Map<string, string>([
  ...Object.entries(componentTitles),
  ...BLOCKS.map(({ slug, title }) => [slug, title] as const),
  ["motion-adapter-motion", "Motion engine"],
  ["motion-adapter-gsap", "GSAP engine"],
  ["theme-provider", "Theme provider"],
]);

/** Internal items go untitled: `shadcn search` doesn't list them. */
function titleOf({ name, internal }: ManifestItem) {
  const title = titles.get(name);
  if (!title && !internal) throw new Error(`${name}: add a title for the shadcn registry (lib/site.ts or lib/blocks.ts in apps/www)`);
  return title ? { title } : {};
}

function rewriteImports(content: string) {
  return content.replace(
    /@\/registry\/(tokens|lib|components)\//g,
    (_, target: keyof typeof dirs) => `@/${dirs[target].imports}/`,
  );
}

function file(path: string, target: Exclude<Target, "styles">, content = readFileSync(join(root, "src", path), "utf8")) {
  // Path inside the target dir: strip the top-level folder ("lib/adapters/css.ts" → "adapters/css.ts").
  const relative = path.split("/").slice(1).join("/");
  return {
    path: `registry/expressive/${path}`,
    type: target === "components" ? "registry:component" : "registry:lib",
    target: `${dirs[target].target}/${relative}`,
    content: rewriteImports(content),
  };
}

// ---------------------------------------------------------------------------
// CSS → shadcn `css` object. shadcn merges it into the project's CSS (so adding
// a second component doesn't duplicate anything), but only understands:
// - at-rules (@media, @layer, …) nesting at-rules and rules, at any depth;
// - @utility and @keyframes holding declarations and rules;
// - rules holding declarations.
// Anything else (an at-rule inside a rule or @utility, a rule inside a rule, a
// block @custom-variant) comes out mangled or duplicated, so it fails the build.

type CssObject = { [key: string]: string | CssObject };

const oneLine = (text: string) => text.replace(/\s*\n\s*/g, " ").trim();

function cssToObject(container: Container, context: "atrule" | "block" | "rule" = "atrule"): CssObject {
  const out: CssObject = {};
  container.each((node: ChildNode) => {
    if (node.type === "comment") return;
    if (node.type === "decl") {
      out[node.prop] = `${oneLine(node.value)}${node.important ? " !important" : ""}`;
      return;
    }
    const key = node.type === "rule" ? oneLine(node.selector) : oneLine(`@${node.name} ${node.params}`);
    if (node.type === "atrule" && !node.nodes) {
      out[key] = {};
      return;
    }
    const block = node.type === "atrule" && (node.name === "utility" || node.name === "keyframes");
    const allowed =
      node.type === "rule" ? context !== "rule" : context === "atrule" && (block || node.name !== "custom-variant");
    if (!allowed) throw new Error(`styles: shadcn's CSS format can't express "${key}" here; flatten it (see state-layer in utilities.css)`);
    const existing = out[key];
    const next = node.type === "rule" ? "rule" : block ? "block" : "atrule";
    out[key] = { ...(typeof existing === "object" ? existing : {}), ...cssToObject(node, next) };
  });
  return out;
}

/** Color roles both design systems name (`bg-primary`, …). */
const shared = ["primary", "secondary", "background"] as const;

function stylesItem(item: ManifestItem) {
  const css = postcss.parse(readFileSync(join(root, "src/styles/expressive.css"), "utf8"));

  // `@theme inline` goes through shadcn's cssVars.theme, which merges into the project's block.
  const theme: Record<string, string> = {};
  css.walkAtRules("theme", (rule) => {
    rule.walkDecls((decl) => {
      theme[decl.prop.replace(/^--/, "")] = decl.value;
    });
    rule.remove();
  });
  // shadcn projects already define `dark` (`&:is(.dark *)`); a second definition would fight it.
  css.walkAtRules("custom-variant", (rule) => {
    if (rule.params.trim().startsWith("dark")) rule.remove();
  });
  // primary, secondary and background are shadcn colors too. shadcn only replaces
  // existing theme entries when `styles` itself is added (not as a dependency), so
  // leave its `--color-*` mapping alone and point its variables at the Expressive
  // roles instead: shadcn's own components then match.
  for (const role of shared) delete theme[`color-${role}`];
  const bridge = Object.fromEntries(
    shared.flatMap((role) => [
      [`--${role}`, `var(--ex-color-${role})`],
      [`--${role === "background" ? "" : `${role}-`}foreground`, `var(--ex-color-on-${role})`],
    ]),
  );

  // Default theme. The font follows the project's --font-sans (Geist in a fresh
  // shadcn app) and falls back to Roboto Flex, Expressive's default.
  const font = `var(--font-sans, "Roboto Flex"), ui-sans-serif, system-ui, sans-serif`;
  const themeCss = cssToObject(postcss.parse(themeToCss(createTheme({ typography: { fonts: { brand: font, plain: font } } }))));
  for (const selector of [":root", ".dark"]) themeCss[selector] = { ...(themeCss[selector] as CssObject), ...bridge };

  return {
    $schema: "https://ui.shadcn.com/schema/registry-item.json",
    name: item.name,
    type: itemTypes[item.type],
    ...titleOf(item),
    description: item.description,
    cssVars: { theme },
    css: { ...themeCss, ...cssToObject(css) },
  };
}

// ---------------------------------------------------------------------------

// Items marked `cliOnly` (the shaders, in preview) are served to the Expressive CLI only.
const published = manifest.filter((item) => !item.cliOnly);
const names = new Set(published.map((item) => item.name));
const cliOnly = new Set(manifest.filter((item) => item.cliOnly).map((item) => item.name));

const items = published.map((item) => {
  for (const dep of item.registryDependencies ?? []) {
    if (cliOnly.has(dep)) throw new Error(`${item.name}: depends on "${dep}", which is CLI-only; mark ${item.name} cliOnly too`);
    if (!names.has(dep)) throw new Error(`${item.name}: unknown registry dependency "${dep}"`);
  }
  if (item.type === "style") return stylesItem(item);

  // Engine adapters ship only their engine file, never a re-pointed tokens/motion.ts:
  // shadcn re-installs motion.ts with every component that depends on `motion`, so a
  // changed copy turns each later `add` into an overwrite prompt (and `-y` alone
  // installs nothing). The project picks the engine with MotionAdapterContext instead.
  const files = item.files.map(({ path, target }) => file(path, target as Exclude<Target, "styles">));

  return {
    $schema: "https://ui.shadcn.com/schema/registry-item.json",
    name: item.name,
    type: itemTypes[item.type],
    ...titleOf(item),
    description: item.description,
    dependencies: item.dependencies ?? [],
    registryDependencies: (item.registryDependencies ?? []).map((dep) => `${baseUrl}/${dep}.json`),
    files,
  };
});

for (const item of items) writeFileSync(join(outDir, `${item.name}.json`), `${JSON.stringify(item, null, 2)}\n`);

const index = {
  $schema: "https://ui.shadcn.com/schema/registry.json",
  name: "expressive",
  homepage: "https://expressive.grenishrai.pro",
  // Internal items stay installable (as dependencies) but out of `shadcn search`, like `expressive list`.
  items: items.filter((_, i) => !published[i]?.internal).map(({ $schema, ...item }) => ({
    ...item,
    ...("files" in item ? { files: item.files.map(({ content, ...rest }) => rest) } : {}),
  })),
};
writeFileSync(join(outDir, "registry.json"), `${JSON.stringify(index, null, 2)}\n`);
console.log(`shadcn registry: ${items.length} items → ${outDir}`);
