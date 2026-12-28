import type { BundledLanguage } from "shiki";

export type FrameworkSlug =
  | "next"
  | "vite"
  | "tanstack-start"
  | "laravel"
  | "react-router"
  | "astro"
  | "manual";

export interface FrameworkCodeBlock {
  title?: string;
  lang?: BundledLanguage;
  code: string;
}

export interface FrameworkStep {
  title: string;
  description?: string;
  callout?: { title: string; body: string; tone?: "info" | "warning" };
  packageCommand?: { tool?: "expressive" | "shadcn"; args: string | string[] };
  installMethods?: {
    expressiveArgs: string | string[];
    expressiveNote?: string;
    shadcnArgs: string | string[];
    shadcnNote?: string;
  };
  codes?: FrameworkCodeBlock[];
  bullets?: string[];
}

export interface FrameworkGuide {
  slug: FrameworkSlug;
  name: string;
  tagline: string;
  lead: string;
  description: string;
  cssEntry: string;
  componentsDir: string;
  rsc: string;
  callout?: { title: string; body: string };
  steps: FrameworkStep[];
}

export const FRAMEWORK_GUIDES: FrameworkGuide[] = [
  {
    slug: "next",
    name: "Next.js",
    tagline: "App Router & Pages Router",
    lead: "Install and configure Expressive in a Next.js App Router or Pages Router project with Tailwind CSS v4.",
    description:
      "Add Material 3 Expressive to Next.js with Tailwind CSS v4. Configure next/font, global styles and React Server Components in the App Router.",
    cssEntry: "app/globals.css",
    componentsDir: "components/expressive",
    rsc: "Auto (App Router)",
    steps: [
      {
        title: "Create a Next.js project",
        description:
          "Start a new Next.js project with TypeScript and Tailwind CSS v4 enabled (skip this step if you already have one).",
        codes: [
          {
            lang: "bash",
            code: "npx create-next-app@latest my-app --ts --tailwind --eslint --app",
          },
        ],
      },
      {
        title: "Initialize Expressive",
        description:
          "Run `init` from your project root. The CLI detects Next.js, keeps `\"use client\"` directives for App Router components, finds `app/globals.css`, and writes your tokens and theme variables.",
        installMethods: {
          expressiveArgs: "init",
          expressiveNote:
            "Writes `expressive.json`, copies tokens and helpers into `lib/expressive/`, adds `expressive.css`, and appends your seed theme to `app/globals.css`.",
          shadcnArgs: "add @expressive/button",
          shadcnNote:
            "Already using shadcn/ui? Skip `init` and add any component or block by name. The shadcn CLI knows `@expressive`, so there is nothing to configure.",
        },
      },
      {
        title: "Load a variable font",
        description:
          "Expressive reads your chosen font from `--ex-font-brand` and `--ex-font-plain`. Load any variable font with `next/font/google`, attach its CSS variable to `<html>`, and point your theme at it.",
        codes: [
          {
            title: "app/layout.tsx",
            lang: "tsx",
            code: `import { Roboto_Flex } from "next/font/google";
import "./globals.css";

const robotoFlex = Roboto_Flex({
  subsets: ["latin"],
  variable: "--font-roboto-flex",
});

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={robotoFlex.variable}>
      <body className="bg-surface text-on-surface antialiased">{children}</body>
    </html>
  );
}`,
          },
        ],
        packageCommand: {
          args: 'theme --font "var(--font-roboto-flex)"',
        },
      },
      {
        title: "Add components",
        description: "Copy components into `components/expressive/` and import them straight into your pages.",
        packageCommand: {
          args: "add button dialog switch",
        },
        codes: [
          {
            title: "app/page.tsx",
            lang: "tsx",
            code: `import { Button } from "@/components/expressive/button";

export default function Page() {
  return (
    <main className="flex min-h-dvh items-center justify-center p-8">
      <Button>Get started</Button>
    </main>
  );
}`,
          },
        ],
      },
      {
        title: "Dark mode",
        description:
          "Expressive's dark color roles activate under a `.dark` class on `<html>`. With [next-themes](https://github.com/pacocoursey/next-themes), pass `attribute=\"class\"` and `suppressHydrationWarning` on `<html>`.",
      },
    ],
  },
  {
    slug: "vite",
    name: "Vite",
    tagline: "React 19 + @tailwindcss/vite",
    lead: "Install and configure Expressive in a Vite + React 19 TypeScript app with Tailwind CSS v4.",
    description:
      "Set up Material 3 Expressive in a Vite React project. Configure Tailwind CSS v4, TypeScript path aliases and variable fonts, then add a component.",
    cssEntry: "src/index.css",
    componentsDir: "src/components/expressive",
    rsc: "Off (strips use client)",
    steps: [
      {
        title: "Create a Vite project",
        description: "Scaffold a React + TypeScript project with Vite.",
        codes: [
          {
            lang: "bash",
            code: "npm create vite@latest my-app -- --template react-ts\ncd my-app",
          },
        ],
      },
      {
        title: "Add Tailwind CSS v4 and path aliases",
        description:
          "Install Tailwind CSS v4 and the Vite plugin, configure the `@/` alias in `vite.config.ts` and `tsconfig.json`, and add `@import \"tailwindcss\";` to `src/index.css`.",
        codes: [
          {
            lang: "bash",
            code: "npm install tailwindcss @tailwindcss/vite\nnpm install -D @types/node",
          },
          {
            title: "vite.config.ts",
            lang: "ts",
            code: `import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});`,
          },
          {
            title: "tsconfig.json",
            lang: "json",
            code: `{
  "compilerOptions": {
    "baseUrl": ".",
    "paths": {
      "@/*": ["./src/*"]
    }
  }
}`,
          },
          {
            title: "src/index.css",
            lang: "css",
            code: '@import "tailwindcss";',
          },
        ],
        callout: {
          title: "Using Vite's split tsconfig files?",
          body: "Add the same `paths` entry to `tsconfig.app.json` as well. The Expressive CLI checks `tsconfig.json`, `tsconfig.app.json`, and `jsconfig.json` automatically.",
        },
      },
      {
        title: "Initialize Expressive",
        description:
          "Run `init`. The CLI detects Vite, sets `rsc: false` so `\"use client\"` directives are stripped cleanly, and injects your theme into `src/index.css`.",
        installMethods: {
          expressiveArgs: "init",
          shadcnArgs: "add @expressive/button",
          shadcnNote:
            "Using shadcn/ui in Vite? Skip `init` and add any component or block by name. The shadcn CLI knows `@expressive`, so there is nothing to configure.",
        },
      },
      {
        title: "Load a variable font",
        description:
          "Install a variable font package like `@fontsource-variable/roboto-flex` and import it in `src/main.tsx`, or add a Google Fonts `<link>` in `index.html`.",
        codes: [
          {
            lang: "bash",
            code: "npm install @fontsource-variable/roboto-flex",
          },
          {
            title: "src/main.tsx",
            lang: "tsx",
            code: `import "@fontsource-variable/roboto-flex";
import "./index.css";`,
          },
        ],
      },
      {
        title: "Add components",
        description: "Install components and render them in `src/App.tsx`.",
        packageCommand: {
          args: "add button card switch",
        },
        codes: [
          {
            title: "src/App.tsx",
            lang: "tsx",
            code: `import { Button } from "@/components/expressive/button";

export default function App() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-surface p-8 text-on-surface">
      <Button>Hello Expressive</Button>
    </main>
  );
}`,
          },
        ],
      },
    ],
  },
  {
    slug: "tanstack-start",
    name: "TanStack Start",
    tagline: "Full-stack React + TanStack Router",
    lead: "Install and configure Expressive in a TanStack Start project with Tailwind CSS v4 and Vite.",
    description:
      "Connect Material 3 Expressive to TanStack Start. Register the theme stylesheet in the root route and configure Tailwind CSS v4 and TypeScript aliases.",
    cssEntry: "src/styles/app.css",
    componentsDir: "src/components/expressive",
    rsc: "Off (strips use client)",
    steps: [
      {
        title: "Create a TanStack Start project",
        description: "Scaffold a new TanStack Start app with Tailwind CSS v4.",
        codes: [
          {
            lang: "bash",
            code: "npm create @tanstack/start@latest my-app\ncd my-app",
          },
        ],
      },
      {
        title: "Verify Tailwind CSS v4 and path alias",
        description:
          "Confirm `@tailwindcss/vite` is enabled in `vite.config.ts`, your stylesheet imports Tailwind v4, and `tsconfig.json` maps `@/*` to `./src/*`.",
        codes: [
          {
            title: "src/styles/app.css",
            lang: "css",
            code: '@import "tailwindcss";',
          },
          {
            title: "tsconfig.json",
            lang: "json",
            code: `{
  "compilerOptions": {
    "paths": {
      "@/*": ["./src/*"]
    }
  }
}`,
          },
        ],
      },
      {
        title: "Initialize Expressive",
        description:
          "Run `init`. The CLI detects `@tanstack/react-start`, finds `src/styles/app.css`, and places components under `src/components/expressive/`.",
        installMethods: {
          expressiveArgs: "init",
          shadcnArgs: "add @expressive/button",
          shadcnNote:
            "Already ran `shadcn init` on TanStack Start? Add any component or block by name. The shadcn CLI knows `@expressive`, so there is nothing to configure.",
        },
      },
      {
        title: "Link your stylesheet and font in __root.tsx",
        description:
          "Load your stylesheet (which now imports `expressive.css` and your Material 3 theme) and variable font in `src/routes/__root.tsx`.",
        codes: [
          {
            title: "src/routes/__root.tsx",
            lang: "tsx",
            code: `import { HeadContent, Outlet, Scripts, createRootRoute } from "@tanstack/react-router";
import appCss from "@/styles/app.css?url";

export const Route = createRootRoute({
  head: () => ({
    links: [
      { rel: "stylesheet", href: appCss },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Roboto+Flex:opsz,wght@8..144,100..1000&display=swap",
      },
    ],
  }),
  component: RootDocument,
});

function RootDocument() {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body className="bg-surface text-on-surface antialiased">
        <Outlet />
        <Scripts />
      </body>
    </html>
  );
}`,
          },
        ],
      },
      {
        title: "Add components",
        description: "Add any Expressive component or block and render it in a route.",
        packageCommand: {
          args: "add button tabs dialog",
        },
        codes: [
          {
            title: "src/routes/index.tsx",
            lang: "tsx",
            code: `import { createFileRoute } from "@tanstack/react-router";
import { Button } from "@/components/expressive/button";

export const Route = createFileRoute("/")({
  component: () => (
    <main className="flex min-h-dvh items-center justify-center p-8">
      <Button>Open studio</Button>
    </main>
  ),
});`,
          },
        ],
      },
    ],
  },
  {
    slug: "laravel",
    name: "Laravel",
    tagline: "React starter kit · Inertia + Vite",
    lead: "Install and configure Expressive in a Laravel project using the React + Inertia starter kit with Vite and Tailwind CSS v4.",
    description:
      "Add Material 3 components to the Laravel React starter kit. Configure Inertia, Vite and Tailwind CSS v4 and render your first Expressive button.",
    cssEntry: "resources/css/app.css",
    componentsDir: "resources/js/components/expressive",
    rsc: "Off (strips use client)",
    callout: {
      title: "Start with laravel new",
      body: "Create your project with Laravel's React starter kit (`laravel new my-app --react`) before running Expressive or shadcn. It ships React 19, Inertia, Vite, Tailwind CSS v4 (`resources/css/app.css`), and `@/*` mapped to `./resources/js/*` out of the box.",
    },
    steps: [
      {
        title: "Create a Laravel React project",
        description: "Use the Laravel installer with the React starter kit.",
        codes: [
          {
            lang: "bash",
            code: "laravel new my-app --react\ncd my-app",
          },
        ],
      },
      {
        title: "Initialize Expressive",
        description:
          "Run `init` from the Laravel project root. The CLI detects `laravel-vite-plugin`, skips PHP `vendor/` and `storage/` directories, finds `resources/css/app.css`, and writes components into `resources/js/components/expressive/`.",
        installMethods: {
          expressiveArgs: "init",
          expressiveNote:
            "Your starter kit's `tsconfig.json` already defines `\"@/*\": [\"./resources/js/*\"]`, so Expressive rewrites all imports to `@/components/expressive` and `@/lib/expressive`.",
          shadcnArgs: "add @expressive/button",
          shadcnNote:
            "Laravel's React starter kit comes set up for shadcn/ui, and the shadcn CLI knows `@expressive`, so this works right after `laravel new`.",
        },
      },
      {
        title: "Load a variable font",
        description:
          "Load your font in `resources/views/app.blade.php` (or import `@fontsource-variable/roboto-flex` in `resources/js/app.tsx`) so your theme's typography matches.",
        codes: [
          {
            title: "resources/views/app.blade.php",
            lang: "html",
            code: `<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link
  href="https://fonts.googleapis.com/css2?family=Roboto+Flex:opsz,wght@8..144,100..1000&display=swap"
  rel="stylesheet"
/>`,
          },
        ],
      },
      {
        title: "Add components to Inertia pages",
        description: "Add Expressive components and render them directly in your React Inertia views.",
        packageCommand: {
          args: "add button text-field dialog",
        },
        codes: [
          {
            title: "resources/js/pages/welcome.tsx",
            lang: "tsx",
            code: `import { Head } from "@inertiajs/react";
import { Button } from "@/components/expressive/button";

export default function Welcome() {
  return (
    <>
      <Head title="Welcome" />
      <main className="flex min-h-dvh items-center justify-center bg-surface p-8 text-on-surface">
        <Button>Continue to dashboard</Button>
      </main>
    </>
  );
}`,
          },
        ],
      },
    ],
  },
  {
    slug: "react-router",
    name: "React Router",
    tagline: "React Router v7 / Remix",
    lead: "Install and configure Expressive in a React Router v7 (or Remix) app with Vite and Tailwind CSS v4.",
    description:
      "Install Material 3 Expressive in React Router v7. Set up Tailwind CSS v4 with Vite, configure path aliases and load fonts from the root route.",
    cssEntry: "app/app.css",
    componentsDir: "app/components/expressive",
    rsc: "Off (strips use client)",
    steps: [
      {
        title: "Create a React Router project",
        description:
          "The official React Router v7 template ships React 19, Vite, TypeScript, and Tailwind CSS v4 (`app/app.css`) pre-configured.",
        codes: [
          {
            lang: "bash",
            code: "npx create-react-router@latest my-app\ncd my-app",
          },
        ],
      },
      {
        title: "Check your path alias",
        description:
          "React Router templates map `~/*` to `./app/*` in `tsconfig.json`. Expressive automatically detects whichever wildcard alias you configure (`~/` or `@/`), or uses relative imports if none is set.",
        codes: [
          {
            title: "tsconfig.json",
            lang: "json",
            code: `{
  "compilerOptions": {
    "paths": {
      "~/*": ["./app/*"]
    }
  }
}`,
          },
        ],
      },
      {
        title: "Initialize Expressive",
        description:
          "Run `init`. The CLI detects `@react-router/dev`, locates `app/app.css`, writes `app/expressive.css`, and places components in `app/components/expressive/`.",
        installMethods: {
          expressiveArgs: "init",
          shadcnArgs: "add @expressive/button",
          shadcnNote:
            "Using shadcn/ui with React Router? Skip `init` and add any component or block by name. The shadcn CLI knows `@expressive`, so there is nothing to configure.",
        },
      },
      {
        title: "Load a variable font in root.tsx",
        description: "Add your variable font stylesheet to the `links` export in `app/root.tsx`.",
        codes: [
          {
            title: "app/root.tsx",
            lang: "tsx",
            code: `import type { Route } from "./+types/root";
import "./app.css";

export const links: Route.LinksFunction = () => [
  { rel: "preconnect", href: "https://fonts.googleapis.com" },
  { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
  {
    rel: "stylesheet",
    href: "https://fonts.googleapis.com/css2?family=Roboto+Flex:opsz,wght@8..144,100..1000&display=swap",
  },
];`,
          },
        ],
      },
      {
        title: "Add components",
        description: "Install components and render them in your routes.",
        packageCommand: {
          args: "add button navigation-rail card",
        },
        codes: [
          {
            title: "app/routes/home.tsx",
            lang: "tsx",
            code: `import { Button } from "~/components/expressive/button";

export default function Home() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-surface p-8 text-on-surface">
      <Button>Get started</Button>
    </main>
  );
}`,
          },
        ],
      },
    ],
  },
  {
    slug: "astro",
    name: "Astro",
    tagline: "React 19 islands + Tailwind v4",
    lead: "Install and configure Expressive in an Astro site using React 19 islands and Tailwind CSS v4.",
    description:
      "Use Material 3 Expressive in Astro with React islands. Set up the Tailwind CSS v4 Vite plugin and choose a client directive for interactive components.",
    cssEntry: "src/styles/global.css",
    componentsDir: "src/components/expressive",
    rsc: "Off (strips use client)",
    callout: {
      title: "Interactive components run inside React islands",
      body: "Static markup renders at build time, while stateful Expressive components (dialogs, menus, tabs, sliders, ripples) need a `client:load` or `client:visible` directive in `.astro` files — or compose several Expressive components together inside a single `.tsx` island.",
    },
    steps: [
      {
        title: "Create an Astro project with React and Tailwind v4",
        description: "Scaffold Astro, add the React integration, and enable Tailwind CSS v4 via `@tailwindcss/vite`.",
        codes: [
          {
            lang: "bash",
            code: "npm create astro@latest my-app\ncd my-app\nnpx astro add react\nnpm install tailwindcss @tailwindcss/vite",
          },
          {
            title: "astro.config.mjs",
            lang: "js",
            code: `import react from "@astrojs/react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "astro/config";

export default defineConfig({
  integrations: [react()],
  vite: {
    plugins: [tailwindcss()],
  },
});`,
          },
          {
            title: "src/styles/global.css",
            lang: "css",
            code: '@import "tailwindcss";',
          },
        ],
      },
      {
        title: "Configure path aliases",
        description: "Add `@/*` to `tsconfig.json` so component imports stay short and consistent.",
        codes: [
          {
            title: "tsconfig.json",
            lang: "json",
            code: `{
  "extends": "astro/tsconfigs/strict",
  "compilerOptions": {
    "baseUrl": ".",
    "paths": {
      "@/*": ["./src/*"]
    }
  }
}`,
          },
        ],
      },
      {
        title: "Initialize Expressive",
        description:
          "Run `init`. The CLI detects Astro, locates `src/styles/global.css`, strips `\"use client\"`, and writes tokens and components into `src/`.",
        installMethods: {
          expressiveArgs: "init",
          shadcnArgs: "add @expressive/button",
          shadcnNote:
            "Using shadcn/ui in Astro? Skip `init` and add any component or block by name. The shadcn CLI knows `@expressive`, so there is nothing to configure.",
        },
      },
      {
        title: "Add components and hydrate an island",
        description:
          "Import `src/styles/global.css` in your layout or page, and hydrate interactive Expressive components with `client:load`.",
        packageCommand: {
          args: "add button dialog",
        },
        codes: [
          {
            title: "src/pages/index.astro",
            lang: "astro",
            code: `---
import "../styles/global.css";
import { Button } from "@/components/expressive/button";
---

<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width" />
    <link
      href="https://fonts.googleapis.com/css2?family=Roboto+Flex:opsz,wght@8..144,100..1000&display=swap"
      rel="stylesheet"
    />
    <title>Expressive + Astro</title>
  </head>
  <body class="min-h-dvh bg-surface p-8 text-on-surface antialiased">
    <Button client:load>Explore components</Button>
  </body>
</html>`,
          },
        ],
      },
    ],
  },
  {
    slug: "manual",
    name: "Manual",
    tagline: "Zero CLI · copy source directly",
    lead: "Add Expressive to any React 19 + Tailwind CSS v4 project manually without running the CLI.",
    description:
      "Set up Material 3 Expressive without the CLI. Install dependencies, copy tokens and components and import the theme CSS in a React 19 project.",
    cssEntry: "Any Tailwind v4 CSS",
    componentsDir: "components/expressive",
    rsc: "Keep or strip per app",
    steps: [
      {
        title: "Install core dependencies",
        description:
          "Expressive primitives build on Base UI, class-variance-authority, clsx, and tailwind-merge. Add `@material/material-color-utilities` if you generate themes at runtime, and `motion` or `gsap` only if you want the Fluid motion scheme.",
        codes: [
          {
            lang: "bash",
            code: "npm install @base-ui/react class-variance-authority clsx tailwind-merge @material/material-color-utilities",
          },
        ],
        bullets: [
          "Optional for the `motion` engine / `fluid` and `gooey` schemes: `npm install motion`",
          "Optional for the `gsap` engine / `fluid` and `gooey` schemes: `npm install gsap`",
          "Optional for `Calendar` and `DatePicker` only: `npm install react-day-picker`",
        ],
      },
      {
        title: "Configure path aliases",
        description:
          "Component source listings in the docs import from `@/components/expressive/*` and `@/lib/expressive/*`. Configure `@/*` in `tsconfig.json` (or rewrite those imports to relative paths).",
        codes: [
          {
            title: "tsconfig.json",
            lang: "json",
            code: `{
  "compilerOptions": {
    "baseUrl": ".",
    "paths": {
      "@/*": ["./src/*"]
    }
  }
}`,
          },
        ],
      },
      {
        title: "Add the utility helper and foundation files",
        description:
          "Create `src/lib/expressive/utils.ts` for class merging, then grab the compiled foundation JSON bundles (`utils`, `motion`, `tokens`, `styles`) directly from the public registry or copy them from the docs.",
        codes: [
          {
            title: "src/lib/expressive/utils.ts",
            lang: "ts",
            code: `import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}`,
          },
          {
            title: "Public registry endpoints",
            lang: "bash",
            code: `# Inspect or download any foundation item as JSON:
curl -s https://expressive.grenishrai.pro/r/styles.json
curl -s https://expressive.grenishrai.pro/r/tokens.json
curl -s https://expressive.grenishrai.pro/r/motion.json`,
          },
        ],
      },
      {
        title: "Import expressive.css and generate your theme",
        description:
          "Place `expressive.css` next to your Tailwind CSS v4 entry file and import it immediately after `@import \"tailwindcss\";`. Either paste the CSS variables from `themeToCss(createTheme({ seed: \"#6750A4\" }))`, or wrap your app in `<ThemeProvider>` for runtime theming.",
        codes: [
          {
            title: "src/index.css",
            lang: "css",
            code: `@import "tailwindcss";
@import "./expressive.css";`,
          },
          {
            title: "Runtime theme option (optional)",
            lang: "tsx",
            code: `import { ThemeProvider } from "@/components/expressive/theme-provider";
import { createTheme } from "@/lib/expressive/tokens/theme";

const theme = createTheme({
  seed: "#6750A4",
  variant: "expressive",
});

export function Providers({ children }: { children: React.ReactNode }) {
  return <ThemeProvider theme={theme}>{children}</ThemeProvider>;
}`,
          },
        ],
      },
      {
        title: "Copy any component or block",
        description:
          "Open any component under [Components](/docs/components/button) or any screen under [Blocks](/blocks), open its **Source / Code** view, and paste it into `src/components/expressive/`. Every page lists its Expressive and npm dependencies right above the code.",
        callout: {
          title: "Not using React Server Components?",
          body: "Remove the leading `\"use client\";` line from copied files if your bundler warns about it (Vite, Astro, Laravel, React Router, and TanStack Start don't need it).",
        },
      },
    ],
  },
];

export function getFrameworkGuide(slug: string): FrameworkGuide | undefined {
  return FRAMEWORK_GUIDES.find((guide) => guide.slug === slug);
}
