import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import ts from "typescript";
import { BLOCKS, type BlockMeta } from "../../../apps/www/lib/blocks";
import { manifest } from "../registry";

const repoRoot = join(import.meta.dirname, "../../..");
const registrySrc = join(repoRoot, "packages/registry/src");
const docsDir = join(repoRoot, "apps/www/lib/block-docs");
const appDocsDir = join(repoRoot, "apps/www/app/docs");

interface PropRowShape {
  name: string;
  type: string;
  default?: string;
  description: string;
}

interface GuideShape {
  title: string;
  intro: string[];
  code?: string;
  tips?: string[];
}

interface BlockDocShape {
  overview: string;
  features: string[];
  usage: string;
  guides?: GuideShape[];
  props: Record<string, PropRowShape[]>;
  accessibility: string[];
  notes?: string[];
}

interface TypeMembers {
  /** Field name -> whether the field is required (has no `?` token). */
  fields: Map<string, boolean>;
  /** Referenced parent types (from `extends` clauses or `&` intersections). */
  refs: string[];
  exported: boolean;
  filePath: string;
}

interface ParsedFile {
  filePath: string;
  sourceFile: ts.SourceFile;
  types: Map<string, TypeMembers>;
  imports: Map<string, string>;
  reExports: Array<{ names: string[] | "*"; specifier: string }>;
}

const blockBySlug = new Map<string, BlockMeta>(BLOCKS.map((block) => [block.slug, block]));
const publicComponentSlugs = new Set(
  manifest.filter((item) => item.type === "component" && !item.internal).map((item) => item.name),
);

const ignoredDocFiles = new Set(["types.ts", "index.ts"]);

function docFilesOnDisk(): string[] {
  return readdirSync(docsDir)
    .filter((file) => file.endsWith(".ts") && !ignoredDocFiles.has(file))
    .sort();
}

const loadedDocs = new Map<string, Promise<BlockDocShape>>();

function slugToCamel(slug: string): string {
  return slug.replace(/-([a-z])/g, (_, char: string) => char.toUpperCase());
}

async function loadDoc(slug: string): Promise<BlockDocShape> {
  const cached = loadedDocs.get(slug);
  if (cached) return cached;

  const promise = (async () => {
    const filePath = join(docsDir, `${slug}.ts`);
    const url = pathToFileURL(filePath).href;
    const mod = (await import(/* @vite-ignore */ url)) as Record<string, unknown>;
    const expectedExport = slugToCamel(slug);
    const candidate = mod[expectedExport];
    if (candidate && typeof candidate === "object") {
      return candidate as BlockDocShape;
    }
    const entries = Object.entries(mod).filter(([, value]) => value && typeof value === "object");
    if (entries.length === 1) {
      return entries[0]![1] as BlockDocShape;
    }
    throw new Error(
      `apps/www/lib/block-docs/${slug}.ts should export \`${expectedExport}: BlockDoc\` (found: ${Object.keys(mod).join(", ") || "none"})`,
    );
  })();

  loadedDocs.set(slug, promise);
  return promise;
}

function hasExportModifier(node: ts.Node): boolean {
  if (!ts.canHaveModifiers(node)) return false;
  return ts.getModifiers(node)?.some((mod) => mod.kind === ts.SyntaxKind.ExportKeyword) ?? false;
}

function memberName(name: ts.PropertyName, sourceFile: ts.SourceFile): string | null {
  if (ts.isIdentifier(name) || ts.isStringLiteral(name) || ts.isNumericLiteral(name)) {
    return name.text;
  }
  return name.getText(sourceFile);
}

function collectTypeLiteralMembers(
  members: readonly ts.TypeElement[],
  sourceFile: ts.SourceFile,
  target: Map<string, boolean>,
) {
  for (const member of members) {
    if (ts.isPropertySignature(member) || ts.isMethodSignature(member)) {
      const name = memberName(member.name, sourceFile);
      if (name) {
        target.set(name, member.questionToken === undefined);
      }
    }
  }
}

