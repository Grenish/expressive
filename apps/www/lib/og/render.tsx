import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { generateScheme } from "@/registry/tokens/colors";
import { OG_SEEDS, SITE, getPage } from "@/lib/seo";
import { Art, Shape } from "@/lib/og/art";

/*
 * Open Graph cards, 1200×630, rendered at build time with next/og (Satori).
 * Satori supports flexbox only (every multi-child div needs display: flex),
 * inline SVG and static fonts, so everything here is built from those.
 */

export const OG_SIZE = { width: 1200, height: 630 };
export const OG_CONTENT_TYPE = "image/png";

type Fonts = NonNullable<NonNullable<ConstructorParameters<typeof ImageResponse>[1]>["fonts"]>;

const root = process.cwd();
let assets: Promise<{ fonts: Fonts; logo: string }> | undefined;

function loadAssets() {
  assets ??= (async () => {
    const font = (file: string) => readFile(join(root, "lib/og/fonts", file));
    const [b700, b600, r400, mono] = await Promise.all([
      font("bricolage-700.ttf"),
      font("bricolage-600.ttf"),
      font("roboto-flex-400.ttf"),
      font("jetbrains-mono-500.ttf"),
    ]);
    const svg = await readFile(join(root, "public/expressive-logo.svg"), "utf8");
    const logo = svg.match(/\sd="([^"]+)"/)?.[1] ?? "";
    return {
      logo,
      fonts: [
        { name: "Bricolage", data: b700, weight: 700 as const, style: "normal" as const },
        { name: "Bricolage", data: b600, weight: 600 as const, style: "normal" as const },
        { name: "Roboto Flex", data: r400, weight: 400 as const, style: "normal" as const },
        { name: "JetBrains Mono", data: mono, weight: 500 as const, style: "normal" as const },
      ],
    };
  })();
  return assets;
}

/** The first clause of the description, so the card subtitle stays short. */
function subtitle(description: string) {
  const clause = description.split(/[:.]\s/)[0] ?? description;
  if (clause.length >= 30 && clause.length <= 104) return clause;
  if (description.length <= 104) return description;
  return `${description.slice(0, 100).replace(/\s+\S*$/, "")}…`;
}

export function ogAlt(path: string) {
  const page = getPage(path);
  return `${page.og.headline}: ${page.og.eyebrow}. Expressive, Material 3 Expressive for React.`;
}

export async function ogImage(path: string) {
  const page = getPage(path);
  const { fonts, logo } = await loadAssets();
  const seed = OG_SEEDS[page.og.seed];
  const scheme = generateScheme({ seed });
  const c = scheme.light;
  const p = scheme.palettes;
  const headline = page.og.headline;
  const longest = Math.max(...headline.split(" ").map((word) => word.length));
  const headSize = Math.min(headline.length > 22 ? 72 : headline.length > 12 ? 86 : 102, Math.floor(1030 / longest));
  const command = page.og.command;
  const dark = scheme.dark;

  return new ImageResponse(
    (
      <div style={{ display: "flex", width: "100%", height: "100%", backgroundColor: dark.surface, color: dark.onSurface, fontFamily: "Roboto Flex", overflow: "hidden" }}>
        <div style={{ display: "flex", flexDirection: "column", width: 650, padding: "55px 22px 54px 60px", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 15 }}>
            <svg width={60} height={37} viewBox="0 0 760 459">
              <path d={logo} fill={dark.primary} fillRule="evenodd" />
            </svg>
            <span style={{ fontFamily: "Bricolage", fontWeight: 700, fontSize: 36, letterSpacing: "-0.035em" }}>Expressive</span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <div style={{ display: "flex", fontFamily: "JetBrains Mono", fontSize: 21, letterSpacing: "0.045em", textTransform: "uppercase", color: dark.primary }}>{page.og.eyebrow}</div>
            <div style={{ display: "flex", fontFamily: "Bricolage", fontWeight: 700, fontSize: headSize, lineHeight: 1, letterSpacing: "-0.04em" }}>{headline}</div>
            <div style={{ display: "flex", fontSize: 30, lineHeight: 1.25, color: dark.onSurfaceVariant, maxWidth: 540 }}>{page.og.subtitle ?? subtitle(page.description)}</div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 12, fontFamily: "JetBrains Mono", fontSize: command ? Math.min(22, Math.floor(880 / command.length)) : 22, color: dark.primary, whiteSpace: "nowrap" }}>
            {command && <span style={{ color: dark.tertiary }}>$</span>}
            <span>{command ?? new URL(SITE.url).host}</span>
          </div>
        </div>
        <div style={{ display: "flex", position: "relative", width: 550, height: 630, borderRadius: "160px 0 0 160px", overflow: "hidden", backgroundColor: p.primary[90], alignItems: "center", justifyContent: "center" }}>
          <Shape name="clover-4" size={690} color={c.surface} x={-70} y={-30} rotate={-12} />
          <Shape name="soft-burst" size={180} color={p.tertiary[80]} x={402} y={-66} rotate={8} />
          <Shape name="cookie-9" size={185} color={p.secondary[80]} x={-38} y={502} rotate={18} />
          <Art art={page.og.art} c={c} p={p} seed={seed} />
        </div>
      </div>
    ),
    { ...OG_SIZE, fonts },
  );
}
