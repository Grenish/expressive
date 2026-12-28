import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { Code } from "@/components/code";
import { PackageCommand } from "@/components/package-command";
import { C, DocsPage, H2, List, P, PropsTable, TextLink } from "@/components/docs/prose";

export const metadata: Metadata = pageMetadata("/docs/cli");

const starts = [
  { name: "--from <link>", type: "url", description: "Start from a theme link. Get one with Customize → Copy CLI command on this site." },
  { name: "--preset <name>", type: "string", description: "Start from `material`, `ocean`, `forest`, `lagoon`, `orchid` or `graphite`." },
  { name: "--from-image <path>", type: "path", description: "Take the seed color from a PNG, JPEG or SVG, such as your logo." },
];

const special = [
  { name: "--fluid <overrides>", type: "string", description: "Tune fluid motion, like `wobble=0.2,squash=0.1`. Settings: `viscosity`, `maxStretch`, `squash` and `wobble`. `default` resets them." },
  { name: "--dark-selector <selector>", type: "string", default: ".dark", description: "What turns the dark theme on, like `[data-theme=\"dark\"]`." },
];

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
      lead="The expressive CLI sets up your project, copies components in, regenerates your theme, and checks that everything is wired up."
    >
      <P>
        Run it through your package manager: every example below has a tab for npm, pnpm, Yarn and Bun. If you install it
        globally (<C>npm i -g @grenishrai/expressive</C>), the command is simply <C>expressive</C>.
      </P>
      <H2>init</H2>
      <P>
        Sets up config, tokens, the motion layer, the stylesheet and your theme. Run it once. It asks for what you don&apos;t
        pass, then shows your main colors in light and dark and checks that text on them is readable.
      </P>
      <PackageCommand args={["init", `init --yes --seed "#0B57D0" --motion motion`]} />
      <PropsTable
        rows={[
          { name: "-y, --yes", type: "flag", description: "Skip prompts and use defaults for anything not passed." },
          { name: "--shadcn", type: "register | bridge", description: "In a project with `components.json`: `bridge` installs alongside shadcn and shares colors; `register` only writes the `@expressive` namespace, which `shadcn add` also does on its own. `--yes` uses `bridge`." },
          { name: "--skills", type: "flag", description: "Install the project skill. Use `--no-skills` to skip the question." },
          { name: "--seed <hex>", type: "string", default: "#6750A4", description: "Seed color." },
          { name: "--variant <scheme>", type: "string", default: "expressive", description: "`expressive`, `tonal-spot`, `vibrant`, `neutral`, `monochrome`, `fidelity`, `content`, `rainbow` or `fruit-salad`." },
          { name: "--font <family>", type: "string", default: "Roboto Flex", description: "Font family, or a CSS variable like `var(--font-geist)`." },
          { name: "--scheme <scheme>", type: "expressive | standard | tactile | fluid | gooey", default: "expressive", description: "Default motion scheme. `fluid` and `gooey` need the Motion or GSAP engine." },
          { name: "--motion <engine>", type: "css | motion | gsap", default: "css (motion for fluid and gooey)", description: "Motion engine." },
          { name: "--shape <scale>", type: "expressive | soft | sharp", default: "expressive", description: "Corner scale." },
          { name: "--contrast <level>", type: "number", default: "0", description: "From -1 (lower) through 0 (standard) to 1 (high contrast)." },
          ...starts,
          ...special,
          { name: "--css <file>", type: "path", default: "detected", description: "Global CSS file that imports Tailwind." },
          { name: "--no-install", type: "flag", description: "Don't install npm packages." },
          ...common,
        ]}
      />

      <H2>add</H2>
      <P>Copies components, and anything they depend on, into your project.</P>
      <PackageCommand args={["add button text-field navigation-bar", "add"]} />
      <P>
        Without names, <C>add</C> opens a list of everything in the registry. Type to search it, press space to select, and
        enter to continue. Components you already have are marked.
      </P>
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
        to <C>expressive.json</C>. Without flags, it goes through your current settings one by one and shows the result before
        writing it.
      </P>
      <PackageCommand args={["theme", `theme --seed "#B3261E" --variant vibrant`, "theme --from-image public/logo.svg", "theme --scheme fluid --motion motion"]} />
      <PropsTable
        rows={[
          { name: "--seed <hex>", type: "string", description: "New seed color." },
          { name: "--variant <scheme>", type: "string", description: "New color scheme." },
          { name: "--contrast <level>", type: "number", description: "From -1 (lower) through 0 (standard) to 1 (high contrast)." },
          { name: "--font <family>", type: "string", description: "Set both font families." },
          { name: "--brand-font <family>", type: "string", description: "Override the brand font." },
          { name: "--plain-font <family>", type: "string", description: "Override the plain font." },
          { name: "--shape <scale>", type: "string", description: "New corner scale." },
          { name: "--scheme <scheme>", type: "expressive | standard | tactile | fluid | gooey", description: "New default motion scheme." },
          { name: "--motion <engine>", type: "css | motion | gsap", description: "Switch engine: installs its adapter and repoints `tokens/motion.ts`." },
          ...starts,
          ...special,
          { name: "-y, --yes", type: "flag", description: "Skip the questions and regenerate the theme from `expressive.json`." },
          { name: "--no-install", type: "flag", description: "Skip installing adapter packages." },
          ...common,
        ]}
      />
      <P>
        You can combine a starting point with other flags, which win: <C>theme --preset ocean --font Geist</C>. Settings you
        don&apos;t mention stay as they are.
      </P>

      <H2>theme export</H2>
      <P>
        Prints your theme for other tools: W3C design tokens (the default), JSON or CSS. The design tokens cover color, type,
        corners, spacing, elevation, durations, easings and springs.
      </P>
      <PackageCommand args={["theme export --out tokens.json", "theme export --mode light --out tokens/light.json", "theme export --format css"]} />
      <PropsTable
        rows={[
          { name: "--format <format>", type: "dtcg | json | css", default: "dtcg", description: "`dtcg` is the W3C Design Tokens format." },
          { name: "--mode <mode>", type: "light | dark", description: "Export one mode with `dtcg`. Figma imports a file per mode: export both and import them into one collection." },
          { name: "-o, --out <file>", type: "path", description: "Write to a file instead of the terminal." },
          common[0]!,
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
        You can browse before running <C>init</C>. Commands that read the registry accept <C>--registry</C>, and every command accepts <C>--cwd</C>.
        Relative registry paths start in the project directory.
      </P>
      <PackageCommand args={["search dialog", "info button"]} />

      <H2>diff</H2>
      <P>
        Compare one item or all installed files, including shared helpers. Use <C>--stat</C> for line counts and
        <C>--exit-code</C> to exit with code 1 when files differ.
      </P>
      <PackageCommand args={["diff button", "diff --stat --exit-code"]} />

      <H2>doctor</H2>
      <P>
        Checks the setup when something looks unstyled or won&apos;t build: React and Tailwind versions, whether{" "}
        <C>expressive.css</C> comes after Tailwind, the generated theme, import aliases, the motion engine, the lock and
        missing npm packages. <C>--fix</C> repairs what it safely can and leaves the rest to you.
      </P>
      <PackageCommand args={["doctor", "doctor --fix"]} />

      <H2>audit</H2>
      <P>
        Looks through your own code for styling that goes around the theme, and suggests the token to use. It skips
        Expressive&apos;s files.
      </P>
      <PackageCommand args={["audit", "audit src/app src/components/header.tsx"]} />
      <List>
        <li>
          <C>palette-color</C>: Tailwind palette colors, such as <C>bg-blue-500</C> or <C>text-white</C>.
        </li>
        <li>
          <C>raw-color</C>: hex, rgb and other color values in classes, styles and CSS.
        </li>
        <li>
          <C>raw-shape</C>: corners that aren&apos;t on the theme&apos;s scale, such as <C>rounded-lg</C>.
        </li>
        <li>
          <C>raw-motion</C>: fixed timing, such as <C>duration-200</C> or <C>ease-out</C>.
        </li>
        <li>
          <C>color-pair</C>: text on the wrong container, such as <C>bg-primary text-on-secondary</C>.
        </li>
        <li>
          <C>fluid-engine</C>: fluid or gooey motion in a project that runs on the CSS engine.
        </li>
      </List>
      <P>
        To keep a value on purpose, put <C>expressive-audit-ignore</C> in a comment on that line or the line above it. In a file
        full of artwork or brand colors, <C>expressive-audit-ignore-file</C> skips the whole file. Both <C>doctor</C> and{" "}
        <C>audit</C> exit with code 1 when they find problems, so you can run them in CI.
      </P>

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
        <C>skills</C> installs the project skill. <C>mcp</C> serves read-only registry, docs, dependency, theme,
        doctor and audit tools over stdio. See <TextLink href="/docs/agent-skills">agent setup</TextLink> for client settings.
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
          <C>theme.fluid</C> and <C>theme.darkSelector</C>: optional. Same as the <C>--fluid</C> and <C>--dark-selector</C> flags.
        </li>
        <li>
          <C>aliases</C>: import prefixes from your <C>tsconfig.json</C> paths. Leave it empty to get relative imports.
        </li>
      </List>
    </DocsPage>
  );
}