function collectTypeNode(
  typeNode: ts.TypeNode,
  sourceFile: ts.SourceFile,
  fields: Map<string, boolean>,
  refs: string[],
) {
  if (ts.isParenthesizedTypeNode(typeNode)) {
    collectTypeNode(typeNode.type, sourceFile, fields, refs);
  } else if (ts.isTypeLiteralNode(typeNode)) {
    collectTypeLiteralMembers(typeNode.members, sourceFile, fields);
  } else if (ts.isIntersectionTypeNode(typeNode)) {
    for (const part of typeNode.types) {
      collectTypeNode(part, sourceFile, fields, refs);
    }
  } else if (ts.isTypeReferenceNode(typeNode)) {
    const refName = typeNode.typeName.getText(sourceFile);
    refs.push(refName);
  }
}

const parsedFileCache = new Map<string, ParsedFile>();

function parseTsFile(filePath: string): ParsedFile {
  const cached = parsedFileCache.get(filePath);
  if (cached) return cached;

  const text = readFileSync(filePath, "utf8");
  const kind = filePath.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const sourceFile = ts.createSourceFile(filePath, text, ts.ScriptTarget.Latest, true, kind);

  const types = new Map<string, TypeMembers>();
  const imports = new Map<string, string>();
  const reExports: Array<{ names: string[] | "*"; specifier: string }> = [];

  for (const stmt of sourceFile.statements) {
    if (ts.isImportDeclaration(stmt) && ts.isStringLiteral(stmt.moduleSpecifier)) {
      const specifier = stmt.moduleSpecifier.text;
      const clause = stmt.importClause;
      if (!clause) continue;
      if (clause.name) imports.set(clause.name.text, specifier);
      if (clause.namedBindings && ts.isNamedImports(clause.namedBindings)) {
        for (const el of clause.namedBindings.elements) {
          imports.set(el.name.text, specifier);
        }
      }
      continue;
    }

    if (ts.isExportDeclaration(stmt) && stmt.moduleSpecifier && ts.isStringLiteral(stmt.moduleSpecifier)) {
      const specifier = stmt.moduleSpecifier.text;
      if (!stmt.exportClause) {
        reExports.push({ names: "*", specifier });
      } else if (ts.isNamedExports(stmt.exportClause)) {
        reExports.push({
          names: stmt.exportClause.elements.map((el) => el.name.text),
          specifier,
        });
      }
      continue;
    }

    if (ts.isInterfaceDeclaration(stmt)) {
      const fields = new Map<string, boolean>();
      const refs: string[] = [];
      collectTypeLiteralMembers(stmt.members, sourceFile, fields);
      if (stmt.heritageClauses) {
        for (const clause of stmt.heritageClauses) {
          for (const expr of clause.types) {
            refs.push(expr.expression.getText(sourceFile));
          }
        }
      }
      const existing = types.get(stmt.name.text);
      if (existing) {
        for (const [k, v] of fields) existing.fields.set(k, v);
        existing.refs.push(...refs);
        existing.exported = existing.exported || hasExportModifier(stmt);
      } else {
        types.set(stmt.name.text, { fields, refs, exported: hasExportModifier(stmt), filePath });
      }
      continue;
    }

    if (ts.isTypeAliasDeclaration(stmt)) {
      const fields = new Map<string, boolean>();
      const refs: string[] = [];
      collectTypeNode(stmt.type, sourceFile, fields, refs);
      if (fields.size > 0 || refs.length > 0) {
        types.set(stmt.name.text, { fields, refs, exported: hasExportModifier(stmt), filePath });
      }
    }
  }

  const parsed: ParsedFile = { filePath, sourceFile, types, imports, reExports };
  parsedFileCache.set(filePath, parsed);
  return parsed;
}

