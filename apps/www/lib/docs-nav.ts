import type { MaterialShapeName } from "@/registry/tokens/material-shapes";
import { componentStatuses, type DocStatus, groups, titles } from "@/lib/site";

export interface NavLink {
  title: string;
  href: string;
  statuses?: DocStatus[];
}

export interface NavSection {
  title: string;
  links: NavLink[];
}

export const docsNav: NavSection[] = [
  {
    title: "Getting started",
    links: [
      { title: "Introduction", href: "/docs" },
      { title: "Why Expressive", href: "/docs/why" },
      { title: "Installation", href: "/docs/installation" },
      { title: "CLI", href: "/docs/cli" },
      { title: "Theming", href: "/docs/theming" },
      { title: "Agent skills", href: "/docs/agent-skills" },
      { title: "Changelog", href: "/docs/changelog" },
    ],
  },
  {
    title: "Foundations",
    links: [
      { title: "Color", href: "/docs/color" },
      { title: "Typography", href: "/docs/typography" },
      { title: "Shape", href: "/docs/shape" },
      { title: "Motion", href: "/docs/motion" },
      { title: "Elevation", href: "/docs/elevation" },
      { title: "Interaction", href: "/docs/interaction" },
      { title: "Accessibility", href: "/docs/accessibility" },
    ],
  },
  ...groups.map((group) => ({
    title: group.title,
    links: [
      // The AI group opens with its overview and live showcase.
      ...(group.title === "AI" ? [{ title: "Overview", href: "/docs/ai" }] : []),
      ...group.items.map((name) => ({ title: titles[name] ?? name, href: `/docs/components/${name}`, statuses: componentStatuses(name) })),
    ],
  })),
];

const palette = {
  sun: { color: "text-[#ec9c10]", surface: "bg-[#fff0bc] text-[#422809] dark:bg-[#392a12] dark:text-[#fff0bc]" },
  mint: { color: "text-[#13b68b]", surface: "bg-[#ccf5e6] text-[#004e3c] dark:bg-[#09382e] dark:text-[#ccf5e6]" },
  lilac: { color: "text-[#9970f5]", surface: "bg-[#e9e1ff] text-[#30205c] dark:bg-[#2c2247] dark:text-[#f3edff]" },
  rose: { color: "text-[#eb4f8d]", surface: "bg-[#ffdfeb] text-[#691737] dark:bg-[#411a2b] dark:text-[#ffdfeb]" },
  peach: { color: "text-[#ec7a3c]", surface: "bg-[#ffdfcd] text-[#5a2a12] dark:bg-[#43230f] dark:text-[#ffdfcd]" },
  sky: { color: "text-[#508bea]", surface: "bg-[#dcebff] text-[#133e73] dark:bg-[#182945] dark:text-[#dcebff]" },
};

/** Pair the morphing navigation marks with the landing page's studio renders. */
export const sectionArt: Record<string, {
  rest: MaterialShapeName;
  current: MaterialShapeName;
  color: string;
  sculpture?: string;
  surface: string;
}> = {
  "Getting started": { rest: "arrow", current: "sunny", sculpture: "sun", ...palette.sun },
  Foundations: { rest: "square", current: "cookie-4", sculpture: "clover", ...palette.mint },
  Actions: { rest: "soft-burst", current: "burst", sculpture: "star", ...palette.lilac },
  "Selection & input": { rest: "diamond", current: "puffy-diamond", sculpture: "heart", ...palette.rose },
  Navigation: { rest: "fan", current: "arch", sculpture: "rainbow", ...palette.sky },
  Containment: { rest: "clam-shell", current: "bun", sculpture: "spring", ...palette.mint },
  Communication: { rest: "oval", current: "ghostish", sculpture: "glint", ...palette.sun },
  Paper: { rest: "gem", current: "fan", ...palette.rose },
  ASCII: { rest: "pixel-circle", current: "pixel-triangle", ...palette.sky },
  Scenes: { rest: "triangle", current: "arch", ...palette.lilac },
  Backgrounds: { rest: "fan", current: "flower", ...palette.mint },
  Type: { rest: "slanted", current: "puffy-diamond", ...palette.rose },
  Effects: { rest: "soft-burst", current: "sunny", ...palette.sun },
  Authentication: { rest: "arch", current: "ghostish", ...palette.sky },
  Dashboard: { rest: "square", current: "cookie-4", ...palette.sun },
  Media: { rest: "pill", current: "heart", ...palette.rose },
  Application: { rest: "diamond", current: "gem", ...palette.mint },
  Productivity: { rest: "clam-shell", current: "clover-4", ...palette.peach },
  AI: { rest: "sunny", current: "very-sunny", sculpture: "speech", ...palette.lilac },
};

/** Framework guides belong to Installation in the sidebar and breadcrumb. */
export const navHref = (href: string) => href.startsWith("/docs/installation/") ? "/docs/installation" : href;

export const sectionOf = (href: string) => docsNav.find((section) => section.links.some((link) => link.href === navHref(href)));

const flat = docsNav.flatMap((section) => section.links);

export function neighbours(href: string) {
  const index = flat.findIndex((link) => link.href === href);
  return { prev: index > 0 ? flat[index - 1] : undefined, next: index >= 0 ? flat[index + 1] : undefined };
}
