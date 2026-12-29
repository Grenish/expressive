import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Accordion, AccordionItem, AccordionPanel, AccordionTrigger } from "@/registry/components/accordion";
import { Button } from "@/registry/components/button";
import { ReactionIcon } from "@/registry/components/reaction-button";
import { Tab, Tabs, TabsList, TabsPanel } from "@/registry/components/tabs";
import { AiShowcase } from "@/components/ai-showcase";
import { CommandPill } from "@/components/command-tabs";
import { Icon } from "@/components/icons";
import { Anatomy } from "@/components/landing/anatomy";
import { HeroCollage } from "@/components/landing/hero-collage";
import { PaletteBand } from "@/components/landing/palette-band";
import { Samples } from "@/components/landing/samples";
import { SeedSwitcher } from "@/components/landing/seed-switcher";
import { ShaderPoster } from "@/components/landing/shader-poster";
import { ShapeBoard } from "@/components/landing/shape-board";
import { canvas, frame } from "@/components/landing/tokens";
import { MenuLink } from "@/components/menu-link";
import { PackageCommand } from "@/components/package-command";
import { SnowCaps } from "@/components/season/snow-caps";
import { JsonLd } from "@/components/seo/json-ld";
import { SiteFooter } from "@/components/site-footer";
import { Logo, SiteHeader } from "@/components/site-header";
import { FAQ } from "@/lib/faq";
import { GITHUB_URL } from "@/lib/links";
import { faqJsonLd, pageMetadata, siteJsonLd } from "@/lib/seo";
import { components, shaders } from "@/lib/site";

export const metadata: Metadata = pageMetadata("/");

const title = "font-display text-[clamp(2.65rem,5.7vw,5.4rem)] leading-[0.98] font-extrabold tracking-[-0.02em] text-balance";

function Guide({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="focus-ring group inline-flex items-center gap-2 rounded-full bg-on-surface/6 px-5 py-3 text-title-medium transition-colors hover:bg-on-surface/10">
      {children}
      <Icon name="arrow" className="size-5 transition-transform spring-spatial-fast group-hover:translate-x-1" />
    </Link>
  );
}

/** Development is on hold since December 30, 2026. Take this out when work starts again. */
function PauseNotice() {
  const link = "focus-ring rounded-shape-extra-small font-semibold underline decoration-current/40 underline-offset-4 hover:decoration-current";
  return (
    <aside aria-labelledby="pause-title" data-md-skip="" data-pagefind-ignore="all" className={`${frame} pt-2 sm:pt-4`}>
      <div className="flex items-start gap-4 rounded-[1.75rem] bg-secondary-container px-5 py-4 text-on-secondary-container sm:items-center sm:gap-5 sm:px-6">
        <ReactionIcon reaction="sad" className="size-11 shrink-0 sm:size-12" />
        <div className="flex flex-1 flex-col gap-x-8 gap-y-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 id="pause-title" className="font-display text-xl leading-tight font-bold tracking-tight">Expressive is taking a break</h2>
            <p className="mt-1 text-sm leading-snug text-pretty opacity-85 sm:text-base">
              It’s open source and completely free, but keeping this site running isn’t, and I can’t support it if I keep building.
              So development stops for a few days, maybe a few weeks. It makes me sad to write this, but it isn’t goodbye.
            </p>
          </div>
          <p className="flex shrink-0 flex-wrap gap-x-5 gap-y-2 text-sm">
            <MenuLink href="/docs/changelog#a-pause-for-now" className={link}>Read the note</MenuLink>{" "}
            <MenuLink href="/docs/changelog#messenger-team-chat-and-text-marker" className={link}>See the December 29 update</MenuLink>
          </p>
        </div>
      </div>
    </aside>
  );
}

