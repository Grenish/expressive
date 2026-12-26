/*
 * A picture of an element the way it looks right now, for effects that turn part
 * of the page into something else. modern-screenshot copies the element with its
 * styles and images into an SVG and lets the browser draw that. It is only loaded
 * once a picture is taken.
 */

/** Font files as data URLs, by address. A page needs the same few over and over. */
const files = new Map<string, Promise<string>>();

function read(address: string): Promise<string> {
  let file = files.get(address);
  if (!file) {
    file = fetch(address, { cache: "force-cache" })
      .then((response) => (response.ok ? response.blob() : Promise.reject(new Error(address))))
      .then((blob) => new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(blob);
      }));
    file.catch(() => files.delete(address));
    files.set(address, file);
  }
  return file;
}

/** Whether a `unicode-range` such as `U+0-FF, U+131, U+4??` has any of these characters. */
function covers(range: string, characters: Iterable<string>): boolean {
  const spans = range.split(",").flatMap((part) => {
    const [from, to] = part.trim().replace(/^u\+/i, "").split("-");
    return from ? [[parseInt(from.replace(/\?/g, "0"), 16), parseInt((to ?? from).replace(/\?/g, "f"), 16)] as const] : [];
  });
  if (!spans.length) return true;
  for (const character of characters) {
    const code = character.codePointAt(0)!;
    if (spans.some(([from, to]) => code >= from && code <= to)) return true;
  }
  return false;
}

/**
 * The page's `@font-face` rules for these characters, with the fonts inside. A web
 * font is split into many files, one for each script, and a picture needs one or two.
 */
async function fontFaces(used: Map<string, Set<string>>): Promise<string> {
  const faces: Promise<string>[] = [];
  const visit = (rules: CSSRuleList) => {
    for (const rule of rules) {
      if (rule instanceof CSSFontFaceRule) {
        const family = rule.style.getPropertyValue("font-family").replace(/["']/g, "").trim().toLowerCase(), characters = used.get(family);
        const address = /url\(\s*(["']?)(.+?)\1\s*\)/.exec(rule.style.getPropertyValue("src"))?.[2];
        if (!characters || !address || !covers(rule.style.getPropertyValue("unicode-range"), characters)) continue;
        const from = new URL(address, rule.parentStyleSheet?.href ?? document.baseURI).href;
        faces.push(read(from).then((data) => rule.cssText.replace(/src:[^;}]+/, `src: url(${data})`), () => ""));
      } else if ("cssRules" in rule) visit(rule.cssRules as CSSRuleList);
    }
  };
  for (const sheet of document.styleSheets) {
    try {
      visit(sheet.cssRules);
    } catch {
      // A style sheet from another site can't be read. Its fonts fall back.
    }
  }
  return (await Promise.all(faces)).join("\n");
}

/** The size of an element in CSS pixels, whatever it and its parents are scaled by. */
export function layoutSize(element: HTMLElement): { width: number; height: number } {
  const { boxSizing, width, height } = getComputedStyle(element);
  const exact = boxSizing === "border-box" ? [parseFloat(width), parseFloat(height)] : [];
  return { width: exact[0] || element.offsetWidth, height: exact[1] || element.offsetHeight };
}

export interface PictureOptions {
  /** Styles for the copy only. */
  style?: Partial<CSSStyleDeclaration>;
  /** A color behind what you can see through. */
  background?: string;
}

const camera = () => import("modern-screenshot");
/** Loads what it takes to take a picture, for when one is likely to be needed soon. */
export const warmUp = () => void camera().catch(() => {});

/**
 * Takes a picture of `element`, as an address for `<image href>`. Rejects when the browser can't
 * draw it. Give the address back with `URL.revokeObjectURL` when the picture is gone.
 */
export async function takePicture(element: HTMLElement, { style, background }: PictureOptions = {}): Promise<string> {
  const { createContext, domToBlob } = await camera(), { width, height } = layoutSize(element);
  // As sharp as the screen, at least twice the size, and never more than 4 million pixels.
  const scale = Math.min(Math.max(2, Math.min(3, window.devicePixelRatio)), Math.sqrt(4e6 / (width * height)));
  const context = await createContext(element, {
    width,
    height,
    scale,
    style,
    backgroundColor: background,
    timeout: 4000,
    autoDestruct: true,
    // Called once the copy is made, which is when it knows the characters.
    onCloneNode: async () => {
      context.font = { cssText: (await fontFaces(context.fontFamilies)) || "/* */" };
    },
  });
  return URL.createObjectURL(await domToBlob(context));
}