function resolveLocalModule(fromFile: string, specifier: string): string | null {
  let base: string;
  if (specifier.startsWith("@/registry/")) {
    base = join(registrySrc, specifier.slice("@/registry/".length));
  } else if (specifier.startsWith(".")) {
    base = resolve(dirname(fromFile), specifier);
  } else {
    return null;
  }

  const candidates = [
    base,
    `${base}.ts`,
    `${base}.tsx`,
    join(base, "index.ts"),
    join(base, "index.tsx"),
  ];
  for (const candidate of candidates) {
    if (existsSync(candidate) && /\.(ts|tsx)$/.test(candidate)) {
      return candidate;
    }
  }
  return null;
}

function collectReferencedTypeNames(node: ts.Node, sourceFile: ts.SourceFile, out: Set<string>) {
  if (ts.isTypeReferenceNode(node)) {
    out.add(node.typeName.getText(sourceFile));
  }
  ts.forEachChild(node, (child) => collectReferencedTypeNames(child, sourceFile, out));
}

function getTypesUsedInPropsOrExports(parsed: ParsedFile, propsName: string): Set<string> {
  const used = new Set<string>();
  const visited = new Set<string>();

  function visitNodeForName(name: string) {
    if (visited.has(name)) return;
    visited.add(name);
    for (const stmt of parsed.sourceFile.statements) {
      if (
        (ts.isInterfaceDeclaration(stmt) || ts.isTypeAliasDeclaration(stmt)) &&
        stmt.name.text === name
      ) {
        const refs = new Set<string>();
        collectReferencedTypeNames(stmt, parsed.sourceFile, refs);
        for (const ref of refs) {
          used.add(ref);
          visitNodeForName(ref);
        }
      }
    }
  }

  visitNodeForName(propsName);
  for (const [name, def] of parsed.types) {
    if (def.exported) visitNodeForName(name);
  }
  return used;
}

function resolveTypeFields(
  typeName: string,
  parsed: ParsedFile,
  seen = new Set<string>(),
): Map<string, boolean> | null {
  const key = `${parsed.filePath}::${typeName}`;
  if (seen.has(key)) return new Map();
  seen.add(key);

  const local = parsed.types.get(typeName);
  if (local) {
    const merged = new Map<string, boolean>();
    for (const ref of local.refs) {
      const parentFields = resolveTypeFields(ref, parsed, seen);
      if (parentFields) {
        for (const [k, v] of parentFields) merged.set(k, v);
      }
    }
    for (const [k, v] of local.fields) merged.set(k, v);
    return merged;
  }

  const importSpecifier = parsed.imports.get(typeName);
  if (importSpecifier) {
    const targetFile = resolveLocalModule(parsed.filePath, importSpecifier);
    if (targetFile) {
      return resolveTypeFields(typeName, parseTsFile(targetFile), seen);
    }
  }

  for (const reExport of parsed.reExports) {
    if (reExport.names === "*" || reExport.names.includes(typeName)) {
      const targetFile = resolveLocalModule(parsed.filePath, reExport.specifier);
      if (targetFile) {
        const found = resolveTypeFields(typeName, parseTsFile(targetFile), seen);
        if (found) return found;
      }
    }
  }

  return null;
}