function Hero() {
  return (
    <section
      aria-labelledby="hero-title"
      className="relative isolate flex flex-col items-center overflow-clip px-4 pt-14 pb-32 text-center sm:py-[clamp(4.5rem,6vw,5.5rem)]"
    >
      <HeroCollage />
      <div className="inline-flex items-center rounded-full border border-on-surface/12 bg-surface-container-lowest text-sm font-medium max-sm:text-xs dark:bg-surface-container">
        <a href="#shaders" className="state-layer focus-ring inline-flex items-center gap-2 rounded-full px-3.5 py-2 max-[360px]:px-2.5">
          <Icon name="sparkle" className="size-4 text-primary" />
          <span className="max-sm:capitalize"><span className="max-sm:hidden">Introducing </span>shaders</span>
        </a>
        <span className="h-4 w-px bg-on-surface/15" />
        <Link href="/docs/ai" className="state-layer focus-ring inline-flex items-center gap-2 rounded-full px-3.5 py-2 max-[360px]:px-2.5">
          AI kit <Icon name="arrow" className="size-3.5" />
        </Link>
      </div>
      <h1
        id="hero-title"
        className="mt-10 font-display text-[17.15vw] leading-[0.95] font-extrabold tracking-[-.009em] sm:mt-5 sm:text-[min(11.65vw,10.75rem)]"
      >
        <SnowCaps />
        Expressive
      </h1>
      <p className="mt-5 max-w-[33rem] text-lg leading-snug tracking-[-.015em] text-balance opacity-75 sm:text-xl lg:text-[1.375rem]">
        Material 3 Expressive for React and Tailwind CSS. {components.length} components you can copy, customize, and own.
      </p>
      <div className="mt-8 flex flex-col items-center justify-center gap-3 min-[800px]:flex-row">
        <Button
          size="md" render={<Link href="/docs/installation" />} nativeButton={false} role="link"
          className="group gap-3 bg-(--landing-ink) px-7 text-surface-container-lowest dark:text-surface [&_svg]:size-5"
        >
          Get started
          <Icon name="arrow" className="transition-transform spring-spatial-fast group-hover:translate-x-1" />
        </Button>
        {" "}
        <CommandPill args="init" copy className="h-14 rounded-full bg-on-surface/6 ps-5 pe-4 font-mono text-[13px] max-[800px]:h-12 max-[800px]:text-[11px] max-[370px]:gap-0 max-[370px]:ps-3 max-[370px]:text-[10px]" />
      </div>
    </section>
  );
}

function Sculpture({ name, className }: { name: "rainbow" | "clover" | "speech" | "glint" | "question" | "heart" | "sun" | "spring" | "star" | "bead"; className: string }) {
  const size = name === "bead" ? 180 : 660;
  return (
    <Image
      data-md-skip=""
      alt=""
      src={`/landing/${name}.webp`}
      width={size}
      height={size}
      unoptimized
      draggable={false}
      className={`absolute h-auto select-none motion-safe:transition-transform motion-safe:spring-spatial-slow motion-safe:hover:scale-110 motion-safe:hover:rotate-12 ${className}`}
    />
  );
}

function Studio() {
  return (
    <section aria-labelledby="studio-title" className="mx-auto w-full max-w-6xl">
      <Tabs defaultValue="color">
        <div className="relative mb-9 flex flex-col items-center gap-7 text-center sm:mb-12">
          <Sculpture name="rainbow" className="left-[4%] top-0 w-[17%] max-sm:-top-17 max-sm:max-w-20 sm:-top-5" />
          <Sculpture name="clover" className="right-[5%] top-0 w-[13%] max-sm:-top-17 max-sm:max-w-16" />
          <h2 id="studio-title" className={title}>Make it yours.</h2>
          <TabsList
            variant="morph"
            aria-label="Design tokens"
            className="w-full max-w-96 gap-1 [--ex-color-primary:var(--landing-ink)] [--ex-color-on-primary:var(--ex-color-surface-container-lowest)] [--ex-color-surface-container:color-mix(in_oklab,var(--landing-ink)_6%,transparent)] [--ex-color-on-surface-variant:var(--landing-ink)] sm:[&>button]:text-base"
          >
            <Tab value="color" icon={<Icon name="palette" className="max-[400px]:hidden" />}>Color</Tab>
            <Tab value="shape" icon={<Icon name="sparkle" className="max-[400px]:hidden" />}>Shape</Tab>
            <Tab value="anatomy" icon={<Icon name="settings" className="max-[400px]:hidden" />}>Anatomy</Tab>
          </TabsList>
        </div>
        <TabsPanel value="color">
          <div className="grid items-stretch gap-7 md:grid-cols-[2fr_3fr] lg:gap-14" data-md-skip="">
            <SeedSwitcher />
            <PaletteBand />
          </div>
          <StudioCaption href="/docs/color" link="How color works">
            Change the seed to recolor the site. Pick a tone to copy its hex value.
          </StudioCaption>
        </TabsPanel>
        <TabsPanel value="shape">
          <div data-md-skip=""><ShapeBoard /></div>
          <StudioCaption href="/docs/shape" link="Explore shapes">
            Pick any of the 35 shapes to see how it morphs on a spring.
          </StudioCaption>
        </TabsPanel>
        <TabsPanel value="anatomy">
          <Anatomy />
          <StudioCaption href="/docs/components/button" link="Button docs">
            Select a part of the button to see which token controls it.
          </StudioCaption>
        </TabsPanel>
      </Tabs>
    </section>
  );
}

