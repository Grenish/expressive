import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Hct, argbFromHex, hexFromArgb } from "@material/material-color-utilities";
import type { ColorRoles, generateScheme } from "@/registry/tokens/colors";
import { type MaterialShapeName, shapePaths } from "@/registry/tokens/material-shapes";
import { springAt } from "@/registry/lib/spring";
import { changelog } from "@/lib/changelog";
import type { OgArt } from "@/lib/seo";

/*
 * Artwork for each Open Graph card: the right-hand illustration, drawn in the
 * page's own Material scheme. Satori rules apply: explicit display: flex on
 * any element with several children, flexbox layout, inline SVG.
 */

type Palettes = ReturnType<typeof generateScheme>["palettes"];
export interface ArtProps {
  art: OgArt;
  c: ColorRoles;
  p: Palettes;
  seed: string;
}

type Style = React.CSSProperties;
/** Satori chokes on properties set to undefined, so drop them. */
const clean = (s: Style): Style => Object.fromEntries(Object.entries(s).filter(([, v]) => v !== undefined)) as Style;
const row = (s: Style = {}): Style => clean({ display: "flex", flexDirection: "row", alignItems: "center", ...s });
const col = (s: Style = {}): Style => clean({ display: "flex", flexDirection: "column", ...s });
const display = (size: number, weight: 600 | 700 = 700): Style => ({ fontFamily: "Bricolage", fontWeight: weight, fontSize: size, letterSpacing: "-0.02em", lineHeight: 1.1 });
const body = (size: number): Style => ({ fontFamily: "Roboto Flex", fontSize: size, lineHeight: 1.3 });
const mono = (size: number): Style => ({ fontFamily: "JetBrains Mono", fontSize: size });

/*
 * The site's icons are Phosphor (bold), so cards use the same paths. The
 * checkbox, chip and switch draw their own check mark in the library, so those
 * cards keep it ("mark").
 */
const ICONS = {
  check: { viewBox: "0 0 256 256", d: "M232.49,80.49l-128,128a12,12,0,0,1-17,0l-56-56a12,12,0,1,1,17-17L96,183,215.51,63.51a12,12,0,0,1,17,17Z" },
  add: { viewBox: "0 0 256 256", d: "M228,128a12,12,0,0,1-12,12H140v76a12,12,0,0,1-24,0V140H40a12,12,0,0,1,0-24h76V40a12,12,0,0,1,24,0v76h76A12,12,0,0,1,228,128Z" },
  menu: {
    viewBox: "0 0 256 256",
    d: "M228,128a12,12,0,0,1-12,12H40a12,12,0,0,1,0-24H216A12,12,0,0,1,228,128ZM40,76H216a12,12,0,0,0,0-24H40a12,12,0,0,0,0,24ZM216,180H40a12,12,0,0,0,0,24H216a12,12,0,0,0,0-24Z",
  },
  mark: { viewBox: "0 0 24 24", d: "M9.55 18 3.85 12.3l1.43-1.43 4.27 4.28 9.17-9.18 1.43 1.43Z" },
};

function Icon({ name, size, color }: { name: keyof typeof ICONS; size: number; color: string }) {
  return (
    <svg width={size} height={size} viewBox={ICONS[name].viewBox}>
      <path d={ICONS[name].d} fill={color} />
    </svg>
  );
}

/** A Material shape, absolutely positioned. */
export function Shape({ name, size, color, x, y, rotate = 0, opacity = 1 }: { name: MaterialShapeName; size: number; color: string; x: number; y: number; rotate?: number; opacity?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" style={{ position: "absolute", left: x, top: y, transform: `rotate(${rotate}deg)`, opacity }}>
      <path d={shapePaths[name]} fill={color} />
    </svg>
  );
}

/** The days of December 2026 and the ones around it, from a Sunday. December's shape has twelve sides. */
const december = Array.from({ length: 35 }, (_, i) => i - 1).map((d) => ({ d, out: d < 1 || d > 31, text: String(d < 1 ? 30 + d : d > 31 ? d - 31 : d) }));

/** A rounded page with a rippling edge, `count` ripples to a side, like the date picker's. */
function ripples(width: number, height: number, radius: number, count: number) {
  const inset = 5;
  const [w, h, r] = [width / 2 - inset, height / 2 - inset, radius];
  // Clockwise, each side from the middle of one corner to the middle of the next, so there's a crest on both.
  const points = [0, 1, 2, 3].flatMap((turn) => {
    const [a, b] = turn % 2 ? [h, w] : [w, h];
    const [side, arc] = [2 * (a - r), (Math.PI / 2) * r];
    return Array.from({ length: 90 }, (_, i) => {
      const along = (i / 90) * (side + arc) - arc / 2;
      const bend = (Math.min(along, 0) + Math.max(0, along - side)) / r;
      const out = r + inset * Math.cos((i / 90) * count * 2 * Math.PI);
      const [x, y] = [Math.min(Math.max(along, 0), side) - a + r + out * Math.sin(bend), -(b - r) - out * Math.cos(bend)];
      const [cos, sin] = [[1, 0], [0, 1], [-1, 0], [0, -1]][turn]!;
      return `${(width / 2 + x * cos! - y * sin!).toFixed(1)} ${(height / 2 + x * sin! + y * cos!).toFixed(1)}`;
    });
  });
  return `M${points.join("L")}Z`;
}

/** A Material shape in normal flow. */
function Glyph({ name, size, color, rotate = 0 }: { name: MaterialShapeName; size: number; color: string; rotate?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" style={{ transform: `rotate(${rotate}deg)` }}>
      <path d={shapePaths[name]} fill={color} />
    </svg>
  );
}

function Pill({ label, bg, fg, border, width, height = 84, radius = 999, size = 30 }: { label: string; bg: string; fg: string; border?: string; width?: number; height?: number; radius?: number; size?: number }) {
  return (
    <div style={row({ justifyContent: "center", width, height, padding: width ? 0 : "0 40px", borderRadius: radius, backgroundColor: bg, color: fg, border: border ? `3px solid ${border}` : undefined, ...display(size, 600) })}>{label}</div>
  );
}

function Terminal({ c, lines }: { c: ColorRoles; lines: Array<{ cmd?: string; out?: string }> }) {
  return (
    <div style={col({ width: 480, padding: "30px 32px", borderRadius: 32, backgroundColor: c.inverseSurface, gap: 12, boxShadow: "0 24px 60px rgba(0,0,0,0.22)" })}>
      <div style={row({ gap: 10, marginBottom: 10 })}>
        {[c.error, c.tertiary, c.primary].map((dot) => (
          <div key={dot} style={{ display: "flex", width: 16, height: 16, borderRadius: 99, backgroundColor: dot, opacity: 0.85 }} />
        ))}
      </div>
      {lines.map((line, i) =>
        line.cmd ? (
          <div key={i} style={row({ gap: 12, ...mono(19), color: c.inverseOnSurface })}>
            <span style={{ color: c.inversePrimary }}>$</span>
            <span>{line.cmd}</span>
          </div>
        ) : (
          <div key={i} style={row({ gap: 12, ...mono(17), color: c.inverseOnSurface, opacity: 0.75 })}>
            <Icon name="check" size={22} color={c.inversePrimary} />
            <span>{line.out}</span>
          </div>
        ),
      )}
    </div>
  );
}

function hueColor(hue: number, tone = 62) {
  return hexFromArgb(Hct.from(hue, 60, tone).toInt());
}

