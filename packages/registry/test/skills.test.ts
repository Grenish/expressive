import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { manifest } from "../registry";

const repoRoot = join(import.meta.dirname, "../../..");
const expressiveSkillDir = join(repoRoot, "skills/expressive");
const contributorSkillDir = join(repoRoot, "skills/expressive-contributor");
const refsDir = join(expressiveSkillDir, "references");
const componentRefsDir = join(refsDir, "components");

const read = (path: string) => readFileSync(path, "utf8");

const publicComponents = manifest.filter((item) => item.type === "component" && !item.internal);
const regularComponents = publicComponents.filter((item) => !item.cliOnly);
const previewShaders = publicComponents.filter((item) => item.cliOnly);
const blocks = manifest.filter((item) => item.type === "block" && !item.internal);

/** Expand simple `{a,b}` markdown path shorthands so every referenced skill file is checked. */
function expandPaths(raw: string): string[] {
  const match = raw.match(/^(.*)\{([^}]+)\}(.*)$/);
  if (!match) return [raw];
  const [, prefix = "", options = "", suffix = ""] = match;
  return options.split(",").map((option) => `${prefix}${option.trim()}${suffix}`);
}

describe("agent skills stay in sync with the registry", () => {
  const skillMd = read(join(expressiveSkillDir, "SKILL.md"));
  const contributorMd = read(join(contributorSkillDir, "SKILL.md"));
  const componentsIndexMd = read(join(refsDir, "components.md"));
  const blocksMd = read(join(refsDir, "blocks.md"));
  const shadersMd = read(join(componentRefsDir, "shaders.md"));
  const alternativesMd = read(join(refsDir, "alternatives.md"));
  const setupMd = read(join(refsDir, "setup-and-cli.md"));

  const allComponentGroupDocs = readdirSync(componentRefsDir)
    .filter((file) => file.endsWith(".md"))
    .map((file) => read(join(componentRefsDir, file)))
    .join("\n");

  it("both published skills have valid frontmatter and openai.yaml metadata", () => {
    for (const [name, dir, content] of [
      ["expressive", expressiveSkillDir, skillMd],
      ["expressive-contributor", contributorSkillDir, contributorMd],
    ] as const) {
      expect(content).toMatch(new RegExp(`^---\\nname: ${name}\\ndescription: ".+"\\n---`, "m"));
      expect(existsSync(join(dir, "agents/openai.yaml"))).toBe(true);
    }
  });

  it("indexes and documents every public component with both CLI install commands", () => {
    for (const item of regularComponents) {
      expect(componentsIndexMd, `${item.name} in references/components.md`).toContain(`(\`${item.name}\`)`);
      expect(allComponentGroupDocs, `${item.name} anchor in references/components/*.md`).toContain(`<a id="${item.name}"></a>`);
      expect(allComponentGroupDocs, `${item.name} Expressive CLI install`).toContain(`npx @grenishrai/expressive add ${item.name}`);
      expect(allComponentGroupDocs, `${item.name} shadcn CLI install`).toContain(`npx shadcn@latest add @expressive/${item.name}`);
    }
  });

  it("documents every preview shader as Expressive CLI only", () => {
    for (const shader of previewShaders) {
      expect(componentsIndexMd, `${shader.name} in references/components.md`).toContain(`(\`${shader.name}\`)`);
      expect(shadersMd, `${shader.name} in references/components/shaders.md`).toContain(`<a id="${shader.name}"></a>`);
      expect(shadersMd, `${shader.name} Expressive CLI install`).toContain(`npx @grenishrai/expressive add ${shader.name}`);
      expect(shadersMd, `${shader.name} must not advertise shadcn install`).not.toContain(`@expressive/${shader.name}`);
      expect(skillMd, `${shader.name} listed in SKILL.md`).toContain(`\`${shader.name}\``);
    }
  });

  it("documents every block with both CLIs, props interface, and a SKILL.md picker entry", () => {
    for (const block of blocks) {
      expect(blocksMd, `${block.name} anchor in references/blocks.md`).toContain(`<a id="${block.name}"></a>`);
      expect(blocksMd, `${block.name} Expressive CLI install`).toContain(`npx @grenishrai/expressive add ${block.name}`);
      expect(blocksMd, `${block.name} shadcn CLI install`).toContain(`npx shadcn@latest add @expressive/${block.name}`);
      expect(skillMd, `${block.name} in SKILL.md blocks picker`).toContain(`\`${block.name}\``);
    }
    const propsSections = blocksMd.match(/^### Props$/gm) ?? [];
    expect(propsSections.length).toBe(blocks.length);
  });

  it("keeps component, block and shader counts consistent across skill files", () => {
    const c = regularComponents.length;
    const b = blocks.length;
    const s = previewShaders.length;

    expect(componentsIndexMd).toContain(`**${c} components**`);
    expect(componentsIndexMd).toContain(`**${s} preview SVG shaders**`);
    expect(componentsIndexMd).toContain(`**${b} installable multi-component screens**`);
    expect(blocksMd).toContain(`All **${b} ready-to-use blocks**`);

    expect(skillMd).toContain(`${c} components`);
    expect(skillMd).toContain(`${b} installable`);
    expect(skillMd).toContain(`${s} preview SVG shaders`);

    expect(setupMd).toContain(`${c} components`);
    expect(setupMd).toContain(`${b} blocks`);
    expect(setupMd).toContain(`${s} preview`);

    // Catch stale counts anywhere in alternatives.md (like an old table row lagging behind the limitations list).
    const altComponentCounts = [...alternativesMd.matchAll(/\b(\d+)\s+components\b/g)].map((m) => Number(m[1]));
    expect(altComponentCounts.length).toBeGreaterThanOrEqual(2);
    for (const count of altComponentCounts) expect(count).toBe(c);
    expect(alternativesMd).toContain(`${b} blocks`);
    expect(alternativesMd).toContain(`${s} preview shaders`);
  });

  it("every reference file path mentioned in SKILL.md resolves to an existing file", () => {
    const refs = [...skillMd.matchAll(/`(references\/[^`\s*]+)`/g)].flatMap((m) => (m[1] ? [m[1]] : []));
    expect(refs.length).toBeGreaterThan(0);
    for (const ref of refs) {
      for (const expanded of expandPaths(ref)) {
        const clean = expanded.split("#")[0] ?? expanded;
        expect(existsSync(join(expressiveSkillDir, clean)), `Missing referenced file: ${clean}`).toBe(true);
      }
    }
  });
});