function StudioCaption({ href, link, children }: { href: string; link: string; children: React.ReactNode }) {
  return (
    <div className="mt-7 flex flex-wrap items-center justify-center gap-x-6 gap-y-4 text-center text-balance">
      <p className="opacity-75">{children}</p>
      <Guide href={href}>{link}</Guide>
    </div>
  );
}

function Assistant() {
  return (
    <section
      aria-labelledby="ai-title"
      className="grid items-center gap-8 rounded-[2.5rem] bg-[#e9e1ff] p-3 pt-7 text-[#271c41] sm:p-8 lg:grid-cols-[2fr_3fr] lg:gap-12 lg:p-12 xl:p-16 dark:bg-[#2c2247] dark:text-[#f3edff]"
    >
      <div className="flex flex-col items-center gap-5 px-3 text-center lg:items-start lg:px-0 lg:text-left">
        <div className="relative aspect-[1.35] w-36 lg:w-52">
          <Sculpture name="speech" className="top-0 left-0 w-3/4" />
          <Sculpture name="glint" className="top-0 right-0 w-1/4" />
          <Sculpture name="glint" className="top-[38%] right-[10%] w-[14%]" />
        </div>
        <h2 className={title} id="ai-title">Meet the AI kit.</h2>
        <p className="max-w-sm text-lg leading-snug text-pretty opacity-80 sm:text-xl">
          Try a simulated chat built with Expressive. Stream a reply, approve a tool call, or preview a component.
        </p>
        <Button
          size="md" render={<Link href="/docs/ai" />} nativeButton={false} role="link"
          className="group mt-2 gap-3 bg-[#271c41] px-7 text-white dark:bg-[#e9e1ff] dark:text-[#271c41] [&_svg]:size-5"
        >
          Explore the AI kit
          <Icon name="arrow" className="transition-transform spring-spatial-fast group-hover:translate-x-1" />
        </Button>
      </div>
      <div className="min-w-0 text-on-surface" data-md-skip="">
        <AiShowcase landing />
      </div>
    </section>
  );
}

const questionColors = [
  "[&>span:last-child]:bg-[#e9e1ff]",
  "[&>span:last-child]:bg-[#ccf5e6]",
  "[&>span:last-child]:bg-[#ffdfeb]",
  "[&>span:last-child]:bg-[#fff0bc]",
];

function Questions() {
  return (
    <section aria-labelledby="faq-title" className="mx-auto grid w-full max-w-6xl items-start gap-8 lg:grid-cols-[2fr_3fr] lg:gap-14">
      <div className="flex items-center justify-center gap-3 lg:flex-col lg:items-start lg:gap-5">
        <h2 className={title} id="faq-title">Questions<span className="sr-only">?</span></h2>
        <div className="relative size-20 lg:w-72 lg:h-64">
          <Sculpture name="question" className="top-0 left-0 w-full lg:left-[10%] lg:w-[82%]" />
          <Sculpture name="bead" className="top-[16%] left-0 hidden w-[15%] lg:block" />
          <Sculpture name="glint" className="right-0 bottom-[10%] hidden w-[24%] lg:block" />
        </div>
      </div>
      <Accordion variant="divided">
        {FAQ.map(({ q, a }, i) => (
          <AccordionItem key={q} className={`border-on-surface/10 first:border-t season-chip-${i % 4}`}>
            <AccordionTrigger
              data-md-question=""
              className={`min-h-20 rounded-xl px-2 [&>span:last-child]:size-10 [&>span:last-child]:text-[#172023] ${questionColors[i % questionColors.length]}`}
            >
              <span className="font-display text-lg font-semibold tracking-tight sm:text-xl">{q}</span>
            </AccordionTrigger>
            <AccordionPanel keepMounted className="text-base leading-relaxed text-on-surface/75 [&>div]:px-2 [&>div]:pb-6">{a}</AccordionPanel>
          </AccordionItem>
        ))}
      </Accordion>
    </section>
  );
}

