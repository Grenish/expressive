import { readFileSync } from "node:fs";
import { join, posix } from "node:path";
import ts from "typescript";
import { type ManifestItem, manifest } from "../registry";

const src = join(import.meta.dirname, "../src");
const byName = new Map(manifest.map((item) => [item.name, item]));

/** Every React project has these. */
const provided = new Set(["react", "react-dom"]);
/** `expressive init` installs these, so CLI-only items can count on them. shadcn has no such step. */
const foundation = ["utils", "motion", "tokens", "styles"];

const withoutExtension = (path: string) => path.replace(/\.tsx?$/, "");
/** "@base-ui/react/tabs" → "@base-ui/react" */
const packageName = (specifier: string) => specifier.split("/").slice(0, specifier.startsWith("@") ? 2 : 1).join("/");
/** "@base-ui/react@^1.9.0" → "@base-ui/react" */
const withoutRange = (dependency: string) => dependency.replace(/(?<=.)@[^@/]*$/, "");

/** An item and everything installed along with it. */
function installed(item: ManifestItem, seen = new Set<ManifestItem>()) {
  if (seen.has(item)) return seen;
  seen.add(item);
  for (const name of [...(item.registryDependencies ?? []), ...(item.cliOnly ? foundation : [])]) {
    const dependency = byName.get(name);
    if (dependency) installed(dependency, seen);
  }
  return seen;
}

/** What an item imports that installing it alone doesn't bring. */
function undeclared(item: ManifestItem) {
  const items = [...installed(item)];
  const files = new Set(items.flatMap(({ files }) => files.map(({ path }) => withoutExtension(path))));
  const packages = new Set(items.flatMap(({ dependencies = [] }) => dependencies.map(withoutRange)));

  return item.files
    .filter(({ path }) => /\.tsx?$/.test(path))
    .flatMap(({ path }) =>
      ts.preProcessFile(readFileSync(join(src, path), "utf8")).importedFiles.flatMap(({ fileName }) => {
        const local = fileName.startsWith("@/registry/")
          ? fileName.slice("@/registry/".length)
          : fileName.startsWith(".")
            ? posix.join(posix.dirname(path), fileName)
            : undefined;
        const found =
          local === undefined
            ? provided.has(packageName(fileName)) || packages.has(packageName(fileName))
            : files.has(withoutExtension(local));
        return found ? [] : [`${path} imports ${fileName}`];
      }),
    );
}

describe("registry dependencies", () => {
  // A missing one goes unnoticed while other components bring it along, then breaks the project that adds just this item.
  it.each(manifest.map((item) => [item.name, item] as const))("%s installs everything it imports", (_, item) => {
    expect(undeclared(item)).toEqual([]);
  });
});
