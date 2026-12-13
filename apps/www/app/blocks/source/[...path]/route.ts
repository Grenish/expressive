import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { blockEntry, rewriteImports } from "@/lib/block-files";
import { BLOCKS } from "@/lib/blocks";
import { highlight } from "@/lib/highlight";

export const dynamic = "force-static";
export const dynamicParams = false;

// Only serve files reachable from a published block. Each dependency has one
// static response, even when it's used in several blocks.
const sources = new Set(BLOCKS.flatMap((block) => Object.values(blockEntry(block).files)));

export function generateStaticParams() {
  return Array.from(sources, (source) => ({ path: source.split("/") }));
}

export async function GET(_request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const source = (await params).path.join("/");
  if (!sources.has(source)) return new Response(null, { status: 404 });

  const example = BLOCKS.find((block) => source === `usage/${block.slug}.tsx`);
  const code = example
    ? `import { ${example.exportName} } from "@/${example.displayPath.slice(0, -4)}";\n\nexport default function Page() {\n  return <${example.exportName} />;\n}`
    : rewriteImports(await readFile(join(process.cwd(), "../../packages/registry/src", source), "utf8")).trimEnd();
  const lang = source.endsWith(".css") ? "css" : source.endsWith(".ts") ? "ts" : "tsx";
  return Response.json({ code, html: await highlight(code, lang, "light-dark()") });
}