function Start() {
  return (
    <section aria-labelledby="start-title" className="relative isolate flex flex-col items-center gap-6 overflow-clip pt-24 pb-20 text-center sm:py-16">
      <Sculpture name="sun" className="top-0 left-[3%] w-20 sm:top-[3%] sm:left-[2%] sm:w-[16%]" />
      <Sculpture name="spring" className="bottom-0 left-[7%] w-[20%] max-w-36 -rotate-60 sm:left-[6%] sm:w-[13%] lg:left-[14%]" />
      <Sculpture name="star" className="right-[5%] bottom-0 w-[18%] sm:bottom-[3%] sm:w-[16%]" />
      <Sculpture name="heart" className="top-0 right-[8%] w-14 sm:top-[2%] sm:right-[13%] sm:w-[10%]" />
      <h2 id="start-title" className="font-display text-[clamp(2.6rem,7.8vw,7rem)] leading-none font-extrabold tracking-[-0.025em]">
        Start building.
      </h2>
      <p className="max-w-[min(95%,29rem)] text-lg leading-snug text-balance opacity-75 sm:max-w-[55%] sm:text-xl lg:max-w-[30rem]">
        Run the CLI to add Expressive to your project. The source is yours to change.
      </p>
      <PackageCommand args="init" className="w-full max-w-[29rem] text-left text-on-surface [--ex-color-surface-container:color-mix(in_oklab,var(--landing-ink)_5%,transparent)] [--ex-color-secondary-container:color-mix(in_oklab,var(--landing-ink)_10%,transparent)] sm:w-[56%]" />
      <div className="flex flex-wrap justify-center gap-2">
        <Button size="md" render={<Link href="/docs/installation" />} nativeButton={false} role="link" className="bg-(--landing-ink) text-surface-container-lowest max-sm:px-4">
          Installation guide
        </Button>{" "}
        <Button size="md" variant="standard" render={<a href={GITHUB_URL} />} nativeButton={false} role="link" icon={<Icon name="github" />} className="bg-on-surface/6 text-(color:--landing-ink) max-sm:px-4">
          GitHub
        </Button>
      </div>
    </section>
  );
}

export default function Landing() {
  return (
    <div id="top" className={canvas}>
      <SiteHeader />
      <JsonLd data={[...siteJsonLd(), faqJsonLd(FAQ)]} />
      <main data-pagefind-body="">
        <PauseNotice />
        <Hero />
        <div className={frame}>
          <section aria-label="Interactive components" className="text-center">
            <Samples />
            <div className="mt-7"><Guide href="/docs/components/button">Browse all components</Guide></div>
          </section>
          <div className="grid grid-cols-1 gap-20 pt-32 sm:gap-28 sm:pt-36 lg:gap-36 lg:pt-44">
            <Studio />
            <section id="shaders" aria-labelledby="shaders-title" className="scroll-mt-24 sm:scroll-mt-28">
              <ShaderPoster />
              <StudioCaption href="/shaders" link={`Explore all ${shaders.length} shaders`}>
                Add motion and texture to text, shapes, and backgrounds with pure SVG.
              </StudioCaption>
            </section>
            <Assistant />
            <Questions />
            <Start />
          </div>
        </div>
      </main>
      <div className={frame}>
        <div className="mt-12 flex items-center justify-between border-t border-on-surface/10 pt-8 sm:mt-20">
          <Logo />
          <a href="#top" className="focus-ring inline-flex items-center gap-2 rounded-full px-4 py-3 text-sm font-medium hover:bg-on-surface/6">
            Back to top <Icon name="arrow" className="size-4 -rotate-90" />
          </a>
        </div>
        <SiteFooter className="pt-5 pb-10 text-sm text-on-surface/75" />
      </div>
    </div>
  );
}
