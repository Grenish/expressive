import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import jpeg from "jpeg-js";
import { PNG } from "pngjs";
import { describe, expect, it } from "vitest";
import { Contrast, Hct, argbFromHex } from "@material/material-color-utilities";
import { colorRoles } from "@/registry/tokens/colors";
import { readThemeLink, themeLink } from "../../../apps/www/lib/theme-link";
import { type Config, MOTION_SCHEMES, validateTheme } from "../src/utils/config";
import { exportTheme } from "../src/utils/export";
import { presets } from "../src/utils/presets";
import { themeReport } from "../src/utils/report";
import { applyThemeCss, buildThemeCss } from "../src/utils/theme";
import { applyFlags, expandFlags as expand, type ThemeFlags, themeFromLink, type ThemeSources } from "../src/utils/theme-flags";

const expandFlags = (flags: ThemeFlags & ThemeSources, cwd: string) => expand(flags, cwd);
const dir = mkdtempSync(join(tmpdir(), "expressive-theme-"));
const theme: Config["theme"] = { seed: "#6750A4", variant: "expressive", contrast: 0, font: { brand: "Inter", plain: "Inter" }, shape: "expressive" };
const config: Config = {
  registry: "", framework: "next", rsc: true, css: "app/globals.css", motion: "css", theme,
  dirs: { components: "components", lib: "lib", tokens: "lib/tokens", styles: "app" }, aliases: {},
};

describe("flags", () => {
  it("starts from a preset and lets the other flags win", async () => {
    const flags = await expandFlags({ preset: "forest", variant: "neutral" }, dir);
    expect(applyFlags(theme, flags)).toMatchObject({ seed: presets.forest.seed, variant: "neutral", font: theme.font });
    await expect(expandFlags({ preset: "constructor" }, dir)).rejects.toThrow("Unknown preset");
    await expect(expandFlags({ preset: "forest", from: "https://x.dev/?seed=0B57D0" }, dir)).rejects.toThrow("either --preset or --from");
  });

  it("has only valid presets, with readable text", () => {
    for (const [name, preset] of Object.entries(presets)) {
      const next = applyFlags(theme, preset);
      expect(() => validateTheme(next, "motion"), name).not.toThrow();
      expect(themeReport(next).failing, name).toEqual([]);
    }
  });

  it("runs every scheme but fluid and gooey without a motion library", () => {
    for (const scheme of MOTION_SCHEMES) {
      const next = applyFlags(theme, { scheme });
      if (scheme === "fluid" || scheme === "gooey") expect(() => validateTheme(next, "css")).toThrow(`The "${scheme}" motion scheme needs the Motion or GSAP engine`);
      else expect(() => validateTheme(next, "css"), scheme).not.toThrow();
      expect(buildThemeCss(next)).toContain(`--ex-spring-spatial-fast-easing: var(--ex-motion-${scheme}-spatial-fast-easing)`);
    }
  });

  it("reads the links the docs site writes", async () => {
    const site = { seed: "#0b57d0", variant: "vibrant", font: "Roboto Flex", motion: "fluid", engine: "gsap" };
    const link = themeLink(site);
    const flags = await expandFlags({ from: link }, dir);
    expect(flags).toMatchObject({ motion: "gsap" });
    const next = applyFlags(theme, flags);
    expect(next).toMatchObject({ seed: "#0B57D0", variant: "vibrant", font: { brand: "Roboto Flex", plain: "Roboto Flex" }, shape: "expressive", motionScheme: "fluid" });
    expect(() => validateTheme(next, "gsap")).not.toThrow();

    const known = { variant: ["vibrant"], font: ["Roboto Flex"], motion: MOTION_SCHEMES, engine: ["gsap"] };
    expect(readThemeLink(new URL(link).search, known)).toEqual({ theme: { ...site, seed: "#0B57D0" }, search: "" });
    // Unknown values and other parameters.
    expect(readThemeLink("?seed=red&variant=vibrant&font=Comic+Sans&utm=x", known)).toEqual({ theme: { variant: "vibrant" }, search: "?utm=x" });
    expect(readThemeLink("?utm=x", known)).toBeUndefined();
  });

  it("rejects links without a theme, and never takes CSS from one", async () => {
    expect(() => themeFromLink("seed=0B57D0")).toThrow("needs a theme link");
    expect(() => themeFromLink("https://x.dev/?q=1")).toThrow("no theme");
    for (const font of ['a";} body{display:none', "a\\", "a/*", "a\n}", "", "a; b: c"]) {
      const flags = await expandFlags({ from: `https://x.dev/?font=${encodeURIComponent(font)}` }, dir);
      expect(() => validateTheme(applyFlags(theme, flags), "css"), font).toThrow("theme.font.brand must be a font family");
    }
  });

  it("merges fluid overrides and checks their range", () => {
    const fluid = applyFlags(theme, { scheme: "fluid", fluid: "wobble=0.2, max-stretch=0.1" });
    expect(fluid.fluid).toEqual({ wobble: 0.2, maxStretch: 0.1 });
    expect(() => validateTheme(fluid, "motion")).not.toThrow();
    expect(applyFlags(fluid, { fluid: "squash=0.1" }).fluid).toEqual({ wobble: 0.2, maxStretch: 0.1, squash: 0.1 });
    expect(applyFlags(fluid, { fluid: "default" }).fluid).toBeUndefined();
    expect(() => applyFlags(theme, { fluid: "bounce=1" })).toThrow('Unknown fluid setting "bounce"');
    for (const value of ["wobble=0", "wobble=2", "wobble=", "wobble=x"]) {
      expect(() => validateTheme(applyFlags(theme, { fluid: value }), "motion"), value).toThrow("theme.fluid.wobble must be between");
    }
  });
});

