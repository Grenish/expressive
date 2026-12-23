import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, normalize } from "node:path";
import ts from "typescript";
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

  // Match whole sections and commands so e.g. button-group cannot satisfy button.
  function sections(markdown: string) {
    const entries = new Map<string, string>();
    for (const section of markdown.split(/^<a id="/m).slice(1)) {
      const slug = section.split('"', 1)[0]!;
      if (entries.has(slug)) throw new Error(`Duplicate skill entry for ${slug}`);
      entries.set(slug, section);
    }
    return entries;
  }

  const componentSections = sections(readdirSync(componentRefsDir)
    .filter((file) => file.endsWith(".md"))
    .map((file) => read(join(componentRefsDir, file)))
    .join("\n"));
  const blockSections = sections(blocksMd);

  it("both published skills have valid frontmatter and openai.yaml metadata", () => {
    for (const [name, dir, content] of [
      ["expressive", expressiveSkillDir, skillMd],
      ["expressive-contributor", contributorSkillDir, contributorMd],
    ] as const) {
      const header = /^---\r?\nname: ([\w-]+)\r?\ndescription: "([^"\r\n]+)"\r?\n---/.exec(content);
      expect(header?.[1]).toBe(name);
      expect(header?.[2]?.length, name).toBeLessThanOrEqual(1024);
      const metadata = read(join(dir, "agents/openai.yaml"));
      const summary = metadata.match(/^  short_description: "(.+)"$/m)?.[1];
      expect(summary?.length, name).toBeGreaterThanOrEqual(25);
      expect(summary?.length, name).toBeLessThanOrEqual(64);
      expect(metadata).toContain(`Use $${name} `);
    }
  });

  it.each(["ChatWorkspace", "GeneratedImage", "EditReview"])("type-checks the published %s recipe against the registry", (name) => {
    const patterns = read(join(refsDir, "patterns.md"));
    const example = [...patterns.matchAll(/^```tsx\r?\n([\s\S]*?)^```/gm)]
      .map((match) => match[1])
      .find((code) => code?.includes(`export function ${name}(`));
    if (!example) throw new Error(`Missing ${name} example in patterns.md`);

    // Compile the Markdown directly so a separate test fixture cannot drift from the recipe.
    const root = join(repoRoot, "packages/registry");
    const file = join(root, "recipe.tsx");
    const options = ts.getParsedCommandLineOfConfigFile(join(root, "tsconfig.json"), {}, {
      ...ts.sys,
      onUnRecoverableConfigFileDiagnostic: (error) => { throw new Error(String(error.messageText)); },
    })!.options;
    options.paths = { ...options.paths, "@/components/expressive/*": ["./src/components/*"] };
    const host = ts.createCompilerHost(options);
    const readFile = host.readFile;
    host.readFile = (path) => normalize(path) === file ? example : readFile(path);
    const program = ts.createProgram([file], options, host);
    const source = program.getSourceFile(file);
    if (!source) throw new Error(`Could not load the ${name} example`);
    const errors = [...program.getSyntacticDiagnostics(source), ...program.getSemanticDiagnostics(source)];
    expect(ts.formatDiagnostics(errors, host)).toBe("");
  }, 20_000);

  it("indexes and documents every public component with both CLI install commands", () => {
    for (const item of regularComponents) {
      expect(componentsIndexMd, `${item.name} in references/components.md`).toContain(`(\`${item.name}\`)`);
      const section = componentSections.get(item.name);
      expect(section, item.name).toContain(`\`npx @grenishrai/expressive add ${item.name}\``);
      expect(section, item.name).toContain(`\`npx shadcn@latest add @expressive/${item.name}\``);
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
      const section = blockSections.get(block.name);
      expect(section, block.name).toContain(`\`npx @grenishrai/expressive add ${block.name}\``);
      expect(section, block.name).toContain(`\`npx shadcn@latest add @expressive/${block.name}\``);
      expect(section, block.name).toMatch(/^export interface \w+BlockProps\b/m);
      expect(skillMd, `${block.name} in SKILL.md blocks picker`).toContain(`\`${block.name}\``);
    }
    expect(blockSections.size).toBe(blocks.length);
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

    const ai = sections(read(join(componentRefsDir, "ai.md"))).size;
    const patternsMd = read(join(refsDir, "patterns.md"));
    for (const [file, text] of Object.entries({ skillMd, contributorMd, alternativesMd, patternsMd })) {
      const counts = [...text.matchAll(/\b(\d+) AI\b/g)].map((m) => Number(m[1]));
      expect(counts.length, file).toBeGreaterThan(0);
      for (const count of counts) expect(count, file).toBe(ai);
    }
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