function resolveExportedDataType(
  typeName: string,
  blockParsed: ParsedFile,
  usedInPropsOrExports: Set<string>,
): { fields: Map<string, boolean>; source: string } | null {
  const local = blockParsed.types.get(typeName);
  if (local && local.exported) {
    const fields = resolveTypeFields(typeName, blockParsed);
    if (fields && fields.size > 0) return { fields, source: blockParsed.filePath };
  }

  for (const reExport of blockParsed.reExports) {
    if (reExport.names === "*" || reExport.names.includes(typeName)) {
      const targetFile = resolveLocalModule(blockParsed.filePath, reExport.specifier);
      if (!targetFile) continue;
      const targetParsed = parseTsFile(targetFile);
      const targetDef = targetParsed.types.get(typeName);
      if (targetDef && targetDef.exported) {
        const fields = resolveTypeFields(typeName, targetParsed);
        if (fields && fields.size > 0) return { fields, source: targetFile };
      }
    }
  }

  if (usedInPropsOrExports.has(typeName)) {
    const importSpecifier = blockParsed.imports.get(typeName);
    if (importSpecifier) {
      const targetFile = resolveLocalModule(blockParsed.filePath, importSpecifier);
      if (targetFile) {
        const targetParsed = parseTsFile(targetFile);
        const targetDef = targetParsed.types.get(typeName);
        if (targetDef && targetDef.exported) {
          const fields = resolveTypeFields(typeName, targetParsed);
          if (fields && fields.size > 0) return { fields, source: targetFile };
        }
      }
    }
  }

  return null;
}

function splitRowNames(rowName: string): string[] {
  return rowName
    .split(" / ")
    .map((part) => part.trim())
    .filter(Boolean);
}

function docsRouteExists(pathname: string): boolean {
  if (pathname === "/docs") {
    return existsSync(join(appDocsDir, "page.tsx"));
  }
  const segments = pathname.slice("/docs/".length).split("/").filter(Boolean);
  let current = appDocsDir;
  for (const segment of segments) {
    const exact = join(current, segment);
    if (existsSync(exact)) {
      current = exact;
      continue;
    }
    if (!existsSync(current)) return false;
    const dynamic = readdirSync(current, { withFileTypes: true }).find(
      (entry) => entry.isDirectory() && /^\[.+\]$/.test(entry.name),
    );
    if (!dynamic) return false;
    current = join(current, dynamic.name);
  }
  return existsSync(join(current, "page.tsx"));
}

function collectProseStrings(doc: BlockDocShape): Array<[string, string]> {
  const out: Array<[string, string]> = [];
  out.push(["overview", doc.overview]);
  doc.features.forEach((line, i) => out.push([`features[${i}]`, line]));
  (doc.guides ?? []).forEach((guide, gi) => {
    out.push([`guides[${gi}].title`, guide.title]);
    guide.intro.forEach((line, ii) => out.push([`guides[${gi}].intro[${ii}]`, line]));
    (guide.tips ?? []).forEach((tip, ti) => out.push([`guides[${gi}].tips[${ti}]`, tip]));
  });
  for (const [table, rows] of Object.entries(doc.props)) {
    rows.forEach((row, ri) => {
      out.push([`props.${table}[${ri}].description`, row.description]);
    });
  }
  doc.accessibility.forEach((line, i) => out.push([`accessibility[${i}]`, line]));
  (doc.notes ?? []).forEach((line, i) => out.push([`notes[${i}]`, line]));
  return out;
}

function collectAllStrings(doc: BlockDocShape): Array<[string, string]> {
  const out = collectProseStrings(doc);
  out.push(["usage", doc.usage]);
  (doc.guides ?? []).forEach((guide, gi) => {
    if (guide.code !== undefined) out.push([`guides[${gi}].code`, guide.code]);
  });
  for (const [table, rows] of Object.entries(doc.props)) {
    out.push([`props key "${table}"`, table]);
    rows.forEach((row, ri) => {
      out.push([`props.${table}[${ri}].name`, row.name]);
      out.push([`props.${table}[${ri}].type`, row.type]);
      if (row.default !== undefined) out.push([`props.${table}[${ri}].default`, row.default]);
    });
  }
  return out;
}

function checkJsxProps(code: string, tagName: string, validProps: Set<string>, label: string): string[] {
  const sourceFile = ts.createSourceFile(`${label}.tsx`, code, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const errors: string[] = [];

  function visit(node: ts.Node) {
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      if (node.tagName.getText(sourceFile) === tagName) {
        for (const attr of node.attributes.properties) {
          if (ts.isJsxAttribute(attr)) {
            const name = attr.name.getText(sourceFile);
            if (!validProps.has(name)) {
              errors.push(`${label}: <${tagName}> passes unknown prop \`${name}\``);
            }
          }
        }
      }
    }
    ts.forEachChild(node, visit);
  }

  visit(sourceFile);
  return errors;
}

