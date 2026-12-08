import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/registry/components/button";
import { Shape } from "@/registry/components/shape";
import { cn } from "@/registry/lib/utils";
import { AiShowcase } from "@/components/ai-showcase";
import { Code } from "@/components/code";
import { CommandPill } from "@/components/command-tabs";
import { PackageCommand } from "@/components/package-command";
import { Icon } from "@/components/icons";
import { Anatomy } from "@/components/landing/anatomy";
import { HeroCollage } from "@/components/landing/hero-collage";
import { spec } from "@/components/landing/tokens";
import { PaletteBand } from "@/components/landing/palette-band";
import { SeedSwitcher } from "@/components/landing/seed-switcher";
import { ShapeBoard } from "@/components/landing/shape-board";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { JsonLd } from "@/components/seo/json-ld";
import { FAQ } from "@/lib/faq";
import { GITHUB_URL } from "@/lib/links";
import { faqJsonLd, pageMetadata, siteJsonLd } from "@/lib/seo";

export const metadata: Metadata = pageMetadata("/");

/*
 * The landing page, loud by design: Material shapes holding live components in
 * the hero, then a whole app built from the kit on a stage with a seed switcher.
 * Every color on the page is a role, so picking a seed re-themes all of it.
 */

const gutter = "px-4 sm:px-8 lg:px-12";

function SectionHead({ index, id, title, lead, link }: { index: string; id: string; title: string; lead: string; link?: { href: string; label: string } }) {
  return (
    <div className={cn("grid gap-4 pt-20 pb-10 sm:pt-28 sm:pb-12 lg:grid-cols-12 lg:gap-8", gutter)}>
      <span className={cn(spec, "pt-3 text-on-surface-variant lg:col-span-2")}>{index}</span>
      <h2 id={id} className="font-display text-[clamp(2.5rem,5vw,4.25rem)] leading-[0.92] font-extrabold tracking-[-0.04em] text-balance text-on-surface lg:col-span-6">
        {title}
      </h2>
      <div className="flex flex-col items-start gap-4 lg:col-span-4 lg:pt-3">
        <p className="max-w-xl text-body-large text-pretty text-on-surface-variant sm:text-[1.0625rem] sm:leading-7">{lead}</p>
        {link && (
          <Link href={link.href} className="focus-ring group flex items-center gap-1.5 rounded-shape-extra-small text-title-medium text-primary">
            {link.label}
            <Icon name="arrow" className="size-4 transition-transform spring-spatial-fast group-hover:translate-x-1" />
          </Link>
        )}
      </div>
    </div>
  );
}

const PILLARS = [
  ["own it", "Copy, don't install.", "The CLI writes each component into your project with your import paths. Nothing hidden in node_modules."],
  ["theme it", "One seed, every role.", "Material's color algorithm derives every role in light and dark, at any contrast level, from a single hex."],
  ["ship it", "Agents know it too.", "llms.txt, a Markdown copy of every page and an agent skill, so your coding agent uses it the right way."],
] as const;