describe("--from-image", () => {
  const size = 96;
  /** A colored square in the middle of a background: a typical logo. */
  function picture(logo: [number, number, number], background = [255, 255, 255, 255]) {
    const data = Buffer.alloc(size * size * 4);
    for (let i = 0; i < size * size; i++) {
      const [x, y] = [i % size, Math.floor(i / size)];
      const inside = x > 32 && x < 64 && y > 32 && y < 64;
      data.set(inside ? [...logo, 255] : background, i * 4);
    }
    return { data, width: size, height: size };
  }
  const png = (image: ReturnType<typeof picture>) => PNG.sync.write(Object.assign(new PNG({ width: size, height: size }), { data: image.data }));
  async function seed(name: string, content: string | Buffer) {
    writeFileSync(join(dir, name), content);
    return (await expandFlags({ fromImage: name }, dir)).seed!;
  }
  const hue = (hex: string) => Hct.fromInt(argbFromHex(hex)).hue;

  it("finds a logo's color in PNG, JPEG and SVG files", async () => {
    const pink = picture([216, 27, 96]);
    expect(await seed("logo.png", png(pink))).toBe("#D81B60");
    expect(await seed("clear.png", png(picture([216, 27, 96], [0, 200, 0, 0])))).toBe("#D81B60");
    // JPEG tints the pixels around an edge, some of them nearly white.
    for (const quality of [40, 75, 95]) {
      expect(Math.abs(hue(await seed("logo.jpg", jpeg.encode(pink, quality).data)) - hue("#D81B60")), String(quality)).toBeLessThan(6);
    }
    expect(await seed("logo.svg", '<svg><path fill="#fff"/><path fill="#1DB954"/><path style="fill:rgb(29, 185, 84)"/></svg>')).toBe("#1DB954");
  });

  it("explains what's wrong with an image it can't use", async () => {
    await expect(seed("gray.png", png(picture([90, 90, 90])))).rejects.toThrow("has no strong color");
    await expect(seed("broken.png", png(picture([216, 27, 96])).subarray(0, 60))).rejects.toThrow("Can't read broken.png. The file looks damaged.");
    await expect(seed("logo.webp", "RIFF....WEBP")).rejects.toThrow("isn't a PNG, JPEG or SVG");
    await expect(expandFlags({ fromImage: "missing.png" }, dir)).rejects.toThrow("Can't read the image");
    await expect(expandFlags({ fromImage: "logo.png", seed: "#000000" }, dir)).rejects.toThrow("either --seed or --from-image");
  });
});

