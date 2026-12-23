import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { Code } from "@/components/code";
import { PackageCommand } from "@/components/package-command";
import { C, DocsPage, H2, List, P, PropsTable, TextLink } from "@/components/docs/prose";

export const metadata: Metadata = pageMetadata("/docs/cli");

const common = [
  { name: "-c, --cwd <path>", type: "path", default: "current dir", description: "Project directory." },
  { name: "-r, --registry <url|path>", type: "url | path", default: "from expressive.json", description: "Registry to read components from." },
];

export default function Cli() {
  return (
    <DocsPage
      href="/docs/cli"
      eyebrow="Getting started"
      title="CLI"
      lead="The expressive CLI sets up your project, copies components in, regenerates your theme, and shows how your copies differ from the originals."
    >
      <P>
        Run it through your package manager: every example below has a tab for npm, pnpm, Yarn and Bun. If you install it
        globally (<C>npm i -g @grenishrai/expressive</C>), the command is simply <C>expressive</C>.
      </P>
      <H2>init</H2>
      <P>Sets up config, tokens, the motion layer, the stylesheet and your theme. Run it once.</P>
      <PackageCommand args={["init", `init --yes --seed "#0B57D0" --motion motion`]} />
      <PropsTable
        rows={[
          { name: "-y, --yes", type: "flag", description: "Skip prompts and use defaults for anything not passed." },
          { name: "--shadcn", type: "register | bridge", description: "In a project with `components.json`: only register the namespace, or install alongside shadcn and share colors. `--yes` uses `bridge`." },
          { name: "--skills", type: "flag", description: "Install the project skill. Use `--no-skills` to skip the question." },
          { name: "--seed <hex>", type: "string", default: "#6750A4", description: "Seed color." },
          { name: "--variant <scheme>", type: "string", default: "expressive", description: "`expressive`, `tonal-spot`, `vibrant`, `neutral`, `monochrome`, `fidelity`, `content`, `rainbow` or `fruit-salad`." },
          { name: "--font <family>", type: "string", default: "Roboto Flex", description: "Font family, or a CSS variable like `var(--font-geist)`." },
          { name: "--scheme <scheme>", type: "expressive | standard | fluid", default: "expressive", description: "Default motion scheme. `fluid` needs the Motion or GSAP engine." },
          { name: "--motion <engine>", type: "css | motion | gsap", default: "css (motion for fluid)", description: "Motion engine." },
          { name: "--shape <scale>", type: "expressive | soft | sharp", default: "expressive", description: "Corner scale." },
          { name: "--css <file>", type: "path", default: "detected", description: "Global CSS file that imports Tailwind." },
          { name: "--no-install", type: "flag", description: "Don't install npm packages." },
          ...common,
        ]}
      />

      <H2>add</H2>
      <P>Copies components, and anything they depend on, into your project.</P>
      <PackageCommand args="add button text-field navigation-bar" />
      <P>
        If a file already exists and you&apos;ve changed it, <C>add</C> asks before replacing it. With <C>--yes</C> it skips those
        files and tells you which ones; with <C>--overwrite</C> it replaces them.
      </P>
      <PropsTable
        rows={[
          { name: "--dry-run", type: "flag", description: "Show the plan without writing files or installing packages." },
          { name: "--group <name>", type: "string", description: "Add a whole group, such as `ai`, `shaders` or `blocks`." },
          { name: "--all", type: "flag", description: "Add every public registry item." },
          { name: "-o, --overwrite", type: "flag", description: "Replace files that have local changes." },
          { name: "-y, --yes", type: "flag", description: "Don't prompt; keep locally changed files." },
          { name: "--no-install", type: "flag", description: "Don't install npm packages." },
          ...common,
        ]}
      />

      <H2>theme</H2>
      <P>
        Regenerates the theme variables in your global CSS (between the <C>expressive:theme</C> markers) and saves the new settings
        to <C>expressive.json</C>.
      </P>
      <PackageCommand args={[`theme --seed "#B3261E" --variant vibrant`, "theme --contrast 0.5", "theme --scheme fluid --motion motion"]} />
      <PropsTable
        rows={[
          { name: "--seed <hex>", type: "string", description: "New seed color." },
          { name: "--variant <scheme>", type: "string", description: "New color scheme." },
          { name: "--contrast <level>", type: "number", description: "From -1 (lower) through 0 (standard) to 1 (high contrast)." },
          { name: "--font <family>", type: "string", description: "Set both font families." },
          { name: "--brand-font <family>", type: "string", description: "Override the brand font." },
          { name: "--plain-font <family>", type: "string", description: "Override the plain font." },
          { name: "--shape <scale>", type: "string", description: "New corner scale." },
          { name: "--scheme <scheme>", type: "expressive | standard | fluid", description: "New default motion scheme." },
          { name: "--motion <engine>", type: "css | motion | gsap", description: "Switch engine: installs its adapter and repoints `tokens/motion.ts`." },
          { name: "--no-install", type: "flag", description: "Skip installing adapter packages." },
          ...common,
        ]}
      />

      <H2>list</H2>
      <P>
        Browse groups and release badges. A filled dot marks an installed item. Filter with <C>--group</C>,
        <C>--type</C> (component, block, shader or lib), <C>--installed</C> or <C>--modified</C>.
      </P>
      <PackageCommand args={["list --group ai", "list --type shader", "list --modified"]} />

      <H2>search and info</H2>
      <P>
        Search names, groups and descriptions. Inspect an item for its files, dependencies, local status and import example.
        You can browse before running <C>init</C>. Registry readers accept <C>--registry</C> and <C>--cwd</C>.
        Relative registry paths start in the project directory.
      </P>
      <PackageCommand args={["search dialog", "info button"]} />

      <H2>diff</H2>
      <P>
        Compare one item or all installed files, including shared helpers. Use <C>--stat</C> for line counts and
        <C>--exit-code</C> to exit with code 1 when files differ.
      </P>
      <PackageCommand args={["diff button", "diff --stat --exit-code"]} />

      <H2>update and remove</H2>
      <P>
        Commit <C>.expressive-lock.json</C> with your copies. It includes hashes and registry source with your
        imports applied. Keep private source and the lock together. For a project from before the
        lock, run <C>update --adopt</C> to keep your copies and start tracking them against today&apos;s version.
      </P>
      <PackageCommand args={["update --dry-run", "update button", "remove button --dry-run"]} />
      <P>
        Without names, <C>update</C> checks everything tracked. It applies clean changes, merges independent edits
        and asks which copy to keep on conflict. In CI or a dry run, conflicts stop the whole update before any writes.
        Use <C>--no-install</C> to skip npm packages.
      </P>
      <P>
        <C>remove</C> checks dependencies and literal imports before deleting tracked files. Check computed imports
        yourself. Confirm local edits in a terminal. Add <C>--prune</C> to include unused internal helpers.
      </P>

      <H2>Automation and agents</H2>
      <P>
        Add <C>--json</C> to get one JSON object on stdout. Errors include an <C>error</C> message and exit nonzero.
        JSON, CI and piped runs skip prompts. See the <TextLink href="https://www.npmjs.com/package/@grenishrai/expressive#json-output">result fields</TextLink>.
      </P>
      <PackageCommand args={["search button --json", "add button --dry-run --json", "skills"]} />
      <P>
        <C>skills</C> installs the project skill. <C>mcp</C> serves read-only registry, docs, dependency and theme
        tools over stdio. See <TextLink href="/docs/agent-skills">agent setup</TextLink> for client settings.
      </P>

      <H2>Private registries</H2>
      <P>
        Add this map to <C>expressive.json</C>. Use environment variables for credentials. Use the final HTTPS URL:
        the CLI doesn&apos;t follow redirects with credentials. Review third-party code and packages before installing.
      </P>
      <Code lang="json" code={`{
  "registries": {
    "@acme": {
      "url": "https://ui.example.org/r",
      "headers": { "Authorization": "Bearer \${ACME_TOKEN}" }
    }
  }
}`} />
      <PackageCommand args={["list -r @acme", "add @acme/billing-card button"]} />
      <P>
        Plain names use your default registry. Dependencies stay in the parent registry unless qualified.
        To publish a registry, put a manifest next to <C>src/components/billing-card.tsx</C>.
      </P>
      <Code title="registry.json" lang="json" code={`{
  "items": [{
    "name": "billing-card",
    "description": "Invoice summary",
    "type": "component",
    "files": [{ "path": "components/billing-card.tsx", "target": "components" }],
    "registryDependencies": ["@expressive/button"]
  }]
}`} />
      <PackageCommand args="registry build registry.json --output public/r" />
      <P>Serve <C>public/r</C> as static files. The build validates items against the published schema.</P>

      <H2>expressive.json</H2>
      <P>
        Written by <C>init</C>. Edit it to move files or change aliases; the CLI reads it on every command.
      </P>
      <Code
        lang="json"
        title="expressive.json"
        code={`{
  "$schema": "https://expressive.grenishrai.pro/schema.json",
  "registry": "https://expressive.grenishrai.pro/r",
  "framework": "next",
  "rsc": true,
  "css": "src/app/globals.css",
  "motion": "css",
  "theme": {
    "seed": "#6750A4",
    "variant": "expressive",
    "contrast": 0,
    "font": { "brand": "Roboto Flex", "plain": "Roboto Flex" },
    "shape": "expressive",
    "motionScheme": "expressive"
  },
  "dirs": {
    "components": "src/components/expressive",
    "lib": "src/lib/expressive",
    "tokens": "src/lib/expressive/tokens",
    "styles": "src/app"
  },
  "aliases": {
    "components": "@/components/expressive",
    "lib": "@/lib/expressive",
    "tokens": "@/lib/expressive/tokens"
  }
}`}
      />
      <List>
        <li>
          <C>rsc</C>: keep <C>&quot;use client&quot;</C> directives. On for the Next.js App Router, off elsewhere.
        </li>
        <li>
          <C>aliases</C>: import prefixes from your <C>tsconfig.json</C> paths. Leave it empty to get relative imports.
        </li>
      </List>
    </DocsPage>
  );
}