export default function Landing() {
  return (
    <>
      <SiteHeader wide />
      <JsonLd data={[...siteJsonLd(), faqJsonLd(FAQ)]} />
      <main data-pagefind-body="">
        {/* 01 · Hero: the statement, and Material shapes holding live components. */}
        <section aria-labelledby="hero-title" className={cn("grid items-center gap-12 pt-12 pb-8 sm:pt-16 lg:min-h-[calc(100dvh-4rem)] lg:grid-cols-12 lg:gap-8 lg:py-10", gutter)}>
          <div className="flex flex-col items-start gap-7 lg:col-span-5">
            <Link
              href="/docs/ai"
              className="state-layer focus-ring flex items-center gap-2 rounded-shape-full bg-surface-container py-1 ps-1 pe-3.5 text-label-large text-on-surface-variant"
            >
              <span className="rounded-shape-full bg-tertiary-container px-2.5 py-0.5 text-label-medium text-on-tertiary-container">New</span>
              10 AI components
              <Icon name="arrow" className="size-4" />
            </Link>
            <h1
              id="hero-title"
              className="font-display text-[clamp(3.25rem,7.2vw,7rem)] leading-[0.88] font-extrabold tracking-[-0.045em] text-balance text-on-surface"
            >
              Bold shapes. Real springs. Your color.
            </h1>
            <p className="max-w-lg text-body-large text-pretty text-on-surface-variant sm:text-[1.1875rem] sm:leading-8">
              Material 3 Expressive for React and Tailwind CSS: 60 components you copy into your app and own, all themed from a single seed
              color.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <Button size="md" render={<Link href="/docs/installation" />} nativeButton={false} icon={<Icon name="terminal" />}>
                Get started
              </Button>
              <CommandPill args="init" copy className="h-14 rounded-shape-large bg-surface-container-high ps-5 pe-3 font-mono text-[13px] text-on-surface" />
            </div>
          </div>
          <div data-md-skip="" className="lg:col-span-7">
            <HeroCollage />
          </div>
        </section>

        {/* 02 · The stage: a whole app built from the kit, re-themed by the seed switcher. */}
        <section aria-labelledby="stage-title">
          <SectionHead
            index="02 · build"
            id="stage-title"
            title="A whole app, from one kit."
            lead="This assistant runs on the AI components: Conversation, Message, Reasoning, Plan, Prompt input and Artifact. Send a message, then pick a seed and watch it re-theme."
            link={{ href: "/docs/ai", label: "The AI kit" }}
          />
          <div data-md-skip="" className={gutter}>
            <div className="relative rounded-shape-extra-large bg-primary-container/60 p-2 sm:p-6 lg:p-10">
              <AiShowcase />
              <SeedSwitcher className="mx-auto mt-4 w-fit sm:absolute sm:right-10 sm:-bottom-7 sm:mt-0 lg:right-16" />
            </div>
          </div>
        </section>

        {/* 03 · Shape: all 35 Material shapes, on a dark band. */}
        <section aria-labelledby="shape-title" className={cn("dark mt-24 grid gap-12 bg-surface-container py-16 text-on-surface sm:mt-32 sm:py-24 lg:grid-cols-12", gutter)}>
          <div className="flex flex-col gap-4 lg:col-span-4">
            <span className={cn(spec, "text-on-surface-variant")}>03 · shape</span>
            <h2 id="shape-title" className="font-display text-[clamp(2.5rem,5vw,4.25rem)] leading-[0.92] font-extrabold tracking-[-0.04em] text-balance">
              35 shapes, all tokens.
            </h2>
            <p className="max-w-md text-body-large text-on-surface-variant">
              Every Material 3 Expressive shape, from cookies and clovers to the burst and the flower. Any container can take one and morph
              to another on a spring. Point at one.
            </p>
            <Link href="/docs/shape" className="focus-ring group mt-2 flex items-center gap-1.5 self-start rounded-shape-extra-small text-title-medium text-primary">
              The shape scale
              <Icon name="arrow" className="size-4 transition-transform spring-spatial-fast group-hover:translate-x-1" />
            </Link>
          </div>
          <div data-md-skip="" className="lg:col-span-8">
            <ShapeBoard />
          </div>
        </section>

        {/* Three pillars, ruled columns rather than cards. */}
        <ul className={cn("grid gap-x-12 py-16 sm:py-20 md:grid-cols-3", gutter)}>
          {PILLARS.map(([label, title, body]) => (
            <li key={label} className="flex flex-col gap-3 border-t border-outline-variant/60 py-8">
              <span className={cn(spec, "text-on-surface-variant")}>{label}</span>
              <h3 className="font-display text-headline-medium font-bold tracking-tight text-on-surface">{title}</h3>
              <p className="text-body-large text-pretty text-on-surface-variant">{body}</p>
            </li>
          ))}
        </ul>

        {/* 04 · Anatomy */}
        <section aria-labelledby="anatomy-title">
          <SectionHead
            index="04 · tokens"
            id="anatomy-title"
            title="Anatomy of a button."
            lead="Nothing is hard-coded. Every part of every component reads a token: color roles, the type scale, the corner scale, state layers, springs. Point at a part."
          />
          <div className={cn("pb-8", gutter)}>
            <Anatomy />
          </div>
        </section>

        {/* 05 · Color */}
        <section aria-labelledby="color-title">
          <SectionHead
            index="05 · color"
            id="color-title"
            title="One seed, five palettes."
            lead="Google's Material color algorithm turns your seed into five tonal palettes, then assigns every color role in light and dark. Contrast between a role and its on-role is built in."
            link={{ href: "/docs/color", label: "How color works" }}
          />
          <div data-md-skip="">
            <PaletteBand />
          </div>
        </section>

        {/* 06 · Own the code */}
        <section aria-labelledby="code-title">
          <SectionHead
            index="06 · source"
            id="code-title"
            title="Copy. Paste. Own it."
            lead="The CLI copies each component's source into your project and rewrites imports to your paths. No package to upgrade around, nothing hidden in node_modules."
            link={{ href: "/docs/cli", label: "The CLI" }}
          />
          <div className={cn("grid items-start gap-4 pb-16 sm:pb-20 xl:grid-cols-2", gutter)}>
            <PackageCommand args={["init", "add button dialog", `theme --seed "#00796B"`, "diff button"]} />
            <Code
              lang="bash"
              title="your project"
              code={`src/
├── components/expressive/
│   ├── button.tsx
│   └── dialog.tsx
└── lib/expressive/
    ├── adapters/
    └── tokens/
        ├── colors.ts
        └── motion.ts`}
            />
          </div>
        </section>

        {/* 07 · Questions */}
        <section aria-labelledby="faq-title">
          <SectionHead index="07 · faq" id="faq-title" title="Questions." lead="What Expressive is, what it isn't, and where it runs." />
          <dl className={cn("grid gap-x-12 pb-16 sm:pb-20 md:grid-cols-2", gutter)}>
            {FAQ.map(({ q, a }) => (
              <div key={q} className="flex flex-col gap-2 border-t border-outline-variant/60 py-6">
                <dt className="text-title-large text-on-surface">{q}</dt>
                <dd className="text-body-large text-pretty text-on-surface-variant">{a}</dd>
              </div>
            ))}
          </dl>
        </section>

        {/* Start */}
        <div className={cn("pb-16", gutter)}>
        <section aria-labelledby="start-title" className="relative isolate grid gap-10 overflow-hidden rounded-shape-extra-large bg-primary px-6 py-14 text-on-primary sm:px-12 sm:py-20 lg:grid-cols-12">
          <Shape name="sunny" className="absolute -top-24 -right-24 -z-10 size-96 text-on-primary/10 max-lg:hidden" />
          <div className="flex flex-col gap-4 lg:col-span-6">
            <span className={cn(spec, "opacity-70")}>start</span>
            <h2 id="start-title" className="font-display text-[clamp(2.5rem,5vw,4.25rem)] leading-[0.92] font-extrabold tracking-[-0.04em] text-balance">
              Start with one command.
            </h2>
            <p className="max-w-lg text-body-large opacity-85">Needs React 19 and Tailwind CSS v4. Works with Next.js, Vite, React Router, TanStack Start and Astro.</p>
            <div className="mt-2 flex flex-wrap gap-3">
              <Button size="md" variant="tonal" render={<Link href="/docs/installation" />} nativeButton={false}>
                Read the installation guide
              </Button>
              <Button size="md" variant="text" render={<a href={GITHUB_URL} />} nativeButton={false} icon={<Icon name="github" />} className="text-on-primary">
                View on GitHub
              </Button>
            </div>
          </div>
          <div className="flex items-end lg:col-span-6">
            <PackageCommand args="init" className="w-full" />
          </div>
        </section>
        </div>
      </main>
      <SiteFooter className={gutter} />
    </>
  );
}