function ColorWheel({ c, p, seed }: Omit<ArtProps, "art">) {
  const R = 150;
  const W = 44;
  const C = 175;
  const steps = 60;
  const point = (a: number) => `${(C + Math.cos(a) * R).toFixed(1)} ${(C + Math.sin(a) * R).toFixed(1)}`;
  const seedHue = Hct.fromInt(argbFromHex(seed)).hue;
  const knob = ((seedHue - 90) * Math.PI) / 180;
  return (
    <div style={col({ alignItems: "center", gap: 30 })}>
      <svg width={350} height={350} viewBox="0 0 350 350">
        {Array.from({ length: steps }, (_, i) => {
          const a0 = (i / steps) * Math.PI * 2 - Math.PI / 2;
          const a1 = ((i + 1.05) / steps) * Math.PI * 2 - Math.PI / 2;
          return <path key={i} d={`M ${point(a0)} A ${R} ${R} 0 0 1 ${point(a1)}`} stroke={hueColor((i / steps) * 360)} strokeWidth={W} fill="none" />;
        })}
        <circle cx={C + Math.cos(knob) * R} cy={C + Math.sin(knob) * R} r={34} fill={c.primary} stroke="#ffffff" strokeWidth={8} />
        <circle cx={C} cy={C} r={92} fill={c.primaryContainer} />
      </svg>
      <div style={col({ gap: 8 })}>
        {(["primary", "secondary", "tertiary", "neutral"] as const).map((name) => (
          <div key={name} style={row({ gap: 6 })}>
            {([10, 20, 30, 40, 50, 60, 70, 80, 90, 95] as const).map((tone) => (
              <div key={tone} style={{ display: "flex", width: 34, height: 22, borderRadius: 6, backgroundColor: p[name][tone] }} />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function SpringGraph({ c }: { c: ColorRoles }) {
  const w = 440;
  const h = 300;
  const spring = { dampingRatio: 0.5, stiffness: 300 };
  const y = (v: number) => h - 40 - v * (h - 110);
  const pts = Array.from({ length: 81 }, (_, i) => {
    const t = (i / 80) * 1.1;
    return `${i === 0 ? "M" : "L"} ${((i / 80) * w).toFixed(1)} ${y(springAt(spring, t)).toFixed(1)}`;
  }).join(" ");
  return (
    <div style={col({ alignItems: "center", gap: 18, padding: 30, borderRadius: 40, backgroundColor: c.surfaceContainer })}>
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`}>
        <line x1={0} x2={w} y1={y(1)} y2={y(1)} stroke={c.outline} strokeWidth={3} strokeDasharray="10 12" />
        <line x1={0} x2={w} y1={y(0)} y2={y(0)} stroke={c.outlineVariant} strokeWidth={3} />
        <path d={pts} stroke={c.primary} strokeWidth={9} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        {[0.08, 0.16, 0.26].map((t, i) => (
          <circle key={t} cx={(t / 1.1) * w} cy={y(springAt(spring, t))} r={12 - i * 2} fill={c.primary} opacity={0.25 + i * 0.15} />
        ))}
        <circle cx={(0.36 / 1.1) * w} cy={y(springAt(spring, 0.36))} r={24} fill={c.tertiary} />
      </svg>
      <div style={row({ ...mono(20), color: c.onSurfaceVariant, gap: 18 })}>
        <span>damping 0.5</span>
        <span>stiffness 300</span>
      </div>
    </div>
  );
}

function component(name: string, { c, p }: Omit<ArtProps, "art" | "seed">) {
  switch (name) {
    case "sign-in":
    case "sign-up":
      return (
        <div style={col({ width: 420, padding: 36, gap: 20, borderRadius: 42, backgroundColor: c.surfaceContainerLowest, boxShadow: "0 16px 40px rgba(0,0,0,0.12)" })}>
          <Glyph name="flower" size={62} color={c.primary} />
          <span style={{ ...display(36), color: c.onSurface }}>{name === "sign-in" ? "Welcome back" : "Create account"}</span>
          {["Email address", "••••••••••"].map((label) => (
            <div key={label} style={row({ padding: 18, borderRadius: 14, border: `2px solid ${c.outline}`, color: c.onSurfaceVariant, ...body(23) })}>{label}</div>
          ))}
          <Pill label={name === "sign-in" ? "Sign in" : "Get started"} height={68} size={25} bg={c.primary} fg={c.onPrimary} />
        </div>
      );
    case "music-player":
      return (
        <div style={col({ width: 440, padding: 30, gap: 24, borderRadius: 50, alignItems: "center", backgroundColor: c.primaryContainer })}>
          <Glyph name="flower" size={200} color={c.onPrimaryContainer} rotate={12} />
          <div style={row({ gap: 5, height: 76 })}>
            {Array.from({ length: 42 }, (_, i) => (
              <div key={i} style={{ width: 4, height: 10 + Math.abs(62 * Math.sin(i * 0.42) * Math.cos(i)), borderRadius: 3, backgroundColor: i < 25 ? c.primary : c.outlineVariant }} />
            ))}
          </div>
          <div style={row({ gap: 48, color: c.onPrimaryContainer, ...mono(20) })}>
            <span>2:08</span>
            <div style={row({ width: 78, height: 78, borderRadius: 39, justifyContent: "center", backgroundColor: c.primary })}>
              <Glyph name="triangle" size={36} color={c.onPrimary} rotate={90} />
            </div>
            <span>3:36</span>
          </div>
        </div>
      );
    case "file-manager":
      return (
        <div style={col({ width: 450, gap: 12, padding: 28, borderRadius: 36, backgroundColor: c.surfaceContainerLowest })}>
          <span style={{ ...display(32), color: c.onSurface }}>My files</span>
          {["Design", "Photos", "Project notes"].map((label, i) => (
            <div key={label} style={row({ gap: 18, padding: 20, borderRadius: 18, backgroundColor: i === 1 ? c.secondaryContainer : c.surfaceContainerLow, color: c.onSurface, ...body(26) })}>
              <svg width={42} height={36} viewBox="0 0 42 36"><path d="M1 5Q1 1 5 1H17L22 6H37Q41 6 41 10V31Q41 35 37 35H5Q1 35 1 31Z" fill={c.primary} /></svg>
              {label}
            </div>
          ))}
        </div>
      );
    case "button":
      return (
        <div style={col({ gap: 24, alignItems: "flex-start" })}>
          <Pill label="Get started" bg={c.primary} fg={c.onPrimary} />
          <Pill label="Pressed" bg={c.primary} fg={c.onPrimary} radius={24} />
          <Pill label="Learn more" bg={c.secondaryContainer} fg={c.onSecondaryContainer} />
          <Pill label="Cancel" bg="transparent" fg={c.primary} border={c.outline} />
        </div>
      );
    case "icon-button": {
      const btn = (bg: string, fg: string, shape: MaterialShapeName, opts: Style = {}) => (
        <div style={row({ justifyContent: "center", width: 120, height: 120, borderRadius: 60, backgroundColor: bg, ...opts })}>
          <Glyph name={shape} size={52} color={fg} />
        </div>
      );
      return (
        <div style={col({ gap: 26 })}>
          <div style={row({ gap: 22 })}>
            {btn(c.primary, c.onPrimary, "heart")}
            {btn(c.secondaryContainer, c.onSecondaryContainer, "sunny")}
            {btn("transparent", c.onSurfaceVariant, "clover-4", { border: `3px solid ${c.outline}` })}
          </div>
          <div style={row({ gap: 22 })}>
            {btn(c.primary, c.onPrimary, "cookie-4", { width: 200, borderRadius: 32 })}
            {btn(c.surfaceContainerHighest, c.onSurfaceVariant, "heart", { borderRadius: 32 })}
          </div>
        </div>
      );
    }
    case "fab":
      return (
        <div style={col({ gap: 28, alignItems: "center" })}>
          <div style={row({ gap: 28, alignItems: "flex-end" })}>
            <div style={row({ justifyContent: "center", width: 200, height: 200, borderRadius: 60, backgroundColor: c.primaryContainer, boxShadow: "0 12px 30px rgba(0,0,0,0.18)" })}>
              <Icon name="add" size={90} color={c.onPrimaryContainer} />
            </div>
            <div style={row({ justifyContent: "center", width: 112, height: 112, borderRadius: 32, backgroundColor: c.tertiaryContainer, boxShadow: "0 8px 20px rgba(0,0,0,0.16)" })}>
              <Icon name="add" size={52} color={c.onTertiaryContainer} />
            </div>
          </div>
          <div style={row({ gap: 14, height: 112, padding: "0 40px 0 30px", borderRadius: 32, backgroundColor: c.secondaryContainer, color: c.onSecondaryContainer, boxShadow: "0 8px 20px rgba(0,0,0,0.16)", ...display(34, 600) })}>
            <Icon name="add" size={48} color={c.onSecondaryContainer} />
            <span>Compose</span>
          </div>
        </div>
      );
    case "chip": {
      const chip = (label: string, selected: boolean) => (
        <div style={row({ gap: 10, height: 68, padding: selected ? "0 28px 0 18px" : "0 28px", borderRadius: 18, backgroundColor: selected ? c.secondaryContainer : "transparent", border: selected ? undefined : `3px solid ${c.outlineVariant}`, color: selected ? c.onSecondaryContainer : c.onSurfaceVariant, ...display(28, 600) })}>
          {selected && <Icon name="mark" size={34} color={c.onSecondaryContainer} />}
          <span>{label}</span>
        </div>
      );
      return (
        <div style={{ display: "flex", flexWrap: "wrap", width: 470, gap: 16 }}>
          {chip("Jazz", true)}
          {chip("Soul", false)}
          {chip("Lo-fi", true)}
          {chip("Focus", false)}
          {chip("Ambient", false)}
          {chip("Classical", false)}
        </div>
      );
    }
    case "card":
      return (
        <div style={col({ width: 420, borderRadius: 40, overflow: "hidden", backgroundColor: c.surfaceContainerLowest, boxShadow: "0 18px 50px rgba(0,0,0,0.16)" })}>
          <div style={row({ justifyContent: "center", height: 210, backgroundColor: c.primaryContainer })}>
            <Glyph name="flower" size={150} color={c.primary} rotate={12} />
          </div>
          <div style={col({ padding: "26px 30px 30px", gap: 8 })}>
            <span style={{ ...display(42), color: c.onSurface }}>Lisbon</span>
            <span style={{ ...body(24), color: c.onSurfaceVariant }}>May 3 – 9 · 2 travelers</span>
            <div style={row({ gap: 16, marginTop: 14 })}>
              <Pill label="Book" bg={c.primary} fg={c.onPrimary} height={64} size={26} />
              <Pill label="Details" bg="transparent" fg={c.primary} height={64} size={26} />
            </div>
          </div>
        </div>
      );
    case "dialog":
      return (
        <div style={col({ width: 440, padding: 44, borderRadius: 56, backgroundColor: c.surfaceContainerHigh, alignItems: "center", gap: 18, boxShadow: "0 24px 60px rgba(0,0,0,0.22)" })}>
          <Glyph name="sunny" size={60} color={c.secondary} />
          <span style={{ ...display(40, 600), color: c.onSurface }}>Save this mix?</span>
          <span style={{ ...body(25), color: c.onSurfaceVariant, textAlign: "center" }}>It will appear in your library on every device.</span>
          <div style={row({ alignSelf: "flex-end", gap: 34, marginTop: 14, ...display(28, 600), color: c.primary })}>
            <span>Cancel</span>
            <span>Save</span>
          </div>
        </div>
      );
    case "checkbox": {
      const box = (state: "on" | "mixed" | "off", label: string) => (
        <div style={row({ gap: 26 })}>
          <div style={row({ justifyContent: "center", width: 68, height: 68, borderRadius: 14, backgroundColor: state === "off" ? "transparent" : c.primary, border: state === "off" ? `5px solid ${c.onSurfaceVariant}` : undefined })}>
            {state === "on" && <Icon name="mark" size={54} color={c.onPrimary} />}
            {state === "mixed" && <div style={{ display: "flex", width: 34, height: 7, borderRadius: 4, backgroundColor: c.onPrimary }} />}
          </div>
          <span style={{ ...body(36), color: c.onSurface }}>{label}</span>
        </div>
      );
      return (
        <div style={col({ gap: 34 })}>
          {box("on", "Email updates")}
          {box("mixed", "All notifications")}
          {box("off", "Weekly digest")}
        </div>
      );
    }
    case "radio-group": {
      const radio = (on: boolean, label: string) => (
        <div style={row({ gap: 26 })}>
          <div style={row({ justifyContent: "center", width: 68, height: 68, borderRadius: 34, border: `5px solid ${on ? c.primary : c.onSurfaceVariant}` })}>
            {on && <div style={{ display: "flex", width: 30, height: 30, borderRadius: 15, backgroundColor: c.primary }} />}
          </div>
          <span style={{ ...body(36), color: c.onSurface }}>{label}</span>
        </div>
      );
      return (
        <div style={col({ gap: 34 })}>
          {radio(false, "Standard")}
          {radio(true, "Express")}
          {radio(false, "Pickup")}
        </div>
      );
    }
    case "slider": {
      const slider = (value: number, width: number, bubble?: string) => (
        <div style={col({ alignItems: "flex-start", gap: 14 })}>
          {bubble && (
            <div style={row({ justifyContent: "center", marginLeft: value * width - 44, width: 88, height: 60, borderRadius: 30, backgroundColor: c.inverseSurface, color: c.inverseOnSurface, ...display(30, 600) })}>{bubble}</div>
          )}
          <div style={row({ width, gap: 10 })}>
            <div style={{ display: "flex", width: value * width - 14, height: 36, borderRadius: 18, backgroundColor: c.primary }} />
            <div style={{ display: "flex", width: 9, height: 96, borderRadius: 5, backgroundColor: c.primary }} />
            <div style={{ display: "flex", flex: 1, height: 36, borderRadius: 18, backgroundColor: c.secondaryContainer }} />
          </div>
        </div>
      );
      return (
        <div style={col({ gap: 50 })}>
          {slider(0.62, 460, "72")}
          {slider(0.35, 460)}
        </div>
      );
    }
    case "switch": {
      const sw = (on: boolean, label: string) => (
        <div style={row({ width: 460, justifyContent: "space-between" })}>
          <span style={{ ...body(38), color: c.onSurface }}>{label}</span>
          <div style={row({ width: 208, height: 128, padding: on ? "0 16px 0 0" : "0 0 0 22px", borderRadius: 64, justifyContent: on ? "flex-end" : "flex-start", backgroundColor: on ? c.primary : c.surfaceContainerHighest, border: on ? undefined : `6px solid ${c.outline}` })}>
            <div style={row({ justifyContent: "center", width: on ? 96 : 64, height: on ? 96 : 64, borderRadius: 48, backgroundColor: on ? c.onPrimary : c.outline })}>
              {on && <Icon name="mark" size={52} color={c.primary} />}
            </div>
          </div>
        </div>
      );
      return (
        <div style={col({ gap: 40 })}>
          {sw(true, "Wi-Fi")}
          {sw(false, "Bluetooth")}
        </div>
      );
    }
    case "text-field":
      return (
        <div style={col({ gap: 44, width: 470 })}>
          <div style={col({ gap: 10 })}>
            <div style={row({ position: "relative", height: 112, padding: "0 28px", borderRadius: 16, border: `4px solid ${c.primary}` })}>
              <span style={{ position: "absolute", left: 20, top: -20, padding: "0 8px", backgroundColor: c.surfaceContainerLow, ...body(24), color: c.primary }}>Email</span>
              <span style={{ ...body(32), color: c.onSurface }}>ada@expressive.dev</span>
              <div style={{ display: "flex", width: 3, height: 40, marginLeft: 4, backgroundColor: c.primary }} />
            </div>
            <span style={{ ...body(22), color: c.onSurfaceVariant, paddingLeft: 28 }}>We will never share your email.</span>
          </div>
          <div style={col({ justifyContent: "center", height: 112, padding: "0 28px", borderRadius: "16px 16px 0 0", backgroundColor: c.surfaceContainerHighest, borderBottom: `4px solid ${c.onSurfaceVariant}` })}>
            <span style={{ ...body(22), color: c.onSurfaceVariant }}>Name</span>
            <span style={{ ...body(32), color: c.onSurface }}>Ada Lovelace</span>
          </div>
        </div>
      );
    case "navigation-bar": {
      const items: Array<[MaterialShapeName, string]> = [["cookie-4", "Home"], ["circle", "Search"], ["clover-4", "Library"], ["sunny", "You"]];
      return (
        <div style={row({ width: 500, height: 170, justifyContent: "space-around", borderRadius: 40, backgroundColor: c.surfaceContainer, boxShadow: "0 12px 30px rgba(0,0,0,0.1)" })}>
          {items.map(([shape, label], i) => (
            <div key={label} style={col({ alignItems: "center", gap: 10, position: "relative" })}>
              <div style={row({ justifyContent: "center", width: 108, height: 64, borderRadius: 32, backgroundColor: i === 1 ? c.secondaryContainer : "transparent" })}>
                <Glyph name={shape} size={36} color={i === 1 ? c.onSecondaryContainer : c.onSurfaceVariant} />
              </div>
              <span style={{ ...display(22, 600), color: i === 1 ? c.onSurface : c.onSurfaceVariant }}>{label}</span>
              {i === 2 && <div style={row({ justifyContent: "center", position: "absolute", left: 62, top: -6, width: 32, height: 32, borderRadius: 16, backgroundColor: c.error, color: c.onError, ...display(18, 600) })}>3</div>}
            </div>
          ))}
        </div>
      );
    }
    case "navigation-rail": {
      const items: Array<[MaterialShapeName, string]> = [["cookie-4", "Inbox"], ["circle", "Starred"], ["clover-4", "Sent"], ["sunny", "Settings"]];
      return (
        <div style={row({ gap: 30, alignItems: "stretch" })}>
          <div style={col({ width: 170, padding: "30px 0", alignItems: "center", gap: 20, borderRadius: 40, backgroundColor: c.surfaceContainer })}>
            <div style={row({ justifyContent: "center", width: 100, height: 100, borderRadius: 30, backgroundColor: c.tertiaryContainer })}>
              <Icon name="add" size={48} color={c.onTertiaryContainer} />
            </div>
            {items.slice(0, 3).map(([shape, label], i) => (
              <div key={label} style={col({ alignItems: "center", gap: 6 })}>
                <div style={row({ justifyContent: "center", width: 108, height: 60, borderRadius: 30, backgroundColor: i === 0 ? c.secondaryContainer : "transparent" })}>
                  <Glyph name={shape} size={34} color={i === 0 ? c.onSecondaryContainer : c.onSurfaceVariant} />
                </div>
                <span style={{ ...display(20, 600), color: c.onSurfaceVariant }}>{label}</span>
              </div>
            ))}
          </div>
          <div style={col({ width: 250, gap: 18, paddingTop: 20 })}>
            {[0, 1, 2].map((i) => (
              <div key={i} style={col({ gap: 10, padding: 22, borderRadius: 24, backgroundColor: i === 0 ? c.primaryContainer : c.surfaceContainerLow })}>
                <div style={{ display: "flex", width: 150, height: 14, borderRadius: 7, backgroundColor: c.onSurface, opacity: 0.8 }} />
                <div style={{ display: "flex", width: 190, height: 10, borderRadius: 5, backgroundColor: c.onSurfaceVariant, opacity: 0.5 }} />
              </div>
            ))}
          </div>
        </div>
      );
    }
    case "top-app-bar":
      return (
        <div style={col({ gap: 30, width: 480 })}>
          <div style={row({ height: 120, padding: "0 28px", gap: 26, borderRadius: 32, backgroundColor: c.surfaceContainer })}>
            <Icon name="menu" size={46} color={c.onSurface} />
            <span style={{ ...display(40, 600), color: c.onSurface, flex: 1 }}>Trips</span>
            <div style={{ display: "flex", width: 64, height: 64, borderRadius: 32, backgroundImage: `linear-gradient(135deg, ${c.tertiary}, ${c.primary})` }} />
          </div>
          <div style={col({ height: 240, padding: "28px 28px 30px", justifyContent: "space-between", borderRadius: 32, backgroundColor: c.surfaceContainerLow, border: `3px solid ${c.outlineVariant}` })}>
            <div style={row({ justifyContent: "space-between" })}>
              <Icon name="menu" size={46} color={c.onSurface} />
              <Glyph name="heart" size={40} color={c.onSurfaceVariant} />
            </div>
            <span style={{ ...display(44), color: c.onSurface }}>Weekend in Lisbon</span>
          </div>
        </div>
      );
    case "progress": {
      const w = 470;
      const wave = Array.from({ length: 61 }, (_, i) => `${i === 0 ? "M" : "L"} ${((i / 60) * 300 + 8).toFixed(1)} ${(30 + Math.sin(i / 3.2) * 11).toFixed(1)}`).join(" ");
      const R = 90;
      const arc = (deg: number) => {
        const a = ((deg - 90) * Math.PI) / 180;
        return `${(110 + Math.cos(a) * R).toFixed(1)} ${(110 + Math.sin(a) * R).toFixed(1)}`;
      };
      return (
        <div style={col({ gap: 46, alignItems: "center" })}>
          <svg width={w} height={60} viewBox={`0 0 ${w} 60`}>
            <path d={wave} stroke={c.primary} strokeWidth={14} fill="none" strokeLinecap="round" />
            <line x1={334} x2={w - 22} y1={30} y2={30} stroke={c.secondaryContainer} strokeWidth={14} strokeLinecap="round" />
            <circle cx={w - 8} cy={30} r={7} fill={c.primary} />
          </svg>
          <svg width={220} height={220} viewBox="0 0 220 220">
            <circle cx={110} cy={110} r={R} stroke={c.secondaryContainer} strokeWidth={18} fill="none" />
            <path d={`M ${arc(0)} A ${R} ${R} 0 1 1 ${arc(250)}`} stroke={c.primary} strokeWidth={18} fill="none" strokeLinecap="round" />
          </svg>
        </div>
      );
    }
    case "gauge": {
      const at = (deg: number, r: number) => {
        const a = (deg * Math.PI) / 180;
        return `${(210 + r * Math.sin(a)).toFixed(1)} ${(210 - r * Math.cos(a)).toFixed(1)}`;
      };
      const needle = 48;
      const line = (stroke: string, width: number, d: string) => <path d={d} stroke={stroke} strokeWidth={width} fill="none" strokeLinecap="round" />;
      // Tick marks on one side of the needle, leaving it some room.
      const ticks = (passed: boolean) =>
        Array.from({ length: 41 }, (_, i) => ({ deg: -135 + i * 6.75, major: i % 4 === 0 }))
          .filter(({ deg }) => (passed ? deg < needle - 7 : deg > needle + 7))
          .map(({ deg, major }) => `M ${at(deg, 152)} L ${at(deg, major ? 132 : 143)}`)
          .join(" ");
      return (
        <div style={{ display: "flex", position: "relative", width: 420, height: 372 }}>
          <svg width={420} height={420} viewBox="0 0 420 420" style={{ position: "absolute", left: 0, top: 0 }}>
            {line(c.secondaryContainer, 26, `M ${at(needle + 12, 182)} A 182 182 0 0 1 ${at(135, 182)}`)}
            {line(c.primary, 26, `M ${at(-135, 182)} A 182 182 0 0 1 ${at(needle - 12, 182)}`)}
            {line(c.outlineVariant, 5, ticks(false))}
            {line(c.primary, 5, ticks(true))}
            {line(c.primary, 11, `M ${at(needle, 116)} L ${at(needle, 204)}`)}
          </svg>
          <Shape name="cookie-12" size={206} color={c.primaryContainer} x={107} y={107} rotate={needle} />
          <div style={col({ position: "absolute", left: 107, top: 107, width: 206, height: 206, alignItems: "center", justifyContent: "center", color: c.onPrimaryContainer })}>
            <span style={display(74)}>68</span>
            <span style={body(26)}>km/h</span>
          </div>
        </div>
      );
    }
    case "snackbar":
      return (
        <div style={col({ gap: 22, width: 480 })}>
          <div style={row({ height: 112, padding: "0 30px 0 36px", justifyContent: "space-between", borderRadius: 16, backgroundColor: c.inverseSurface, boxShadow: "0 12px 30px rgba(0,0,0,0.22)" })}>
            <span style={{ ...body(30), color: c.inverseOnSurface }}>Photo deleted</span>
            <span style={{ ...display(30, 600), color: c.inversePrimary }}>Undo</span>
          </div>
          <div style={col({ padding: "26px 30px 22px 36px", gap: 12, borderRadius: 16, backgroundColor: c.inverseSurface, boxShadow: "0 12px 30px rgba(0,0,0,0.22)" })}>
            <span style={{ ...body(28), color: c.inverseOnSurface }}>Couldn't send the photo. Check your connection and try again.</span>
            <span style={{ ...display(28, 600), color: c.inversePrimary, alignSelf: "flex-end" }}>Retry</span>
          </div>
        </div>
      );
    case "tooltip":
      return (
        <div style={row({ gap: 34, alignItems: "flex-end" })}>
          <div style={col({ alignItems: "center", gap: 18 })}>
            <div style={row({ padding: "16px 24px", borderRadius: 12, backgroundColor: c.inverseSurface, color: c.inverseOnSurface, ...body(26) })}>Add to favorites</div>
            <div style={row({ justifyContent: "center", width: 112, height: 112, borderRadius: 56, backgroundColor: c.surfaceContainerHighest })}>
              <Glyph name="heart" size={50} color={c.primary} />
            </div>
          </div>
          <div style={col({ width: 250, padding: 28, gap: 12, borderRadius: 24, backgroundColor: c.surfaceContainer, boxShadow: "0 12px 30px rgba(0,0,0,0.14)" })}>
            <span style={{ ...display(28, 600), color: c.onSurface }}>Rich tooltip</span>
            <span style={{ ...body(22), color: c.onSurfaceVariant }}>Explain a feature with a title, text and an action.</span>
            <span style={{ ...display(24, 600), color: c.primary, marginTop: 6 }}>Learn more</span>
          </div>
        </div>
      );
    case "morphing":
      return (
        <div style={row({ gap: 30, color: c.primary })}>
          <Glyph name="flower" size={124} color={c.primary} />
          <svg width="70" height="52" viewBox="0 0 70 52" fill="none">
            <path d="M4 16H65L52 3M66 36H5L18 49" stroke={c.outline} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span style={{ ...display(100), letterSpacing: -5 }}>Bloom</span>
        </div>
      );
    case "shape": {
      const arrow = <span style={{ ...display(54), color: c.outline }}>→</span>;
      const small: MaterialShapeName[] = ["sunny", "gem", "pill", "heart", "soft-burst"];
      return (
        <div style={col({ gap: 40, alignItems: "center" })}>
          <div style={row({ gap: 18 })}>
            <Glyph name="cookie-9" size={130} color={p.primary[70]} />
            {arrow}
            <Glyph name="clover-4" size={130} color={p.tertiary[60]} />
            {arrow}
            <Glyph name="flower" size={130} color={c.primary} rotate={10} />
          </div>
          <div style={row({ gap: 22 })}>
            {small.map((name, i) => (
              <Glyph key={name} name={name} size={74} color={[p.secondary[70], p.primary[80], p.tertiary[70], c.primary, p.secondary[60]][i]!} />
            ))}
          </div>
        </div>
      );
    }
    case "loading":
      return (
        <div style={col({ gap: 40, alignItems: "center" })}>
          <div style={row({ justifyContent: "center", width: 280, height: 280, borderRadius: 140, backgroundColor: c.primaryContainer })}>
            <Glyph name="cookie-9" size={210} color={c.onPrimaryContainer} rotate={22} />
          </div>
          <div style={row({ gap: 26 })}>
            {["soft-burst", "pentagon", "pill", "sunny"].map((name, i) => (
              <Glyph key={name} name={name as MaterialShapeName} size={64} color={c.primary} rotate={i * 30} />
            ))}
          </div>
        </div>
      );
    case "button-group": {
      const segment = (label: string, i: number, selected: boolean) => (
        <div
          key={label}
          style={row({
            justifyContent: "center",
            height: 96,
            padding: "0 34px",
            borderRadius: selected ? 48 : i === 0 ? "48px 12px 12px 48px" : i === 2 ? "12px 48px 48px 12px" : 12,
            backgroundColor: selected ? c.primary : c.surfaceContainer,
            color: selected ? c.onPrimary : c.onSurfaceVariant,
            ...display(32, 600),
          })}
        >
          {label}
        </div>
      );
      return (
        <div style={col({ gap: 40, alignItems: "center" })}>
          <div style={row({ gap: 4 })}>{["Day", "Week", "Month"].map((label, i) => segment(label, i, i === 1))}</div>
          <div style={row({ gap: 16 })}>
            <div style={row({ width: 96, height: 96, justifyContent: "center", borderRadius: 48, backgroundColor: c.secondaryContainer })}>
              <Glyph name="triangle" size={36} color={c.onSecondaryContainer} rotate={-90} />
            </div>
            <div style={row({ height: 96, padding: "0 64px", borderRadius: 24, backgroundColor: c.primary, color: c.onPrimary, ...display(32, 600) })}>Play</div>
            <div style={row({ width: 96, height: 96, justifyContent: "center", borderRadius: 48, backgroundColor: c.secondaryContainer })}>
              <Glyph name="triangle" size={36} color={c.onSecondaryContainer} rotate={90} />
            </div>
          </div>
        </div>
      );
    }
    case "split-button":
      return (
        <div style={col({ gap: 14, alignItems: "flex-end" })}>
          <div style={row({ gap: 4 })}>
            <div style={row({ height: 112, padding: "0 44px 0 56px", borderRadius: "56px 10px 10px 56px", backgroundColor: c.primary, color: c.onPrimary, ...display(40, 600) })}>Send</div>
            <div style={row({ justifyContent: "center", width: 112, height: 112, borderRadius: 56, backgroundColor: c.primary })}>
              <Glyph name="triangle" size={34} color={c.onPrimary} rotate={180} />
            </div>
          </div>
          <div style={col({ width: 330, padding: 10, gap: 4, borderRadius: 24, backgroundColor: c.surfaceContainer, boxShadow: "0 12px 30px rgba(0,0,0,0.14)" })}>
            {["Schedule send", "Save draft"].map((label, i) => (
              <div key={label} style={row({ height: 64, padding: "0 22px", borderRadius: i === 0 ? 18 : 10, backgroundColor: i === 0 ? c.tertiaryContainer : "transparent", color: i === 0 ? c.onTertiaryContainer : c.onSurface, ...body(28) })}>
                {label}
              </div>
            ))}
          </div>
        </div>
      );
    case "fab-menu":
      return (
        <div style={col({ gap: 12, alignItems: "flex-end" })}>
          {["Document", "Folder", "Scan"].map((label, i) => (
            <div key={label} style={row({ gap: 16, height: 84, padding: "0 36px 0 28px", borderRadius: 42, backgroundColor: c.tertiaryContainer, color: c.onTertiaryContainer, boxShadow: "0 8px 20px rgba(0,0,0,0.14)", ...display(30, 600) })}>
              <Glyph name={(["square", "cookie-4", "sunny"] as const)[i]!} size={34} color={c.onTertiaryContainer} />
              {label}
            </div>
          ))}
          <div style={row({ justifyContent: "center", width: 96, height: 96, marginTop: 8, borderRadius: 48, backgroundColor: c.tertiary, boxShadow: "0 8px 20px rgba(0,0,0,0.18)" })}>
            <svg width={40} height={40} viewBox="0 0 24 24">
              <path d="M6.4 19 5 17.6l5.6-5.6L5 6.4 6.4 5l5.6 5.6L17.6 5 19 6.4 13.4 12l5.6 5.6-1.4 1.4-5.6-5.6Z" fill={c.onTertiary} />
            </svg>
          </div>
        </div>
      );
    case "toolbar": {
      const slot = (shape: MaterialShapeName, active = false) => (
        <div key={shape} style={row({ justifyContent: "center", width: 84, height: 84, borderRadius: active ? 24 : 42, backgroundColor: active ? c.surfaceContainer : "transparent" })}>
          <Glyph name={shape} size={38} color={active ? c.onSurface : c.onPrimaryContainer} />
        </div>
      );
      return (
        <div style={col({ gap: 36, alignItems: "center" })}>
          <div style={row({ gap: 8, height: 120, padding: "0 18px", borderRadius: 60, backgroundColor: c.primaryContainer, boxShadow: "0 12px 30px rgba(0,0,0,0.16)" })}>
            {slot("circle")}
            {slot("heart", true)}
            {slot("cookie-4")}
            <div style={row({ justifyContent: "center", width: 124, height: 84, borderRadius: 42, backgroundColor: c.primary })}>
              <Glyph name="flower" size={38} color={c.onPrimary} />
            </div>
          </div>
          <div style={row({ width: 520, height: 110, justifyContent: "space-around", borderRadius: 28, backgroundColor: c.surfaceContainer })}>
            {(["pill", "gem", "sunny", "clover-4"] as const).map((shape) => (
              <Glyph key={shape} name={shape} size={38} color={c.onSurfaceVariant} />
            ))}
          </div>
        </div>
      );
    }
    case "menu":
      return (
        <div style={col({ width: 420, padding: 12, gap: 4, borderRadius: 28, backgroundColor: c.surfaceContainer, boxShadow: "0 14px 34px rgba(0,0,0,0.16)" })}>
          {["Rename", "Duplicate", "Show grid", "Move to"].map((label, i) => (
            <div key={label} style={row({ gap: 20, height: 76, padding: "0 24px", borderRadius: i === 2 ? 22 : 10, backgroundColor: i === 2 ? c.tertiaryContainer : "transparent", color: i === 2 ? c.onTertiaryContainer : c.onSurface, ...body(30) })}>
              {i === 2 ? <Icon name="mark" size={32} color={c.onTertiaryContainer} /> : <Glyph name={(["pill", "gem", "circle", "cookie-4"] as const)[i]!} size={30} color={c.onSurfaceVariant} />}
              <span style={{ display: "flex", flex: 1 }}>{label}</span>
              {i === 0 && <span style={{ ...mono(22), color: c.onSurfaceVariant }}>⌘E</span>}
            </div>
          ))}
        </div>
      );
    case "tabs": {
      const tabs: Array<[MaterialShapeName, string]> = [["sunny", "Photos"], ["cookie-4", "Albums"], ["clover-4", "Shared"]];
      return (
        <div style={col({ width: 540, borderRadius: 32, backgroundColor: c.surfaceContainerLow, paddingTop: 16 })}>
          <div style={row({ borderBottom: `2px solid ${c.outlineVariant}` })}>
            {tabs.map(([shape, label], i) => (
              <div key={label} style={col({ flex: 1, alignItems: "center", gap: 10, paddingTop: 16 })}>
                <Glyph name={shape} size={40} color={i === 0 ? c.primary : c.onSurfaceVariant} />
                <span style={{ ...display(26, 600), color: i === 0 ? c.primary : c.onSurfaceVariant }}>{label}</span>
                <div style={{ display: "flex", width: 104, height: 7, marginTop: 12, borderRadius: "7px 7px 0 0", backgroundColor: i === 0 ? c.primary : "transparent" }} />
              </div>
            ))}
          </div>
          <div style={col({ gap: 16, padding: 32 })}>
            <div style={{ display: "flex", width: 380, height: 18, borderRadius: 9, backgroundColor: c.surfaceContainerHighest }} />
            <div style={{ display: "flex", width: 260, height: 18, borderRadius: 9, backgroundColor: c.surfaceContainerHighest }} />
          </div>
        </div>
      );
    }
    case "list":
      return (
        <div style={col({ width: 480, gap: 4 })}>
          {["Inbox", "Drafts", "Archive", "Starred"].map((label, i) => (
            <div
              key={label}
              style={row({
                gap: 24,
                height: 96,
                padding: "0 32px",
                borderRadius: i === 0 ? 28 : i === 3 ? "8px 8px 28px 28px" : 8,
                backgroundColor: i === 0 ? c.secondaryContainer : c.surfaceContainer,
                color: i === 0 ? c.onSecondaryContainer : c.onSurface,
                ...body(30),
              })}
            >
              <Glyph name={(["circle", "gem", "pill", "sunny"] as const)[i]!} size={36} color={i === 0 ? c.onSecondaryContainer : c.onSurfaceVariant} />
              <span style={{ display: "flex", flex: 1 }}>{label}</span>
              {i < 2 && <span style={{ ...display(26, 600), color: c.onSurfaceVariant }}>{i === 0 ? "24" : "3"}</span>}
            </div>
          ))}
        </div>
      );
    case "badge": {
      const anchored = (shape: MaterialShapeName, count?: string) => (
        <div key={shape} style={row({ justifyContent: "center", position: "relative", width: 150, height: 150, borderRadius: 48, backgroundColor: c.surfaceContainer })}>
          <Glyph name={shape} size={70} color={c.onSurfaceVariant} />
          <div
            style={row({
              justifyContent: "center",
              position: "absolute",
              left: count ? 84 : 98,
              top: count ? 26 : 36,
              minWidth: count ? 44 : 18,
              height: count ? 44 : 18,
              padding: count ? "0 10px" : 0,
              borderRadius: 22,
              backgroundColor: c.error,
              color: c.onError,
              ...display(24, 600),
            })}
          >
            {count}
          </div>
        </div>
      );
      return <div style={row({ gap: 30 })}>{[anchored("circle"), anchored("cookie-4", "3"), anchored("sunny", "999+")]}</div>;
    }
    case "divider":
      return (
        <div style={col({ width: 480, padding: "12px 0", borderRadius: 32, backgroundColor: c.surfaceContainerLow })}>
          {["Full width", "Inset", "Middle inset", "End"].map((label, i) => (
            <div key={label} style={col({})}>
              <div style={row({ height: 92, padding: "0 36px", ...body(32), color: c.onSurface })}>{label}</div>
              {i < 3 && <div style={{ display: "flex", height: 3, marginLeft: i === 0 ? 0 : 36, marginRight: i === 2 ? 36 : 0, backgroundColor: c.outlineVariant }} />}
            </div>
          ))}
        </div>
      );
    case "bottom-sheet":
      return (
        <div style={col({ width: 520, height: 470, justifyContent: "flex-end", borderRadius: 40, overflow: "hidden", backgroundColor: c.surfaceDim })}>
          <div style={col({ alignItems: "center", gap: 26, padding: "18px 36px 40px", borderRadius: "40px 40px 0 0", backgroundColor: c.surfaceContainerLow })}>
            <div style={{ display: "flex", width: 56, height: 8, borderRadius: 4, backgroundColor: c.onSurfaceVariant, opacity: 0.4 }} />
            <span style={{ ...display(32, 600), color: c.onSurface, alignSelf: "flex-start" }}>Share to</span>
            <div style={row({ gap: 26 })}>
              {(["circle", "cookie-4", "clover-4", "sunny"] as const).map((shape) => (
                <div key={shape} style={row({ justifyContent: "center", width: 92, height: 92, borderRadius: 46, backgroundColor: c.secondaryContainer })}>
                  <Glyph name={shape} size={40} color={c.onSecondaryContainer} />
                </div>
              ))}
            </div>
          </div>
        </div>
      );
    case "side-sheet":
      return (
        <div style={row({ width: 540, height: 470, justifyContent: "flex-end", borderRadius: 40, overflow: "hidden", backgroundColor: c.surfaceDim })}>
          <div style={col({ width: 330, height: 470, gap: 22, padding: "40px 32px", borderRadius: "32px 0 0 32px", backgroundColor: c.surfaceContainerLow })}>
            <span style={{ ...display(34, 600), color: c.onSurfaceVariant }}>Filters</span>
            {["Documents", "Photos", "Shared"].map((label, i) => (
              <div key={label} style={row({ gap: 18, ...body(28), color: c.onSurface })}>
                <div style={row({ justifyContent: "center", width: 36, height: 36, borderRadius: 6, backgroundColor: i < 2 ? c.primary : "transparent", border: i < 2 ? undefined : `4px solid ${c.onSurfaceVariant}` })}>
                  {i < 2 && <Icon name="mark" size={28} color={c.onPrimary} />}
                </div>
                {label}
              </div>
            ))}
            <div style={row({ alignSelf: "flex-start", height: 72, marginTop: 30, padding: "0 36px", borderRadius: 36, backgroundColor: c.primary, color: c.onPrimary, ...display(28, 600) })}>Apply</div>
          </div>
        </div>
      );
    case "navigation-drawer":
      return (
        <div style={col({ width: 470, gap: 6, padding: 24, borderRadius: "0 40px 40px 0", backgroundColor: c.surfaceContainerLow })}>
          <span style={{ ...display(24, 600), color: c.onSurfaceVariant, padding: "8px 28px 12px" }}>Mail</span>
          {["Inbox", "Starred", "Sent", "Drafts"].map((label, i) => (
            <div key={label} style={row({ gap: 22, height: 88, padding: "0 32px 0 28px", borderRadius: 44, backgroundColor: i === 0 ? c.secondaryContainer : "transparent", color: i === 0 ? c.onSecondaryContainer : c.onSurfaceVariant, ...display(28, 600) })}>
              <Glyph name={(["circle", "sunny", "triangle", "gem"] as const)[i]!} size={34} color={i === 0 ? c.onSecondaryContainer : c.onSurfaceVariant} />
              <span style={{ display: "flex", flex: 1 }}>{label}</span>
              {i === 0 && <span>24</span>}
            </div>
          ))}
        </div>
      );
    case "table": {
      const rows: Array<[string, string, boolean]> = [["Northwind", "$1,280", false], ["Contoso", "$940", true], ["Fabrikam", "$3,120", false], ["Tailspin", "$415", false]];
      return (
        <div style={col({ width: 520, borderRadius: 28, border: `3px solid ${c.outlineVariant}`, backgroundColor: c.surface, overflow: "hidden" })}>
          <div style={row({ height: 84, padding: "0 32px", borderBottom: `3px solid ${c.outlineVariant}`, ...display(26, 600), color: c.onSurfaceVariant })}>
            <span style={{ display: "flex", flex: 1 }}>Client</span>
            <span style={{ display: "flex", color: c.onSurface }}>Amount ↑</span>
          </div>
          {rows.map(([client, amount, selected], i) => (
            <div key={client} style={row({ height: 80, padding: "0 32px", gap: 22, borderBottom: i < rows.length - 1 ? `2px solid ${c.outlineVariant}` : undefined, backgroundColor: selected ? c.secondaryContainer : "transparent", color: selected ? c.onSecondaryContainer : c.onSurface, ...body(28) })}>
              <div style={row({ justifyContent: "center", width: 30, height: 30, borderRadius: 6, backgroundColor: selected ? c.primary : "transparent", border: selected ? undefined : `3px solid ${c.onSurfaceVariant}` })}>
                {selected && <Icon name="mark" size={24} color={c.onPrimary} />}
              </div>
              <span style={{ display: "flex", flex: 1 }}>{client}</span>
              <span style={{ display: "flex" }}>{amount}</span>
            </div>
          ))}
        </div>
      );
    }
    case "toast": {
      const toast = (title: string, text: string, bubble: string, glyph: string, shape: MaterialShapeName, i: number) => (
        <div key={title} style={row({ gap: 22, width: 470 - i * 28, padding: "24px 28px", borderRadius: 24, backgroundColor: c.surfaceContainerHigh, boxShadow: "0 12px 30px rgba(0,0,0,0.16)", opacity: 1 - i * 0.22 })}>
          <div style={row({ justifyContent: "center", width: 60, height: 60, borderRadius: 30, backgroundColor: bubble })}>
            <Glyph name={shape} size={28} color={glyph} />
          </div>
          <div style={col({ gap: 4 })}>
            <span style={{ ...display(28, 600), color: c.onSurface }}>{title}</span>
            <span style={{ ...body(22), color: c.onSurfaceVariant }}>{text}</span>
          </div>
        </div>
      );
      return (
        <div style={col({ gap: 14, alignItems: "center" })}>
          {toast("Upload failed", "Check your connection.", c.errorContainer, c.onErrorContainer, "triangle", 2)}
          {toast("New version", "Reload to update.", c.secondaryContainer, c.onSecondaryContainer, "circle", 1)}
          {toast("Changes saved", "Synced across devices.", c.primaryContainer, c.onPrimaryContainer, "cookie-4", 0)}
        </div>
      );
    }
    case "accordion":
      return (
        <div style={col({ width: 480, gap: 4 })}>
          {["Shipping", "Returns", "Warranty"].map((label, i) => (
            <div key={label} style={col({ padding: "26px 30px", gap: 14, borderRadius: i === 0 ? 28 : i === 2 ? "8px 8px 28px 28px" : 8, backgroundColor: c.surfaceContainer })}>
              <div style={row({ justifyContent: "space-between", ...display(30, 600), color: c.onSurface })}>
                <span>{label}</span>
                <div style={row({ justifyContent: "center", width: 48, height: 48, borderRadius: 24, backgroundColor: i === 0 ? c.secondaryContainer : "transparent" })}>
                  <Glyph name="triangle" size={22} color={i === 0 ? c.onSecondaryContainer : c.onSurfaceVariant} rotate={i === 0 ? 0 : 180} />
                </div>
              </div>
              {i === 0 && <span style={{ ...body(24), color: c.onSurfaceVariant }}>Orders ship within two working days.</span>}
            </div>
          ))}
        </div>
      );
    case "alert": {
      const alert = (title: string, text: string, bg: string, fg: string, shape: MaterialShapeName) => (
        <div key={title} style={row({ gap: 20, width: 500, padding: "24px 28px", borderRadius: 24, backgroundColor: bg, alignItems: "flex-start" })}>
          <Glyph name={shape} size={36} color={fg} />
          <div style={col({ gap: 6 })}>
            <span style={{ ...display(28, 600), color: fg }}>{title}</span>
            <span style={{ ...body(22), color: fg }}>{text}</span>
          </div>
        </div>
      );
      return (
        <div style={col({ gap: 14 })}>
          {alert("Sync failed", "Changes haven't been saved yet.", c.errorContainer, c.onErrorContainer, "triangle")}
          {alert("Storage almost full", "You've used 92% of 15 GB.", c.tertiaryContainer, c.onTertiaryContainer, "sunny")}
          {alert("Payment received", "Your receipt is on its way.", c.primaryContainer, c.onPrimaryContainer, "cookie-4")}
        </div>
      );
    }
    case "alert-dialog":
      return (
        <div style={col({ width: 460, padding: 36, gap: 18, borderRadius: 32, backgroundColor: c.surfaceContainerHigh, boxShadow: "0 18px 50px rgba(0,0,0,0.18)" })}>
          <span style={{ ...display(36, 600), color: c.onSurface }}>Delete 3 files?</span>
          <span style={{ ...body(24), color: c.onSurfaceVariant }}>They'll be removed from all your devices and can't be recovered.</span>
          <div style={row({ gap: 30, alignSelf: "flex-end", marginTop: 12, ...display(26, 600), color: c.primary })}>
            <span>Cancel</span>
            <span>Delete</span>
          </div>
        </div>
      );
    case "avatar": {
      const face = (letters: string, shape: MaterialShapeName, bg: string, fg: string, size: number) => (
        <div key={letters} style={{ display: "flex", position: "relative", width: size, height: size }}>
          <Glyph name={shape} size={size} color={bg} />
          <div style={row({ justifyContent: "center", position: "absolute", inset: 0, ...display(size * 0.32, 600), color: fg })}>{letters}</div>
        </div>
      );
      return (
        <div style={col({ gap: 34, alignItems: "center" })}>
          <div style={row({ gap: 22 })}>
            {face("AL", "circle", c.primaryContainer, c.onPrimaryContainer, 150)}
            {face("GH", "cookie-9", c.tertiaryContainer, c.onTertiaryContainer, 150)}
            {face("AT", "clover-4", c.secondaryContainer, c.onSecondaryContainer, 150)}
          </div>
          <div style={row({ gap: 18 })}>
            {face("KJ", "flower", c.primary, c.onPrimary, 96)}
            {face("MH", "sunny", c.secondaryContainer, c.onSecondaryContainer, 96)}
            {face("+3", "circle", c.surfaceContainerHighest, c.onSurfaceVariant, 96)}
          </div>
        </div>
      );
    }
    case "file-tree":
      return (
        <div style={col({ gap: 4, width: 460, padding: 20, borderRadius: 36, backgroundColor: c.surfaceContainerLow })}>
          {["src", "components", "file-tree.tsx", "button.tsx", "app.tsx"].map((label, i) => (
            <div key={label} style={row({ gap: 16, height: 62, paddingLeft: [18, 54, 90, 90, 54][i], borderRadius: 24, backgroundColor: i === 2 ? c.secondaryContainer : c.surfaceContainerLow, color: i === 2 ? c.onSecondaryContainer : c.onSurface, ...mono(24) })}>
              <svg width="32" height="32" viewBox="0 0 24 24">
                {i < 2 ? <path fill={c.primary} d="M2 4h8l3 3h9v13H2Z" /> : <path fill="none" stroke={c.tertiary} strokeWidth="2" d="m7 7-5 5 5 5M17 7l5 5-5 5M14 4l-4 16" />}
              </svg>
              <span>{label}</span>
            </div>
          ))}
        </div>
      );
    case "breadcrumb":
      return (
        <div style={row({ gap: 10, padding: "28px 34px", borderRadius: 30, backgroundColor: c.surfaceContainerLow, ...display(30, 600) })}>
          {["Home", "Docs", "Breadcrumb"].map((label, i) => (
            <div key={label} style={row({ gap: 10 })}>
              {i > 0 && <Glyph name="triangle" size={20} color={c.outline} rotate={90} />}
              <span style={{ color: i === 2 ? c.onSurface : c.onSurfaceVariant }}>{label}</span>
            </div>
          ))}
        </div>
      );
    case "calendar": {
      return (
        <div style={col({ gap: 16, width: 470, padding: 28, borderRadius: 36, backgroundColor: c.surfaceContainerHigh, boxShadow: "0 18px 50px rgba(0,0,0,0.14)" })}>
          <span style={{ ...display(24, 600), color: c.onSurfaceVariant }}>December 2026</span>
          <div style={{ display: "flex", flexWrap: "wrap", width: 414 }}>
            {december.map(({ d, out, text }) => {
              const inRange = d >= 20 && d <= 24;
              const end = d === 20 || d === 24;
              return (
                <div key={d} style={row({ position: "relative", justifyContent: "center", width: 59, height: 52 })}>
                  {inRange && <div style={{ position: "absolute", left: d === 20 ? 30 : 0, top: 3, width: end ? 30 : 60, height: 46, backgroundColor: c.secondaryContainer }} />}
                  {end && <Shape name="cookie-12" size={54} color={c.primary} x={3} y={-1} />}
                  <span style={{ ...body(out ? 16 : 20), color: end ? c.onPrimary : out ? c.outline : inRange ? c.onSecondaryContainer : c.onSurface }}>{text}</span>
                </div>
              );
            })}
          </div>
        </div>
      );
    }
    case "date-picker":
      return (
        <div style={col({ gap: 20, width: 440 })}>
          <div style={row({ gap: 10 })}>
            {["Dec", "24", "2026"].map((part, i) => (
              <div key={part} style={row({ justifyContent: "center", height: 84, width: [126, 142, 152][i], borderRadius: i === 1 ? 42 : 20, backgroundColor: i === 1 ? c.primaryContainer : c.surfaceContainerHighest, color: i === 1 ? c.onPrimaryContainer : c.onSurface, ...display(42, 600) })}>
                {part}
              </div>
            ))}
          </div>
          <div style={{ display: "flex", position: "relative", width: 440, height: 364, padding: "26px 20px", flexWrap: "wrap" }}>
            <svg width={440} height={364} viewBox="0 0 440 364" style={{ position: "absolute", left: 0, top: 0 }}>
              <path d={ripples(440, 364, 48, 7)} fill={c.primaryContainer} />
            </svg>
            {[...["S", "M", "T", "W", "T", "F", "S"].map((text) => ({ d: 0, out: false, text })), ...december].map(({ d, out, text }, i) => (
              <div key={i} style={row({ position: "relative", justifyContent: "center", width: 57, height: 52 })}>
                {d === 24 && <Shape name="cookie-12" size={60} color={c.onPrimaryContainer} x={-1} y={-4} />}
                <span style={{ ...body(out ? 16 : 21), color: d === 24 ? c.primaryContainer : c.onPrimaryContainer }}>{text}</span>
              </div>
            ))}
          </div>
        </div>
      );
    case "time-picker": {
      const spot = (hour: number, r: number) => {
        const a = (hour * Math.PI) / 6;
        return { x: 210 + r * Math.sin(a), y: 210 - r * Math.cos(a) };
      };
      const hand = (hour: number, from: number, to: number, width: number, opacity: number) => {
        const [a, b] = [spot(hour, from), spot(hour, to)];
        return <path d={`M ${a.x} ${a.y} L ${b.x} ${b.y}`} stroke={c.onPrimaryContainer} strokeWidth={width} strokeLinecap="round" opacity={opacity} fill="none" />;
      };
      const handle = spot(7, 150);
      return (
        <div style={{ display: "flex", position: "relative", width: 420, height: 420 }}>
          <Shape name="cookie-12" size={420} color={c.primaryContainer} x={0} y={0} />
          <svg width={420} height={420} viewBox="0 0 420 420" style={{ position: "absolute", left: 0, top: 0 }}>
            {hand(2, 52, 118, 9, 0.35)}
            {hand(7, 52, 140, 12, 1)}
          </svg>
          {Array.from({ length: 12 }, (_, i) => i + 1)
            .filter((hour) => hour !== 7)
            .map((hour) => (
              <div key={hour} style={row({ position: "absolute", left: spot(hour, 150).x - 30, top: spot(hour, 150).y - 20, width: 60, height: 40, justifyContent: "center", color: c.onPrimaryContainer, ...body(28) })}>
                {hour}
              </div>
            ))}
          <Shape name="cookie-7" size={84} color={c.onPrimaryContainer} x={handle.x - 42} y={handle.y - 42} rotate={30} />
          <div style={row({ position: "absolute", left: handle.x - 30, top: handle.y - 24, width: 60, height: 48, justifyContent: "center", color: c.primaryContainer, ...display(32) })}>7</div>
          <Shape name="sunny" size={74} color={c.tertiaryFixedDim} x={173} y={173} />
        </div>
      );
    }
    case "carousel":
      return (
        <div style={row({ gap: 12, width: 540, height: 300 })}>
          {[p.primary[70], p.tertiary[70], p.secondary[70]].map((tone, i) => (
            <div key={i} style={row({ justifyContent: "center", width: [300, 160, 56][i], height: 300, borderRadius: 32, backgroundColor: tone })}>
              <Glyph name={(["sunny", "flower", "clover-4"] as const)[i]!} size={[140, 90, 36][i]!} color={c.surface} />
            </div>
          ))}
        </div>
      );
    case "chart": {
      const bars: Array<[number, number]> = [
        [108, 66],
        [144, 86],
        [124, 98],
        [194, 128],
        [168, 112],
      ];
      return (
        <div style={col({ width: 520, padding: 30, gap: 22, borderRadius: 32, border: `3px solid ${c.outlineVariant}`, backgroundColor: c.surface })}>
          <div style={row({ justifyContent: "space-between" })}>
            <div style={row({ gap: 12 })}>
              <div style={row({ gap: 8, padding: "8px 16px", borderRadius: 99, backgroundColor: c.surfaceContainerHigh, ...display(20, 600), color: c.onSurface })}>
                <Glyph name="circle" size={14} color={c.primary} />
                <span>Revenue</span>
              </div>
              <div style={row({ gap: 8, padding: "8px 16px", borderRadius: 99, backgroundColor: c.surfaceContainerHigh, ...display(20, 600), color: c.onSurface })}>
                <Glyph name="clover-4" size={14} color={c.tertiary} />
                <span>Expenses</span>
              </div>
            </div>
            <div style={row({ padding: "8px 16px", borderRadius: 16, backgroundColor: c.secondaryContainer, ...mono(18), color: c.onSecondaryContainer })}>
              +24.8%
            </div>
          </div>
          <div style={row({ alignItems: "flex-end", justifyContent: "space-between", height: 210, padding: "0 10px", borderBottom: `2px solid ${c.outlineVariant}` })}>
            {bars.map(([a, b], i) => (
              <div key={i} style={row({ alignItems: "flex-end", gap: 8, height: 210, paddingBottom: 0 })}>
                <div style={{ display: "flex", width: 32, height: a, borderRadius: "14px 14px 4px 4px", backgroundColor: c.primary, opacity: i === 3 ? 1 : 0.85 }} />
                <div style={{ display: "flex", width: 32, height: b, borderRadius: "14px 14px 4px 4px", backgroundColor: c.tertiary, opacity: i === 3 ? 1 : 0.85 }} />
              </div>
            ))}
          </div>
        </div>
      );
    }
    case "code-block":
      return (
        <div style={col({ width: 520, borderRadius: 26, backgroundColor: c.surfaceContainerHigh, overflow: "hidden" })}>
          <div style={row({ height: 72, padding: "0 14px", gap: 8, borderBottom: `2px solid ${c.outlineVariant}` })}>
            {["save.tsx", "globals.css", "expressive.json"].map((tab, i) => (
              <div key={tab} style={row({ gap: 8, height: 46, padding: "0 16px", borderRadius: 23, backgroundColor: i === 0 ? c.secondaryContainer : "transparent", ...mono(19), color: i === 0 ? c.onSecondaryContainer : c.onSurfaceVariant })}>
                <Glyph name={(["square", "circle", "pill"] as const)[i]!} size={18} color={i === 0 ? c.onSecondaryContainer : c.onSurfaceVariant} />
                {tab}
              </div>
            ))}
          </div>
          <div style={col({ padding: "22px 26px", gap: 10, ...mono(22) })}>
            {[
              ["1", "<Button onClick={save}>", c.primary],
              ["2", "  Save changes", c.onSurface],
              ["3", "</Button>", c.primary],
            ].map(([n, text, color]) => (
              <div key={n} style={row({ gap: 22 })}>
                <span style={{ color: c.outline }}>{n}</span>
                <span style={{ color, whiteSpace: "pre" }}>{text}</span>
              </div>
            ))}
          </div>
        </div>
      );
    case "select":
      return (
        <div style={col({ width: 440, gap: 12, color: c.onSurface })}>
          <span style={display(25, 600)}>Labels</span>
          <div style={row({ gap: 10, padding: "16px 20px", borderRadius: 22, backgroundColor: c.surfaceContainer, border: `3px solid ${c.primary}` })}>
            {["Design", "Frontend"].map((label) => (
              <span key={label} style={{ ...body(24), padding: "6px 16px", borderRadius: 14, backgroundColor: c.secondaryContainer, color: c.onSecondaryContainer }}>{label}</span>
            ))}
            <svg width="30" height="30" viewBox="0 0 24 24" style={{ marginLeft: "auto" }}>
              <path d="m6 15 6-6 6 6" stroke={c.primary} strokeWidth={2} strokeLinecap="round" fill="none" />
            </svg>
          </div>
          <div style={col({ padding: 10, gap: 4, borderRadius: 24, backgroundColor: c.surfaceContainer, boxShadow: "0 12px 30px rgba(0,0,0,0.14)" })}>
            {["Design", "Frontend", "Mobile"].map((label, i) => (
              <div key={label} style={row({ height: 66, padding: "0 22px", justifyContent: "space-between", borderRadius: 18, backgroundColor: i < 2 ? c.secondaryContainer : "transparent", ...body(28), color: i < 2 ? c.onSecondaryContainer : c.onSurface })}>
                <span>{label}</span>
                {i < 2 && <Icon name="mark" size={30} color={c.onSecondaryContainer} />}
              </div>
            ))}
          </div>
        </div>
      );
    case "combobox":
      return (
        <div style={col({ width: 440, gap: 12, color: c.onSurface })}>
          <span style={display(25, 600)}>Country</span>
          <div style={row({ gap: 4, height: 76, padding: "0 20px", borderRadius: 22, backgroundColor: c.surfaceContainer, border: `3px solid ${c.primary}` })}>
            <span style={body(28)}>Ne</span>
            <div style={{ width: 3, height: 34, backgroundColor: c.primary }} />
            <svg width="30" height="30" viewBox="0 0 24 24" style={{ marginLeft: "auto" }}>
              <path d="m6 15 6-6 6 6" stroke={c.primary} strokeWidth={2} strokeLinecap="round" fill="none" />
            </svg>
          </div>
          <div style={col({ padding: 10, gap: 4, borderRadius: 24, backgroundColor: c.surfaceContainer, boxShadow: "0 12px 30px rgba(0,0,0,0.14)" })}>
            {["Nepal", "Netherlands", "New Zealand"].map((label, i) => (
              <div key={label} style={row({ height: 66, padding: "0 22px", justifyContent: "space-between", borderRadius: 18, backgroundColor: i === 0 ? c.secondaryContainer : "transparent", ...body(28), color: i === 0 ? c.onSecondaryContainer : c.onSurface })}>
                <span>{label}</span>
                {i === 0 && <Icon name="mark" size={30} color={c.onSecondaryContainer} />}
              </div>
            ))}
          </div>
        </div>
      );
    case "number-field":
      return (
        <div style={row({ width: 460, height: 124, padding: "0 20px 0 36px", justifyContent: "space-between", borderRadius: 30, backgroundColor: c.surfaceContainer, border: `4px solid ${c.primary}`, color: c.onSurface })}>
          <div style={col({ gap: 2 })}>
            <span style={{ ...body(24), color: c.primary }}>Quantity</span>
            <span style={display(44, 600)}>7</span>
          </div>
          <div style={row({ gap: 12 })}>
            {["M5 12h14", "M12 5v14M5 12h14"].map((d, i) => (
              <div key={d} style={row({ width: 76, height: 76, justifyContent: "center", borderRadius: i ? 22 : 38, backgroundColor: i ? c.primary : c.secondaryContainer })}>
                <svg width="38" height="38" viewBox="0 0 24 24">
                  <path d={d} stroke={i ? c.onPrimary : c.onSecondaryContainer} strokeWidth={2.4} strokeLinecap="round" fill="none" />
                </svg>
              </div>
            ))}
          </div>
        </div>
      );
    case "pagination":
      return (
        <div style={row({ gap: 8 })}>
          {["‹", "1", "…", "5", "6", "7", "…", "20", "›"].map((label, i) => (
            <div key={i} style={row({ justifyContent: "center", minWidth: 46, height: 56, padding: "0 6px", borderRadius: 32, backgroundColor: label === "6" ? c.secondaryContainer : "transparent", ...display(28, 600), color: label === "6" ? c.onSecondaryContainer : c.onSurfaceVariant })}>
              {label}
            </div>
          ))}
        </div>
      );
    case "sidebar":
      return (
        <div style={row({ width: 540, height: 400, alignItems: "stretch", borderRadius: 36, overflow: "hidden", border: `3px solid ${c.outlineVariant}`, backgroundColor: c.surface })}>
          <div style={col({ width: 220, padding: 18, gap: 6, backgroundColor: c.surfaceContainerLow })}>
            <div style={row({ gap: 12, padding: "6px 10px 16px" })}>
              <Glyph name="cookie-9" size={34} color={c.primary} />
              <span style={{ ...display(24, 600), color: c.onSurface }}>Mail</span>
            </div>
            {["Inbox", "Starred", "Sent", "Drafts"].map((label, i) => (
              <div key={label} style={row({ gap: 14, height: 56, padding: "0 18px", borderRadius: 28, backgroundColor: i === 0 ? c.secondaryContainer : "transparent", ...display(22, 600), color: i === 0 ? c.onSecondaryContainer : c.onSurfaceVariant })}>
                <Glyph name={(["circle", "sunny", "triangle", "gem"] as const)[i]!} size={24} color={i === 0 ? c.onSecondaryContainer : c.onSurfaceVariant} />
                {label}
              </div>
            ))}
          </div>
          <div style={col({ width: 84, padding: "18px 0", gap: 10, alignItems: "center", backgroundColor: c.surfaceContainer })}>
            {(["cookie-9", "circle", "sunny", "triangle", "gem"] as const).map((shape, i) => (
              <div key={shape} style={row({ justifyContent: "center", width: 56, height: i === 0 ? 50 : 40, borderRadius: 20, backgroundColor: i === 1 ? c.secondaryContainer : "transparent" })}>
                <Glyph name={shape} size={i === 0 ? 30 : 24} color={i === 0 ? c.primary : i === 1 ? c.onSecondaryContainer : c.onSurfaceVariant} />
              </div>
            ))}
          </div>
          <div style={col({ flex: 1, padding: 22, gap: 12 })}>
            {[0, 1, 2, 3].map((i) => (
              <div key={i} style={{ display: "flex", height: 52, borderRadius: 16, backgroundColor: c.surfaceContainerLow }} />
            ))}
          </div>
        </div>
      );
    case "scroll-area":
      return (
        <div style={row({ width: 460, height: 400, padding: 18, gap: 14, alignItems: "stretch", borderRadius: 32, backgroundColor: c.surfaceContainerLow })}>
          <div style={col({ flex: 1, gap: 6 })}>
            {["Track 12", "Track 13", "Track 14", "Track 15", "Track 16"].map((label, i) => (
              <div key={label} style={row({ gap: 18, height: 64, padding: "0 16px", borderRadius: 16, opacity: i === 0 || i === 4 ? 0.35 : 1, ...body(26), color: c.onSurface })}>
                <span style={{ ...body(22), color: c.onSurfaceVariant }}>{12 + i}</span>
                {label}
              </div>
            ))}
          </div>
          <div style={col({ width: 12, padding: "40px 0", justifyContent: "flex-start" })}>
            <div style={{ display: "flex", width: 12, height: 140, borderRadius: 6, backgroundColor: c.onSurfaceVariant }} />
          </div>
        </div>
      );
    case "popover":
      return (
        <div style={col({ gap: 18, alignItems: "flex-start" })}>
          <div style={col({ width: 440, padding: "28px 30px", gap: 12, borderRadius: 28, backgroundColor: c.surfaceContainer, boxShadow: "0 16px 40px rgba(0,0,0,0.18)" })}>
            <span style={{ ...display(32, 600), color: c.onSurface }}>Share this page</span>
            <span style={{ ...body(24), color: c.onSurfaceVariant }}>Anyone with the link can view it.</span>
            <div style={row({ height: 64, marginTop: 8, padding: "0 20px", borderRadius: 8, border: `2px solid ${c.outline}`, ...mono(20), color: c.onSurface })}>expressive.dev/s/a8f2</div>
          </div>
          <div style={row({ marginLeft: 40, gap: 12 })}>
            <Pill label="Share" bg={c.secondaryContainer} fg={c.onSecondaryContainer} height={72} size={28} />
          </div>
        </div>
      );
    case "conversation":
      return (
        <div style={col({ width: 500, gap: 22, padding: 26, borderRadius: 36, backgroundColor: c.surfaceContainerLow })}>
          <div style={row({ justifyContent: "flex-end" })}>
            <div style={row({ padding: "18px 24px", borderRadius: "24px 6px 24px 24px", backgroundColor: c.secondaryContainer, ...body(24), color: c.onSecondaryContainer })}>What are springs?</div>
          </div>
          <div style={row({ gap: 16, alignItems: "flex-start" })}>
            <Glyph name="soft-burst" size={44} color={c.tertiaryContainer} />
            <div style={col({ flex: 1, gap: 10, paddingTop: 6 })}>
              {[1, 0.92, 0.7].map((w, i) => (
                <div key={i} style={{ display: "flex", width: `${w * 100}%`, height: 16, borderRadius: 8, backgroundColor: c.onSurfaceVariant, opacity: 0.45 }} />
              ))}
            </div>
          </div>
          <div style={row({ justifyContent: "center" })}>
            <div style={row({ justifyContent: "center", width: 64, height: 64, borderRadius: 32, backgroundColor: c.secondaryContainer, boxShadow: "0 8px 20px rgba(0,0,0,0.16)" })}>
              <Glyph name="triangle" size={26} color={c.onSecondaryContainer} rotate={180} />
            </div>
          </div>
        </div>
      );
    case "message":
      return (
        <div style={col({ width: 500, gap: 26 })}>
          <div style={row({ justifyContent: "flex-end" })}>
            <div style={row({ padding: "20px 26px", borderRadius: "28px 6px 28px 28px", backgroundColor: c.secondaryContainer, ...body(26), color: c.onSecondaryContainer })}>How should a press feel?</div>
          </div>
          <div style={row({ gap: 18, alignItems: "flex-start" })}>
            <Glyph name="soft-burst" size={48} color={c.tertiaryContainer} />
            <div style={col({ flex: 1, gap: 10, ...body(26), color: c.onSurface })}>
              <span>Springy, with a little</span>
              <div style={row({ gap: 10 })}>
                <span>overshoot</span>
                <div style={{ display: "flex", width: 18, height: 18, borderRadius: 9, backgroundColor: c.tertiary }} />
              </div>
              <div style={row({ gap: 16, marginTop: 10 })}>
                {(["square", "heart", "circle"] as const).map((shape) => (
                  <Glyph key={shape} name={shape} size={24} color={c.onSurfaceVariant} />
                ))}
              </div>
            </div>
          </div>
        </div>
      );
    case "prompt-input":
      return (
        <div style={col({ width: 540, gap: 22, padding: "30px 26px 22px", borderRadius: 40, backgroundColor: c.surfaceContainerHigh })}>
          <span style={{ ...body(30), color: c.onSurfaceVariant, paddingLeft: 8 }}>Ask anything</span>
          <div style={row({ justifyContent: "space-between" })}>
            <div style={row({ gap: 12 })}>
              <div style={row({ justifyContent: "center", width: 56, height: 56, borderRadius: 28 })}>
                <Glyph name="pill" size={30} color={c.onSurfaceVariant} rotate={45} />
              </div>
              <div style={row({ gap: 10, height: 56, padding: "0 20px", borderRadius: 28, backgroundColor: c.secondaryContainer, ...display(22, 600), color: c.onSecondaryContainer })}>
                Gemini 4 Neon
                <Glyph name="triangle" size={16} color={c.onSecondaryContainer} rotate={180} />
              </div>
            </div>
            <div style={row({ gap: 14 })}>
              <div style={row({ justifyContent: "center", width: 64, height: 64, borderRadius: 32, backgroundColor: c.primary })}>
                <Glyph name="triangle" size={28} color={c.onPrimary} />
              </div>
              <div style={row({ justifyContent: "center", width: 64, height: 64, borderRadius: 18, backgroundColor: c.primary })}>
                <Glyph name="square" size={24} color={c.onPrimary} />
              </div>
            </div>
          </div>
        </div>
      );
    case "model-selector": {
      const bars = (level: number) => (
        <div style={row({ gap: 3, alignItems: "flex-end" })}>
          {[7, 13, 19, 25].map((height, i) => (
            <div key={height} style={{ width: 5, height, borderRadius: 4, backgroundColor: c.onSurface, opacity: i <= level ? 1 : 0.22 }} />
          ))}
        </div>
      );
      return (
        <div style={col({ gap: 14, alignItems: "flex-end", color: c.onSurface })}>
          <div style={col({ width: 310, padding: 10, gap: 4, borderRadius: 24, backgroundColor: c.surfaceContainer, boxShadow: "0 12px 30px rgba(0,0,0,0.14)" })}>
            <span style={{ padding: "12px 18px", ...body(20), color: c.onSurfaceVariant }}>Reasoning effort</span>
            {["Low", "Medium", "High", "Max"].map((label, i) => (
              <div key={label} style={row({ gap: 18, padding: "12px 18px", borderRadius: 16, backgroundColor: i === 2 ? c.secondaryContainer : "transparent" })}>
                {bars(i)}
                <span style={{ flex: 1, ...display(24, 600) }}>{label}</span>
                {i === 2 && <svg width="24" height="24" viewBox="0 0 24 24"><path d="M4 12l5 5L20 6" stroke={c.onSecondaryContainer} strokeWidth={3} fill="none" /></svg>}
              </div>
            ))}
          </div>
          <div style={row({ gap: 14, height: 68, padding: "0 24px", borderRadius: 34, backgroundColor: c.surfaceContainer, ...display(24, 600) })}>
            <Glyph name="flower" size={28} color={c.primary} />
            Claude Opus 5.5
            <div style={{ width: 2, height: 26, backgroundColor: c.onSurfaceVariant, opacity: 0.35 }} />
            {bars(2)}
            High
          </div>
        </div>
      );
    }
    case "voice-orb": {
      const fog = readFileSync(join(process.cwd(), "lib/og/voice-orb.png"), "base64");
      return (
        <div style={row({ width: 430, height: 430, borderRadius: 72, backgroundColor: "#0a0b10" })}>
          <img alt="" src={`data:image/png;base64,${fog}`} width={430} height={430} />
        </div>
      );
    }
    case "agent-swarm":
    case "conversation-branch":
      return (
        <div style={row({ width: 500 })}>
          <Glyph name="sunny" size={88} color={c.primary} />
          <svg width="100" height="300" viewBox="0 0 100 300">
            {[45, 150, 255].map((y) => <path key={y} d={`M0 150C64 150 36 ${y} 100 ${y}`} stroke={c.tertiary} strokeWidth={5} fill="none" />)}
          </svg>
          <div style={col({ gap: 15 })}>
            {(name === "agent-swarm" ? ["Types", "Tests", "Accessibility"] : ["First reply", "New branch", "Alternative"]).map((label, i) => (
              <div key={label} style={row({ width: 295, height: 90, padding: 18, gap: 16, borderRadius: 28, backgroundColor: i === 1 ? c.tertiaryContainer : c.surfaceContainerHigh })}>
                <Glyph name={i === 0 ? "flower" : i === 1 ? "clover-4" : "gem"} size={42} color={c.tertiary} />
                <span style={{ ...display(26), color: i === 1 ? c.onTertiaryContainer : c.onSurface }}>{label}</span>
              </div>
            ))}
          </div>
        </div>
      );
    case "context-meter":
      return (
        <div style={col({ width: 470, gap: 22, padding: 36, borderRadius: 32, backgroundColor: c.surfaceContainerLow })}>
          <span style={{ ...display(44), color: c.onSurface }}>Context</span>
          <div style={row({ height: 32, gap: 4 })}>
            {[c.primary, c.tertiary, c.secondary, c.outlineVariant].map((color, i) => (
              <div key={i} style={{ width: [90, 155, 55, 86][i], height: 32, borderRadius: 8, backgroundColor: color }} />
            ))}
          </div>
          <span style={{ ...body(26), color: c.onSurfaceVariant }}>8,750 tokens left</span>
        </div>
      );
    case "live-transcript":
      return (
        <div style={col({ width: 474, gap: 18, borderRadius: 36, padding: 22, backgroundColor: c.surfaceContainerLow })}>
          <div style={row({ gap: 4, height: 120 })}>
            {Array.from({ length: 39 }, (_, i) => (
              <div key={i} style={{ width: 7, borderRadius: 6, height: 14 + Math.abs(Math.sin(i * .72) * Math.cos(i * .13)) * 106, backgroundColor: i < 17 ? c.primary : c.outlineVariant }} />
            ))}
          </div>
          <span style={{ ...mono(19), color: c.primary }}>Ari · 0:04</span>
          <span style={{ ...display(26), color: c.onSurface }}>Listen for the ferry bell.</span>
        </div>
      );
    case "model-arena":
    case "checkpoint":
    case "generative-diff":
    case "inline-assistant":
    case "ai-memory": {
      const [heading, first, second, action] = ({
        "model-arena": ["Choose an answer", "Atlas · The Salt Path", "Cove · Between the Bells", "Choose"],
        checkpoint: ["Version history", "09:15   First draft", "10:04   Audio edition", "Restore"],
        "generative-diff": ["Suggested edits", "−  A walk by the sea", "+  From pier to lighthouse", "Accept"],
        "inline-assistant": ["Select a passage", "The ferry leaves at dawn.", "It sets off at first light.", "Apply edit"],
        "ai-memory": ["Memory", "Use a warm tone", "Show distances in km", "Edit"],
      } as const)[name];
      return (
        <div style={col({ width: 480, gap: 12, borderRadius: 36, padding: 24, backgroundColor: c.surfaceContainerLow })}>
          <span style={{ ...display(29), color: c.onSurface, marginBottom: 8 }}>{heading}</span>
          <span style={{ ...body(24), padding: 18, borderRadius: 20, color: c.onSurface, backgroundColor: c.surfaceContainerHighest }}>{first}</span>
          <span style={{ ...body(24), padding: 18, borderRadius: 20, color: c.onTertiaryContainer, backgroundColor: c.tertiaryContainer }}>{second}</span>
          <div style={row({ justifyContent: "flex-end" })}><Pill label={action} bg={c.primary} fg={c.onPrimary} /></div>
        </div>
      );
    }
    case "voice-input":
      return (
        <div style={row({ gap: 22 })}>
          {(["circle", "cookie-9", "soft-burst"] as const).map((shape, i) => (
            <div key={shape} style={{ display: "flex", position: "relative", width: 134 + i * 18, height: 134 + i * 18, alignItems: "center", justifyContent: "center" }}>
              <svg width={134 + i * 18} height={134 + i * 18} viewBox="0 0 100 100" style={{ position: "absolute", left: 0, top: 0 }}>
                <path d={shapePaths[shape]} fill={c.tertiaryContainer} />
              </svg>
              <div style={col({ alignItems: "center", gap: 4 })}>
                <div style={{ display: "flex", width: 26, height: 44, borderRadius: 13, backgroundColor: c.onTertiaryContainer }} />
                <div style={{ display: "flex", width: 6, height: 14, backgroundColor: c.onTertiaryContainer }} />
              </div>
            </div>
          ))}
        </div>
      );
    case "collapsible":
      return (
        <div style={col({ width: 470, borderRadius: 28, backgroundColor: c.surfaceContainerLow, border: `2px solid ${c.outlineVariant}`, overflow: "hidden" })}>
          <div style={row({ justifyContent: "space-between", height: 84, padding: "0 28px" })}>
            <span style={{ ...display(26, 600), color: c.onSurface }}>Model parameters</span>
            <span style={{ ...body(22), color: c.primary }}>Hide</span>
          </div>
          <div style={col({ gap: 12, padding: "20px 28px 26px", borderTop: `2px solid ${c.outlineVariant}`, ...body(22), color: c.onSurfaceVariant })}>
            <div style={row({ justifyContent: "space-between" })}>
              <span>Temperature</span>
              <span style={{ ...mono(22), color: c.onSurface }}>0.4</span>
            </div>
            <div style={row({ justifyContent: "space-between" })}>
              <span>Max tokens</span>
              <span style={{ ...mono(22), color: c.onSurface }}>4,096</span>
            </div>
          </div>
        </div>
      );
    case "preview-card":
      return (
        <div style={col({ width: 460, gap: 18, alignItems: "flex-start" })}>
          <div style={col({ width: 420, gap: 10, padding: "22px 26px", borderRadius: 28, backgroundColor: c.surfaceContainerHigh, border: `2px solid ${c.outlineVariant}`, boxShadow: "0 16px 40px rgba(0,0,0,0.16)" })}>
            <div style={row({ gap: 10, ...body(19), color: c.onSurfaceVariant })}>
              <Glyph name="flower" size={24} color={c.primary} />
              <span>m3.material.io</span>
            </div>
            <span style={{ ...display(26, 600), color: c.onSurface }}>Material 3 Expressive</span>
            <span style={{ ...body(20), color: c.onSurfaceVariant }}>Dynamic color roles, springs and 35 morphing shapes.</span>
          </div>
          <div style={row({ gap: 10, paddingLeft: 18, ...body(26), color: c.onSurface })}>
            <span>Built on</span>
            <span style={{ color: c.primary, textDecoration: "underline" }}>Material 3</span>
          </div>
        </div>
      );
    case "skeleton":
      return (
        <div style={col({ width: 480, gap: 24 })}>
          <div style={row({ gap: 18, padding: 24, borderRadius: 28, backgroundColor: c.surfaceContainerLow, border: `2px solid ${c.outlineVariant}`, alignItems: "flex-start" })}>
            <div style={{ display: "flex", width: 64, height: 64, borderRadius: 32, backgroundColor: c.surfaceContainerHighest }} />
            <div style={col({ flex: 1, gap: 12 })}>
              <div style={{ display: "flex", width: "45%", height: 22, borderRadius: 8, backgroundColor: c.surfaceContainerHighest }} />
              <div style={{ display: "flex", width: "100%", height: 18, borderRadius: 8, backgroundColor: c.surfaceContainerHighest }} />
              <div style={{ display: "flex", width: "75%", height: 18, borderRadius: 8, backgroundColor: c.surfaceContainerHighest }} />
            </div>
          </div>
          <div style={row({ gap: 12, padding: "14px 22px", borderRadius: 99, backgroundColor: c.tertiaryContainer })}>
            <Glyph name="soft-burst" size={26} color={c.onTertiaryContainer} />
            <span style={{ ...display(24, 600), color: c.onTertiaryContainer }}>Synthesizing tokens…</span>
          </div>
        </div>
      );
    case "chain-of-thought":
      return (
        <div style={col({ width: 460, padding: 32, borderRadius: 36, backgroundColor: c.surfaceContainerLowest })}>
          <div style={row({ justifyContent: "space-between", marginBottom: 12 })}>
            <span style={{ ...display(30), color: c.onSurface }}>Research activity</span>
            <span style={{ ...mono(20), color: c.onSurfaceVariant }}>4.2s</span>
          </div>
          {["Searched the docs", "Read 2 sources", "Checked the API"].map((text, i) => (
            <div key={text} style={row({ gap: 20 })}>
              <div style={col({ alignItems: "center" })}>
                <div style={{ display: "flex", height: 20, width: 3, backgroundColor: i ? c.outlineVariant : "transparent" }} />
                <Icon name="mark" size={28} color={c.primary} />
                <div style={{ display: "flex", height: 20, width: 3, backgroundColor: i === 2 ? "transparent" : c.outlineVariant }} />
              </div>
              <span style={{ ...body(26), color: c.onSurface }}>{text}</span>
            </div>
          ))}
        </div>
      );
    case "reasoning":
      return (
        <div style={col({ width: 480, gap: 16 })}>
          <div style={row({ gap: 14, padding: "14px 22px", borderRadius: 22, backgroundColor: c.tertiaryContainer, alignSelf: "flex-start" })}>
            <Glyph name="soft-burst" size={30} color={c.onTertiaryContainer} />
            <span style={{ ...display(26, 600), color: c.onTertiaryContainer }}>Thinking… 4s</span>
          </div>
          <div style={col({ gap: 10, paddingLeft: 24, borderLeft: `5px solid ${c.tertiary}`, ...body(22), color: c.onSurfaceVariant })}>
            <span>Checking AA contrast across light and dark roles.</span>
            <span>Mapping active AI states onto the tertiary palette.</span>
          </div>
        </div>
      );
    case "tool-call":
      return (
        <div style={col({ width: 500, borderRadius: 28, backgroundColor: c.surfaceContainerLow, border: `2px solid ${c.tertiary}`, overflow: "hidden" })}>
          <div style={row({ justifyContent: "space-between", padding: "18px 24px", gap: 12 })}>
            <div style={row({ gap: 12 })}>
              <Glyph name="soft-burst" size={28} color={c.tertiary} />
              <span style={{ ...mono(22), color: c.onSurface }}>generate_theme</span>
            </div>
            <div style={row({ padding: "6px 14px", borderRadius: 99, backgroundColor: c.tertiaryContainer, ...body(18), color: c.onTertiaryContainer })}>
              Needs approval
            </div>
          </div>
          <div style={row({ justifyContent: "space-between", padding: "16px 24px", borderTop: `2px solid ${c.outlineVariant}`, backgroundColor: c.surfaceContainer })}>
            <span style={{ ...body(20), color: c.onSurface }}>Allow this tool to run?</span>
            <div style={row({ gap: 10 })}>
              <Pill label="Deny" bg="transparent" fg={c.onSurfaceVariant} border={c.outlineVariant} height={46} size={20} />
              <Pill label="Approve" bg={c.primary} fg={c.onPrimary} height={46} size={20} />
            </div>
          </div>
        </div>
      );
    case "sources":
      return (
        <div style={col({ width: 490, gap: 18 })}>
          <div style={row({ gap: 10, flexWrap: "wrap", ...body(24), color: c.onSurface })}>
            <span>Dynamic HCT roles</span>
            <div style={row({ justifyContent: "center", width: 36, height: 36, borderRadius: 18, backgroundColor: c.tertiaryContainer, ...display(20, 600), color: c.onTertiaryContainer })}>1</div>
            <span>and Base UI primitives</span>
            <div style={row({ justifyContent: "center", width: 36, height: 36, borderRadius: 18, backgroundColor: c.tertiaryContainer, ...display(20, 600), color: c.onTertiaryContainer })}>2</div>
          </div>
          <div style={row({ gap: 12 })}>
            {[
              ["1", "Color roles", "m3.material.io"],
              ["2", "Preview Card", "base-ui.com"],
            ].map(([n, title, host]) => (
              <div key={n} style={col({ flex: 1, gap: 6, padding: "16px 18px", borderRadius: 20, backgroundColor: c.surfaceContainerLow, border: `2px solid ${c.outlineVariant}` })}>
                <div style={row({ gap: 8 })}>
                  <div style={row({ justifyContent: "center", width: 26, height: 26, borderRadius: 13, backgroundColor: c.tertiaryContainer, ...display(16, 600), color: c.onTertiaryContainer })}>{n}</div>
                  <span style={{ ...display(20, 600), color: c.onSurface }}>{title}</span>
                </div>
                <span style={{ ...body(17), color: c.onSurfaceVariant }}>{host}</span>
              </div>
            ))}
          </div>
        </div>
      );
    case "plan":
      return (
        <div style={col({ width: 480, borderRadius: 28, backgroundColor: c.surfaceContainerLow, border: `2px solid ${c.outlineVariant}`, overflow: "hidden" })}>
          <div style={row({ justifyContent: "space-between", padding: "18px 24px" })}>
            <span style={{ ...display(24, 600), color: c.onSurface }}>Ship AI components</span>
            <span style={{ ...mono(19), padding: "4px 12px", borderRadius: 99, backgroundColor: c.surfaceContainerHigh, color: c.onSurfaceVariant }}>2 / 4</span>
          </div>
          <div style={{ display: "flex", height: 6, width: "100%", backgroundColor: c.surfaceContainerHighest }}>
            <div style={{ display: "flex", height: 6, width: "55%", backgroundColor: c.tertiary }} />
          </div>
          <div style={col({ gap: 10, padding: "16px 20px" })}>
            {[
              ["done", "Audit tokens & primitives"],
              ["running", "Build Plan and Artifact"],
              ["pending", "Verify axe-core checks"],
            ].map(([status, label]) => (
              <div key={label} style={row({ gap: 14, padding: "10px 14px", borderRadius: 16, backgroundColor: status === "running" ? c.tertiaryContainer : "transparent" })}>
                {status === "done" ? (
                  <div style={row({ justifyContent: "center", width: 26, height: 26, borderRadius: 13, backgroundColor: c.primary })}>
                    <Icon name="mark" size={18} color={c.onPrimary} />
                  </div>
                ) : status === "running" ? (
                  <Glyph name="soft-burst" size={26} color={c.onTertiaryContainer} />
                ) : (
                  <div style={{ display: "flex", width: 24, height: 24, borderRadius: 12, border: `3px solid ${c.outlineVariant}` }} />
                )}
                <span style={{ ...body(21), color: status === "running" ? c.onTertiaryContainer : status === "pending" ? c.onSurfaceVariant : c.onSurface }}>{label}</span>
              </div>
            ))}
          </div>
        </div>
      );
    case "artifact":
      return (
        <div style={col({ width: 490, borderRadius: 28, backgroundColor: c.surfaceContainerLow, border: `2px solid ${c.outlineVariant}`, overflow: "hidden" })}>
          <div style={row({ justifyContent: "space-between", padding: "16px 22px", borderBottom: `2px solid ${c.outlineVariant}` })}>
            <div style={row({ gap: 12 })}>
              <div style={row({ justifyContent: "center", width: 42, height: 42, borderRadius: 14, backgroundColor: c.tertiaryContainer })}>
                <Glyph name="soft-burst" size={24} color={c.onTertiaryContainer} />
              </div>
              <div style={col({ gap: 2 })}>
                <span style={{ ...display(22, 600), color: c.onSurface }}>WelcomeCard.tsx</span>
                <span style={{ ...body(16), color: c.onSurfaceVariant }}>React · v1</span>
              </div>
            </div>
            <div style={row({ gap: 8 })}>
              {["Preview", "Code"].map((tab, i) => (
                <div key={tab} style={row({ padding: "8px 16px", borderRadius: 99, backgroundColor: i === 0 ? c.secondaryContainer : "transparent", ...body(18), color: i === 0 ? c.onSecondaryContainer : c.onSurfaceVariant })}>
                  {tab}
                </div>
              ))}
            </div>
          </div>
          <div style={row({ gap: 16, margin: 22, padding: 22, borderRadius: 22, backgroundColor: c.tertiaryContainer })}>
            <Glyph name="flower" size={48} color={c.onTertiaryContainer} />
            <div style={col({ gap: 4 })}>
              <span style={{ ...display(22, 600), color: c.onTertiaryContainer }}>Seed theme ready</span>
              <span style={{ ...body(17), color: c.onTertiaryContainer }}>All 49 color roles synced.</span>
            </div>
          </div>
        </div>
      );
    case "ascii-brain":
      // Traced from the component at 34 rows, with a bar for each word.
      return (
        <div style={{ display: "flex", width: 480, height: 460, borderRadius: 48, overflow: "hidden" }}>
          <svg width={480} height={460} viewBox="0 0 480 460">
            <rect width={480} height={460} fill="#f6b3bd" />
            <g stroke="#3f0a1e" fill="none" transform="translate(0 6)">
              <path strokeWidth={4.5} opacity={0.3} d="M264.4 39.6h5.4M180.5 51.3h12.4M201.5 51.3h12.4M222.5 51.3h5.4M236.4 51.3h33.3M285.4 51.3h5.4M299.3 51.3h5.4M173.6 62.9h12.4M194.5 62.9h5.4M250.4 62.9h5.4M264.4 62.9h12.4M285.4 62.9h12.4M306.3 62.9h5.4M145.6 74.6h5.4M159.6 74.6h26.4M201.5 74.6h19.4M236.4 74.6h19.4M264.4 74.6h33.3M313.3 74.6h5.4M341.3 74.6h5.4M89.7 86.2h19.4M131.6 86.2h5.4M145.6 86.2h26.4M180.5 86.2h26.4M222.5 86.2h5.4M243.4 86.2h19.4M313.3 86.2h26.4M61.7 97.9h5.4M131.6 97.9h5.4M152.6 97.9h12.4M173.6 97.9h12.4M201.5 97.9h19.4M236.4 97.9h12.4M257.4 97.9h5.4M271.4 97.9h19.4M313.3 97.9h5.4M327.3 97.9h19.4M47.8 109.5h12.4M68.7 109.5h19.4M96.7 109.5h12.4M124.6 109.5h5.4M138.6 109.5h26.4M180.5 109.5h33.3M222.5 109.5h19.4M250.4 109.5h26.4M285.4 109.5h12.4M40.8 121.2h19.4M68.7 121.2h33.3M110.7 121.2h19.4M145.6 121.2h19.4M173.6 121.2h47.3M229.5 121.2h5.4M257.4 121.2h40.3M40.8 132.8h33.3M89.7 132.8h5.4M103.7 132.8h33.3M145.6 132.8h19.4M208.5 132.8h5.4M257.4 132.8h5.4M19.8 144.5h5.4M40.8 144.5h26.4M75.7 144.5h19.4M110.7 144.5h33.3M152.6 144.5h5.4M180.5 144.5h26.4M215.5 144.5h12.4M236.4 144.5h19.4M271.4 144.5h19.4M439.1 144.5h5.4M19.8 156.1h5.4M33.8 156.1h19.4M68.7 156.1h5.4M89.7 156.1h26.4M124.6 156.1h19.4M166.6 156.1h5.4M180.5 156.1h33.3M222.5 156.1h5.4M236.4 156.1h12.4M264.4 156.1h12.4M299.3 156.1h5.4M439.1 156.1h5.4M26.8 167.8h19.4M61.7 167.8h26.4M96.7 167.8h26.4M131.6 167.8h5.4M166.6 167.8h5.4M180.5 167.8h68.3M264.4 167.8h5.4M278.4 167.8h12.4M355.2 167.8h5.4M12.8 179.4h12.4M33.8 179.4h12.4M54.8 179.4h19.4M187.5 179.4h47.3M264.4 179.4h5.4M12.8 191.1h12.4M47.8 191.1h19.4M82.7 191.1h12.4M145.6 191.1h33.3M208.5 191.1h5.4M229.5 191.1h5.4M334.3 191.1h5.4M397.2 191.1h5.4M47.8 202.7h5.4M82.7 202.7h5.4M96.7 202.7h5.4M145.6 202.7h19.4M173.6 202.7h12.4M194.5 202.7h12.4M243.4 202.7h12.4M285.4 202.7h12.4M19.8 214.4h5.4M33.8 214.4h12.4M68.7 214.4h19.4M103.7 214.4h5.4M131.6 214.4h5.4M145.6 214.4h19.4M271.4 214.4h12.4M334.3 214.4h12.4M26.8 226h26.4M68.7 226h19.4M96.7 226h5.4M124.6 226h12.4M341.3 226h5.4M390.2 226h12.4M54.8 237.6h5.4M61.7 249.3h5.4M75.7 260.9h5.4M145.6 260.9h12.4M194.5 272.6h26.4M229.5 272.6h19.4M264.4 272.6h12.4M285.4 272.6h19.4M320.3 272.6h5.4M152.6 284.2h5.4M187.5 284.2h26.4M222.5 284.2h33.3M131.6 295.9h12.4M180.5 295.9h5.4M194.5 295.9h19.4M222.5 295.9h5.4M243.4 295.9h12.4M145.6 307.5h12.4M376.2 307.5h26.4M411.2 307.5h5.4M173.6 319.2h19.4M418.1 319.2h12.4M278.4 330.8h40.3M334.3 330.8h19.4M236.4 342.5h19.4M264.4 342.5h5.4M229.5 354.1h26.4M299.3 354.1h5.4M236.4 365.8h19.4M236.4 377.4h19.4M285.4 400.7h5.4" />
              <path strokeWidth={6} opacity={0.75} d="M250.4 39.6h5.4M292.4 51.3h5.4M152.6 62.9h5.4M201.5 62.9h5.4M257.4 62.9h5.4M320.3 62.9h12.4M334.3 74.6h5.4M348.3 74.6h5.4M117.6 86.2h5.4M264.4 86.2h5.4M285.4 86.2h5.4M299.3 86.2h12.4M369.2 86.2h5.4M82.7 97.9h26.4M145.6 97.9h5.4M187.5 97.9h12.4M348.3 97.9h5.4M362.2 97.9h5.4M110.7 109.5h5.4M299.3 109.5h5.4M327.3 109.5h5.4M341.3 109.5h19.4M397.2 109.5h5.4M236.4 121.2h5.4M166.6 132.8h5.4M187.5 132.8h5.4M215.5 132.8h12.4M264.4 132.8h5.4M341.3 132.8h5.4M264.4 144.5h5.4M306.3 144.5h26.4M348.3 144.5h5.4M376.2 144.5h5.4M390.2 144.5h12.4M418.1 144.5h5.4M12.8 156.1h5.4M250.4 156.1h5.4M292.4 156.1h5.4M306.3 156.1h5.4M355.2 156.1h5.4M390.2 156.1h12.4M432.1 156.1h5.4M19.8 167.8h5.4M138.6 167.8h5.4M159.6 167.8h5.4M271.4 167.8h5.4M299.3 167.8h12.4M334.3 167.8h5.4M348.3 167.8h5.4M397.2 167.8h5.4M418.1 167.8h12.4M103.7 179.4h12.4M124.6 179.4h12.4M173.6 179.4h12.4M278.4 179.4h26.4M362.2 179.4h12.4M397.2 179.4h12.4M418.1 179.4h12.4M439.1 179.4h12.4M222.5 191.1h5.4M236.4 191.1h5.4M264.4 191.1h12.4M327.3 191.1h5.4M355.2 191.1h5.4M411.2 191.1h12.4M439.1 191.1h12.4M103.7 202.7h12.4M187.5 202.7h5.4M215.5 202.7h5.4M229.5 202.7h5.4M306.3 202.7h5.4M355.2 202.7h5.4M376.2 202.7h5.4M418.1 202.7h5.4M446.1 202.7h5.4M166.6 214.4h5.4M180.5 214.4h19.4M208.5 214.4h26.4M243.4 214.4h12.4M285.4 214.4h12.4M320.3 214.4h5.4M348.3 214.4h5.4M439.1 214.4h12.4M103.7 226h5.4M138.6 226h19.4M173.6 226h47.3M229.5 226h5.4M243.4 226h5.4M264.4 226h5.4M320.3 226h5.4M348.3 226h5.4M362.2 226h5.4M383.2 226h5.4M404.2 226h12.4M19.8 237.6h5.4M33.8 237.6h12.4M68.7 237.6h12.4M124.6 237.6h5.4M138.6 237.6h5.4M152.6 237.6h33.3M362.2 237.6h5.4M390.2 237.6h5.4M411.2 237.6h26.4M40.8 249.3h19.4M334.3 249.3h12.4M355.2 249.3h5.4M383.2 249.3h19.4M411.2 249.3h19.4M82.7 260.9h12.4M103.7 260.9h5.4M222.5 260.9h12.4M313.3 260.9h5.4M327.3 260.9h12.4M390.2 260.9h5.4M425.1 260.9h5.4M82.7 272.6h19.4M131.6 272.6h12.4M250.4 272.6h5.4M327.3 272.6h19.4M397.2 272.6h5.4M145.6 284.2h5.4M159.6 284.2h5.4M271.4 284.2h26.4M306.3 284.2h5.4M327.3 284.2h5.4M362.2 284.2h12.4M159.6 295.9h5.4M215.5 295.9h5.4M229.5 295.9h5.4M257.4 295.9h26.4M159.6 307.5h5.4M418.1 307.5h5.4M159.6 319.2h5.4M201.5 319.2h5.4M229.5 319.2h12.4M404.2 319.2h12.4M432.1 319.2h5.4M355.2 330.8h12.4M376.2 330.8h5.4M390.2 330.8h5.4M271.4 342.5h5.4M348.3 342.5h5.4M390.2 342.5h19.4M271.4 354.1h12.4M292.4 354.1h5.4M313.3 354.1h19.4M362.2 354.1h5.4M376.2 354.1h5.4M264.4 365.8h12.4M257.4 377.4h26.4M243.4 389.1h19.4M271.4 389.1h19.4M257.4 400.7h5.4M278.4 400.7h5.4M292.4 400.7h5.4M250.4 412.4h5.4M292.4 412.4h5.4M215.5 39.6h5.4M145.6 62.9h5.4M159.6 62.9h5.4M208.5 62.9h19.4M138.6 74.6h5.4M187.5 74.6h5.4M222.5 74.6h5.4M320.3 74.6h5.4M355.2 74.6h5.4M215.5 86.2h5.4M355.2 86.2h5.4M110.7 97.9h5.4M124.6 97.9h5.4M299.3 97.9h5.4M313.3 109.5h12.4M383.2 109.5h5.4M320.3 121.2h5.4M341.3 121.2h19.4M26.8 132.8h5.4M173.6 132.8h12.4M271.4 132.8h5.4M334.3 132.8h5.4M369.2 132.8h33.3M26.8 144.5h5.4M341.3 144.5h5.4M355.2 144.5h19.4M404.2 144.5h5.4M425.1 144.5h5.4M61.7 156.1h5.4M159.6 156.1h5.4M327.3 156.1h19.4M362.2 156.1h5.4M383.2 156.1h5.4M411.2 156.1h5.4M446.1 156.1h5.4M320.3 167.8h12.4M404.2 167.8h12.4M439.1 167.8h19.4M96.7 179.4h5.4M138.6 179.4h5.4M250.4 179.4h5.4M327.3 179.4h5.4M390.2 179.4h5.4M432.1 179.4h5.4M453.1 179.4h5.4M75.7 191.1h5.4M96.7 191.1h12.4M138.6 191.1h5.4M180.5 191.1h5.4M278.4 191.1h5.4M320.3 191.1h5.4M348.3 191.1h5.4M362.2 191.1h5.4M425.1 191.1h12.4M453.1 191.1h5.4M12.8 202.7h5.4M40.8 202.7h5.4M68.7 202.7h5.4M222.5 202.7h5.4M264.4 202.7h5.4M278.4 202.7h5.4M313.3 202.7h12.4M334.3 202.7h5.4M348.3 202.7h5.4M397.2 202.7h5.4M425.1 202.7h19.4M54.8 214.4h5.4M110.7 214.4h5.4M124.6 214.4h5.4M257.4 214.4h5.4M306.3 214.4h5.4M355.2 214.4h5.4M411.2 214.4h5.4M425.1 214.4h12.4M453.1 214.4h5.4M19.8 226h5.4M61.7 226h5.4M236.4 226h5.4M278.4 226h26.4M355.2 226h5.4M369.2 226h5.4M418.1 226h5.4M446.1 226h5.4M47.8 237.6h5.4M96.7 237.6h5.4M187.5 237.6h5.4M201.5 237.6h12.4M222.5 237.6h19.4M257.4 237.6h5.4M271.4 237.6h19.4M341.3 237.6h19.4M369.2 237.6h5.4M383.2 237.6h5.4M397.2 237.6h5.4M446.1 237.6h5.4M26.8 249.3h5.4M124.6 249.3h5.4M194.5 249.3h12.4M215.5 249.3h5.4M320.3 249.3h12.4M432.1 249.3h5.4M54.8 260.9h12.4M110.7 260.9h5.4M138.6 260.9h5.4M166.6 260.9h5.4M194.5 260.9h5.4M257.4 260.9h19.4M341.3 260.9h12.4M362.2 260.9h26.4M397.2 260.9h5.4M411.2 260.9h12.4M432.1 260.9h5.4M110.7 272.6h5.4M145.6 272.6h5.4M180.5 272.6h5.4M355.2 272.6h12.4M383.2 272.6h5.4M404.2 272.6h12.4M96.7 284.2h5.4M334.3 284.2h12.4M355.2 284.2h5.4M376.2 284.2h5.4M89.7 295.9h5.4M292.4 295.9h12.4M355.2 295.9h5.4M425.1 295.9h12.4M124.6 307.5h5.4M264.4 307.5h5.4M355.2 307.5h12.4M425.1 307.5h5.4M138.6 319.2h5.4M152.6 319.2h5.4M208.5 319.2h12.4M355.2 319.2h26.4M439.1 319.2h5.4M397.2 330.8h33.3M215.5 342.5h12.4M341.3 342.5h5.4M362.2 342.5h19.4M418.1 342.5h19.4M383.2 354.1h12.4M404.2 354.1h12.4M278.4 365.8h26.4M327.3 365.8h12.4M404.2 365.8h5.4M299.3 377.4h5.4M229.5 389.1h5.4M292.4 389.1h5.4M243.4 400.7h12.4M271.4 400.7h5.4M299.3 400.7h5.4M257.4 412.4h5.4M271.4 412.4h19.4" />
              <path strokeWidth={11.8} d="M222.5 39.6h28.0M173.6 51.3h7.0M243.4 62.9h7.0M299.3 62.9h7.0M131.6 74.6h7.0M327.3 74.6h7.0M124.6 86.2h7.0M208.5 86.2h7.0M271.4 86.2h7.0M292.4 86.2h7.0M348.3 86.2h7.0M68.7 97.9h7.0M117.6 97.9h7.0M250.4 97.9h7.0M306.3 97.9h7.0M369.2 97.9h7.0M383.2 97.9h7.0M117.6 109.5h7.0M243.4 109.5h7.0M369.2 109.5h14.0M390.2 109.5h7.0M33.8 121.2h7.0M103.7 121.2h7.0M243.4 121.2h7.0M313.3 121.2h7.0M327.3 121.2h7.0M362.2 121.2h41.9M411.2 121.2h7.0M82.7 132.8h7.0M229.5 132.8h21.0M278.4 132.8h48.9M348.3 132.8h21.0M411.2 132.8h28.0M68.7 144.5h7.0M159.6 144.5h14.0M257.4 144.5h7.0M411.2 144.5h7.0M432.1 144.5h7.0M26.8 156.1h7.0M54.8 156.1h7.0M152.6 156.1h7.0M257.4 156.1h7.0M320.3 156.1h7.0M369.2 156.1h7.0M418.1 156.1h7.0M12.8 167.8h7.0M145.6 167.8h14.0M257.4 167.8h7.0M362.2 167.8h7.0M376.2 167.8h14.0M82.7 179.4h14.0M145.6 179.4h28.0M257.4 179.4h7.0M313.3 179.4h14.0M334.3 179.4h14.0M355.2 179.4h7.0M376.2 179.4h14.0M40.8 191.1h7.0M68.7 191.1h7.0M110.7 191.1h28.0M187.5 191.1h14.0M243.4 191.1h21.0M285.4 191.1h34.9M341.3 191.1h7.0M369.2 191.1h28.0M460.1 191.1h7.0M19.8 202.7h21.0M61.7 202.7h7.0M117.6 202.7h14.0M271.4 202.7h7.0M341.3 202.7h7.0M362.2 202.7h14.0M383.2 202.7h14.0M460.1 202.7h7.0M12.8 214.4h7.0M61.7 214.4h7.0M117.6 214.4h7.0M264.4 214.4h7.0M313.3 214.4h7.0M327.3 214.4h7.0M362.2 214.4h7.0M383.2 214.4h28.0M418.1 214.4h7.0M460.1 214.4h7.0M54.8 226h7.0M110.7 226h14.0M250.4 226h14.0M306.3 226h14.0M327.3 226h7.0M376.2 226h7.0M425.1 226h7.0M453.1 226h14.0M61.7 237.6h7.0M103.7 237.6h21.0M243.4 237.6h14.0M292.4 237.6h41.9M376.2 237.6h7.0M453.1 237.6h7.0M33.8 249.3h7.0M68.7 249.3h48.9M131.6 249.3h62.9M222.5 249.3h34.9M264.4 249.3h55.9M362.2 249.3h14.0M439.1 249.3h21.0M40.8 260.9h14.0M117.6 260.9h21.0M173.6 260.9h21.0M201.5 260.9h14.0M236.4 260.9h21.0M278.4 260.9h34.9M439.1 260.9h14.0M54.8 272.6h21.0M117.6 272.6h14.0M152.6 272.6h28.0M313.3 272.6h7.0M369.2 272.6h14.0M418.1 272.6h28.0M68.7 284.2h28.0M110.7 284.2h34.9M166.6 284.2h14.0M313.3 284.2h14.0M383.2 284.2h48.9M75.7 295.9h14.0M96.7 295.9h34.9M166.6 295.9h14.0M313.3 295.9h41.9M376.2 295.9h48.9M96.7 307.5h28.0M173.6 307.5h83.9M271.4 307.5h83.9M439.1 307.5h7.0M131.6 319.2h7.0M250.4 319.2h97.8M383.2 319.2h14.0M145.6 330.8h132.8M439.1 330.8h7.0M194.5 342.5h21.0M278.4 342.5h62.9M285.4 354.1h7.0M341.3 354.1h21.0M418.1 354.1h7.0M306.3 365.8h21.0M348.3 365.8h48.9M341.3 377.4h28.0M236.4 400.7h7.0M299.3 412.4h7.0" />
            </g>
          </svg>
        </div>
      );
    case "ascii-hand":
      // Traced from the component at 40 rows, like the brain above.
      return (
        <div style={{ display: "flex", width: 480, height: 460, borderRadius: 48, overflow: "hidden" }}>
          <svg width={480} height={460} viewBox="0 0 480 460">
            <rect width={480} height={460} fill="#86cfc3" />
            <g stroke="#0b3b36" fill="none" transform="translate(0 6)">
              <path strokeWidth={11.6} stroke="#fbf8f6" d="M195.2 24.8h68.4M181.5 36.2h88.9M181.5 47.6h88.9M181.5 59h88.9M181.5 70.4h88.9M181.5 81.8h82.1M181.5 93.2h88.9M181.5 104.6h88.9M188.3 116h95.8M181.5 127.4h109.4M181.5 138.8h116.3M181.5 150.2h123.1M181.5 161.6h130.0M181.5 173h130.0M181.5 184.4h136.8M181.5 195.8h88.9M284.1 195.8h41.0M174.6 207.2h88.9M290.9 207.2h34.2M174.6 218.6h95.8M290.9 218.6h41.0M181.5 230h95.8M297.8 230h34.2M188.3 241.4h88.9M304.6 241.4h27.4M195.2 252.8h88.9M202 264.2h88.9M208.8 275.6h88.9M215.7 287h95.8M229.4 298.4h47.9M284.1 298.4h34.2M243 309.8h68.4M256.7 321.2h41.0M270.4 332.6h27.4" />
              <path strokeWidth={4.5} opacity={0.3} d="M202 24.8h18.9M263.6 36.2h5.2M181.5 47.6h5.2M243 47.6h5.2M181.5 59h12.1M202 59h5.2M195.2 70.4h18.9M181.5 81.8h12.1M202 81.8h5.2M188.3 93.2h5.2M202 93.2h5.2M181.5 104.6h12.1M202 104.6h12.1M188.3 116h25.8M188.3 127.4h25.8M181.5 138.8h5.2M195.2 138.8h18.9M181.5 150.2h18.9M208.8 150.2h5.2M181.5 161.6h12.1M202 161.6h12.1M181.5 173h5.2M195.2 173h12.1M181.5 184.4h12.1M202 184.4h5.2M181.5 195.8h5.2M195.2 195.8h5.2M181.5 207.2h18.9M304.6 207.2h5.2M181.5 218.6h18.9M297.8 218.6h12.1M181.5 230h18.9M188.3 241.4h12.1M208.8 241.4h12.1M202 252.8h18.9M215.7 264.2h18.9M208.8 275.6h5.2M229.4 275.6h18.9M263.6 275.6h5.2M256.7 287h5.2M290.9 287h5.2M229.4 298.4h5.2M249.9 309.8h12.1M181.5 389.6h5.2M202 389.6h5.2M270.4 389.6h5.2M284.1 389.6h12.1M167.8 401h18.9M290.9 401h5.2M304.6 401h12.1M161 412.4h18.9M290.9 412.4h12.1M311.4 412.4h5.2M181.5 423.8h12.1M202 423.8h5.2M284.1 423.8h12.1M215.7 435.2h18.9M243 435.2h18.9" />
              <path strokeWidth={6} opacity={0.75} d="M195.2 24.8h5.2M229.4 24.8h5.2M249.9 24.8h12.1M188.3 36.2h5.2M236.2 36.2h5.2M256.7 36.2h5.2M188.3 47.6h12.1M229.4 47.6h12.1M208.8 59h12.1M181.5 70.4h5.2M208.8 81.8h12.1M208.8 93.2h12.1M215.7 116h5.2M215.7 127.4h5.2M215.7 138.8h12.1M256.7 138.8h12.1M215.7 150.2h5.2M215.7 161.6h5.2M208.8 173h5.2M208.8 184.4h5.2M202 195.8h5.2M304.6 195.8h5.2M174.6 207.2h5.2M311.4 207.2h5.2M202 218.6h5.2M311.4 218.6h12.1M304.6 230h12.1M229.4 252.8h5.2M236.2 264.2h5.2M222.5 275.6h5.2M249.9 287h5.2M263.6 287h12.1M297.8 298.4h12.1M243 309.8h5.2M270.4 309.8h5.2M263.6 321.2h5.2M270.4 332.6h5.2M208.8 389.6h25.8M243 389.6h25.8M195.2 401h5.2M277.2 401h12.1M181.5 412.4h5.2M277.2 412.4h12.1M208.8 423.8h18.9M236.2 423.8h39.4M222.5 24.8h5.2M229.4 36.2h5.2M222.5 59h5.2M236.2 59h5.2M222.5 70.4h18.9M256.7 70.4h5.2M229.4 81.8h12.1M249.9 81.8h5.2M222.5 93.2h32.6M222.5 104.6h18.9M249.9 104.6h5.2M222.5 116h5.2M243 116h5.2M243 127.4h12.1M249.9 138.8h5.2M222.5 150.2h5.2M236.2 150.2h5.2M249.9 150.2h18.9M277.2 150.2h5.2M229.4 161.6h5.2M243 161.6h18.9M270.4 161.6h18.9M215.7 173h12.1M256.7 173h18.9M284.1 173h18.9M222.5 184.4h12.1M270.4 184.4h5.2M290.9 184.4h5.2M304.6 184.4h5.2M208.8 195.8h12.1M243 195.8h5.2M256.7 195.8h5.2M297.8 195.8h5.2M311.4 195.8h5.2M229.4 207.2h5.2M297.8 207.2h5.2M208.8 218.6h12.1M215.7 230h5.2M222.5 241.4h5.2M304.6 241.4h12.1M215.7 287h5.2M236.2 287h5.2M304.6 309.8h5.2M284.1 321.2h5.2M284.1 332.6h5.2M202 401h12.1M256.7 401h12.1M202 412.4h5.2M270.4 412.4h5.2" />
              <path strokeWidth={11.6} d="M195.2 36.2h27.4M249.9 36.2h6.8M202 47.6h27.4M249.9 47.6h20.5M243 59h13.7M263.6 59h6.8M243 70.4h13.7M263.6 70.4h6.8M243 81.8h6.8M256.7 81.8h6.8M256.7 93.2h13.7M243 104.6h6.8M256.7 104.6h13.7M249.9 116h34.2M236.2 127.4h6.8M256.7 127.4h34.2M236.2 138.8h13.7M277.2 138.8h20.5M243 150.2h6.8M284.1 150.2h20.5M236.2 161.6h6.8M290.9 161.6h20.5M229.4 173h20.5M304.6 173h6.8M236.2 184.4h34.2M277.2 184.4h13.7M311.4 184.4h6.8M222.5 195.8h20.5M249.9 195.8h6.8M263.6 195.8h6.8M284.1 195.8h6.8M318.3 195.8h6.8M215.7 207.2h13.7M236.2 207.2h27.4M290.9 207.2h6.8M222.5 218.6h47.9M290.9 218.6h6.8M325.1 218.6h6.8M222.5 230h54.7M325.1 230h6.8M229.4 241.4h47.9M195.2 252.8h6.8M236.2 252.8h47.9M202 264.2h6.8M243 264.2h47.9M215.7 275.6h6.8M270.4 275.6h27.4M229.4 287h6.8M277.2 287h13.7M249.9 298.4h27.4M284.1 298.4h13.7M311.4 298.4h6.8M277.2 309.8h27.4M256.7 321.2h6.8M277.2 321.2h6.8M290.9 321.2h6.8M290.9 332.6h6.8M215.7 401h41.0M208.8 412.4h54.7" />
            </g>
          </svg>
        </div>
      );
    case "ascii-peaks": {
      const rows = Array.from({ length: 54 }, (_, i) => {
        const y = i * 8;
        let line = "";
        for (let x = 0; x < 480; x += 5) {
          const radius = Math.hypot(x - 240, y - 292);
          const hash = Math.abs(Math.sin(x * 27 + y * 0.72));
          const crest = 218 + 21 * Math.sin(x * 0.061) + 13 * Math.cos(x * 0.16) + hash * 14;
          if (y > crest) {
            if (hash > 0.82) continue;
            if (y - crest < 25 && hash < 0.45) line += `M${x} ${y}h4m-2 -2v4`;
            else if (hash < 0.32 || y > 340) line += `M${x} ${y}h1`;
            else line += `M${x} ${y}l4 ${Math.sin(x * 0.08 + y * 0.02) > 0 ? 6 : -6}`;
          } else if (radius < 283 && radius > 162) line += `M${x} ${y + (x % 10 ? 0 : 7)}l4 ${x % 10 ? 7 : -7}`;
          else if (radius >= 283 && radius < 318 && x % 15 === 0) line += `M${x} ${y}l4 -7`;
          else if (hash < 0.04) line += `M${x} ${y}h2`;
        }
        return <path key={i} d={line} stroke="#faf9fa" strokeWidth="1" opacity={y < 320 ? 0.8 : 0.5} fill="none" />;
      });
      return (
        <div style={{ display: "flex", width: 480, height: 432, borderRadius: 48, overflow: "hidden" }}>
          <svg width={480} height={432} viewBox="0 0 480 432">
            <rect width={480} height={432} fill="#201f20" />
            {rows}
          </svg>
        </div>
      );
    }
    case "echo":
    case "neon-script":
      return (
        <div style={{ display: "flex", width: 480, height: 460, borderRadius: 48, overflow: "hidden" }}>
          <svg width={480} height={460} viewBox="0 0 480 460">
            <rect width={480} height={460} fill="#110e16" />
            {name === "echo" ? [1.2, 0.95, 0.67, 0.43, 0.23, 0.09].map((scale) => (
              <g key={scale} transform={`translate(240 ${418 - scale * 372}) scale(${scale})`}>
                {["#2b215c", "#5742ae", "#abc9ff", "#85994f", "#e0f9fa", "#ffdc99"].map((fill, i) => (
                  <path key={fill} fill={fill} transform={`scale(${1 - i * 0.135})`} d="M-320 138Q0 -256 320 138Q0 -63 -320 138Z" />
                ))}
              </g>
            )) : ["#e967c3", "#ae93ff", "#73e5ff"].map((stroke, i) => (
              <path key={stroke} stroke={stroke} fill="none" strokeWidth={20 - i * 4} strokeLinecap="round" strokeLinejoin="round"
                d="M136 185C135 128 20 246 90 222C-5 331 114 286 155 232Q186 116 146 270C190 140 200 215 212 146Q228 86 184 252C284 74 175 307 283 195C340 70 305 183 282 184C256 268 372 152 390 122M105 335Q436 208 411 278" />
            ))}
          </svg>
        </div>
      );
    case "silk":
      return (
        <div style={{ display: "flex", width: 480, height: 460, borderRadius: 48, overflow: "hidden" }}>
          <svg width={480} height={460} viewBox="0 0 480 460">
            <defs>
              <linearGradient id="silk" x2="0.35" y2="1">
                <stop stopColor="#201345" />
                <stop offset=".38" stopColor="#5b40eb" />
                <stop offset=".56" stopColor="#72e8ff" />
                <stop offset=".61" stopColor="#fff3fb" />
                <stop offset=".68" stopColor="#f496e7" />
                <stop offset="1" stopColor="#140c33" />
              </linearGradient>
            </defs>
            <rect width={480} height={460} fill="#09071c" />
            <path fill="url(#silk)" d="M0 0H316C134 11 139 218 0 132Z" />
            <path fill="url(#silk)" d="M0 409C321 510 228 120 480 58V460H0Z" />
            <path fill="url(#silk)" d="M0 396C218 302 347 515 480 147V460H0Z" />
          </svg>
        </div>
      );
    case "sunset":
    case "aurora":
    case "meadow": {
      const night = name === "aurora";
      const day = name === "meadow";
      return (
        <div style={{ display: "flex", width: 480, height: 460, borderRadius: 48, overflow: "hidden" }}>
          <svg width={480} height={460} viewBox="0 0 480 460">
            <defs>
              <linearGradient id="sky" x2="0" y2="1">
                <stop stopColor={day ? "#3986ee" : night ? "#040629" : "#6452b8"} />
                <stop offset="0.65" stopColor={day ? "#c4f7ff" : night ? "#247caa" : "#ffac72"} />
                <stop offset="1" stopColor="#622558" />
              </linearGradient>
            </defs>
            <rect width="480" height="460" fill="url(#sky)" />
            <circle cx={night ? 130 : 240} cy={night ? 104 : 188} r={night ? 22 : 80} fill="#fff5c4" />
            {night && Array.from({ length: 15 }, (_, i) => (
              <path key={i} d={`M0 ${107 + i * 7}q88 102 200 0t280 34`} stroke="#5effbb" strokeWidth={10} opacity={(i + 1) / 24} fill="none" />
            ))}
            <path d="M0 192L80 265L147 225L246 310L370 211L409 236L480 178V460H0Z" fill={day ? "#48ad70" : night ? "#383966" : "#b45870"} />
            <path d="M0 244Q150 222 214 322Q374 311 480 242V460H0Z" fill={day ? "#88cd38" : night ? "#12173b" : "#673364"} />
            {day && Array.from({ length: 15 }, (_, i) => (
              <circle key={i} cx={28 + i * 30} cy={320 + ((i * 73) % 111)} r={13} fill={i % 2 ? "#fff9df" : "#ff7a3c"} />
            ))}
            {name === "sunset" && <path d="M0 313H480V460H0Z" fill="#ef7781" />}
            {name === "sunset" && <path d="M160 325h160m-148 16h110m-88 20h113m-120 22h76m-43 20h70" stroke="#fff5c4" strokeWidth={6} />}
          </svg>
        </div>
      );
    }
    case "mesh-gradient": {
      const blobs: Array<[number, number, number, string]> = [
        [120, 110, 220, p.tertiary[80]!],
        [360, 140, 240, c.primary],
        [140, 330, 230, p.secondary[70]!],
        [380, 360, 210, c.tertiary],
        [250, 230, 160, p.primary[90]!],
      ];
      return (
        <div style={{ display: "flex", width: 480, height: 460, borderRadius: 48, overflow: "hidden" }}>
          <svg width={480} height={460} viewBox="0 0 480 460">
            <defs>
              {blobs.map(([, , , color], i) => (
                <radialGradient key={i} id={`m${i}`}>
                  <stop offset="0" stopColor={color} stopOpacity={1} />
                  <stop offset="0.5" stopColor={color} stopOpacity={0.5} />
                  <stop offset="1" stopColor={color} stopOpacity={0} />
                </radialGradient>
              ))}
            </defs>
            <rect width={480} height={460} fill={c.primaryContainer} />
            {blobs.map(([x, y, r], i) => (
              <ellipse key={i} cx={x} cy={y} rx={r} ry={r * 0.8} fill={`url(#m${i})`} />
            ))}
          </svg>
        </div>
      );
    }
    case "topo-waves":
      return (
        <div style={{ display: "flex", width: 480, height: 460, borderRadius: 48, overflow: "hidden", backgroundColor: c.surfaceContainerLow }}>
          <svg width={480} height={460} viewBox="0 0 480 460">
            {Array.from({ length: 12 }, (_, i) => {
              const y = 70 + i * 30;
              return (
                <path
                  key={i}
                  d={`M-20 ${y} Q 120 ${y - 44 + (i % 3) * 14} 240 ${y + 12} T 500 ${y - 10}`}
                  fill="none"
                  stroke={i % 2 === 0 ? c.primary : c.tertiary}
                  strokeWidth={2 + i * 0.25}
                  opacity={0.3 + i * 0.055}
                />
              );
            })}
          </svg>
        </div>
      );
    case "dot-field":
      return (
        <div style={{ display: "flex", width: 480, height: 460, borderRadius: 48, overflow: "hidden", backgroundColor: c.surfaceContainerLow }}>
          <svg width={480} height={460} viewBox="0 0 480 460">
            {Array.from({ length: 11 }, (_, r) =>
              Array.from({ length: 12 }, (_, col) => {
                const x = 36 + col * 37;
                const y = 36 + r * 39;
                const d = Math.hypot(x - 260, y - 210);
                const k = Math.max(0, 1 - d / 190);
                return <circle key={`${r}-${col}`} cx={x} cy={y} r={3.2 + k * 7.5} fill={k > 0.25 ? c.primary : c.outlineVariant} opacity={0.45 + k * 0.55} />;
              }),
            )}
          </svg>
        </div>
      );
    case "warp-grid":
      return (
        <div style={{ display: "flex", width: 480, height: 460, borderRadius: 48, overflow: "hidden" }}>
          <svg width={480} height={460} viewBox="0 0 480 460">
            <rect width="480" height="460" fill={p.primary[10]} />
            <ellipse cx="240" cy="190" rx="220" ry="110" fill={p.tertiary[60]} opacity="0.32" />
            {Array.from({ length: 13 }, (_, i) => {
              const norm = (i - 6) / 6;
              return <line key={`m${i}`} x1="240" y1="190" x2={240 + norm * 520} y2="460" stroke={p.primary[80]} strokeWidth="2" opacity="0.55" />;
            })}
            {Array.from({ length: 8 }, (_, i) => {
              const z = (i + 1) / 8;
              const y = 190 + 270 * z * z;
              return <line key={`d${i}`} x1="0" x2="480" y1={y} y2={y} stroke={p.primary[80]} strokeWidth="2" opacity={0.2 + z * 0.7} />;
            })}
            <line x1="0" x2="480" y1="190" y2="190" stroke={p.tertiary[80]} strokeWidth="3" opacity="0.85" />
          </svg>
        </div>
      );
    case "grain":
      return (
        <div style={{ display: "flex", position: "relative", width: 480, height: 460, borderRadius: 48, overflow: "hidden", backgroundImage: `linear-gradient(135deg, ${c.primary}, ${c.tertiary} 55%, ${p.secondary[80]})` }}>
          <svg width={480} height={460} viewBox="0 0 480 460" style={{ position: "absolute", left: 0, top: 0, opacity: 0.38 }}>
            <filter id="g" x="0" y="0" width="100%" height="100%">
              <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={3} stitchTiles="stitch" />
              <feColorMatrix values="1 0 0 0 0 1 0 0 0 0 1 0 0 0 0 0 0 0 0 1" />
            </filter>
            <rect width={480} height={460} filter="url(#g)" />
          </svg>
        </div>
      );
    case "liquid":
      return (
        <svg width={480} height={460} viewBox="0 0 100 96">
          <filter id="w" x="-20%" y="-20%" width="140%" height="140%">
            <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves={2} seed={3} />
            <feDisplacementMap in="SourceGraphic" scale={9} xChannelSelector="R" yChannelSelector="G" />
          </filter>
          <g filter="url(#w)">
            {[44, 36, 28].map((r, i) => (
              <circle key={r} cx={50} cy={48} r={r} fill="none" stroke={[p.primary[90], p.primary[80], p.tertiary[80]][i]} strokeWidth={2.4} />
            ))}
            <path d={shapePaths.flower} transform="translate(26 24) scale(0.48)" fill={c.primary} />
          </g>
        </svg>
      );
    case "goo": {
      const blobs: Array<[MaterialShapeName, number, number, number, string]> = [
        ["cookie-9", 8, 14, 46, c.primary],
        ["circle", 42, 30, 30, c.tertiary],
        ["flower", 54, 8, 40, p.secondary[60]!],
        ["soft-burst", 20, 54, 40, p.tertiary[70]!],
        ["circle", 58, 56, 28, c.primary],
      ];
      return (
        <svg width={480} height={460} viewBox="0 0 100 96">
          <filter id="goo" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur in="SourceGraphic" stdDeviation={3} result="blur" />
            <feColorMatrix in="blur" values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 24 -10" />
          </filter>
          <g filter="url(#goo)">
            {blobs.map(([name, x, y, size, color], i) => (
              <path key={i} d={shapePaths[name]} transform={`translate(${x} ${y}) scale(${size / 100})`} fill={color} />
            ))}
          </g>
        </svg>
      );
    }
    case "halftone": {
      // The dots are the screen itself: radius grows toward a dark center, on a 45° grid.
      const dots: Array<[number, number, number]> = [];
      for (let row = 0; row < 17; row++) {
        for (let col = 0; col < 17; col++) {
          const x = col * 28 + (row % 2 ? 14 : 0) + 8;
          const y = row * 27 + 8;
          const d = Math.hypot(x - 240, y - 230) / 260;
          const r = Math.max(0, 13 * (1 - d * d) + 1.5 * Math.sin(x / 40));
          if (r > 0.8) dots.push([x, y, r]);
        }
      }
      return (
        <div style={{ display: "flex", width: 480, height: 460, borderRadius: 48, overflow: "hidden", backgroundColor: c.surfaceContainerLowest }}>
          <svg width={480} height={460} viewBox="0 0 480 460">
            {dots.map(([x, y, r], i) => (
              <circle key={i} cx={x} cy={y} r={r} fill={c.primary} />
            ))}
          </svg>
        </div>
      );
    }
    case "chromatic":
      return (
        <div style={{ display: "flex", position: "relative", width: 440, height: 440 }}>
          <Shape name="soft-burst" size={360} color={p.tertiary[70]!} x={20} y={52} opacity={0.9} />
          <Shape name="soft-burst" size={360} color={p.primary[70]!} x={60} y={28} opacity={0.9} />
          <Shape name="soft-burst" size={360} color={c.onSurface} x={40} y={40} />
        </div>
      );
    default:
      return <Glyph name="flower" size={320} color={c.primary} />;
  }
}

export function Art({ art, c, p, seed }: ArtProps) {
  if (typeof art === "object") {
    if ("component" in art) return component(art.component, { c, p });
    return (
      <Terminal
        c={c}
        lines={[
          { cmd: art.framework === "Manual" ? "npm install @base-ui/react" : "npx @grenishrai/expressive init" },
          { out: art.framework === "Manual" ? "React 19 · Tailwind v4" : `${art.framework} · Tailwind v4` },
          { out: art.cssEntry },
          { out: "lib/expressive/tokens/" },
          { out: "components/expressive/button.tsx" },
        ]}
      />
    );
  }
  switch (art) {
    case "blocks":
      return (
        <div style={col({ width: 510, gap: 16 })}>
          <div style={row({ gap: 16 })}>
            <div style={col({ flex: 1, gap: 10, padding: 20, borderRadius: 24, backgroundColor: c.surfaceContainerLow, border: `2px solid ${c.outlineVariant}` })}>
              <div style={row({ gap: 8 })}>
                <Glyph name="flower" size={22} color={c.primary} />
                <span style={{ ...display(20, 600), color: c.onSurface }}>Sign in</span>
              </div>
              <div style={{ display: "flex", height: 34, borderRadius: 12, border: `2px solid ${c.outlineVariant}`, backgroundColor: c.surface }} />
              <div style={{ display: "flex", height: 34, borderRadius: 17, backgroundColor: c.primary }} />
            </div>
            <div style={col({ flex: 1, gap: 10, padding: 20, borderRadius: 24, backgroundColor: c.tertiaryContainer })}>
              <div style={row({ gap: 8 })}>
                <Glyph name="soft-burst" size={22} color={c.onTertiaryContainer} />
                <span style={{ ...display(20, 600), color: c.onTertiaryContainer }}>AI chatbox</span>
              </div>
              <div style={{ display: "flex", height: 22, width: "75%", borderRadius: 11, backgroundColor: c.surface, opacity: 0.7 }} />
              <div style={{ display: "flex", height: 36, borderRadius: 18, backgroundColor: c.surface }} />
            </div>
          </div>
          <div style={row({ justifyContent: "space-between", padding: "14px 22px", borderRadius: 22, backgroundColor: c.surfaceContainer, border: `2px solid ${c.outlineVariant}` })}>
            <span style={{ ...mono(19), color: c.onSurface }}>npx @grenishrai/expressive add sign-in</span>
            <Glyph name="sunny" size={24} color={c.primary} />
          </div>
        </div>
      );
    case "ai":
      return (
        <div style={col({ width: 500, gap: 16 })}>
          <div style={row({ gap: 12, alignSelf: "flex-end", padding: "14px 22px", borderRadius: 26, backgroundColor: c.primaryContainer, ...body(22), color: c.onPrimaryContainer })}>
            <span>Generate a theme preview card</span>
          </div>
          <div style={row({ gap: 14, alignItems: "flex-start" })}>
            <div style={row({ justifyContent: "center", width: 44, height: 44, borderRadius: 22, backgroundColor: c.tertiaryContainer })}>
              <Glyph name="soft-burst" size={26} color={c.onTertiaryContainer} />
            </div>
            <div style={col({ flex: 1, gap: 12 })}>
              <div style={row({ gap: 10, padding: "10px 18px", borderRadius: 18, backgroundColor: c.tertiaryContainer, alignSelf: "flex-start" })}>
                <Glyph name="soft-burst" size={20} color={c.onTertiaryContainer} />
                <span style={{ ...display(18, 600), color: c.onTertiaryContainer }}>Thought for 3s</span>
              </div>
              <div style={col({ gap: 8, padding: "16px 20px", borderRadius: 22, backgroundColor: c.surfaceContainerLow, border: `2px solid ${c.outlineVariant}` })}>
                <span style={{ ...display(20, 600), color: c.onSurface }}>SeedThemeCard.tsx</span>
                <span style={{ ...body(17), color: c.onSurfaceVariant }}>Preview · Code · Copy · Download</span>
              </div>
            </div>
          </div>
        </div>
      );
    case "home":
      return (
        <div style={{ display: "flex", position: "relative", width: 540, height: 560 }}>
          <Shape name="flower" size={350} color={c.primary} x={100} y={110} rotate={15} />
          <Shape name="cookie-9" size={120} color={p.primary[80]} x={10} y={40} rotate={-12} />
          <Shape name="clover-4" size={104} color={p.tertiary[70]} x={400} y={60} rotate={20} />
          <Shape name="pill" size={96} color={p.secondary[80]} x={420} y={410} rotate={-30} />
          <Shape name="sunny" size={110} color={p.tertiary[80]} x={30} y={420} rotate={10} />
          <Shape name="gem" size={72} color={p.primary[60]} x={290} y={14} />
          <Shape name="heart" size={64} color={p.error[70]} x={250} y={478} rotate={-8} />
        </div>
      );
    case "intro":
      return (
        <div style={{ display: "flex", position: "relative", width: 500, height: 520 }}>
          <Shape name="cookie-12" size={300} color={c.primary} x={40} y={60} rotate={8} />
          <Shape name="flower" size={230} color={p.tertiary[70]} x={250} y={230} rotate={-14} />
          <Shape name="clover-8" size={170} color={p.secondary[70]} x={280} y={20} rotate={20} />
          <Shape name="circle" size={80} color={p.primary[80]} x={60} y={400} />
        </div>
      );
    case "install":
      return (
        <Terminal
          c={c}
          lines={[{ cmd: "npx @grenishrai/expressive init" }, { out: "React 19 · Tailwind v4" }, { out: "Tokens → lib/expressive/" }, { out: "Theme written to globals.css" }, { cmd: "npx … add button dialog" }, { out: "components/expressive/button.tsx" }]}
        />
      );
    case "cli":
      return (
        <Terminal
          c={c}
          lines={[{ cmd: "expressive init" }, { out: "Tokens, motion and theme ready" }, { cmd: "expressive add slider switch" }, { out: "2 components copied" }, { cmd: 'expressive theme --seed "#0B57D0"' }, { cmd: "expressive diff button" }]}
        />
      );
    case "theming":
      return (
        <div style={col({ width: 470, padding: 32, gap: 16, borderRadius: 40, backgroundColor: c.surfaceContainerLowest, boxShadow: "0 18px 50px rgba(0,0,0,0.14)" })}>
          {(
            [
              ["--ex-color-primary", <div key="a" style={{ display: "flex", width: 40, height: 40, borderRadius: 12, backgroundColor: c.primary }} />],
              ["--ex-color-tertiary", <div key="b" style={{ display: "flex", width: 40, height: 40, borderRadius: 12, backgroundColor: c.tertiary }} />],
              ["--ex-shape-large", <div key="c" style={{ display: "flex", width: 40, height: 40, borderRadius: 16, border: `4px solid ${c.primary}` }} />],
              ["--ex-font-brand", <span key="d" style={{ ...display(34), color: c.primary }}>Aa</span>],
              ["--ex-spring-spatial", <Glyph key="e" name="sunny" size={40} color={c.secondary} />],
            ] as const
          ).map(([token, swatch]) => (
            <div key={token} style={row({ gap: 18, padding: "14px 18px", borderRadius: 18, backgroundColor: c.surfaceContainer })}>
              {swatch}
              <span style={{ ...mono(22), color: c.onSurface }}>{token}</span>
            </div>
          ))}
        </div>
      );
    case "color":
      return <ColorWheel c={c} p={p} seed={seed} />;
    case "typography":
      return (
        <div style={col({ gap: 6, alignItems: "flex-start" })}>
          <div style={row({ gap: 26, alignItems: "flex-end" })}>
            <span style={{ ...display(230), lineHeight: 1, color: c.primary, letterSpacing: "-0.05em" }}>Aa</span>
            <span style={{ ...body(130), lineHeight: 1.1, color: c.onSurfaceVariant }}>Aa</span>
          </div>
          {(
            [
              ["Display", 52],
              ["Headline", 40],
              ["Title", 32],
              ["Body", 26],
              ["Label", 20],
            ] as const
          ).map(([label, size]) => (
            <span key={label} style={{ ...(size > 30 ? display(size, 600) : body(size)), color: c.onSurface }}>
              {label}
            </span>
          ))}
        </div>
      );
    case "shape":
      return (
        <div style={col({ gap: 22 })}>
          {["None", "Small", "Large", "Full"].map((label, i) => (
            <div key={label} style={row({ gap: 22 })}>
              <div style={{ width: 268, height: 88, borderRadius: [0, 10, 26, 44][i]!, backgroundColor: [c.primary, c.tertiary, c.secondary, c.primary][i]! }} />
              <span style={{ color: c.onSurface, ...mono(24) }}>{label}</span>
            </div>
          ))}
        </div>
      );
    case "motion":
      return <SpringGraph c={c} />;
    case "elevation":
      // Cards climb up and to the right; each label sits bottom-left, clear of the card above it.
      return (
        <div style={{ display: "flex", position: "relative", width: 470, height: 480 }}>
          {(
            [
              [1, c.surfaceContainerLow, "0 2px 6px rgba(0,0,0,0.12)"],
              [2, c.surfaceContainer, "0 6px 16px rgba(0,0,0,0.14)"],
              [3, c.surfaceContainerHigh, "0 12px 28px rgba(0,0,0,0.16)"],
              [5, c.surfaceContainerHighest, "0 22px 46px rgba(0,0,0,0.2)"],
            ] as const
          ).map(([level, bg, shadow], i) => (
            <div key={level} style={row({ position: "absolute", left: i * 64, top: 318 - i * 104, width: 280, height: 160, padding: "0 26px 22px", alignItems: "flex-end", gap: 14, borderRadius: 36, backgroundColor: bg, boxShadow: shadow })}>
              <span style={{ ...display(60), lineHeight: 1, color: c.primary }}>{String(level)}</span>
              <span style={{ ...display(24, 600), color: c.onSurfaceVariant, paddingBottom: 6 }}>Level {level}</span>
            </div>
          ))}
        </div>
      );
    case "interaction":
      return (
        <div style={col({ gap: 36, alignItems: "center" })}>
          <div style={row({ padding: 10, borderRadius: 80, border: `7px solid ${c.secondary}` })}>
            <div style={row({ position: "relative", justifyContent: "center", width: 400, height: 132, borderRadius: 66, overflow: "hidden", backgroundColor: c.primary })}>
              <div style={{ display: "flex", position: "absolute", left: 150, top: -70, width: 280, height: 280, borderRadius: 140, backgroundColor: c.onPrimary, opacity: 0.16 }} />
              <span style={{ ...display(46), color: c.onPrimary }}>Press me</span>
            </div>
          </div>
          <div style={row({ gap: 14 })}>
            {["hover 8%", "pressed 10%", "focus 3px"].map((label) => (
              <div key={label} style={row({ padding: "12px 20px", borderRadius: 99, backgroundColor: c.surfaceContainerHighest, ...mono(20), color: c.onSurfaceVariant })}>{label}</div>
            ))}
          </div>
        </div>
      );
    case "accessibility":
      return (
        <div style={col({ gap: 40, alignItems: "center" })}>
          <div style={row({ gap: 20 })}>
            {["Tab", "Enter", "Esc"].map((key) => (
              <div key={key} style={row({ justifyContent: "center", minWidth: 128, height: 112, padding: "0 26px", borderRadius: 26, backgroundColor: c.surfaceContainerHighest, borderBottom: `8px solid ${c.outlineVariant}`, ...display(36, 600), color: c.onSurface })}>{key}</div>
            ))}
          </div>
          <div style={row({ padding: 10, borderRadius: 60, border: `7px solid ${c.secondary}` })}>
            <Pill label="Focused" bg={c.primary} fg={c.onPrimary} />
          </div>
          <div style={row({ gap: 12, padding: "12px 22px", borderRadius: 99, backgroundColor: c.secondaryContainer, color: c.onSecondaryContainer, ...display(24, 600) })}>
            <Icon name="check" size={30} color={c.onSecondaryContainer} />
            <span>Reduced motion respected</span>
          </div>
        </div>
      );
    case "why": {
      const point = (label: string, shape: MaterialShapeName, bg: string, fg: string) => (
        <div key={label} style={row({ gap: 20, height: 96, padding: "0 32px 0 22px", borderRadius: 48, backgroundColor: bg, color: fg, ...display(30, 600) })}>
          <Glyph name={shape} size={48} color={fg} />
          {label}
        </div>
      );
      return (
        <div style={col({ gap: 16, alignItems: "flex-start" })}>
          {point("M3 Expressive", "flower", c.primary, c.onPrimary)}
          {point("Tailwind-native tokens", "cookie-4", c.secondaryContainer, c.onSecondaryContainer)}
          {point("Code you own", "clover-4", c.tertiaryContainer, c.onTertiaryContainer)}
          {point("Springs, not durations", "sunny", c.surfaceContainerHighest, c.onSurface)}
        </div>
      );
    }
    case "agents":
      return (
        <Terminal
          c={c}
          lines={[{ cmd: "npx skills add Grenish/expressive" }, { out: "Found 2 skills" }, { out: "expressive" }, { out: "expressive-contributor" }, { out: "Installed for Claude Code, Codex" }]}
        />
      );
    case "changelog": {
      const entries = changelog.slice(0, 4).map(({ date, title, shape }, i) => ({
        date, title, shape, active: i === 0,
      }));
      return (
        <div style={col({ width: 470, gap: 18 })}>
          {entries.map((entry) => (
            <div
              key={entry.date}
              style={row({
                gap: 18,
                padding: "18px 24px",
                borderRadius: 28,
                backgroundColor: entry.active ? c.primaryContainer : c.surfaceContainerHigh,
                color: entry.active ? c.onPrimaryContainer : c.onSurface,
              })}
            >
              <Glyph name={entry.shape} size={36} color={entry.active ? c.primary : c.onSurfaceVariant} />
              <div style={col({ gap: 4, width: 360 })}>
                <span style={{ ...mono(15), color: entry.active ? c.primary : c.onSurfaceVariant }}>{entry.date}</span>
                <span style={{ ...display(22, 600), color: entry.active ? c.onPrimaryContainer : c.onSurface }}>{entry.title}</span>
              </div>
            </div>
          ))}
        </div>
      );
    }
  }
}
