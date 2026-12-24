import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { Code } from "@/components/code";
import { C, Callout, DocsPage, H2, H3, LinkTiles, List, P, TextLink } from "@/components/docs/prose";
import { BLOCKS } from "@/lib/blocks";
import { GITHUB_URL } from "@/lib/links";
import { components, groups, shaders } from "@/lib/site";

export const metadata: Metadata = pageMetadata("/docs/agent-skills");

const skills = `${GITHUB_URL}/tree/main/skills`;
const aiCount = groups.find((group) => group.title === "AI")?.items.length ?? 0;

export default function AgentSkills() {
  return (
    <DocsPage
      href="/docs/agent-skills"
      eyebrow="Getting started"
      title="Agent skills"
      lead="Teach Claude Code, Codex, Cursor and other coding agents to build with Expressive: components, AI interfaces, installable blocks, tokens, motion and accessibility."
      specs={[
        ["skills", "2"],
        ["format", "SKILL.md"],
        ["coverage", `${components.length} components · ${BLOCKS.length} blocks · ${shaders.length} shaders`],
        ["install", "npx skills add"],
      ]}
    >
      <P>
        Coding agents write UI from what they already know, which usually means hex colors, <C>rounded-lg</C> and hand-rolled buttons.
        An agent skill is a set of instructions the agent loads when a task needs it. Expressive&apos;s skills teach it to inspect how
        the project is wired (Expressive CLI or shadcn CLI), reach for installed components and ready-to-use blocks, use tokens
        instead of raw values, keep things accessible, and explain how Expressive compares with other libraries.
      </P>

      <H2>Install</H2>
      <Code code="npx @grenishrai/expressive skills" lang="bash" />
      <P>
        Run this in your project or use <C>init --skills</C>. The CLI copies the bundled skill into each detected{" "}
        <C>.claude</C>, <C>.cursor</C>, <C>.agents</C> or <C>.codex</C> folder. Run again to update.
        Review local changes before using <C>skills --overwrite</C>.
      </P>
      <P>
        For more agents or global installs, use the open <TextLink href="https://github.com/vercel-labs/skills">skills</TextLink> CLI, which puts them where
        your agents look for them. In your app&apos;s root:
      </P>
      <Code code="npx skills add Grenish/expressive --skill expressive" lang="bash" />
      <List>
        <li>
          <C>-g</C> installs for your user instead of the current project.
        </li>
        <li>
          <C>-a claude-code</C> (or <C>codex</C>, <C>cursor</C>, <C>gemini-cli</C>…) picks the agents; without it the CLI asks.
        </li>
        <li>
          <C>--skill &apos;*&apos;</C> installs both skills; <C>--list</C> shows them without installing.
        </li>
        <li>
          <C>npx skills update</C> pulls newer versions later.
        </li>
      </List>
      <P>
        Then ask for UI as usual (&ldquo;add an AI copilot panel with tool approvals&rdquo; or &ldquo;build a settings screen&rdquo;). Agents pick the
        skill up on their own when the project has an <C>expressive.json</C>, configures <C>@expressive</C> in <C>components.json</C>,
        imports Expressive components, or you ask for Material 3 UI.
      </P>

      <H2>The skills</H2>

      <H3>expressive</H3>
      <P>For anyone building an app with Expressive. A short main file the agent always reads, plus references it loads only when needed:</P>
      <List>
        <li>
          <strong>First steps in a project:</strong> detect <C>expressive.json</C> (Expressive CLI) or <C>@expressive</C> in{" "}
          <C>components.json</C> (shadcn CLI), read folders and import aliases, check what&apos;s installed, and add missing components
          or blocks with the right CLI instead of recreating them.
        </li>
        <li>
          <strong>Ten rules:</strong> tokens instead of hex, palette colors, pixel radii and durations; container colors paired with their{" "}
          <C>on-</C> colors (and <C>tertiary</C> for active AI states); <C>rounded-pill</C> for anything that morphs;{" "}
          <C>state-layer focus-ring</C> on custom controls; accessible names everywhere; the <C>render</C> prop for links; and more.
        </li>
        <li>
          <strong>Component, block &amp; shader pickers:</strong> when to install one of the {BLOCKS.length}{" "}
          <TextLink href="/blocks">blocks</TextLink> vs compose from the {components.length} components (including {aiCount}{" "}
          <TextLink href="/docs/ai">AI components</TextLink>) or {shaders.length} preview{" "}
          <TextLink href="/shaders">SVG shaders</TextLink>.
        </li>
        <li>
          <strong>Generated API references:</strong> a compact index (<C>references/components.md</C>) linking category files (
          <C>references/components/*.md</C>) and a dedicated <C>references/blocks.md</C> with extracted block prop interfaces, both
          Expressive CLI and shadcn CLI install commands, and preview/deprecation notices — generated from the same data as these docs
          so they never drift.
        </li>
        <li>
          <strong>Setup and CLI, theming and tokens, motion:</strong> Expressive CLI flags, shadcn registry setup (including{" "}
          <C>MotionAdapterContext</C> engine switching), framework setup (Next.js, Vite, TanStack Start, Laravel, React Router, Astro),
          color and type roles, corner scale, motion schemes, and fluid and gooey motion.
        </li>
        <li>
          <strong>Patterns:</strong> starting from blocks, adaptive app shells (<C>Sidebar</C>, rail, bar), 5-variant forms, settings,
          list–detail, AI chat/copilot/voice workflows, charts and dashboards, TanStack Table integration, overlays, notifications, and
          Next.js App Router notes.
        </li>
        <li>
          <strong>Alternatives &amp; troubleshooting:</strong> the comparison on <TextLink href="/docs/why">Why Expressive</TextLink> in
          depth (including shadcn/ui coexistence via <C>@expressive/*</C> and MUI/shadcn migration tables), plus symptom–cause–fix
          tables for setup, shadcn CLI, theme, motion, components, AI, voice and shaders.
        </li>
      </List>

      <H3>expressive-contributor</H3>
      <P>
        For agents working on Expressive itself: the repository map and commands, full checklists for adding components, blocks and
        preview shaders, Expressive and shadcn registry build rules (including flat-CSS constraints), testing and skill-sync guards,
        Changesets releases, and browser verification. Install it in your clone of the repo:
      </P>
      <Code code="npx skills add Grenish/expressive --skill expressive-contributor" lang="bash" />

      <H2>What changes in practice</H2>
      <P>Asked for &ldquo;a card that shows a trip and can be selected&rdquo;, an agent without the skill tends to write:</P>
      <Code
        code={`<div onClick={select} className={\`rounded-lg p-4 \${selected ? "bg-blue-100" : "bg-white"} hover:shadow-md transition duration-300\`}>
  <h3 className="text-lg font-semibold">{title}</h3>
  <p className="text-sm text-gray-500">{dates}</p>
</div>`}
      />
      <P>With it, the agent writes code that themes, darkens, animates and announces itself correctly:</P>
      <Code
        code={`<button
  type="button"
  onClick={select}
  aria-pressed={selected}
  className="state-layer focus-ring flex w-full flex-col gap-1 rounded-shape-large bg-surface-container p-4 text-start text-on-surface
    transition-[border-radius,background-color] spring-spatial-fast active:rounded-shape-medium
    aria-pressed:bg-secondary-container aria-pressed:text-on-secondary-container"
>
  <span className="text-title-medium">{title}</span>
  <span className="text-body-medium text-on-surface-variant">{dates}</span>
</button>`}
      />

      <H2>Read-only MCP server</H2>
      <P>
        Use <C>search</C>, <C>info</C>, <C>source</C>, <C>docs</C> (including props), <C>install_plan</C>, <C>theme</C>,{" "}
        <C>doctor</C> and <C>audit</C> without writing to your project. The server reads the registry from the working directory.
        Append <C>--cwd /absolute/project</C> to target another project.
      </P>
      <Code lang="bash" code={`# Claude Code
claude mcp add --transport stdio expressive -- npx -y @grenishrai/expressive mcp
# Codex
codex mcp add expressive -- npx -y @grenishrai/expressive mcp`} />
      <P>
        In Cursor, edit <C>.cursor/mcp.json</C>. In Windsurf, open Cascade MCP settings and edit{" "}
        <C>mcp_config.json</C>. Merge this entry with your servers.
      </P>
      <Code lang="json" code={`{
  "mcpServers": {
    "expressive": {
      "command": "npx",
      "args": ["-y", "@grenishrai/expressive", "mcp"]
    }
  }
}`} />

      <H2>Without skills</H2>
      <P>
        Agents that don&apos;t support skills can still read the documentation directly: <TextLink href="/llms.txt">llms.txt</TextLink>{" "}
        lists every docs page, blocks and both registries, <TextLink href="/llms-full.txt">llms-full.txt</TextLink> has all of it in
        one file, and every page has a <strong>Copy as Markdown</strong> button.
      </P>

      <Callout title="Skills are plain files">
        Each skill is a <C>SKILL.md</C> with Markdown references, in the <TextLink href={skills}>skills folder</TextLink> of the repo. Read
        them, fork them, or add your team&apos;s own rules next to them.
      </Callout>

      <H2>Next steps</H2>
      <LinkTiles
        items={[
          { href: "/docs/installation", title: "Install", description: "Set up Expressive with the Expressive CLI or shadcn CLI." },
          { href: "/blocks", title: "Blocks", description: `${BLOCKS.length} complete screens you can install in one command.` },
          { href: "/docs/why", title: "Why Expressive", description: "How it compares with MUI, Material Web and shadcn/ui." },
          { href: "/docs/accessibility", title: "Accessibility", description: "What's built in, and what's still up to you." },
        ]}
      />
    </DocsPage>
  );
}
