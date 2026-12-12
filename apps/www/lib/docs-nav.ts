import type { MaterialShapeName } from "@/registry/tokens/material-shapes";
import { componentStatus, type DocStatus, groups, titles } from "@/lib/site";

export interface NavLink {
  title: string;
  href: string;
  status?: DocStatus;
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
      ...group.items.map((name) => ({ title: titles[name] ?? name, href: `/docs/components/${name}`, status: componentStatus(name) })),
    ],
  })),
];

/**
 * Each section's mark: a Material shape at rest, and the one it morphs into
 * while you're inside that section (sidebar heading, page eyebrow).
 */
export const sectionShapes: Record<string, readonly [rest: MaterialShapeName, current: MaterialShapeName]> = {
  "Getting started": ["arrow", "pill"],
  Foundations: ["square", "cookie-4"],
  Actions: ["soft-burst", "burst"],
  "Selection & input": ["diamond", "puffy-diamond"],
  Navigation: ["fan", "arch"],
  Containment: ["clam-shell", "bun"],
  Communication: ["oval", "ghostish"],
  AI: ["sunny", "very-sunny"],
};

export const sectionOf = (href: string) => docsNav.find((section) => section.links.some((link) => link.href === href));

const flat = docsNav.flatMap((section) => section.links);

export function neighbours(href: string) {
  const index = flat.findIndex((link) => link.href === href);
  return { prev: index > 0 ? flat[index - 1] : undefined, next: index >= 0 ? flat[index + 1] : undefined };
}
