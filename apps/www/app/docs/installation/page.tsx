import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { Code } from "@/components/code";
import { FrameworkCards } from "@/components/docs/framework-cards";
import { C, DocsPage, H2, List, P, TextLink } from "@/components/docs/prose";
import { PackageCommand } from "@/components/package-command";

export const metadata: Metadata = pageMetadata("/docs/installation");

export default function Installation() {
  return (
    <DocsPage
      href="/docs/installation"
      eyebrow="Getting started"
      title="Installation"
      lead="Set up Expressive in a React project that uses Tailwind CSS v4. It takes one command, plus one more per component."
    >
      <H2>Requirements</H2>
      <List>
        <li>React 19 and TypeScript.</li>
        <li>
          Tailwind CSS v4, with a CSS file that contains <C>@import &quot;tailwindcss&quot;</C>.
        </li>
        <li>Next.js, Vite, TanStack Start, Laravel (React + Inertia), React Router / Remix, Astro (React islands), or any manual setup.</li>
      </List>

      <H2>Choose your framework</H2>
      <P>
        Pick your framework for a step-by-step setup guide, or jump straight to manual installation. For Laravel, start with{" "}
        <C>laravel new --react</C> before running <C>expressive init</C> or <C>shadcn add</C>.
      </P>
      <FrameworkCards />

      <H2>1. Initialize</H2>
      <P>Run this in your project root:</P>
      <PackageCommand args="init" />
      <P>It asks for six things, all changeable later:</P>
      <List>
        <li>
          <strong>Seed color</strong>: the hex color your whole scheme is generated from.
        </li>
        <li>
          <strong>Color scheme</strong>: how the seed is interpreted, from <C>expressive</C> (the default) to <C>tonal-spot</C> or{" "}
          <C>monochrome</C>.
        </li>
        <li>
          <strong>Font</strong>: any font family. Variable fonts work best.
        </li>
        <li>
          <strong>Motion scheme</strong>: <C>expressive</C>, <C>standard</C>, <C>tactile</C> (quick
          and crisp), <C>fluid</C> (soft, stretches and wobbles) or <C>gooey</C> (shapes melt together). The last two need Motion or
          GSAP.
        </li>
        <li>
          <strong>Motion engine</strong>: CSS (no dependency), Motion or GSAP.
        </li>
        <li>
          <strong>Corner scale</strong>: Material&apos;s default, softer, or sharper.
        </li>
      </List>
      <P>Then it:</P>
      <List>
        <li>
          writes <C>expressive.json</C> with your choices and where files go;
        </li>
        <li>
          copies the tokens and helpers into <C>lib/expressive/</C>;
        </li>
        <li>
          adds <C>expressive.css</C> next to your global CSS and imports it after Tailwind;
        </li>
        <li>generates your theme&apos;s CSS variables into the global CSS file;</li>
        <li>installs the npm packages those files use, with the package manager your lockfile points to.</li>
      </List>

      <H2>2. Add components</H2>
      <PackageCommand args="add button dialog switch" />
      <P>
        Components land in <C>components/expressive/</C>, with imports rewritten to your path aliases (or to relative paths if you
        don&apos;t use aliases). Anything a component depends on is added too.
      </P>
      <Code
        title="app/page.tsx"
        code={`import { Button } from "@/components/expressive/button";

export default function Page() {
  return <Button>Get started</Button>;
}`}
      />

      <H2>3. Load your font</H2>
      <P>
        The theme refers to your font by name; loading it is up to you. In Next.js, use <C>next/font</C> and pass its CSS variable
        as the font:
      </P>
      <Code
        title="app/layout.tsx"
        code={`import { Geist } from "next/font/google";

const geist = Geist({ subsets: ["latin"], variable: "--font-geist" });

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={geist.variable}>
      <body>{children}</body>
    </html>
  );
}`}
      />
      <PackageCommand args={`theme --font "var(--font-geist)"`} />

      <H2>With the shadcn CLI</H2>
      <P>
        Already using <TextLink href="https://ui.shadcn.com">shadcn/ui</TextLink>? Expressive is listed in{" "}
        <TextLink href="https://ui.shadcn.com/docs/directory">shadcn&apos;s registry directory</TextLink>, so the CLI you have
        already knows <C>@expressive</C>. Skip <C>init</C> and add components and blocks by name:
      </P>
      <PackageCommand tool="shadcn" args="add @expressive/button @expressive/switch" />
      <P>
        There is nothing to configure: the first <C>add</C> saves the registry to your <C>components.json</C>. Look around before
        you add anything with <C>search</C>, and read an item&apos;s files with <C>view</C>:
      </P>
      <PackageCommand tool="shadcn" args={[`search @expressive -q "date picker"`, "view @expressive/date-picker"]} />
      <P>
        Files land next to shadcn&apos;s, never over them: components in <C>components/expressive/</C>, tokens and helpers in{" "}
        <C>lib/expressive/</C>. The first component also merges the default theme (seed <C>#6750A4</C>) and Expressive&apos;s
        utilities into your global CSS. It points shadcn&apos;s <C>--primary</C>, <C>--secondary</C> and <C>--background</C> at
        the matching Material roles, so both sets of components share a palette. The font follows your <C>--font-sans</C>.
      </P>
      <P>
        To switch the motion engine, add <C>@expressive/motion-adapter-motion</C> or <C>@expressive/motion-adapter-gsap</C>, then
        hand its adapter to <C>MotionAdapterContext</C> in a client component that wraps your app:
      </P>
      <Code
        title="app/providers.tsx"
        code={`"use client";

import { adapter } from "@/lib/expressive/adapters/motion";
import { MotionAdapterContext } from "@/lib/expressive/use-motion";

export function Providers({ children }: { children: React.ReactNode }) {
  return <MotionAdapterContext value={adapter}>{children}</MotionAdapterContext>;
}`}
      />
      <P>
        Wrap <C>{"{children}"}</C> in <C>app/layout.tsx</C> with <C>&lt;Providers&gt;</C>. Leave{" "}
        <C>lib/expressive/tokens/motion.ts</C> as it is: shadcn installs it again with every component, so a changed copy turns each
        later <C>add</C> into an overwrite prompt.
      </P>
      <P>
        For your own seed color, add <C>@expressive/theme-provider</C> and pass its <C>ThemeProvider</C> a theme from{" "}
        <C>createTheme()</C>. To manage the theme with the Expressive CLI instead, run <C>init --shadcn bridge</C>. It keeps
        shadcn&apos;s Tailwind mappings and shares the Expressive palette with them.
      </P>

      <H2>Dark mode</H2>
      <P>
        The dark scheme applies under a <C>.dark</C> class on any ancestor, usually <C>&lt;html&gt;</C>. Toggle it however you like,
        for example with <TextLink href="https://github.com/pacocoursey/next-themes">next-themes</TextLink> set to{" "}
        <C>attribute=&quot;class&quot;</C>.
      </P>

      <H2>AI coding agents</H2>
      <P>
        To have Claude Code, Codex, Cursor or another agent build with Expressive correctly, install the{" "}
        <TextLink href="/docs/agent-skills">agent skills</TextLink>.
      </P>

      <H2>Troubleshooting</H2>
      <List>
        <li>
          <strong>“Could not find a CSS file with @import &quot;tailwindcss&quot;”</strong>: set up Tailwind v4 first, or point at
          your CSS file with <C>--css src/styles.css</C>.
        </li>
        <li>
          <strong>Styles look unthemed</strong>: make sure <C>expressive.css</C> is imported after Tailwind, and that starter styles
          (like a <C>body</C> background from a project template) aren&apos;t overriding the theme.
        </li>
      </List>
    </DocsPage>
  );
}
