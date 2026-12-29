import "server-only";
import { type BundledLanguage, type Highlighter, type ShikiTransformer, createHighlighter } from "shiki";

let highlighter: Promise<Highlighter> | undefined;

/*
 * Shiki writes a light and a dark color on every token, and a page carries its
 * code twice: in the HTML and in the data React hydrates from. So the colors
 * our code uses are classes, `.shiki .k1` and up in globals.css, in this order.
 * Any other style stays on its token.
 */
const palette = ["#D73A49 #F97583", "#005CC5 #79B8FF", "#6F42C1 #B392F0", "#032F62 #9ECBFF", "#E36209 #FFAB70", "#6A737D #6A737D", "#22863A #85E89D"];
/** Plain text. The listing itself has this color, so these tokens need no element. */
const plain = "#24292E #E1E4E8";

const shorten: ShikiTransformer = {
  pre(pre) {
    // Inline, because the CSS build rewrites light-dark() so that it no longer follows an inline color-scheme.
    if (!String(pre.properties.style).includes("light-dark(")) return;
    pre.properties.style += palette.map((pair, i) => `;--k${i + 1}:light-dark(${pair.replace(" ", ",")})`).join("");
  },
  line(line) {
    line.children = line.children.flatMap((token) => {
      if (token.type !== "element") return token;
      const style = String(token.properties.style);
      if (style.includes("font-")) return token;
      // Light, then dark. With `light-dark()` Shiki names both a second time.
      const colors = style.match(/#\w+/g)?.slice(0, 2).join(" ").toUpperCase() ?? "";
      if (colors === plain) return token.children;
      const index = palette.indexOf(colors);
      if (index >= 0) token.properties = { class: `k${index + 1}` };
      return token;
    });
  },
};

/** Build-time syntax highlighting with light + dark themes (no client JS). */
export async function highlight(code: string, lang: BundledLanguage = "tsx", defaultColor: "light" | "light-dark()" = "light") {
  highlighter ??= createHighlighter({
    themes: ["github-light", "github-dark"],
    langs: ["tsx", "ts", "js", "bash", "css", "json", "html", "astro"],
  });
  return (await highlighter).codeToHtml(code.trimEnd(), {
    lang,
    themes: { light: "github-light", dark: "github-dark" },
    defaultColor,
    mergeSameStyleTokens: true,
    transformers: [shorten],
  });
}