const existingDocSlugs = docFilesOnDisk().map((file) => file.replace(/\.ts$/, ""));
const existingBlocks = existingDocSlugs
  .map((slug) => blockBySlug.get(slug))
  .filter((block): block is BlockMeta => block !== undefined);

describe("block docs stay in sync with the registry", () => {
  it("has a docs file for every block in BLOCKS and no orphan files", () => {
    const expected = new Set<string>(BLOCKS.map((block) => block.slug));
    const actual = new Set(existingDocSlugs);

    const missing = [...expected].filter((slug) => !actual.has(slug));
    const extra = [...actual].filter((slug) => !expected.has(slug));

    const problems: string[] = [];
    if (missing.length > 0) {
      problems.push(`Missing docs files in apps/www/lib/block-docs: ${missing.map((s) => `${s}.ts`).join(", ")}`);
    }
    if (extra.length > 0) {
      problems.push(`Docs files with no matching entry in BLOCKS: ${extra.map((s) => `${s}.ts`).join(", ")}`);
    }
    expect(problems, problems.join("\n")).toEqual([]);
  });

  describe.each(existingBlocks.map((block) => [block.slug, block] as const))("%s", (_, block) => {
    const blockPath = join(registrySrc, block.sourcePath);
    const propsInterfaceName = `${block.exportName}Props`;

    it(`documents every prop of ${propsInterfaceName} and nothing else`, async () => {
      const doc = await loadDoc(block.slug);
      const parsed = parseTsFile(blockPath);
      const realProps = resolveTypeFields(propsInterfaceName, parsed);
      expect(realProps, `Could not find exported interface/type \`${propsInterfaceName}\` in ${block.sourcePath}`).not.toBeNull();

      const table = doc.props[block.exportName];
      expect(table, `Missing props table \`${block.exportName}\` in apps/www/lib/block-docs/${block.slug}.ts`).toBeDefined();

      const documented = new Set<string>();
      const problems: string[] = [];
      for (const row of table!) {
        for (const name of splitRowNames(row.name)) {
          if (documented.has(name)) {
            problems.push(`Duplicate prop \`${name}\` in props.${block.exportName}`);
          }
          documented.add(name);
          if (!realProps!.has(name)) {
            problems.push(`Remove unknown prop \`${name}\` from props.${block.exportName}`);
          }
        }
      }
      for (const name of realProps!.keys()) {
        if (!documented.has(name)) {
          problems.push(`Add missing prop \`${name}\` to props.${block.exportName}`);
        }
      }
      expect(problems, problems.join("\n")).toEqual([]);
    });

    it("documents only real exported data types with valid fields and no missing required fields", async () => {
      const doc = await loadDoc(block.slug);
      const parsed = parseTsFile(blockPath);
      const usedTypes = getTypesUsedInPropsOrExports(parsed, propsInterfaceName);
      const problems: string[] = [];

      for (const [tableName, rows] of Object.entries(doc.props)) {
        if (tableName === block.exportName) continue;

        const resolved = resolveExportedDataType(tableName, parsed, usedTypes);
        if (!resolved) {
          problems.push(
            `Table \`${tableName}\` is not an exported interface/type of ${block.sourcePath}, a re-exported file, or a local type used in its props`,
          );
          continue;
        }

        const documented = new Set<string>();
        for (const row of rows) {
          for (const name of splitRowNames(row.name)) {
            documented.add(name);
            if (!resolved.fields.has(name)) {
              problems.push(`Table \`${tableName}\`: remove unknown field \`${name}\``);
            }
          }
        }
        for (const [fieldName, required] of resolved.fields) {
          if (required && !documented.has(fieldName)) {
            problems.push(`Table \`${tableName}\`: add missing required field \`${fieldName}\``);
          }
        }
      }

      expect(problems, problems.join("\n")).toEqual([]);
    });

    it("imports the block cleanly in usage and passes only existing props in usage and guides", async () => {
      const doc = await loadDoc(block.slug);
      const parsed = parseTsFile(blockPath);
      const realProps = resolveTypeFields(propsInterfaceName, parsed);
      expect(realProps, `Could not find \`${propsInterfaceName}\` in ${block.sourcePath}`).not.toBeNull();
      const validProps = new Set(realProps!.keys());

      const expectedImportPath = `@/components/expressive/blocks/${block.slug}`;
      const usageFile = ts.createSourceFile("usage.tsx", doc.usage, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);

      let localTag = block.exportName;
      let importedCorrectly = false;
      for (const stmt of usageFile.statements) {
        if (
          ts.isImportDeclaration(stmt) &&
          ts.isStringLiteral(stmt.moduleSpecifier) &&
          stmt.moduleSpecifier.text === expectedImportPath &&
          stmt.importClause?.namedBindings &&
          ts.isNamedImports(stmt.importClause.namedBindings)
        ) {
          for (const el of stmt.importClause.namedBindings.elements) {
            const importedName = el.propertyName?.text ?? el.name.text;
            if (importedName === block.exportName) {
              importedCorrectly = true;
              localTag = el.name.text;
            }
          }
        }
      }

      const problems: string[] = [];
      if (!importedCorrectly) {
        problems.push(`usage must import \`${block.exportName}\` from "${expectedImportPath}"`);
      }

      problems.push(...checkJsxProps(doc.usage, localTag, validProps, "usage"));
      (doc.guides ?? []).forEach((guide, index) => {
        if (guide.code) {
          problems.push(...checkJsxProps(guide.code, block.exportName, validProps, `guides[${index}].code`));
        }
      });

      expect(problems, problems.join("\n")).toEqual([]);
    });

    it("only links to real blocks, components and docs routes", async () => {
      const doc = await loadDoc(block.slug);
      const problems: string[] = [];

      for (const [location, text] of collectProseStrings(doc)) {
        for (const match of text.matchAll(/\[[^\]]*\]\((\/[^)\s]+)\)/g)) {
          const rawHref = match[1]!;
          if (rawHref.startsWith("//")) continue;
          const pathname = rawHref.split(/[?#]/, 1)[0]!;

          if (pathname.startsWith("/blocks/")) {
            const targetSlug = pathname.slice("/blocks/".length).split("/")[0]!;
            if (!blockBySlug.has(targetSlug)) {
              problems.push(`${location}: broken block link "${rawHref}" (no block "${targetSlug}" in BLOCKS)`);
            }
          } else if (pathname.startsWith("/docs/components/")) {
            const componentSlug = pathname.slice("/docs/components/".length).split("/")[0]!;
            if (!publicComponentSlugs.has(componentSlug)) {
              problems.push(`${location}: broken component link "${rawHref}" (no public component "${componentSlug}" in manifest)`);
            }
          } else if (pathname === "/docs" || pathname.startsWith("/docs/")) {
            if (!docsRouteExists(pathname)) {
              problems.push(`${location}: broken docs link "${rawHref}" (no route in apps/www/app/docs)`);
            }
          }
        }
      }

      expect(problems, problems.join("\n")).toEqual([]);
    });

    it("has no em dashes and no empty strings", async () => {
      const doc = await loadDoc(block.slug);
      const problems: string[] = [];

      for (const [location, text] of collectAllStrings(doc)) {
        if (text.trim().length === 0) {
          problems.push(`${location}: string is empty`);
        }
        if (text.includes("\u2014")) {
          problems.push(`${location}: contains an em dash (—)`);
        }
      }

      expect(problems, problems.join("\n")).toEqual([]);
    });
  });
});