describe("theme CSS", () => {
  it("applies the dark theme and Tailwind's dark: variant to a custom selector", () => {
    const css = buildThemeCss({ ...theme, darkSelector: '[data-theme="dark"]' });
    expect(css).toContain('[data-theme="dark"] {\n  color-scheme: dark;');
    expect(css).toContain('@custom-variant dark (&:where([data-theme="dark"], :is([data-theme="dark"]) *));');
    expect(css).not.toContain(".dark");
    expect(buildThemeCss(theme)).not.toContain("@custom-variant");
    for (const darkSelector of ["", ".a{}", ".a;", "@media x", ".a /* b */"]) {
      expect(() => validateTheme({ ...theme, darkSelector }, "css"), darkSelector).toThrow("theme.darkSelector");
    }
  });

  it("keeps expressive.css after Tailwind, with its suffix", () => {
    const css = applyThemeCss('@import "./expressive.css" layer(base);\n@import "tailwindcss";\n', dir, config);
    expect(css.startsWith('@import "tailwindcss";\n@import "./expressive.css" layer(base);\n')).toBe(true);
    expect(css.match(/expressive\.css/g)).toHaveLength(1);
    expect(applyThemeCss(css, dir, config)).toBe(css);
  });

  it("never replaces CSS outside the block when a marker is left over", () => {
    const start = "/* expressive:theme:start */";
    const css = applyThemeCss(`@import "tailwindcss";\n${start}\n.mine { color: red }\n${start}\nold\n/* expressive:theme:end */\n.after {}\n`, dir, config);
    expect(css).toContain(".mine { color: red }");
    expect(css).toContain(".after {}");
    expect(css).not.toContain("\nold\n");
  });
});

it("reports text that is hard to read", () => {
  const ok = themeReport(theme);
  expect(ok.failing).toEqual([]);
  expect(ok.rows).toHaveLength(5);
  const low = themeReport({ ...theme, variant: "content", contrast: -1 });
  for (const line of low.failing) expect(line).toMatch(/^on-[a-z-]+ on [a-z-]+ is \d\.\d:1 in (light|dark)$/);
  const { light } = JSON.parse(exportTheme(theme, "json")).colors;
  const tones = [light.primary, light.onPrimary].map((hex: string) => Hct.fromInt(argbFromHex(hex)).tone) as [number, number];
  expect(ok.rows[0]).toContain(Contrast.ratioOfTones(...tones).toFixed(1));
});

describe("theme export", () => {
  type Token = { $value: unknown };
  /** Paths of all tokens in a DTCG file. */
  const names = (group: object, path = ""): string[] =>
    Object.entries(group).flatMap(([name, value]) =>
      value && typeof value === "object" ? ("$value" in value ? [path + name] : names(value, `${path}${name}.`)) : []);

  it("writes design tokens with a type and a value for everything", () => {
    const tokens = JSON.parse(exportTheme(theme, "dtcg"));
    expect(names(tokens.color)).toHaveLength(colorRoles.length * 2);
    for (const [name, group] of Object.entries(tokens)) if (!name.startsWith("$")) expect(group, name).toHaveProperty("$type");
    expect(tokens.color.light.primary.$value).toMatchObject({ colorSpace: "srgb", hex: expect.stringMatching(/^#[0-9a-f]{6}$/) });
    expect(tokens.type["body-large"].$value).toMatchObject({ fontFamily: "{font.plain}", fontSize: { value: 16, unit: "px" }, lineHeight: 1.5 });
    expect((tokens.elevation["1"] as Token).$value).toHaveLength(2);
    for (const [name, { $value }] of Object.entries<Token>(tokens.easing).filter(([name]) => name !== "$type")) {
      expect($value, name).toEqual(name === "emphasized" ? "{easing.standard}" : [expect.any(Number), expect.any(Number), expect.any(Number), expect.any(Number)]);
    }
    expect(JSON.stringify(tokens)).not.toMatch(/NaN|null|var\(/);
  });

  it("gives both modes the same names, for tools that import one file per mode", () => {
    const [light, dark] = (["light", "dark"] as const).map((mode) => JSON.parse(exportTheme(theme, "dtcg", mode)));
    expect(names(light)).toEqual(names(dark));
    expect(names(light)).toContain("color.on-primary-container");
    expect(light.color.primary).not.toEqual(dark.color.primary);
  });

  it("writes the same CSS as the project gets", () => {
    expect(applyThemeCss("", dir, config)).toContain(exportTheme(theme, "css").trim());
  });
});
