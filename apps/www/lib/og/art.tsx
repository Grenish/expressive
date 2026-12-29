import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Hct, argbFromHex, hexFromArgb } from "@material/material-color-utilities";
import type { ColorRoles, generateScheme } from "@/registry/tokens/colors";
import { type MaterialShapeName, shapePaths } from "@/registry/tokens/material-shapes";
import { springAt } from "@/registry/lib/spring";
import { reachSurface } from "@/registry/lib/reach";
import { type MarkName, markPath } from "@/registry/lib/ink";
import { RIM, bodyTransform, drawFace, faces, reactionPath, tearPath } from "@/registry/lib/reaction";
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

/** A reaction at rest, drawn from the same numbers as the component's. */
function Reacting({ name, size, body: fill, ink }: { name: "like" | "love" | "laugh" | "wow" | "sad"; size: number; body: string; ink: string }) {
  const look = { like: ["thumb", "cuff"], love: ["heart", "none"], laugh: ["sunny", "laugh"], wow: ["circle", "wow"], sad: ["ghostish", "sad"] } as const;
  const [shape, face] = look[name];
  const { tear, tongue, mouth, ...lines } = drawFace(faces[face]);
  const line = { stroke: ink, strokeLinecap: "round", strokeLinejoin: "round" } as const;
  return (
    <svg width={size} height={size} viewBox="0 0 100 100">
      <path d={reactionPath(shape)} transform={bodyTransform} fill={fill} stroke={fill} strokeWidth={RIM} strokeLinejoin="round" />
      {Object.entries(lines).map(([part, { "stroke-width": width, ...rest }]) => (width ? <path key={part} {...rest} {...line} strokeWidth={width} fill="none" /> : null))}
      {mouth["stroke-width"] ? <path d={mouth.d} transform={mouth.transform} {...line} strokeWidth={mouth["stroke-width"]} fill={ink} /> : null}
      {tongue["stroke-width"] ? <path d={tongue.d} transform={tongue.transform} {...line} stroke={fill} strokeOpacity={0.55} strokeWidth={tongue["stroke-width"]} fill="none" /> : null}
      {faces[face].tear ? <path d={tearPath} transform={tear.transform} fill={ink} fillOpacity={0.6} /> : null}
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
    case "team-chat": {
      const channel = (label: string, active: boolean) => (
        <div style={row({ gap: 14, height: 62, padding: "0 22px", borderRadius: 31, backgroundColor: active ? c.secondaryContainer : "transparent", color: active ? c.onSecondaryContainer : c.onSurfaceVariant, ...body(27) })}>
          <span style={{ opacity: 0.7 }}>#</span>
          <span>{label}</span>
        </div>
      );
      const person = (letters: string, bg: string, fg: string, talking: boolean) => (
        <div style={row({ justifyContent: "center", position: "relative", width: 92, height: 92 })}>
          {talking ? (
            <div style={{ display: "flex", position: "absolute", left: 0, top: 0 }}>
              <Glyph name="cookie-9" size={92} color={c.primary} />
            </div>
          ) : null}
          <div style={row({ justifyContent: "center", width: 68, height: 68, borderRadius: 34, backgroundColor: bg, color: fg, ...body(25) })}>{letters}</div>
        </div>
      );
      return (
        <div style={row({ width: 476, gap: 14, padding: 20, borderRadius: 48, alignItems: "stretch", backgroundColor: c.surfaceContainer })}>
          <div style={col({ width: 76, gap: 16, alignItems: "center" })}>
            <Glyph name="cookie-9" size={76} color={c.primary} />
            <Glyph name="circle" size={66} color={c.surfaceContainerHighest} />
            <Glyph name="circle" size={66} color={c.surfaceContainerHighest} />
          </div>
          <div style={col({ flex: 1, gap: 4, color: c.onSurface })}>
            <span style={{ ...display(33, 600), padding: "8px 20px 12px" }}>Harbor Radio</span>
            {channel("morning-show", true)}
            {channel("gear", false)}
            <div style={col({ marginTop: 12, padding: "16px 20px", gap: 8, borderRadius: 32, backgroundColor: c.primaryContainer, color: c.onPrimaryContainer })}>
              <span style={body(24)}>On air</span>
              <div style={row({ gap: 6 })}>
                {person("ID", c.tertiaryContainer, c.onTertiaryContainer, true)}
                {person("TR", c.surface, c.onSurface, false)}
                {person("KM", c.secondaryContainer, c.onSecondaryContainer, false)}
              </div>
            </div>
          </div>
        </div>
      );
    }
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
    case "search":
      return (
        <div style={col({ width: 480, gap: 4, color: c.onSurface })}>
          <div style={row({ gap: 16, height: 88, padding: "0 26px", borderRadius: "44px 44px 8px 8px", backgroundColor: c.surfaceContainerHigh })}>
            <svg width="34" height="34" viewBox="0 0 24 24">
              <path d="m20 20-4.6-4.6M17.5 10.75a6.75 6.75 0 1 1-13.5 0 6.75 6.75 0 0 1 13.5 0Z" stroke={c.onSurfaceVariant} strokeWidth={2.2} strokeLinecap="round" fill="none" />
            </svg>
            <span style={body(30)}>ri</span>
            <div style={{ width: 3, height: 36, marginLeft: -12, backgroundColor: c.primary }} />
          </div>
          <div style={col({ padding: 12, gap: 4, borderRadius: "8px 8px 40px 40px", backgroundColor: c.surfaceContainerHigh })}>
            {[["Lemon risotto", "40 min"], ["Rice pudding", "35 min"], ["Crispy tofu", "25 min"]].map(([label, time], i) => (
              <div key={label} style={row({ height: 72, padding: "0 22px", justifyContent: "space-between", borderRadius: 24, backgroundColor: i === 0 ? c.secondaryContainer : "transparent", color: i === 0 ? c.onSecondaryContainer : c.onSurface })}>
                <span style={body(28)}>{label}</span>
                <span style={{ ...body(21), color: c.onSurfaceVariant }}>{time}</span>
              </div>
            ))}
          </div>
        </div>
      );
    case "command-palette":
      return (
        <div style={col({ width: 500, padding: 14, gap: 6, borderRadius: 52, backgroundColor: c.surfaceContainerLow, boxShadow: "0 16px 40px rgba(0,0,0,0.16)", color: c.onSurface })}>
          <div style={row({ gap: 14, height: 80, padding: "0 12px", borderRadius: 40, backgroundColor: c.surfaceContainerHighest })}>
            <div style={row({ height: 56, padding: "0 22px", borderRadius: 28, backgroundColor: c.secondaryContainer, color: c.onSecondaryContainer, ...body(24) })}>Theme</div>
            <div style={{ width: 3, height: 34, backgroundColor: c.primary }} />
          </div>
          {([["Light", "circle", "L"], ["Dark", "cookie-9", "D"], ["Follow the sun", "sunny", "S"]] as const).map(([label, shape, key], i) => (
            <div key={label} style={row({ gap: 18, height: 76, padding: "0 22px", borderRadius: 26, backgroundColor: i === 1 ? c.secondaryContainer : "transparent", color: i === 1 ? c.onSecondaryContainer : c.onSurface })}>
              <Glyph name={shape} size={32} color={i === 1 ? c.onSecondaryContainer : c.primary} />
              <span style={body(28)}>{label}</span>
              <span style={{ ...body(20), marginLeft: "auto", padding: "5px 13px", borderRadius: 12, backgroundColor: c.surfaceContainerHighest, color: c.onSurfaceVariant }}>⌘ {key}</span>
            </div>
          ))}
        </div>
      );
    case "otp-field":
      return (
        <div style={row({ gap: 12, ...display(46, 600), color: c.onSecondaryContainer })}>
          {["2", "4", "6", "", ""].map((digit, i) => (
            <div key={i} style={row({ justifyContent: "center", width: i === 3 ? 130 : 80, height: 100, borderRadius: i === 3 ? 50 : 26, backgroundColor: i === 3 ? c.primaryContainer : i < 3 ? c.secondaryContainer : c.surfaceContainerHighest, border: i === 3 ? `4px solid ${c.primary}` : undefined })}>
              {i === 3 ? <div style={{ width: 4, height: 46, backgroundColor: c.primary }} /> : digit}
            </div>
          ))}
        </div>
      );
    case "file-upload":
      return (
        <div style={col({ width: 480, gap: 14, color: c.onSurface })}>
          <div style={row({ position: "relative", justifyContent: "center", height: 190 })}>
            <svg width={480} height={190} viewBox="0 0 480 190" style={{ position: "absolute", top: 0, left: 0 }}>
              <path d="M52 4H196C222 4 226 18 250 18C274 18 280 4 306 4H428C456 4 476 24 476 52V138C476 166 456 186 428 186H52C24 186 4 166 4 138V52C4 24 24 4 52 4Z" fill={c.primaryContainer} stroke={c.primary} strokeWidth={5} strokeDasharray="16 12" strokeLinecap="round" />
            </svg>
            <span style={{ ...display(31, 600), color: c.onPrimaryContainer }}>Drop 3 files</span>
          </div>
          {([["passport.pdf", 0.68], ["tickets.png", 1]] as const).map(([name, part]) => (
            <div key={name} style={row({ position: "relative", height: 84, padding: "0 28px", borderRadius: 26, overflow: "hidden", backgroundColor: c.surfaceContainerHigh })}>
              <svg width={480} height={84} viewBox="0 0 480 84" style={{ position: "absolute", top: 0, left: 0 }}>
                <path d={part === 1 ? "M0 0H480V84H0Z" : "M0 0H322C340 14 304 28 322 42C340 56 304 70 322 84H0Z"} fill={c.secondaryContainer} />
              </svg>
              <span style={{ ...body(28), color: c.onSecondaryContainer }}>{name}</span>
              <div style={{ display: "flex", marginLeft: "auto" }}>
                {part === 1 ? <Icon name="mark" size={36} color={c.primary} /> : <span style={{ ...body(24), color: c.onSurfaceVariant }}>68%</span>}
              </div>
            </div>
          ))}
        </div>
      );
    case "color-picker":
      return (
        <div style={col({ width: 400, gap: 26, alignItems: "center" })}>
          <div style={row({ position: "relative", justifyContent: "center", width: 320, height: 320 })}>
            {["#e0483e", "#e8842c", "#e6bd2d", "#7fb83a", "#2fa36b", "#25a5a8", "#2b86d1", "#4d62dc", "#7e4fd6", "#b045c4", "#d8439b", "#e04468"].map((tone, i) => (
              <svg key={tone} width={320} height={320} viewBox="0 0 320 320" style={{ position: "absolute", top: 0, left: 0 }}>
                <path d="M160 160L117 6A160 160 0 0 1 203 6Z" transform={`rotate(${i * 30} 160 160)`} fill={tone} />
              </svg>
            ))}
            <svg width={320} height={320} viewBox="0 0 320 320" style={{ position: "absolute", top: 0, left: 0 }}>
              {[0.12, 0.16, 0.2, 0.26, 0.34, 0.44].map((opacity, i) => (
                <circle key={opacity} cx={160} cy={160} r={140 - i * 22} fill="#ffffff" fillOpacity={opacity} />
              ))}
              <circle cx={248} cy={92} r={29} fill="#eaa14f" stroke="#ffffff" strokeWidth={7} />
            </svg>
          </div>
          <div style={row({ gap: 14 })}>
            {["#e0483e", "#eaa14f", "#2fa36b", "#2b86d1", "#7e4fd6"].map((tone, i) => (
              <Glyph key={tone} name={i === 1 ? "cookie-9" : "circle"} size={i === 1 ? 62 : 52} color={tone} />
            ))}
          </div>
        </div>
      );
    case "rolling-number":
      return (
        <div style={row({ gap: 6, height: 230, padding: "0 38px", borderRadius: 60, overflow: "hidden", backgroundColor: c.primaryContainer, color: c.onPrimaryContainer })}>
          {([["$", 0], ["1", 0], [",", 0], ["2", -14], ["8", 34], ["4", -52]] as const).map(([digit, shift], i) => (
            <div key={i} style={col({ position: "relative", alignItems: "center", justifyContent: "center", height: 230, width: digit === "," ? 26 : 66, ...display(104, 600) })}>
              {shift ? <div style={{ position: "absolute", top: shift - 62, left: 0, width: 66, display: "flex", justifyContent: "center", opacity: 0.28 }}>{(Number(digit) + 9) % 10}</div> : null}
              <div style={{ position: "absolute", top: shift + 58, left: 0, width: digit === "," ? 26 : 66, display: "flex", justifyContent: "center" }}>{digit}</div>
              {shift ? <div style={{ position: "absolute", top: shift + 178, left: 0, width: 66, display: "flex", justifyContent: "center", opacity: 0.28 }}>{(Number(digit) + 1) % 10}</div> : null}
            </div>
          ))}
        </div>
      );
    case "text-marker": {
      const word = (text: string, mark: MarkName, width: number, ink: string, seed: number) => (
        <div style={row({ position: "relative", justifyContent: "center", width, height: 96, color: mark === "highlight" ? c.onTertiaryContainer : c.onSurface, ...display(84, 600) })}>
          <svg width={width + 120} height={176} viewBox={`-60 -112 ${width + 120} 176`} style={{ position: "absolute", left: -60, top: -34 }}>
            <path d={markPath(mark, { width, em: 84 }, seed)} fill={ink} />
          </svg>
          {text}
        </div>
      );
      return (
        <div style={col({ gap: 44, alignItems: "flex-start" })}>
          {word("Marked", "highlight", 300, c.tertiaryContainer, 4)}
          {word("by hand", "circle", 316, c.primary, 2)}
          {word("with ink", "wavy", 312, c.error, 3)}
        </div>
      );
    }
    case "empty-state":
      return (
        <div style={col({ width: 460, alignItems: "center", gap: 26 })}>
          <div style={row({ position: "relative", justifyContent: "center", width: 380, height: 240 })}>
            <div style={{ position: "absolute", left: 10, top: 104, display: "flex" }}><Glyph name="clover-4" size={84} color={c.tertiaryContainer} /></div>
            <div style={{ position: "absolute", right: 22, top: 20, display: "flex" }}><Glyph name="sunny" size={70} color={c.secondaryContainer} rotate={12} /></div>
            <div style={{ position: "absolute", right: 12, bottom: 22, display: "flex" }}><Glyph name="circle" size={34} color={c.tertiary} /></div>
            <Glyph name="cookie-9" size={216} color={c.primary} />
            <svg width={216} height={216} viewBox="0 0 216 216" style={{ position: "absolute", top: 12, left: 82 }}>
              <rect x={70} y={84} width={18} height={36} rx={9} fill={c.onPrimary} />
              <rect x={126} y={84} width={18} height={36} rx={9} fill={c.onPrimary} />
            </svg>
          </div>
          <span style={{ ...display(38, 600), color: c.onSurface }}>No trips yet</span>
          <Pill label="Plan a trip" bg={c.primary} fg={c.onPrimary} height={72} size={27} />
        </div>
      );
    case "stepper":
      return (
        <div style={col({ width: 500, gap: 24 })}>
          <div style={row({ width: 500 })}>
            {[0, 1, 2, 3].map((i) => (
              <div key={i} style={row({ width: i === 3 ? 92 : 136 })}>
                <div style={row({ position: "relative", justifyContent: "center", width: i === 2 ? 92 : 68, height: 92 })}>
                  <div style={{ position: "absolute", top: i === 2 ? 0 : 12, left: 0, display: "flex" }}>
                    <Glyph name={i === 2 ? "triangle" : "circle"} size={i === 2 ? 92 : 68} color={i < 3 ? c.primary : c.surfaceContainerHighest} />
                  </div>
                  {i < 2 ? <Icon name="mark" size={36} color={c.onPrimary} /> : <span style={{ ...display(32, 600), color: i === 2 ? c.onPrimary : c.onSurfaceVariant, marginTop: i === 2 ? 12 : 0 }}>{String(i + 1)}</span>}
                </div>
                {i < 3 ? <div style={{ display: "flex", flex: 1, height: 8, margin: "0 7px", borderRadius: 4, backgroundColor: i < 2 ? c.primary : c.surfaceContainerHighest }} /> : null}
              </div>
            ))}
          </div>
          <div style={col({ gap: 14, padding: 28, borderRadius: 40, backgroundColor: c.surfaceContainer })}>
            <span style={{ ...display(30, 600), color: c.onSurface }}>Payment</span>
            <div style={{ display: "flex", height: 70, borderRadius: 22, backgroundColor: c.surfaceContainerHighest }} />
            <div style={row({ gap: 14 })}>
              <div style={{ display: "flex", flex: 1, height: 70, borderRadius: 22, backgroundColor: c.surfaceContainerHighest }} />
              <div style={{ display: "flex", flex: 1, height: 70, borderRadius: 22, backgroundColor: c.surfaceContainerHighest }} />
            </div>
          </div>
        </div>
      );
    case "swipe-actions":
      return (
        <div style={col({ width: 500, gap: 6 })}>
          {([["Maya Chen", 14], ["Jonas Weber", 178], ["Priya Nair", 14]] as const).map(([name, x], i) => (
            <div key={name} style={row({ position: "relative", height: 108, overflow: "hidden", borderRadius: i === 1 ? 40 : 28 })}>
              {i === 1 ? (
                <div style={row({ position: "absolute", top: 0, right: 0, width: 166, height: 108, gap: 14, padding: "0 26px", borderRadius: 40, backgroundColor: c.tertiary, justifyContent: "center", ...display(27, 600), color: c.onTertiary })}>Archive</div>
              ) : null}
              <div style={row({ position: "absolute", top: 0, left: i === 1 ? -x : -x, width: 500, height: 108, gap: 20, padding: "0 26px", borderRadius: i === 1 ? 40 : 28, backgroundColor: c.surfaceContainerHigh, color: c.onSurface })}>
                <Glyph name="circle" size={62} color={c.primaryContainer} />
                <div style={col({ gap: 10 })}>
                  <span style={display(28, 600)}>{name}</span>
                  <div style={{ display: "flex", width: 210, height: 12, borderRadius: 6, backgroundColor: c.outlineVariant }} />
                </div>
              </div>
            </div>
          ))}
        </div>
      );
    case "task-queue":
      return (
        <div style={col({ width: 490, color: c.onSurface })}>
          <div style={col({ margin: "0 22px", padding: "20px 22px 40px", gap: 14, borderRadius: "36px 36px 0 0", backgroundColor: c.surfaceContainer })}>
            <span style={{ ...display(25, 600), color: c.tertiary }}>3 queued</span>
            {["Write the tests", "Fix the error texts", "Open a pull request"].map((text, i) => (
              <div key={text} style={row({ gap: 16 })}>
                <div style={row({ justifyContent: "center", width: 46, height: 46, borderRadius: 23, backgroundColor: i === 0 ? c.tertiaryContainer : c.surfaceContainerHighest, color: i === 0 ? c.onTertiaryContainer : c.onSurfaceVariant, ...body(23) })}>{String(i + 1)}</div>
                <span style={body(27)}>{text}</span>
              </div>
            ))}
          </div>
          <div style={row({ height: 108, marginTop: -22, padding: "0 20px 0 32px", borderRadius: 42, backgroundColor: c.surfaceContainerHighest })}>
            <span style={{ ...body(27), color: c.onSurfaceVariant }}>Line up what’s next</span>
            <div style={row({ justifyContent: "center", marginLeft: "auto", width: 68, height: 68, borderRadius: 22, backgroundColor: c.primary })}>
              <div style={{ display: "flex", width: 24, height: 24, borderRadius: 6, backgroundColor: c.onPrimary }} />
            </div>
          </div>
        </div>
      );
    case "rating":
      return (
        <div style={col({ gap: 26, alignItems: "center" })}>
          <div style={row({ gap: 14 })}>
            {[0, 1, 2, 3, 4].map((i) =>
              i < 4 ? (
                <svg key={i} width={88} height={88} viewBox="0 0 100 100">
                  <path d="M45.3 7.7Q50 -1.2 54.7 7.7L64.5 26.2Q67.1 31.2 72.6 32.1L93.2 35.7Q103.1 37.4 96.1 44.6L81.5 59.6Q77.6 63.6 78.4 69.1L81.4 89.9Q82.8 99.8 73.8 95.4L55 86.1Q50 83.7 45 86.1L26.2 95.4Q17.2 99.8 18.6 89.9L21.6 69.1Q22.4 63.6 18.5 59.6L3.9 44.6Q-3.1 37.4 6.8 35.7L27.4 32.1Q32.9 31.2 35.5 26.2Z" fill={c.primary} />
                </svg>
              ) : (
                <div key={i} style={row({ justifyContent: "center", width: 88, height: 88 })}>
                  <div style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: c.outline }} />
                </div>
              ),
            )}
          </div>
          <span style={{ ...body(30), color: c.onSurfaceVariant }}>Really good</span>
        </div>
      );
    case "reaction-button":
      return (
        <div style={col({ gap: 30, alignItems: "flex-start" })}>
          <div style={row({ gap: 10, padding: "16px 20px", borderRadius: 60, backgroundColor: c.surfaceContainerHigh, boxShadow: "0 12px 30px rgba(0,0,0,0.14)" })}>
            <Reacting name="like" size={70} body={c.primary} ink={c.onPrimary} />
            <Reacting name="love" size={70} body={c.error} ink={c.onError} />
            <div style={{ display: "flex", marginTop: -54 }}>
              <Reacting name="laugh" size={118} body={c.tertiaryFixedDim} ink={c.onTertiaryFixed} />
            </div>
            <Reacting name="wow" size={70} body={c.secondaryFixedDim} ink={c.onSecondaryFixed} />
            <Reacting name="sad" size={70} body={c.primaryFixedDim} ink={c.onPrimaryFixed} />
          </div>
          <div style={row({ gap: 18, height: 104, padding: "0 40px 0 26px", borderRadius: 32, backgroundColor: c.surfaceContainerHighest, color: c.onSurface })}>
            <Reacting name="laugh" size={64} body={c.tertiaryFixedDim} ink={c.onTertiaryFixed} />
            <span style={display(38, 600)}>Haha</span>
          </div>
        </div>
      );
    case "message-bubble": {
      const said = (text: string, radius: string, mine = false) => (
        <div style={row({ height: 84, padding: "0 32px", borderRadius: radius, backgroundColor: mine ? c.primary : c.surfaceContainerHighest, color: mine ? c.onPrimary : c.onSurface, ...body(30) })}>{text}</div>
      );
      return (
        <div style={col({ width: 470, gap: 34 })}>
          <div style={row({ gap: 16, alignItems: "flex-end" })}>
            <div style={row({ justifyContent: "center", width: 64, height: 64, marginBottom: 44, borderRadius: 32, backgroundColor: c.tertiaryContainer, color: c.onTertiaryContainer, ...body(24) })}>MC</div>
            <div style={col({ alignItems: "flex-start", gap: 6 })}>
              {said("He’s at the door again.", "36px 36px 36px 10px")}
              {said("With flowers.", "10px 36px 36px 36px")}
              <div style={row({ gap: 6, height: 62, marginTop: -24, marginLeft: 22, padding: "0 20px 0 12px", borderRadius: 34, border: `6px solid ${c.surface}`, backgroundColor: c.secondaryContainer, color: c.onSecondaryContainer, ...body(26) })}>
                <Reacting name="love" size={40} body={c.error} ink={c.onError} />
                <Reacting name="laugh" size={40} body={c.tertiaryFixedDim} ink={c.onTertiaryFixed} />
                <span style={{ marginLeft: 4 }}>3</span>
              </div>
            </div>
          </div>
          <div style={col({ alignItems: "flex-end" })}>{said("That’s the pizza.", "36px 36px 36px 36px", true)}</div>
        </div>
      );
    }
    case "message-input":
      return (
        <div style={row({ width: 464, gap: 12, alignItems: "flex-end" })}>
          <div style={col({ flex: 1, padding: 14, gap: 6, borderRadius: 54, backgroundColor: c.surfaceContainerHighest, color: c.onSurface })}>
            <div style={row({ gap: 12 })}>
              <div style={row({ width: 148, height: 148, justifyContent: "center", borderRadius: 40, backgroundColor: c.primaryContainer })}>
                <svg width={110} height={110} viewBox="0 0 100 100">
                  <path d="M50 24C76 14 96 32 94 58C92 82 72 94 50 94C28 94 8 82 6 58C4 32 24 14 50 24Z" fill={c.error} />
                  <path d="M50 30C38 36 28 34 22 26C32 26 38 22 42 16C38 12 36 8 36 4C44 6 48 10 50 14C52 8 58 2 66 2C64 8 60 12 58 16C64 22 70 24 78 24C74 34 62 36 50 30Z" fill={c.primary} />
                </svg>
              </div>
              <div style={col({ flex: 1, height: 148, padding: 18, justifyContent: "space-between", alignItems: "flex-start", borderRadius: 40, backgroundColor: c.surface })}>
                <div style={row({ height: 42, padding: "0 14px", borderRadius: 13, backgroundColor: c.tertiaryContainer, color: c.onTertiaryContainer, ...body(21) })}>PDF</div>
                <div style={col({})}>
                  <span style={body(24)}>plan.pdf</span>
                  <span style={{ ...body(20), color: c.onSurfaceVariant }}>184 kB</span>
                </div>
              </div>
            </div>
            <div style={row({ height: 70, gap: 14, paddingLeft: 8 })}>
              <Icon name="add" size={32} color={c.onSurfaceVariant} />
              <div style={row({ gap: 8, ...body(28) })}>
                <span>Ripe,</span>
                <span style={{ padding: "2px 10px", borderRadius: 10, backgroundColor: c.primaryContainer, color: c.onPrimaryContainer }}>@Nora</span>
                <span style={{ marginLeft: -6 }}>?</span>
              </div>
            </div>
          </div>
          <div style={row({ width: 104, height: 84, justifyContent: "center", borderRadius: 42, backgroundColor: c.primary })}>
            <svg width={46} height={46} viewBox="0 0 24 24">
              <path d="M3.73 5.23A0.8 0.8 0 0 1 4.83 4.27L20.33 11.27A0.8 0.8 0 0 1 20.33 12.73L4.83 19.73A0.8 0.8 0 0 1 3.73 18.77L5.43 13.07A0.8 0.8 0 0 1 6.05 12.51L8.74 12L6.05 11.49A0.8 0.8 0 0 1 5.43 10.93Z" fill={c.onPrimary} />
            </svg>
          </div>
        </div>
      );
    case "mentions":
      return (
        <div style={col({ width: 480, gap: 16, color: c.onSurface })}>
          <div style={col({ width: 360, padding: 12, gap: 4, borderRadius: 38, backgroundColor: c.surfaceContainer, boxShadow: "0 12px 30px rgba(0,0,0,0.14)" })}>
            {([["checkout.tsx", "cookie-4"], ["chart.tsx", "clover-4"], ["Chloe Martin", "circle"]] as const).map(([label, shape], i) => (
              <div key={label} style={row({ gap: 16, height: 68, padding: "0 20px", borderRadius: 24, backgroundColor: i === 0 ? c.secondaryContainer : "transparent", color: i === 0 ? c.onSecondaryContainer : c.onSurface })}>
                <Glyph name={shape} size={28} color={i === 0 ? c.onSecondaryContainer : c.primary} />
                <span style={body(27)}>{label}</span>
              </div>
            ))}
          </div>
          <div style={row({ gap: 9, height: 104, padding: "0 32px", borderRadius: 40, backgroundColor: c.surfaceContainerHigh, ...body(29) })}>
            <span>Tidy up</span>
            <span style={{ padding: "2px 10px", borderRadius: 10, backgroundColor: c.primaryContainer, color: c.onPrimaryContainer }}>@ch</span>
            <div style={{ width: 3, height: 36, marginLeft: -6, backgroundColor: c.primary }} />
          </div>
        </div>
      );
    case "questionnaire":
      return (
        <div style={col({ width: 480, padding: 28, gap: 22, borderRadius: 44, backgroundColor: c.surfaceContainer, color: c.onSurface })}>
          <div style={row({ gap: 14 })}>
            <Glyph name="soft-burst" size={34} color={c.tertiary} />
            <span style={display(29, 600)}>Where to first?</span>
          </div>
          <div style={col({ gap: 5 })}>
            {["The old town", "The coast", "Something else…"].map((label, i) => (
              <div key={label} style={row({ gap: 18, height: 78, padding: "0 18px", borderRadius: i === 1 ? 30 : i === 0 ? "30px 30px 8px 8px" : "8px 8px 30px 30px", backgroundColor: i === 1 ? c.secondaryContainer : c.surfaceContainerHighest, color: i === 1 ? c.onSecondaryContainer : i === 2 ? c.onSurfaceVariant : c.onSurface })}>
                <div style={row({ position: "relative", justifyContent: "center", width: 46, height: 46 })}>
                  <div style={{ position: "absolute", top: 0, left: 0, display: "flex" }}>
                    <Glyph name={i === 1 ? "cookie-9" : "circle"} size={46} color={i === 1 ? c.primary : c.surface} />
                  </div>
                  {i === 1 ? (
                    <svg width={28} height={28} viewBox="0 0 24 24"><path d="M5.5 12.5l4.2 4.2L18.5 8" fill="none" stroke={c.onPrimary} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" /></svg>
                  ) : (
                    <span style={{ ...body(23), color: c.onSurfaceVariant }}>{String(i + 1)}</span>
                  )}
                </div>
                <span style={body(27)}>{label}</span>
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
    case "ascii-phoenix":
      // Traced from the component at 72 rows.
      return (
        <div style={{ display: "flex", width: 480, height: 460, borderRadius: 48, overflow: "hidden" }}>
          <svg width={480} height={460} viewBox="0 0 480 460">
            <rect width={480} height={460} fill="#150a14" />
            <g fill="none">
              <path strokeWidth={6.8} stroke="#8f1626" d="M71.3 73.5h11.5M75.2 79.9h15.3M79 86.3h23M67.5 92.6h7.7M86.7 92.6h30.7M71.3 99h15.3M94.3 99h38.3M75.2 105.4h69M82.8 111.8h84.3M278.3 111.8h3.8M94.3 118.2h95.8M278.3 118.2h11.5M75.2 124.6h118.8M274.5 124.6h42.2M82.8 131h115M278.3 131h49.8M335.8 131h3.8M424 131h19.2M98.2 137.4h103.5M282.2 137.4h61.3M389.5 137.4h46M82.8 143.8h23M113.5 143.8h92M286 143.8h138M86.7 150.1h118.8M274.5 150.1h141.8M424 150.1h19.2M102 156.5h111.2M270.7 156.5h164.8M98.2 162.9h118.8M263 162.9h161M94.3 169.3h126.5M259.2 169.3h30.7M316.7 169.3h88.2M117.3 175.7h115M255.3 175.7h34.5M305.2 175.7h122.7M109.7 182.1h310.5M121.2 188.5h272.2M136.5 194.9h276M140.3 201.3h15.3M159.5 201.3h222.3M159.5 207.6h233.8M163.3 214h207M381.8 214h11.5M171 220.4h7.7M186.3 220.4h191.7M186.3 226.8h141.8M332 226.8h19.2M358.8 226.8h3.8M186.3 233.2h7.7M197.8 233.2h7.7M224.7 233.2h103.5M220.8 239.6h84.3M309 239.6h7.7M220.8 246h69M297.5 246h3.8M217 252.4h72.8M213.2 258.8h72.8M209.3 265.1h76.7M201.7 271.5h88.2M190.2 277.9h99.7M182.5 284.3h107.3M182.5 290.7h115M44.5 297.1h34.5M182.5 297.1h122.7M33 303.5h53.7M167.2 303.5h3.8M174.8 303.5h138M25.3 309.9h65.2M151.8 309.9h153.3M21.5 316.3h34.5M59.8 316.3h7.7M75.2 316.3h23M144.2 316.3h138M289.8 316.3h23M13.8 322.6h34.5M82.8 322.6h15.3M140.3 322.6h99.7M243.8 322.6h42.2M293.7 322.6h19.2M13.8 329h30.7M82.8 329h7.7M132.7 329h26.8M163.3 329h65.2M243.8 329h46M297.5 329h15.3M13.8 335.4h30.7M117.3 335.4h111.2M243.8 335.4h11.5M263 335.4h26.8M297.5 335.4h15.3M13.8 341.8h34.5M59.8 341.8h3.8M102 341.8h34.5M140.3 341.8h42.2M186.3 341.8h34.5M266.8 341.8h15.3M301.3 341.8h7.7M10 348.2h38.3M59.8 348.2h53.7M128.8 348.2h46M194 348.2h23M270.7 348.2h7.7M6.2 354.6h49.8M63.7 354.6h11.5M90.5 354.6h7.7M117.3 354.6h49.8M186.3 354.6h26.8M10 361h69M90.5 361h69M182.5 361h23M13.8 367.4h138M174.8 367.4h19.2M17.7 373.8h115M167.2 373.8h19.2M29.2 380.1h92M159.5 380.1h19.2M293.7 380.1h7.7M36.8 386.5h69M151.8 386.5h15.3M171 386.5h26.8M224.7 386.5h23M263 386.5h7.7M286 386.5h23M67.5 392.9h3.8M140.3 392.9h15.3M163.3 392.9h42.2M224.7 392.9h84.3M132.7 399.3h11.5M159.5 399.3h157.2M155.7 405.7h168.7M144.2 412.1h180.2M140.3 418.5h184M140.3 424.9h187.8M144.2 431.3h180.2M178.7 437.6h61.3M205.5 444h34.5M213.2 450.4h23M217 456.8h7.7" />
              <path strokeWidth={6.8} stroke="#d8322c" d="M79 79.9h11.5M86.7 86.3h7.7M86.7 92.6h15.3M94.3 99h7.7M86.7 105.4h19.2M90.5 111.8h23M144.2 111.8h3.8M155.7 111.8h11.5M94.3 118.2h7.7M105.8 118.2h15.3M140.3 118.2h7.7M151.8 118.2h23M278.3 118.2h3.8M286 118.2h3.8M94.3 124.6h11.5M121.2 124.6h15.3M171 124.6h3.8M178.7 124.6h3.8M274.5 124.6h3.8M282.2 124.6h3.8M98.2 131h19.2M136.5 131h11.5M174.8 131h11.5M278.3 131h23M424 131h19.2M98.2 137.4h11.5M117.3 137.4h7.7M155.7 137.4h3.8M182.5 137.4h11.5M197.8 137.4h3.8M282.2 137.4h38.3M416.3 137.4h15.3M102 143.8h3.8M171 143.8h3.8M178.7 143.8h3.8M197.8 143.8h3.8M286 143.8h3.8M309 143.8h3.8M316.7 143.8h7.7M358.8 143.8h11.5M412.5 143.8h7.7M102 150.1h19.2M125 150.1h3.8M132.7 150.1h3.8M163.3 150.1h3.8M178.7 150.1h26.8M274.5 150.1h11.5M312.8 150.1h11.5M355 150.1h3.8M362.7 150.1h19.2M408.7 150.1h7.7M102 156.5h3.8M113.5 156.5h11.5M132.7 156.5h7.7M159.5 156.5h11.5M182.5 156.5h11.5M197.8 156.5h7.7M270.7 156.5h7.7M316.7 156.5h3.8M351.2 156.5h11.5M374.2 156.5h3.8M393.3 156.5h26.8M98.2 162.9h3.8M105.8 162.9h3.8M136.5 162.9h3.8M174.8 162.9h3.8M190.2 162.9h3.8M201.7 162.9h7.7M266.8 162.9h7.7M332 162.9h11.5M358.8 162.9h3.8M374.2 162.9h11.5M393.3 162.9h23M197.8 169.3h11.5M259.2 169.3h23M324.3 169.3h11.5M343.5 169.3h3.8M351.2 169.3h3.8M393.3 169.3h11.5M148 175.7h19.2M194 175.7h19.2M282.2 175.7h3.8M320.5 175.7h19.2M347.3 175.7h3.8M358.8 175.7h3.8M378 175.7h23M144.2 182.1h19.2M201.7 182.1h3.8M217 182.1h23M316.7 182.1h3.8M324.3 182.1h7.7M335.8 182.1h15.3M393.3 182.1h7.7M121.2 188.5h23M148 188.5h7.7M163.3 188.5h11.5M209.3 188.5h7.7M224.7 188.5h15.3M293.7 188.5h3.8M312.8 188.5h11.5M335.8 188.5h3.8M358.8 188.5h7.7M370.3 188.5h11.5M385.7 188.5h7.7M136.5 194.9h3.8M144.2 194.9h7.7M155.7 194.9h19.2M213.2 194.9h3.8M236.2 194.9h3.8M289.8 194.9h11.5M312.8 194.9h7.7M358.8 194.9h3.8M370.3 194.9h23M140.3 201.3h15.3M159.5 201.3h3.8M178.7 201.3h3.8M186.3 201.3h3.8M217 201.3h7.7M301.3 201.3h7.7M339.7 201.3h3.8M186.3 207.6h3.8M217 207.6h3.8M228.5 207.6h3.8M255.3 207.6h3.8M293.7 207.6h3.8M335.8 207.6h11.5M389.5 207.6h3.8M178.7 214h7.7M201.7 214h3.8M213.2 214h7.7M224.7 214h7.7M240 214h7.7M255.3 214h7.7M266.8 214h3.8M282.2 214h3.8M324.3 214h7.7M335.8 214h19.2M213.2 220.4h7.7M232.3 220.4h11.5M251.5 220.4h7.7M312.8 220.4h3.8M328.2 220.4h7.7M339.7 220.4h3.8M347.3 220.4h15.3M209.3 226.8h3.8M228.5 226.8h3.8M236.2 226.8h7.7M247.7 226.8h11.5M263 226.8h3.8M282.2 226.8h7.7M293.7 226.8h3.8M305.2 226.8h3.8M332 226.8h11.5M347.3 226.8h3.8M358.8 226.8h3.8M224.7 233.2h3.8M236.2 233.2h30.7M278.3 233.2h3.8M286 233.2h3.8M305.2 233.2h7.7M224.7 239.6h3.8M232.3 239.6h38.3M274.5 239.6h7.7M293.7 239.6h3.8M224.7 246h11.5M251.5 246h30.7M228.5 252.4h19.2M274.5 252.4h7.7M228.5 258.8h15.3M255.3 258.8h23M232.3 277.9h3.8M255.3 277.9h3.8M240 297.1h11.5M297.5 297.1h7.7M167.2 303.5h3.8M178.7 303.5h7.7M197.8 303.5h3.8M240 303.5h3.8M247.7 303.5h7.7M263 303.5h15.3M286 303.5h23M151.8 309.9h11.5M178.7 309.9h7.7M194 309.9h3.8M201.7 309.9h26.8M232.3 309.9h7.7M266.8 309.9h3.8M144.2 316.3h7.7M155.7 316.3h3.8M186.3 316.3h7.7M205.5 316.3h15.3M259.2 316.3h3.8M266.8 316.3h3.8M140.3 322.6h11.5M174.8 322.6h15.3M194 322.6h23M132.7 329h15.3M167.2 329h7.7M178.7 329h3.8M194 329h3.8M117.3 335.4h3.8M132.7 335.4h3.8M140.3 335.4h3.8M155.7 335.4h7.7M182.5 335.4h7.7M117.3 341.8h7.7M128.8 341.8h7.7M140.3 341.8h11.5M186.3 341.8h3.8M13.8 348.2h3.8M94.3 348.2h3.8M105.8 348.2h3.8M132.7 348.2h7.7M17.7 354.6h7.7M63.7 354.6h11.5M90.5 354.6h7.7M21.5 361h7.7" />
              <path strokeWidth={6.8} stroke="#f47a2a" d="M94.3 86.3h7.7M102 92.6h7.7M102 99h15.3M105.8 105.4h19.2M113.5 111.8h7.7M136.5 111.8h7.7M148 111.8h7.7M278.3 111.8h3.8M102 118.2h3.8M121.2 118.2h3.8M136.5 118.2h3.8M174.8 118.2h11.5M282.2 118.2h3.8M105.8 124.6h15.3M174.8 124.6h3.8M182.5 124.6h11.5M278.3 124.6h3.8M286 124.6h30.7M117.3 131h3.8M128.8 131h7.7M171 131h3.8M186.3 131h11.5M301.3 131h26.8M109.7 137.4h7.7M125 137.4h3.8M194 137.4h3.8M320.5 137.4h19.2M397.2 137.4h3.8M408.7 137.4h7.7M113.5 143.8h26.8M144.2 143.8h7.7M174.8 143.8h3.8M201.7 143.8h3.8M312.8 143.8h3.8M324.3 143.8h11.5M343.5 143.8h3.8M351.2 143.8h7.7M370.3 143.8h3.8M393.3 143.8h19.2M121.2 150.1h3.8M128.8 150.1h3.8M136.5 150.1h3.8M148 150.1h7.7M167.2 150.1h11.5M305.2 150.1h7.7M324.3 150.1h7.7M335.8 150.1h19.2M358.8 150.1h3.8M393.3 150.1h15.3M105.8 156.5h7.7M125 156.5h7.7M140.3 156.5h7.7M151.8 156.5h7.7M171 156.5h11.5M194 156.5h3.8M205.5 156.5h7.7M293.7 156.5h11.5M320.5 156.5h3.8M328.2 156.5h23M378 156.5h3.8M385.7 156.5h7.7M102 162.9h3.8M109.7 162.9h26.8M140.3 162.9h3.8M167.2 162.9h7.7M178.7 162.9h11.5M194 162.9h7.7M209.3 162.9h3.8M301.3 162.9h11.5M320.5 162.9h11.5M385.7 162.9h7.7M94.3 169.3h53.7M174.8 169.3h23M209.3 169.3h7.7M316.7 169.3h7.7M347.3 169.3h3.8M370.3 169.3h7.7M385.7 169.3h7.7M117.3 175.7h30.7M190.2 175.7h3.8M213.2 175.7h19.2M255.3 175.7h3.8M266.8 175.7h15.3M286 175.7h3.8M305.2 175.7h15.3M339.7 175.7h7.7M362.7 175.7h3.8M374.2 175.7h3.8M109.7 182.1h34.5M163.3 182.1h11.5M194 182.1h7.7M240 182.1h7.7M282.2 182.1h3.8M289.8 182.1h26.8M320.5 182.1h3.8M332 182.1h3.8M358.8 182.1h34.5M155.7 188.5h7.7M174.8 188.5h3.8M197.8 188.5h11.5M240 188.5h7.7M270.7 188.5h7.7M282.2 188.5h7.7M297.5 188.5h15.3M324.3 188.5h11.5M339.7 188.5h3.8M366.5 188.5h3.8M381.8 188.5h3.8M151.8 194.9h3.8M174.8 194.9h7.7M209.3 194.9h3.8M240 194.9h11.5M270.7 194.9h3.8M320.5 194.9h11.5M362.7 194.9h7.7M163.3 201.3h15.3M182.5 201.3h3.8M190.2 201.3h3.8M213.2 201.3h3.8M232.3 201.3h3.8M309 201.3h7.7M343.5 201.3h38.3M159.5 207.6h26.8M190.2 207.6h3.8M201.7 207.6h3.8M240 207.6h11.5M259.2 207.6h3.8M270.7 207.6h3.8M282.2 207.6h3.8M289.8 207.6h3.8M297.5 207.6h3.8M305.2 207.6h3.8M324.3 207.6h11.5M347.3 207.6h42.2M163.3 214h15.3M186.3 214h15.3M205.5 214h7.7M232.3 214h7.7M247.7 214h7.7M270.7 214h7.7M289.8 214h3.8M312.8 214h3.8M320.5 214h3.8M332 214h3.8M355 214h15.3M381.8 214h11.5M171 220.4h7.7M186.3 220.4h26.8M228.5 220.4h3.8M243.8 220.4h7.7M259.2 220.4h11.5M282.2 220.4h11.5M297.5 220.4h3.8M309 220.4h3.8M316.7 220.4h11.5M335.8 220.4h3.8M362.7 220.4h15.3M186.3 226.8h23M243.8 226.8h3.8M259.2 226.8h3.8M266.8 226.8h7.7M278.3 226.8h3.8M289.8 226.8h3.8M297.5 226.8h7.7M309 226.8h19.2M186.3 233.2h7.7M197.8 233.2h7.7M266.8 233.2h11.5M282.2 233.2h3.8M289.8 233.2h15.3M312.8 233.2h15.3M270.7 239.6h3.8M286 239.6h7.7M297.5 239.6h7.7M309 239.6h7.7M286 246h3.8M297.5 246h3.8M228.5 277.9h3.8M232.3 284.3h3.8M255.3 284.3h7.7M232.3 290.7h3.8M255.3 290.7h7.7M228.5 297.1h11.5M255.3 297.1h7.7M224.7 303.5h15.3M243.8 303.5h3.8M255.3 303.5h7.7M309 303.5h3.8M197.8 309.9h3.8M228.5 309.9h3.8M240 309.9h11.5M255.3 309.9h11.5M270.7 309.9h11.5M289.8 309.9h15.3M194 316.3h11.5M220.8 316.3h19.2M243.8 316.3h7.7M263 316.3h3.8M270.7 316.3h11.5M289.8 316.3h15.3M94.3 322.6h3.8M190.2 322.6h3.8M217 322.6h23M243.8 322.6h7.7M259.2 322.6h11.5M282.2 322.6h3.8M293.7 322.6h11.5M13.8 329h3.8M174.8 329h3.8M182.5 329h11.5M197.8 329h30.7M243.8 329h26.8M13.8 335.4h3.8M29.2 335.4h3.8M121.2 335.4h11.5M136.5 335.4h3.8M163.3 335.4h19.2M190.2 335.4h38.3M243.8 335.4h11.5M263 335.4h15.3M282.2 335.4h7.7M297.5 335.4h3.8M309 335.4h3.8M13.8 341.8h7.7M25.3 341.8h11.5M102 341.8h15.3M151.8 341.8h30.7M190.2 341.8h30.7M266.8 341.8h15.3M301.3 341.8h7.7M17.7 348.2h23M63.7 348.2h30.7M98.2 348.2h7.7M128.8 348.2h3.8M140.3 348.2h3.8M159.5 348.2h15.3M194 348.2h23M270.7 348.2h7.7M13.8 354.6h3.8M25.3 354.6h19.2M117.3 354.6h15.3M186.3 354.6h26.8M29.2 361h19.2M98.2 361h19.2M182.5 361h23M25.3 367.4h34.5M174.8 367.4h19.2M29.2 373.8h49.8M167.2 373.8h19.2M44.5 380.1h34.5M159.5 380.1h19.2M71.3 386.5h11.5M151.8 386.5h15.3M151.8 392.9h3.8" />
              <path strokeWidth={6.8} stroke="#ffbe46" d="M109.7 92.6h7.7M117.3 99h3.8M125 99h7.7M125 105.4h3.8M140.3 105.4h3.8M121.2 111.8h15.3M125 118.2h11.5M186.3 118.2h3.8M121.2 131h7.7M136.5 137.4h7.7M339.7 137.4h3.8M389.5 137.4h7.7M401 137.4h7.7M140.3 143.8h3.8M335.8 143.8h7.7M347.3 143.8h3.8M374.2 143.8h7.7M385.7 143.8h7.7M140.3 150.1h7.7M332 150.1h3.8M381.8 150.1h11.5M148 156.5h3.8M324.3 156.5h3.8M381.8 156.5h3.8M144.2 162.9h23M213.2 162.9h3.8M312.8 162.9h7.7M148 169.3h7.7M171 169.3h3.8M217 169.3h3.8M366.5 169.3h3.8M378 169.3h7.7M167.2 175.7h3.8M174.8 175.7h15.3M259.2 175.7h7.7M366.5 175.7h7.7M174.8 182.1h19.2M247.7 182.1h3.8M263 182.1h19.2M286 182.1h3.8M186.3 188.5h3.8M194 188.5h3.8M251.5 188.5h3.8M259.2 188.5h3.8M278.3 188.5h3.8M343.5 188.5h3.8M355 188.5h3.8M182.5 194.9h26.8M266.8 194.9h3.8M274.5 194.9h3.8M282.2 194.9h3.8M332 194.9h3.8M343.5 194.9h15.3M205.5 201.3h7.7M270.7 201.3h3.8M286 201.3h7.7M316.7 201.3h15.3M335.8 201.3h3.8M194 207.6h7.7M205.5 207.6h11.5M251.5 207.6h3.8M301.3 207.6h3.8M309 207.6h11.5M263 214h3.8M278.3 214h3.8M286 214h3.8M293.7 214h7.7M309 214h3.8M316.7 214h3.8M270.7 220.4h11.5M293.7 220.4h3.8M301.3 220.4h7.7M274.5 226.8h3.8M52.2 297.1h3.8M251.5 309.9h3.8M90.5 316.3h7.7M251.5 316.3h7.7M305.2 316.3h7.7M13.8 322.6h11.5M33 322.6h3.8M251.5 322.6h7.7M270.7 322.6h11.5M305.2 322.6h7.7M17.7 329h19.2M270.7 329h19.2M297.5 329h15.3M17.7 335.4h11.5M33 335.4h11.5M301.3 335.4h7.7M21.5 341.8h3.8M36.8 341.8h11.5M59.8 341.8h3.8M40.7 348.2h7.7M59.8 348.2h3.8M144.2 348.2h15.3M6.2 354.6h7.7M44.5 354.6h7.7M132.7 354.6h34.5M10 361h11.5M48.3 361h11.5M90.5 361h7.7M117.3 361h11.5M136.5 361h23M13.8 367.4h11.5M59.8 367.4h53.7M117.3 367.4h3.8M125 367.4h26.8M17.7 373.8h11.5M79 373.8h19.2M105.8 373.8h3.8M117.3 373.8h7.7M29.2 380.1h15.3M79 380.1h30.7M36.8 386.5h34.5M82.8 386.5h7.7M102 386.5h3.8M67.5 392.9h3.8M140.3 392.9h11.5M140.3 399.3h3.8" />
              <path strokeWidth={6.8} stroke="#ffedb8" d="M121.2 99h3.8M128.8 105.4h11.5M335.8 131h3.8M128.8 137.4h7.7M381.8 143.8h3.8M155.7 169.3h15.3M171 175.7h3.8M251.5 182.1h11.5M178.7 188.5h7.7M190.2 188.5h3.8M255.3 188.5h3.8M263 188.5h7.7M289.8 188.5h3.8M347.3 188.5h7.7M251.5 194.9h15.3M278.3 194.9h3.8M286 194.9h3.8M335.8 194.9h7.7M194 201.3h11.5M243.8 201.3h26.8M274.5 201.3h11.5M332 201.3h3.8M263 207.6h7.7M274.5 207.6h7.7M286 207.6h3.8M320.5 207.6h3.8M301.3 214h7.7M44.5 297.1h7.7M56 297.1h23M33 303.5h53.7M25.3 309.9h65.2M21.5 316.3h34.5M59.8 316.3h7.7M75.2 316.3h15.3M25.3 322.6h7.7M36.8 322.6h11.5M82.8 322.6h11.5M36.8 329h7.7M82.8 329h7.7M278.3 335.4h3.8M52.2 354.6h3.8M59.8 361h19.2M128.8 361h7.7M113.5 367.4h3.8M121.2 367.4h3.8M98.2 373.8h7.7M109.7 373.8h7.7M125 373.8h7.7M109.7 380.1h11.5M90.5 386.5h11.5M132.7 399.3h7.7" />
              <path strokeWidth={6.8} stroke="#ff8a2b" d="M178.7 386.5h3.8M236.2 392.9h7.7M209.3 399.3h7.7M286 405.7h7.7M190.2 418.5h11.5M171 424.9h7.7M312.8 431.3h3.8" />
              <path strokeWidth={6.8} stroke="#6f5f68" d="M293.7 380.1h7.7M171 386.5h7.7M182.5 386.5h15.3M224.7 386.5h23M263 386.5h7.7M286 386.5h23M163.3 392.9h42.2M224.7 392.9h11.5M243.8 392.9h65.2M159.5 399.3h49.8M217 399.3h99.7M155.7 405.7h130.3M293.7 405.7h30.7M144.2 412.1h180.2M140.3 418.5h49.8M201.7 418.5h122.7M140.3 424.9h30.7M178.7 424.9h149.5M144.2 431.3h168.7M316.7 431.3h7.7M178.7 437.6h61.3M205.5 444h34.5M213.2 450.4h23M217 456.8h7.7" />
              <path strokeWidth={1.8} stroke="#1c0709" opacity={0.3} d="M71.3 73.5h6.9M75.2 79.9h6.9M86.7 79.9h3M82.8 86.3h3M90.5 86.3h6.9M67.5 92.6h3M86.7 92.6h22.2M75.2 99h10.7M94.3 99h26M125 99h6.9M75.2 105.4h14.5M94.3 105.4h6.9M105.8 105.4h14.5M125 105.4h10.7M140.3 105.4h3M82.8 111.8h3M90.5 111.8h6.9M102 111.8h3M109.7 111.8h3M117.3 111.8h14.5M144.2 111.8h6.9M159.5 111.8h3M278.3 111.8h3M98.2 118.2h3M105.8 118.2h10.7M125 118.2h10.7M151.8 118.2h10.7M167.2 118.2h10.7M282.2 118.2h3M75.2 124.6h6.9M90.5 124.6h14.5M109.7 124.6h10.7M167.2 124.6h18.4M278.3 124.6h3M293.7 124.6h3M305.2 124.6h10.7M82.8 131h22.2M109.7 131h26M151.8 131h3M171 131h10.7M186.3 131h10.7M316.7 131h10.7M431.7 131h3M439.3 131h3M98.2 137.4h10.7M117.3 137.4h3M132.7 137.4h10.7M155.7 137.4h6.9M293.7 137.4h6.9M312.8 137.4h3M332 137.4h3M393.3 137.4h6.9M404.8 137.4h10.7M420.2 137.4h10.7M82.8 143.8h6.9M94.3 143.8h10.7M117.3 143.8h14.5M136.5 143.8h10.7M163.3 143.8h18.4M309 143.8h10.7M328.2 143.8h3M381.8 143.8h18.4M404.8 143.8h10.7M420.2 143.8h3M90.5 150.1h26M121.2 150.1h6.9M132.7 150.1h3M140.3 150.1h6.9M159.5 150.1h3M174.8 150.1h6.9M278.3 150.1h3M286 150.1h10.7M305.2 150.1h3M316.7 150.1h3M328.2 150.1h3M343.5 150.1h14.5M362.7 150.1h18.4M385.7 150.1h3M393.3 150.1h14.5M424 150.1h3M439.3 150.1h3M105.8 156.5h3M113.5 156.5h26M148 156.5h3M167.2 156.5h3M174.8 156.5h10.7M190.2 156.5h6.9M205.5 156.5h3M282.2 156.5h3M293.7 156.5h3M301.3 156.5h3M312.8 156.5h3M320.5 156.5h3M335.8 156.5h26M393.3 156.5h6.9M404.8 156.5h10.7M420.2 156.5h14.5M98.2 162.9h10.7M117.3 162.9h18.4M148 162.9h6.9M159.5 162.9h10.7M178.7 162.9h3M186.3 162.9h3M197.8 162.9h3M209.3 162.9h6.9M274.5 162.9h3M301.3 162.9h3M309 162.9h10.7M389.5 162.9h10.7M404.8 162.9h3M412.5 162.9h10.7M98.2 169.3h6.9M109.7 169.3h3M117.3 169.3h14.5M136.5 169.3h3M148 169.3h18.4M194 169.3h3M209.3 169.3h6.9M266.8 169.3h6.9M278.3 169.3h3M324.3 169.3h3M347.3 169.3h6.9M358.8 169.3h3M374.2 169.3h6.9M385.7 169.3h3M393.3 169.3h3M121.2 175.7h14.5M140.3 175.7h6.9M167.2 175.7h14.5M201.7 175.7h3M209.3 175.7h10.7M224.7 175.7h3M263 175.7h10.7M278.3 175.7h3M316.7 175.7h3M328.2 175.7h3M370.3 175.7h3M385.7 175.7h3M393.3 175.7h3M404.8 175.7h14.5M424 175.7h3M109.7 182.1h14.5M128.8 182.1h22.2M159.5 182.1h3M167.2 182.1h3M190.2 182.1h6.9M217 182.1h14.5M251.5 182.1h3M266.8 182.1h10.7M286 182.1h3M305.2 182.1h10.7M332 182.1h3M347.3 182.1h3M370.3 182.1h22.2M404.8 182.1h3M412.5 182.1h3M121.2 188.5h18.4M144.2 188.5h22.2M178.7 188.5h14.5M201.7 188.5h3M228.5 188.5h14.5M255.3 188.5h3M263 188.5h14.5M282.2 188.5h3M297.5 188.5h10.7M324.3 188.5h3M343.5 188.5h3M370.3 188.5h14.5M389.5 188.5h3M136.5 194.9h3M144.2 194.9h3M151.8 194.9h18.4M182.5 194.9h3M190.2 194.9h6.9M205.5 194.9h3M213.2 194.9h3M247.7 194.9h14.5M266.8 194.9h10.7M282.2 194.9h6.9M293.7 194.9h3M335.8 194.9h6.9M351.2 194.9h6.9M362.7 194.9h6.9M374.2 194.9h14.5M393.3 194.9h6.9M404.8 194.9h6.9M140.3 201.3h10.7M163.3 201.3h18.4M194 201.3h10.7M209.3 201.3h3M243.8 201.3h14.5M266.8 201.3h14.5M332 201.3h3M358.8 201.3h18.4M159.5 207.6h14.5M178.7 207.6h14.5M197.8 207.6h3M205.5 207.6h3M213.2 207.6h3M251.5 207.6h3M266.8 207.6h14.5M320.5 207.6h3M339.7 207.6h6.9M351.2 207.6h18.4M378 207.6h6.9M167.2 214h3M174.8 214h6.9M186.3 214h14.5M236.2 214h3M247.7 214h3M263 214h3M274.5 214h3M286 214h3M332 214h10.7M351.2 214h3M358.8 214h3M366.5 214h3M381.8 214h3M389.5 214h3M171 220.4h3M186.3 220.4h6.9M197.8 220.4h6.9M217 220.4h3M247.7 220.4h3M259.2 220.4h3M278.3 220.4h3M320.5 220.4h6.9M332 220.4h6.9M351.2 220.4h6.9M366.5 220.4h6.9M186.3 226.8h3M194 226.8h10.7M259.2 226.8h3M266.8 226.8h10.7M312.8 226.8h3M324.3 226.8h3M335.8 226.8h3M347.3 226.8h3M186.3 233.2h3M232.3 233.2h6.9M282.2 233.2h3M309 233.2h6.9M320.5 233.2h6.9M228.5 239.6h6.9M297.5 239.6h6.9M232.3 246h3M228.5 252.4h3M236.2 252.4h3M213.2 258.8h6.9M236.2 258.8h3M209.3 265.1h6.9M255.3 265.1h3M205.5 271.5h14.5M278.3 271.5h6.9M190.2 277.9h6.9M213.2 277.9h3M220.8 277.9h3M240 277.9h3M278.3 277.9h6.9M190.2 284.3h3M209.3 284.3h6.9M240 284.3h6.9M282.2 284.3h3M197.8 290.7h3M205.5 290.7h10.7M232.3 290.7h3M240 290.7h3M289.8 290.7h3M48.3 297.1h3M186.3 297.1h3M194 297.1h3M209.3 297.1h3M220.8 297.1h3M255.3 297.1h3M274.5 297.1h3M36.8 303.5h6.9M48.3 303.5h14.5M82.8 303.5h3M174.8 303.5h6.9M186.3 303.5h3M213.2 303.5h6.9M286 303.5h10.7M301.3 303.5h3M33 309.9h18.4M163.3 309.9h6.9M178.7 309.9h3M197.8 309.9h18.4M259.2 309.9h3M297.5 309.9h3M29.2 316.3h14.5M52.2 316.3h3M82.8 316.3h6.9M197.8 316.3h14.5M217 316.3h6.9M13.8 322.6h6.9M29.2 322.6h14.5M86.7 322.6h3M182.5 322.6h3M209.3 322.6h10.7M301.3 322.6h3M13.8 329h6.9M29.2 329h6.9M40.7 329h3M86.7 329h3M151.8 329h3M174.8 329h6.9M201.7 329h6.9M255.3 329h3M17.7 335.4h3M29.2 335.4h14.5M167.2 335.4h3M201.7 335.4h6.9M243.8 335.4h6.9M266.8 335.4h3M17.7 341.8h6.9M29.2 341.8h18.4M194 341.8h6.9M266.8 341.8h6.9M301.3 341.8h3M17.7 348.2h14.5M40.7 348.2h6.9M67.5 348.2h3M148 348.2h6.9M194 348.2h3M270.7 348.2h3M6.2 354.6h10.7M25.3 354.6h22.2M52.2 354.6h3M144.2 354.6h3M186.3 354.6h3M10 361h3M25.3 361h3M33 361h18.4M59.8 361h6.9M71.3 361h6.9M128.8 361h10.7M144.2 361h3M29.2 367.4h6.9M44.5 367.4h18.4M67.5 367.4h10.7M121.2 367.4h6.9M44.5 373.8h6.9M56 373.8h14.5M75.2 373.8h10.7M94.3 373.8h14.5M293.7 380.1h3M178.7 386.5h3M263 386.5h3M297.5 386.5h3M140.3 392.9h6.9M240 392.9h3M270.7 392.9h3M293.7 392.9h10.7M136.5 399.3h6.9M194 399.3h3M213.2 399.3h3M259.2 399.3h3M270.7 399.3h3M301.3 399.3h6.9M197.8 405.7h3M274.5 405.7h6.9M286 405.7h6.9M297.5 405.7h6.9M167.2 412.1h3M197.8 412.1h3M217 412.1h3M224.7 412.1h3M259.2 412.1h3M301.3 412.1h6.9M140.3 418.5h18.4M163.3 418.5h18.4M194 418.5h6.9M213.2 418.5h3M247.7 418.5h6.9M286 418.5h3M309 418.5h3M316.7 418.5h3M174.8 424.9h3M312.8 431.3h3M79 86.3h3M71.3 92.6h3M140.3 111.8h3M94.3 118.2h3M117.3 118.2h3M140.3 118.2h6.9M125 124.6h3M148 124.6h3M289.8 124.6h3M148 131h3M155.7 131h6.9M278.3 131h6.9M309 131h3M427.8 131h3M151.8 137.4h3M167.2 137.4h6.9M186.3 137.4h6.9M282.2 137.4h6.9M305.2 137.4h6.9M320.5 137.4h3M335.8 137.4h3M389.5 137.4h3M186.3 143.8h6.9M197.8 143.8h6.9M301.3 143.8h3M320.5 143.8h6.9M332 143.8h6.9M347.3 143.8h6.9M155.7 150.1h3M171 150.1h3M190.2 150.1h3M320.5 150.1h3M381.8 150.1h3M408.7 150.1h3M427.8 150.1h6.9M102 156.5h3M155.7 156.5h3M171 156.5h3M278.3 156.5h3M374.2 156.5h3M385.7 156.5h3M140.3 162.9h3M190.2 162.9h3M205.5 162.9h3M293.7 162.9h3M335.8 162.9h6.9M362.7 162.9h3M378 162.9h6.9M408.7 162.9h3M140.3 169.3h3M174.8 169.3h3M186.3 169.3h3M263 169.3h3M320.5 169.3h3M328.2 169.3h3M355 169.3h3M397.2 169.3h6.9M151.8 175.7h6.9M197.8 175.7h3M255.3 175.7h3M282.2 175.7h3M312.8 175.7h3M320.5 175.7h3M335.8 175.7h14.5M374.2 175.7h3M381.8 175.7h3M389.5 175.7h3M163.3 182.1h3M171 182.1h3M178.7 182.1h3M197.8 182.1h3M213.2 182.1h3M247.7 182.1h3M255.3 182.1h3M282.2 182.1h3M301.3 182.1h3M335.8 182.1h3M343.5 182.1h3M393.3 182.1h3M401 182.1h3M416.3 182.1h3M171 188.5h3M197.8 188.5h3M213.2 188.5h3M286 188.5h3M309 188.5h14.5M339.7 188.5h3M362.7 188.5h3M140.3 194.9h3M178.7 194.9h3M201.7 194.9h3M236.2 194.9h3M263 194.9h3M297.5 194.9h3M312.8 194.9h3M343.5 194.9h3M358.8 194.9h3M151.8 201.3h3M205.5 201.3h3M301.3 201.3h3M309 201.3h3M320.5 201.3h10.7M247.7 207.6h3M282.2 207.6h3M289.8 207.6h3M301.3 207.6h3M312.8 207.6h3M328.2 207.6h3M335.8 207.6h3M385.7 207.6h6.9M171 214h3M201.7 214h3M213.2 214h3M243.8 214h3M301.3 214h10.7M316.7 214h3M343.5 214h3M355 214h3M209.3 220.4h3M263 220.4h3M274.5 220.4h3M286 220.4h3M309 220.4h6.9M328.2 220.4h3M339.7 220.4h3M347.3 220.4h3M205.5 226.8h3M240 226.8h3M251.5 226.8h6.9M297.5 226.8h3M305.2 226.8h6.9M320.5 226.8h3M332 226.8h3M343.5 226.8h3M358.8 226.8h3M201.7 233.2h3M228.5 233.2h3M255.3 233.2h6.9M293.7 233.2h3M301.3 233.2h3M316.7 233.2h3M236.2 239.6h3M289.8 239.6h3M312.8 239.6h3M297.5 246h3M224.7 252.4h3M232.3 258.8h3M240 258.8h3M259.2 258.8h10.7M228.5 265.1h6.9M263 265.1h6.9M243.8 271.5h3M286 271.5h3M197.8 277.9h3M209.3 277.9h3M236.2 277.9h3M266.8 277.9h3M182.5 284.3h6.9M217 284.3h3M247.7 284.3h3M259.2 284.3h3M266.8 284.3h3M286 284.3h3M190.2 290.7h6.9M278.3 290.7h6.9M293.7 290.7h3M56 297.1h3M63.7 297.1h3M71.3 297.1h3M182.5 297.1h3M197.8 297.1h3M205.5 297.1h3M232.3 297.1h3M259.2 297.1h3M282.2 297.1h3M293.7 297.1h6.9M190.2 303.5h3M197.8 303.5h3M228.5 303.5h3M305.2 303.5h6.9M29.2 309.9h3M52.2 309.9h6.9M71.3 309.9h14.5M159.5 309.9h3M174.8 309.9h3M194 309.9h3M224.7 309.9h3M251.5 309.9h3M286 309.9h6.9M25.3 316.3h3M59.8 316.3h3M144.2 316.3h6.9M167.2 316.3h3M186.3 316.3h3M232.3 316.3h3M259.2 316.3h3M293.7 316.3h3M82.8 322.6h3M140.3 322.6h3M159.5 322.6h10.7M186.3 322.6h6.9M197.8 322.6h3M220.8 322.6h14.5M251.5 322.6h3M155.7 329h3M182.5 329h3M217 329h6.9M243.8 329h3M251.5 329h3M259.2 329h6.9M297.5 329h3M21.5 335.4h3M136.5 335.4h3M144.2 335.4h3M163.3 335.4h3M174.8 335.4h3M209.3 335.4h10.7M274.5 335.4h6.9M286 335.4h3M105.8 341.8h3M113.5 341.8h3M155.7 341.8h6.9M201.7 341.8h3M13.8 348.2h3M59.8 348.2h6.9M71.3 348.2h3M86.7 348.2h6.9M102 348.2h6.9M155.7 348.2h3M274.5 348.2h3M63.7 354.6h3M136.5 354.6h3M148 354.6h6.9M190.2 354.6h3M17.7 361h3M94.3 361h10.7M140.3 361h3M182.5 361h3M25.3 367.4h3M79 367.4h14.5M98.2 367.4h6.9M109.7 367.4h3M117.3 367.4h3M128.8 367.4h3M36.8 373.8h6.9M90.5 373.8h3M113.5 373.8h3M171 373.8h3M48.3 380.1h14.5M82.8 380.1h3M94.3 380.1h3M102 380.1h6.9M297.5 380.1h3M151.8 386.5h6.9M286 386.5h3M151.8 392.9h3M171 392.9h10.7M186.3 392.9h3M186.3 399.3h3M197.8 399.3h3M263 399.3h6.9M293.7 399.3h3M190.2 405.7h6.9M293.7 405.7h3M159.5 412.1h3M171 412.1h6.9M228.5 412.1h3M251.5 412.1h3M263 412.1h3M278.3 412.1h3M312.8 412.1h3M182.5 418.5h3M205.5 418.5h3M217 418.5h3M224.7 418.5h3M243.8 418.5h3M255.3 418.5h3M282.2 418.5h3M320.5 418.5h3M163.3 424.9h6.9M243.8 424.9h14.5M289.8 424.9h3M312.8 424.9h6.9M79 73.5h3M113.5 111.8h3M151.8 111.8h3M163.3 111.8h3M128.8 124.6h14.5M151.8 124.6h3M274.5 124.6h3M282.2 124.6h6.9M140.3 131h6.9M286 131h3M305.2 131h3M335.8 131h3M121.2 137.4h6.9M197.8 137.4h3M155.7 143.8h6.9M194 143.8h3M297.5 143.8h3M355 143.8h6.9M148 150.1h6.9M182.5 150.1h3M194 150.1h10.7M339.7 150.1h3M412.5 150.1h3M151.8 156.5h3M159.5 156.5h3M201.7 156.5h3M286 156.5h3M309 156.5h3M389.5 156.5h3M171 162.9h6.9M270.7 162.9h3M282.2 162.9h6.9M297.5 162.9h3M358.8 162.9h3M370.3 162.9h3M178.7 169.3h3M190.2 169.3h3M201.7 169.3h3M282.2 169.3h6.9M332 169.3h6.9M362.7 169.3h6.9M159.5 175.7h6.9M190.2 175.7h6.9M228.5 175.7h3M274.5 175.7h3M305.2 175.7h3M324.3 175.7h3M355 175.7h3M378 175.7h3M182.5 182.1h6.9M205.5 182.1h6.9M236.2 182.1h3M293.7 182.1h3M316.7 182.1h3M324.3 182.1h6.9M351.2 182.1h6.9M174.8 188.5h3M194 188.5h3M217 188.5h6.9M251.5 188.5h3M293.7 188.5h3M351.2 188.5h3M197.8 194.9h3M217 194.9h3M232.3 194.9h3M301.3 194.9h3M328.2 194.9h3M186.3 201.3h6.9M217 201.3h3M289.8 201.3h3M339.7 201.3h6.9M220.8 207.6h6.9M255.3 207.6h6.9M309 207.6h3M324.3 207.6h3M217 214h3M255.3 214h3M266.8 214h6.9M282.2 214h3M293.7 214h3M312.8 214h3M320.5 214h3M220.8 220.4h3M236.2 220.4h6.9M255.3 220.4h3M289.8 220.4h3M301.3 220.4h6.9M362.7 220.4h3M217 226.8h6.9M263 226.8h3M286 226.8h3M293.7 226.8h3M263 233.2h6.9M274.5 233.2h6.9M286 233.2h6.9M305.2 233.2h3M243.8 239.6h3M251.5 239.6h3M259.2 239.6h6.9M274.5 239.6h3M293.7 239.6h3M236.2 246h3M286 246h3M240 252.4h6.9M286 252.4h3M255.3 258.8h3M220.8 265.1h6.9M240 265.1h3M282.2 265.1h3M228.5 271.5h3M247.7 271.5h3M255.3 271.5h10.7M201.7 277.9h6.9M228.5 277.9h6.9M255.3 277.9h3M274.5 277.9h3M197.8 284.3h3M236.2 284.3h3M263 284.3h3M270.7 284.3h6.9M186.3 290.7h3M217 290.7h6.9M243.8 290.7h6.9M259.2 290.7h3M274.5 290.7h3M52.2 297.1h3M67.5 297.1h3M75.2 297.1h3M201.7 297.1h3M213.2 297.1h3M224.7 297.1h3M278.3 297.1h3M289.8 297.1h3M33 303.5h3M67.5 303.5h6.9M79 303.5h3M167.2 303.5h3M201.7 303.5h3M224.7 303.5h3M259.2 303.5h3M266.8 303.5h3M274.5 303.5h3M63.7 309.9h6.9M155.7 309.9h3M190.2 309.9h3M232.3 309.9h3M270.7 309.9h3M282.2 309.9h3M301.3 309.9h3M21.5 316.3h3M63.7 316.3h3M75.2 316.3h6.9M90.5 316.3h6.9M151.8 316.3h3M174.8 316.3h3M224.7 316.3h6.9M266.8 316.3h3M305.2 316.3h6.9M90.5 322.6h3M144.2 322.6h6.9M194 322.6h3M201.7 322.6h3M236.2 322.6h3M255.3 322.6h3M305.2 322.6h6.9M21.5 329h3M136.5 329h10.7M167.2 329h3M190.2 329h3M270.7 329h6.9M286 329h3M301.3 329h10.7M128.8 335.4h6.9M159.5 335.4h3M224.7 335.4h3M282.2 335.4h3M102 341.8h3M109.7 341.8h3M117.3 341.8h3M128.8 341.8h3M151.8 341.8h3M171 341.8h3M190.2 341.8h3M205.5 341.8h3M213.2 341.8h6.9M305.2 341.8h3M75.2 348.2h6.9M98.2 348.2h3M197.8 348.2h3M205.5 348.2h10.7M17.7 354.6h3M67.5 354.6h6.9M94.3 354.6h3M128.8 354.6h6.9M155.7 354.6h3M194 354.6h6.9M205.5 354.6h3M105.8 361h3M113.5 361h10.7M148 361h3M17.7 367.4h6.9M132.7 367.4h3M174.8 367.4h6.9M21.5 373.8h6.9M33 373.8h3M109.7 373.8h3M128.8 373.8h3M167.2 373.8h3M33 380.1h10.7M67.5 380.1h14.5M98.2 380.1h3M109.7 380.1h3M163.3 380.1h3M40.7 386.5h3M59.8 386.5h6.9M94.3 386.5h6.9M228.5 386.5h6.9M301.3 386.5h3M148 392.9h3M190.2 392.9h3M255.3 392.9h6.9M274.5 392.9h3M289.8 392.9h3M305.2 392.9h3M174.8 399.3h3M182.5 399.3h3M190.2 399.3h3M217 399.3h3M251.5 399.3h3M289.8 399.3h3M320.5 405.7h3M155.7 412.1h3M178.7 412.1h6.9M201.7 412.1h3M209.3 412.1h3M220.8 418.5h3M228.5 418.5h3M140.3 424.9h10.7M155.7 424.9h6.9M213.2 424.9h3M259.2 424.9h3M286 424.9h3M297.5 424.9h3M320.5 424.9h3M316.7 431.3h3M194 437.6h6.9M213.2 444h3M136.5 118.2h3M182.5 118.2h6.9M278.3 118.2h3M155.7 124.6h3M163.3 124.6h3M289.8 131h10.7M144.2 137.4h3M174.8 137.4h6.9M316.7 137.4h3M151.8 143.8h3M286 143.8h6.9M366.5 143.8h10.7M274.5 150.1h3M297.5 150.1h6.9M324.3 150.1h3M335.8 150.1h3M209.3 156.5h3M289.8 156.5h3M305.2 156.5h3M316.7 156.5h3M328.2 156.5h6.9M370.3 156.5h3M378 156.5h3M136.5 162.9h3M263 162.9h3M320.5 162.9h6.9M347.3 162.9h10.7M374.2 162.9h3M205.5 169.3h3M343.5 169.3h3M358.8 175.7h6.9M240 182.1h6.9M289.8 182.1h3M358.8 182.1h3M247.7 188.5h3M335.8 188.5h3M355 188.5h3M220.8 194.9h6.9M240 194.9h3M289.8 194.9h3M316.7 194.9h10.7M220.8 201.3h3M228.5 201.3h3M236.2 201.3h6.9M286 201.3h3M293.7 201.3h6.9M305.2 201.3h3M316.7 201.3h3M351.2 201.3h3M201.7 207.6h3M217 207.6h3M228.5 207.6h10.7M293.7 207.6h3M305.2 207.6h3M220.8 214h14.5M259.2 214h3M224.7 220.4h6.9M251.5 220.4h3M293.7 220.4h3M209.3 226.8h3M224.7 226.8h6.9M236.2 226.8h3M247.7 226.8h3M289.8 226.8h3M224.7 233.2h3M240 233.2h6.9M220.8 239.6h6.9M247.7 239.6h3M255.3 239.6h3M270.7 239.6h3M278.3 239.6h10.7M220.8 246h6.9M240 246h3M247.7 246h18.4M274.5 246h6.9M220.8 252.4h3M247.7 252.4h6.9M263 252.4h18.4M220.8 258.8h3M243.8 258.8h3M251.5 258.8h3M274.5 258.8h10.7M243.8 265.1h10.7M270.7 265.1h6.9M224.7 271.5h3M236.2 271.5h6.9M251.5 271.5h3M266.8 271.5h3M224.7 277.9h3M251.5 277.9h3M259.2 277.9h6.9M194 284.3h3M220.8 284.3h3M228.5 284.3h6.9M251.5 284.3h3M228.5 290.7h3M251.5 290.7h3M263 290.7h6.9M240 297.1h14.5M270.7 297.1h3M194 303.5h3M232.3 303.5h3M240 303.5h14.5M263 303.5h3M270.7 303.5h3M278.3 303.5h3M186.3 309.9h3M228.5 309.9h3M236.2 309.9h3M243.8 309.9h6.9M263 309.9h6.9M274.5 309.9h3M155.7 316.3h6.9M171 316.3h3M178.7 316.3h6.9M236.2 316.3h3M243.8 316.3h14.5M263 316.3h3M274.5 316.3h6.9M289.8 316.3h3M94.3 322.6h3M171 322.6h6.9M259.2 322.6h3M266.8 322.6h14.5M293.7 322.6h3M163.3 329h3M194 329h6.9M278.3 329h3M117.3 335.4h6.9M148 335.4h6.9M178.7 335.4h14.5M305.2 335.4h6.9M125 341.8h3M132.7 341.8h3M140.3 341.8h10.7M174.8 341.8h6.9M10 348.2h3M94.3 348.2h3M109.7 348.2h3M128.8 348.2h10.7M163.3 348.2h10.7M117.3 354.6h6.9M163.3 354.6h3M201.7 354.6h3M21.5 361h3M151.8 361h6.9M194 361h10.7M136.5 367.4h3M148 367.4h3M182.5 367.4h10.7M17.7 373.8h3M125 373.8h3M178.7 373.8h6.9M29.2 380.1h3M113.5 380.1h6.9M167.2 380.1h3M174.8 380.1h3M36.8 386.5h3M44.5 386.5h6.9M67.5 386.5h3M75.2 386.5h6.9M86.7 386.5h3M102 386.5h3M163.3 386.5h3M171 386.5h3M182.5 386.5h10.7M224.7 386.5h3M240 386.5h6.9M305.2 386.5h3M67.5 392.9h3M167.2 392.9h3M194 392.9h3M201.7 392.9h3M224.7 392.9h10.7M243.8 392.9h10.7M278.3 392.9h6.9M159.5 399.3h14.5M201.7 399.3h6.9M220.8 399.3h14.5M243.8 399.3h6.9M278.3 399.3h10.7M309 399.3h6.9M155.7 405.7h26M205.5 405.7h14.5M224.7 405.7h10.7M240 405.7h14.5M259.2 405.7h6.9M270.7 405.7h3M282.2 405.7h3M312.8 405.7h6.9M144.2 412.1h3M190.2 412.1h6.9M213.2 412.1h3M232.3 412.1h18.4M266.8 412.1h10.7M289.8 412.1h10.7M316.7 412.1h6.9M186.3 418.5h3M232.3 418.5h3M263 418.5h18.4M293.7 418.5h14.5M178.7 424.9h6.9M190.2 424.9h22.2M224.7 424.9h14.5M266.8 424.9h6.9M278.3 424.9h6.9M301.3 424.9h6.9M144.2 431.3h14.5M163.3 431.3h18.4M190.2 431.3h26M220.8 431.3h6.9M232.3 431.3h22.2M259.2 431.3h6.9M270.7 431.3h3M278.3 431.3h22.2M309 431.3h3M320.5 431.3h3M178.7 437.6h3M186.3 437.6h3M201.7 437.6h6.9M213.2 437.6h6.9M224.7 437.6h14.5M205.5 444h3M217 444h3M224.7 444h14.5M213.2 450.4h10.7M232.3 450.4h3M220.8 456.8h3" />
            </g>
          </svg>
        </div>
      );
    case "ascii-yin-yang":
      // Traced from the component at 72 rows.
      return (
        <div style={{ display: "flex", width: 480, height: 460, borderRadius: 48, overflow: "hidden" }}>
          <svg width={480} height={460} viewBox="0 0 480 460">
            <rect width={480} height={460} fill="#0b0a15" />
            <g fill="none">
              <path strokeWidth={6.8} stroke="#ffe9a0" d="M224.7 92.6h19.2M174.8 99h26.8M209.3 99h46M186.3 105.4h49.8M171 111.8h53.7M163.3 118.2h69M151.8 124.6h92M113.5 131h3.8M136.5 131h141.8M128.8 137.4h164.8M102 143.8h3.8M109.7 143.8h7.7M132.7 143.8h168.7M98.2 150.1h11.5M125 150.1h26.8M155.7 150.1h149.5M90.5 156.5h7.7M121.2 156.5h26.8M155.7 156.5h34.5M224.7 156.5h84.3M86.7 162.9h3.8M113.5 162.9h30.7M151.8 162.9h26.8M217 162.9h34.5M282.2 162.9h23M105.8 169.3h34.5M163.3 169.3h7.7M213.2 169.3h19.2M286 169.3h19.2M98.2 175.7h3.8M105.8 175.7h26.8M224.7 175.7h15.3M297.5 175.7h7.7M102 182.1h19.2M224.7 182.1h15.3M82.8 188.5h3.8M98.2 188.5h7.7M109.7 188.5h7.7M220.8 188.5h23M286 188.5h7.7M79 194.9h3.8M90.5 194.9h11.5M109.7 194.9h3.8M224.7 194.9h7.7M282.2 194.9h3.8M90.5 201.3h3.8M240 201.3h19.2M278.3 201.3h11.5M247.7 207.6h19.2M220.8 214h11.5M217 220.4h7.7M94.3 226.8h3.8M266.8 226.8h7.7M94.3 233.2h7.7M90.5 239.6h7.7M90.5 246h3.8M86.7 252.4h3.8M159.5 252.4h3.8M102 258.8h3.8M155.7 258.8h3.8M102 265.1h3.8M151.8 265.1h3.8M102 271.5h7.7M148 271.5h7.7M90.5 277.9h3.8M102 277.9h11.5M148 277.9h3.8M102 284.3h15.3M148 284.3h3.8M102 290.7h19.2M113.5 297.1h11.5M117.3 303.5h11.5M209.3 303.5h26.8M121.2 309.9h15.3M209.3 309.9h26.8M117.3 316.3h3.8M128.8 316.3h3.8M140.3 316.3h3.8M209.3 316.3h26.8M140.3 322.6h11.5M217 322.6h11.5M144.2 329h3.8M151.8 329h7.7M128.8 335.4h3.8M155.7 335.4h7.7M163.3 341.8h3.8M163.3 348.2h11.5M174.8 354.6h7.7M201.7 380.1h3.8" />
              <path strokeWidth={6.8} stroke="#ff8432" d="M205.5 86.3h23M186.3 92.6h38.3M243.8 92.6h3.8M163.3 99h11.5M201.7 99h7.7M255.3 99h19.2M163.3 105.4h23M236.2 105.4h57.5M159.5 111.8h11.5M224.7 111.8h80.5M159.5 118.2h3.8M232.3 118.2h80.5M243.8 124.6h69M278.3 131h38.3M113.5 137.4h15.3M293.7 137.4h30.7M105.8 143.8h3.8M117.3 143.8h15.3M301.3 143.8h26.8M40.7 150.1h3.8M94.3 150.1h3.8M109.7 150.1h15.3M151.8 150.1h3.8M305.2 150.1h23M79 156.5h3.8M86.7 156.5h3.8M98.2 156.5h7.7M113.5 156.5h7.7M148 156.5h7.7M190.2 156.5h34.5M309 156.5h19.2M82.8 162.9h3.8M90.5 162.9h7.7M105.8 162.9h7.7M144.2 162.9h7.7M178.7 162.9h38.3M305.2 162.9h26.8M67.5 169.3h3.8M79 169.3h11.5M98.2 169.3h7.7M140.3 169.3h23M171 169.3h42.2M232.3 169.3h11.5M305.2 169.3h26.8M94.3 175.7h3.8M102 175.7h3.8M132.7 175.7h92M286 175.7h11.5M305.2 175.7h23M86.7 182.1h15.3M121.2 182.1h23M155.7 182.1h49.8M209.3 182.1h15.3M286 182.1h30.7M86.7 188.5h11.5M105.8 188.5h3.8M117.3 188.5h23M151.8 188.5h42.2M201.7 188.5h19.2M293.7 188.5h23M52.2 194.9h3.8M75.2 194.9h3.8M82.8 194.9h7.7M102 194.9h7.7M113.5 194.9h23M155.7 194.9h69M232.3 194.9h15.3M286 194.9h38.3M71.3 201.3h19.2M94.3 201.3h38.3M174.8 201.3h65.2M270.7 201.3h7.7M289.8 201.3h15.3M309 201.3h11.5M67.5 207.6h26.8M102 207.6h30.7M148 207.6h3.8M171 207.6h76.7M266.8 207.6h34.5M67.5 214h23M98.2 214h30.7M144.2 214h7.7M171 214h7.7M182.5 214h38.3M232.3 214h65.2M67.5 220.4h15.3M94.3 220.4h3.8M102 220.4h19.2M144.2 220.4h11.5M182.5 220.4h34.5M224.7 220.4h72.8M67.5 226.8h11.5M105.8 226.8h15.3M148 226.8h7.7M182.5 226.8h3.8M240 226.8h11.5M255.3 226.8h11.5M274.5 226.8h7.7M63.7 233.2h11.5M90.5 233.2h3.8M109.7 233.2h11.5M148 233.2h7.7M63.7 239.6h7.7M86.7 239.6h3.8M98.2 239.6h3.8M113.5 239.6h7.7M151.8 239.6h3.8M163.3 239.6h3.8M63.7 246h3.8M86.7 246h3.8M94.3 246h3.8M113.5 246h7.7M151.8 246h3.8M90.5 252.4h3.8M113.5 252.4h7.7M82.8 258.8h11.5M117.3 258.8h3.8M82.8 265.1h7.7M98.2 265.1h3.8M82.8 271.5h3.8M98.2 271.5h3.8M98.2 277.9h3.8M98.2 284.3h3.8M98.2 290.7h3.8M213.2 290.7h19.2M79 297.1h3.8M98.2 297.1h15.3M205.5 297.1h34.5M75.2 303.5h3.8M102 303.5h7.7M113.5 303.5h3.8M201.7 303.5h7.7M236.2 303.5h7.7M113.5 309.9h7.7M197.8 309.9h11.5M236.2 309.9h11.5M121.2 316.3h7.7M132.7 316.3h7.7M201.7 316.3h7.7M236.2 316.3h7.7M102 322.6h7.7M121.2 322.6h3.8M128.8 322.6h11.5M201.7 322.6h15.3M228.5 322.6h11.5M132.7 329h11.5M148 329h3.8M209.3 329h26.8M144.2 335.4h11.5M151.8 341.8h11.5M171 354.6h3.8M178.7 361h15.3M178.7 380.1h3.8M236.2 380.1h3.8" />
              <path strokeWidth={6.8} stroke="#cf2f27" d="M209.3 73.5h3.8M178.7 86.3h26.8M228.5 86.3h7.7M174.8 92.6h11.5M247.7 92.6h11.5M155.7 99h7.7M274.5 99h3.8M136.5 105.4h26.8M293.7 105.4h3.8M125 111.8h34.5M117.3 118.2h26.8M113.5 124.6h38.3M312.8 124.6h3.8M86.7 131h3.8M102 131h11.5M117.3 131h19.2M316.7 131h3.8M79 137.4h11.5M94.3 137.4h7.7M109.7 137.4h3.8M71.3 143.8h11.5M98.2 143.8h3.8M63.7 150.1h11.5M90.5 150.1h3.8M59.8 156.5h7.7M82.8 156.5h3.8M105.8 156.5h7.7M328.2 156.5h3.8M56 162.9h3.8M79 162.9h3.8M98.2 162.9h7.7M75.2 169.3h3.8M90.5 169.3h7.7M71.3 175.7h23M75.2 182.1h11.5M144.2 182.1h11.5M205.5 182.1h3.8M316.7 182.1h11.5M79 188.5h3.8M140.3 188.5h11.5M194 188.5h7.7M316.7 188.5h7.7M136.5 194.9h19.2M132.7 201.3h42.2M305.2 201.3h3.8M21.5 207.6h3.8M94.3 207.6h7.7M132.7 207.6h15.3M151.8 207.6h19.2M301.3 207.6h11.5M63.7 214h3.8M90.5 214h7.7M128.8 214h15.3M151.8 214h19.2M178.7 214h3.8M297.5 214h11.5M63.7 220.4h3.8M82.8 220.4h11.5M98.2 220.4h3.8M121.2 220.4h23M155.7 220.4h26.8M297.5 220.4h3.8M63.7 226.8h3.8M79 226.8h3.8M86.7 226.8h7.7M98.2 226.8h7.7M121.2 226.8h26.8M155.7 226.8h26.8M186.3 226.8h26.8M220.8 226.8h19.2M251.5 226.8h3.8M282.2 226.8h7.7M75.2 233.2h3.8M86.7 233.2h3.8M102 233.2h7.7M121.2 233.2h26.8M155.7 233.2h30.7M59.8 239.6h3.8M71.3 239.6h3.8M82.8 239.6h3.8M102 239.6h11.5M121.2 239.6h30.7M155.7 239.6h7.7M167.2 239.6h7.7M59.8 246h3.8M67.5 246h3.8M82.8 246h3.8M98.2 246h15.3M121.2 246h30.7M155.7 246h7.7M59.8 252.4h11.5M82.8 252.4h3.8M94.3 252.4h19.2M121.2 252.4h38.3M59.8 258.8h7.7M79 258.8h3.8M98.2 258.8h3.8M105.8 258.8h11.5M121.2 258.8h34.5M59.8 265.1h3.8M79 265.1h3.8M90.5 265.1h3.8M105.8 265.1h46M59.8 271.5h3.8M79 271.5h3.8M86.7 271.5h3.8M109.7 271.5h38.3M79 277.9h7.7M94.3 277.9h3.8M113.5 277.9h34.5M79 284.3h7.7M94.3 284.3h3.8M117.3 284.3h30.7M33 290.7h3.8M79 290.7h3.8M94.3 290.7h3.8M121.2 290.7h26.8M125 297.1h23M98.2 303.5h3.8M109.7 303.5h3.8M128.8 303.5h19.2M98.2 309.9h11.5M136.5 309.9h15.3M102 316.3h7.7M144.2 316.3h7.7M125 322.6h3.8M151.8 322.6h3.8M105.8 329h3.8M125 329h3.8M105.8 335.4h7.7M136.5 335.4h7.7M140.3 341.8h3.8M148 341.8h3.8M140.3 348.2h3.8M151.8 348.2h11.5M167.2 354.6h3.8M186.3 367.4h7.7" />
              <path strokeWidth={6.8} stroke="#f2f9ff" d="M316.7 92.6h3.8M278.3 99h3.8M289.8 99h7.7M301.3 99h11.5M320.5 99h3.8M332 99h19.2M351.2 105.4h11.5M328.2 111.8h3.8M358.8 111.8h7.7M332 118.2h3.8M362.7 118.2h3.8M347.3 137.4h3.8M351.2 143.8h3.8M362.7 150.1h3.8M370.3 156.5h3.8M255.3 162.9h3.8M378 162.9h7.7M251.5 169.3h11.5M385.7 169.3h3.8M393.3 175.7h11.5M378 182.1h7.7M401 182.1h7.7M404.8 188.5h7.7M328.2 194.9h7.7M404.8 194.9h7.7M324.3 201.3h11.5M374.2 201.3h3.8M404.8 201.3h7.7M320.5 207.6h11.5M401 207.6h3.8M316.7 214h11.5M378 214h3.8M309 220.4h19.2M378 220.4h3.8M305.2 226.8h15.3M381.8 226.8h3.8M197.8 233.2h3.8M270.7 233.2h3.8M301.3 233.2h11.5M381.8 233.2h3.8M385.7 239.6h3.8M343.5 246h3.8M385.7 246h3.8M178.7 252.4h3.8M190.2 252.4h15.3M220.8 252.4h3.8M309 252.4h3.8M343.5 252.4h3.8M389.5 252.4h3.8M163.3 258.8h3.8M182.5 258.8h26.8M251.5 258.8h3.8M274.5 258.8h3.8M309 258.8h3.8M389.5 258.8h3.8M178.7 265.1h26.8M270.7 265.1h3.8M305.2 265.1h7.7M355 265.1h3.8M167.2 271.5h3.8M182.5 271.5h15.3M305.2 271.5h3.8M351.2 271.5h3.8M374.2 271.5h7.7M385.7 271.5h3.8M393.3 271.5h7.7M171 277.9h3.8M190.2 277.9h3.8M305.2 277.9h3.8M351.2 277.9h3.8M370.3 277.9h3.8M393.3 277.9h7.7M174.8 284.3h3.8M197.8 284.3h3.8M301.3 284.3h3.8M324.3 284.3h3.8M347.3 284.3h3.8M393.3 284.3h7.7M278.3 290.7h3.8M297.5 290.7h3.8M343.5 290.7h3.8M393.3 290.7h3.8M240 297.1h3.8M270.7 297.1h3.8M293.7 297.1h3.8M339.7 297.1h3.8M355 297.1h3.8M366.5 297.1h3.8M385.7 297.1h7.7M286 303.5h7.7M332 303.5h3.8M351.2 303.5h3.8M378 303.5h7.7M178.7 309.9h3.8M274.5 309.9h7.7M328.2 309.9h3.8M320.5 316.3h3.8M347.3 316.3h3.8M343.5 322.6h3.8M370.3 322.6h3.8M339.7 335.4h3.8M312.8 341.8h11.5M335.8 341.8h3.8M328.2 348.2h11.5M270.7 354.6h3.8M297.5 354.6h3.8M328.2 354.6h7.7M278.3 361h3.8M324.3 361h11.5M217 367.4h26.8M270.7 367.4h3.8M301.3 367.4h23" />
              <path strokeWidth={6.8} stroke="#4a9ce0" d="M274.5 60.7h3.8M332 79.9h3.8M335.8 92.6h3.8M297.5 99h3.8M297.5 105.4h3.8M305.2 105.4h7.7M320.5 105.4h30.7M312.8 111.8h7.7M332 111.8h19.2M355 111.8h3.8M312.8 118.2h11.5M320.5 124.6h11.5M324.3 131h11.5M332 137.4h7.7M355 150.1h3.8M362.7 156.5h7.7M332 162.9h3.8M362.7 162.9h3.8M370.3 162.9h7.7M332 169.3h7.7M366.5 169.3h7.7M378 169.3h7.7M332 175.7h11.5M374.2 175.7h7.7M385.7 175.7h7.7M335.8 182.1h11.5M370.3 182.1h7.7M385.7 182.1h3.8M393.3 182.1h3.8M324.3 188.5h3.8M339.7 188.5h7.7M378 188.5h7.7M389.5 188.5h3.8M401 188.5h3.8M412.5 188.5h3.8M343.5 194.9h7.7M378 194.9h3.8M320.5 201.3h3.8M347.3 201.3h11.5M401 201.3h3.8M316.7 207.6h3.8M332 207.6h7.7M347.3 207.6h11.5M374.2 207.6h3.8M404.8 207.6h3.8M335.8 214h3.8M351.2 214h7.7M305.2 220.4h3.8M339.7 220.4h3.8M355 220.4h7.7M320.5 226.8h11.5M339.7 226.8h7.7M355 226.8h7.7M194 233.2h3.8M213.2 233.2h7.7M232.3 233.2h15.3M259.2 233.2h3.8M274.5 233.2h3.8M286 233.2h7.7M312.8 233.2h23M343.5 233.2h3.8M355 233.2h7.7M378 233.2h3.8M178.7 239.6h3.8M190.2 239.6h11.5M209.3 239.6h11.5M228.5 239.6h19.2M259.2 239.6h3.8M274.5 239.6h3.8M289.8 239.6h3.8M309 239.6h26.8M343.5 239.6h3.8M358.8 239.6h3.8M381.8 239.6h3.8M174.8 246h7.7M186.3 246h15.3M209.3 246h11.5M232.3 246h19.2M259.2 246h7.7M274.5 246h7.7M289.8 246h11.5M309 246h26.8M358.8 246h3.8M374.2 246h3.8M381.8 246h3.8M171 252.4h7.7M186.3 252.4h3.8M209.3 252.4h11.5M255.3 252.4h11.5M274.5 252.4h7.7M289.8 252.4h11.5M312.8 252.4h19.2M358.8 252.4h3.8M374.2 252.4h7.7M385.7 252.4h3.8M159.5 258.8h3.8M171 258.8h11.5M213.2 258.8h19.2M255.3 258.8h11.5M278.3 258.8h3.8M289.8 258.8h7.7M312.8 258.8h15.3M343.5 258.8h3.8M355 258.8h3.8M378 258.8h3.8M385.7 258.8h3.8M155.7 265.1h11.5M174.8 265.1h3.8M217 265.1h46M274.5 265.1h7.7M289.8 265.1h7.7M312.8 265.1h7.7M339.7 265.1h3.8M370.3 265.1h3.8M378 265.1h3.8M385.7 265.1h3.8M159.5 271.5h7.7M178.7 271.5h3.8M197.8 271.5h15.3M236.2 271.5h19.2M270.7 271.5h7.7M286 271.5h11.5M309 271.5h7.7M335.8 271.5h7.7M381.8 271.5h3.8M404.8 271.5h3.8M151.8 277.9h3.8M159.5 277.9h11.5M182.5 277.9h7.7M201.7 277.9h26.8M266.8 277.9h11.5M286 277.9h7.7M309 277.9h3.8M332 277.9h7.7M366.5 277.9h3.8M374.2 277.9h3.8M381.8 277.9h3.8M389.5 277.9h3.8M151.8 284.3h3.8M167.2 284.3h7.7M186.3 284.3h11.5M224.7 284.3h46M282.2 284.3h7.7M305.2 284.3h3.8M328.2 284.3h7.7M389.5 284.3h3.8M148 290.7h11.5M171 290.7h15.3M197.8 290.7h15.3M251.5 290.7h7.7M282.2 290.7h3.8M301.3 290.7h3.8M320.5 290.7h7.7M389.5 290.7h3.8M151.8 297.1h15.3M178.7 297.1h15.3M274.5 297.1h7.7M297.5 297.1h3.8M312.8 297.1h11.5M381.8 297.1h3.8M155.7 303.5h19.2M190.2 303.5h11.5M243.8 303.5h23M293.7 303.5h3.8M309 303.5h7.7M163.3 309.9h15.3M282.2 309.9h7.7M305.2 309.9h3.8M343.5 309.9h3.8M174.8 316.3h19.2M243.8 316.3h30.7M297.5 316.3h7.7M324.3 316.3h3.8M339.7 316.3h7.7M155.7 322.6h3.8M186.3 322.6h15.3M289.8 322.6h7.7M316.7 322.6h3.8M332 322.6h3.8M339.7 322.6h3.8M159.5 329h7.7M197.8 329h11.5M274.5 329h15.3M309 329h3.8M328.2 329h3.8M335.8 329h3.8M163.3 335.4h19.2M220.8 335.4h26.8M251.5 335.4h15.3M301.3 335.4h7.7M324.3 335.4h3.8M335.8 335.4h3.8M174.8 341.8h23M293.7 341.8h3.8M324.3 341.8h3.8M332 341.8h3.8M194 348.2h26.8M282.2 348.2h7.7M320.5 348.2h3.8M220.8 354.6h49.8M316.7 354.6h3.8M324.3 354.6h3.8M320.5 361h3.8M355 405.7h3.8" />
              <path strokeWidth={6.8} stroke="#1c4a96" d="M197.8 54.3h3.8M236.2 73.5h3.8M171 92.6h3.8M282.2 99h7.7M301.3 105.4h3.8M312.8 105.4h7.7M305.2 111.8h7.7M320.5 111.8h7.7M351.2 111.8h3.8M324.3 118.2h7.7M316.7 124.6h3.8M332 124.6h3.8M320.5 131h3.8M335.8 131h7.7M324.3 137.4h7.7M339.7 137.4h7.7M328.2 143.8h23M328.2 150.1h26.8M358.8 150.1h3.8M332 156.5h30.7M251.5 162.9h3.8M259.2 162.9h23M335.8 162.9h26.8M366.5 162.9h3.8M424 162.9h3.8M243.8 169.3h7.7M263 169.3h23M339.7 169.3h26.8M374.2 169.3h3.8M240 175.7h46M328.2 175.7h3.8M343.5 175.7h30.7M381.8 175.7h3.8M240 182.1h46M328.2 182.1h7.7M347.3 182.1h23M389.5 182.1h3.8M397.2 182.1h3.8M243.8 188.5h42.2M328.2 188.5h11.5M347.3 188.5h30.7M385.7 188.5h3.8M393.3 188.5h7.7M247.7 194.9h34.5M324.3 194.9h3.8M335.8 194.9h7.7M351.2 194.9h26.8M401 194.9h3.8M259.2 201.3h11.5M335.8 201.3h11.5M358.8 201.3h15.3M312.8 207.6h3.8M339.7 207.6h7.7M358.8 207.6h15.3M309 214h7.7M328.2 214h7.7M339.7 214h11.5M358.8 214h19.2M301.3 220.4h3.8M328.2 220.4h11.5M343.5 220.4h11.5M362.7 220.4h15.3M289.8 226.8h15.3M332 226.8h7.7M347.3 226.8h7.7M362.7 226.8h19.2M190.2 233.2h3.8M201.7 233.2h11.5M220.8 233.2h11.5M247.7 233.2h11.5M263 233.2h7.7M278.3 233.2h7.7M293.7 233.2h7.7M335.8 233.2h7.7M347.3 233.2h7.7M362.7 233.2h15.3M182.5 239.6h7.7M201.7 239.6h7.7M220.8 239.6h7.7M247.7 239.6h11.5M263 239.6h11.5M278.3 239.6h11.5M293.7 239.6h15.3M335.8 239.6h7.7M347.3 239.6h11.5M362.7 239.6h19.2M171 246h3.8M182.5 246h3.8M201.7 246h7.7M220.8 246h11.5M251.5 246h7.7M266.8 246h7.7M282.2 246h7.7M301.3 246h7.7M335.8 246h7.7M347.3 246h11.5M362.7 246h11.5M378 246h3.8M167.2 252.4h3.8M182.5 252.4h3.8M205.5 252.4h3.8M224.7 252.4h30.7M266.8 252.4h7.7M282.2 252.4h7.7M301.3 252.4h7.7M332 252.4h11.5M347.3 252.4h11.5M362.7 252.4h11.5M381.8 252.4h3.8M167.2 258.8h3.8M209.3 258.8h3.8M232.3 258.8h19.2M266.8 258.8h7.7M282.2 258.8h7.7M297.5 258.8h11.5M328.2 258.8h15.3M347.3 258.8h7.7M358.8 258.8h19.2M381.8 258.8h3.8M167.2 265.1h7.7M205.5 265.1h11.5M263 265.1h7.7M282.2 265.1h7.7M297.5 265.1h7.7M320.5 265.1h19.2M343.5 265.1h11.5M358.8 265.1h11.5M374.2 265.1h3.8M381.8 265.1h3.8M389.5 265.1h3.8M155.7 271.5h3.8M171 271.5h7.7M213.2 271.5h23M255.3 271.5h15.3M278.3 271.5h7.7M297.5 271.5h7.7M316.7 271.5h19.2M343.5 271.5h7.7M355 271.5h19.2M389.5 271.5h3.8M155.7 277.9h3.8M174.8 277.9h7.7M194 277.9h7.7M228.5 277.9h38.3M278.3 277.9h7.7M293.7 277.9h11.5M312.8 277.9h19.2M339.7 277.9h11.5M355 277.9h11.5M378 277.9h3.8M385.7 277.9h3.8M155.7 284.3h11.5M178.7 284.3h7.7M201.7 284.3h23M270.7 284.3h11.5M289.8 284.3h11.5M309 284.3h15.3M335.8 284.3h11.5M351.2 284.3h11.5M385.7 284.3h3.8M159.5 290.7h11.5M186.3 290.7h11.5M232.3 290.7h19.2M259.2 290.7h19.2M286 290.7h11.5M305.2 290.7h15.3M328.2 290.7h15.3M347.3 290.7h11.5M385.7 290.7h3.8M148 297.1h3.8M167.2 297.1h11.5M194 297.1h11.5M243.8 297.1h26.8M282.2 297.1h11.5M301.3 297.1h11.5M324.3 297.1h15.3M343.5 297.1h11.5M148 303.5h7.7M174.8 303.5h15.3M266.8 303.5h19.2M297.5 303.5h11.5M316.7 303.5h15.3M335.8 303.5h15.3M443.2 303.5h3.8M151.8 309.9h11.5M182.5 309.9h15.3M247.7 309.9h26.8M289.8 309.9h15.3M309 309.9h19.2M332 309.9h11.5M347.3 309.9h3.8M151.8 316.3h23M194 316.3h7.7M274.5 316.3h23M305.2 316.3h15.3M328.2 316.3h11.5M159.5 322.6h26.8M240 322.6h49.8M297.5 322.6h19.2M320.5 322.6h11.5M335.8 322.6h3.8M167.2 329h30.7M236.2 329h38.3M289.8 329h19.2M312.8 329h15.3M332 329h3.8M339.7 329h3.8M182.5 335.4h38.3M247.7 335.4h3.8M266.8 335.4h34.5M309 335.4h15.3M328.2 335.4h7.7M167.2 341.8h7.7M197.8 341.8h95.8M297.5 341.8h15.3M328.2 341.8h3.8M174.8 348.2h19.2M220.8 348.2h61.3M289.8 348.2h11.5M316.7 348.2h3.8M324.3 348.2h3.8M182.5 354.6h38.3M274.5 354.6h15.3M320.5 354.6h3.8M201.7 361h69M312.8 361h7.7M408.7 380.1h3.8" />
              <path strokeWidth={6.8} stroke="#d6b06a" d="M217 28.8h49.8M213.2 35.1h53.7M213.2 47.9h53.7M213.2 60.7h53.7M213.2 67.1h26.8M374.2 67.1h7.7M374.2 73.5h15.3M98.2 79.9h11.5M358.8 79.9h11.5M381.8 79.9h15.3M90.5 86.3h15.3M113.5 86.3h3.8M362.7 86.3h15.3M389.5 86.3h15.3M90.5 92.6h7.7M105.8 92.6h15.3M347.3 92.6h15.3M370.3 92.6h15.3M397.2 92.6h15.3M98.2 99h15.3M121.2 99h7.7M355 99h15.3M378 99h15.3M404.8 99h11.5M71.3 105.4h11.5M94.3 105.4h11.5M117.3 105.4h11.5M385.7 105.4h15.3M63.7 111.8h15.3M86.7 111.8h11.5M109.7 111.8h11.5M374.2 111.8h11.5M393.3 111.8h7.7M79 118.2h15.3M102 118.2h15.3M378 118.2h11.5M79 124.6h7.7M94.3 124.6h15.3M381.8 124.6h7.7M90.5 131h11.5M90.5 137.4h3.8M420.2 201.3h7.7M435.5 201.3h11.5M450.8 201.3h11.5M420.2 207.6h7.7M435.5 207.6h11.5M450.8 207.6h11.5M17.7 214h11.5M33 214h11.5M52.2 214h7.7M420.2 214h7.7M435.5 214h11.5M450.8 214h11.5M17.7 220.4h11.5M33 220.4h11.5M52.2 220.4h7.7M435.5 220.4h11.5M17.7 226.8h11.5M33 226.8h11.5M52.2 226.8h7.7M435.5 226.8h11.5M17.7 233.2h11.5M52.2 233.2h7.7M420.2 233.2h7.7M435.5 233.2h11.5M450.8 233.2h11.5M17.7 239.6h11.5M52.2 239.6h7.7M420.2 239.6h7.7M435.5 239.6h11.5M450.8 239.6h11.5M17.7 246h11.5M33 246h11.5M52.2 246h7.7M420.2 246h7.7M435.5 246h11.5M450.8 246h11.5M17.7 252.4h11.5M33 252.4h11.5M52.2 252.4h7.7M17.7 258.8h11.5M33 258.8h11.5M52.2 258.8h7.7M385.7 322.6h3.8M378 329h11.5M90.5 335.4h7.7M370.3 335.4h15.3M393.3 335.4h7.7M90.5 341.8h11.5M385.7 341.8h15.3M79 348.2h7.7M94.3 348.2h15.3M358.8 348.2h7.7M385.7 348.2h7.7M401 348.2h15.3M79 354.6h15.3M102 354.6h15.3M351.2 354.6h11.5M397.2 354.6h11.5M63.7 361h11.5M86.7 361h7.7M109.7 361h15.3M351.2 361h7.7M366.5 361h15.3M389.5 361h11.5M67.5 367.4h15.3M105.8 367.4h3.8M117.3 367.4h15.3M358.8 367.4h15.3M381.8 367.4h15.3M75.2 373.8h3.8M102 373.8h15.3M362.7 373.8h3.8M374.2 373.8h15.3M90.5 380.1h7.7M109.7 380.1h11.5M370.3 380.1h11.5M90.5 386.5h15.3M98.2 392.9h7.7M247.7 392.9h19.2M213.2 399.3h19.2M247.7 399.3h19.2M213.2 412.1h19.2M247.7 412.1h19.2M213.2 424.9h19.2M247.7 424.9h19.2M213.2 431.3h19.2M247.7 431.3h15.3" />
              <path strokeWidth={1.8} stroke="#0a0914" opacity={0.3} d="M217 28.8h3M224.7 28.8h18.4M247.7 28.8h18.4M213.2 35.1h18.4M240 35.1h22.2M213.2 47.9h3M220.8 47.9h6.9M232.3 47.9h22.2M263 47.9h3M213.2 60.7h3M220.8 60.7h6.9M232.3 60.7h3M240 60.7h14.5M259.2 60.7h6.9M213.2 67.1h3M224.7 67.1h3M232.3 67.1h6.9M374.2 67.1h3M374.2 73.5h14.5M98.2 79.9h6.9M332 79.9h3M362.7 79.9h6.9M389.5 79.9h6.9M90.5 86.3h14.5M113.5 86.3h3M197.8 86.3h22.2M224.7 86.3h6.9M362.7 86.3h10.7M389.5 86.3h14.5M90.5 92.6h3M109.7 92.6h3M117.3 92.6h3M178.7 92.6h14.5M197.8 92.6h10.7M213.2 92.6h14.5M232.3 92.6h14.5M316.7 92.6h3M335.8 92.6h3M347.3 92.6h14.5M370.3 92.6h10.7M397.2 92.6h6.9M408.7 92.6h3M102 99h3M109.7 99h3M121.2 99h6.9M159.5 99h6.9M171 99h18.4M194 99h6.9M209.3 99h14.5M232.3 99h10.7M247.7 99h22.2M278.3 99h3M293.7 99h10.7M320.5 99h3M332 99h10.7M347.3 99h3M355 99h14.5M378 99h6.9M389.5 99h3M408.7 99h6.9M71.3 105.4h10.7M98.2 105.4h6.9M117.3 105.4h3M125 105.4h3M140.3 105.4h3M151.8 105.4h22.2M178.7 105.4h3M186.3 105.4h6.9M197.8 105.4h10.7M213.2 105.4h10.7M228.5 105.4h14.5M251.5 105.4h10.7M266.8 105.4h6.9M278.3 105.4h14.5M305.2 105.4h6.9M339.7 105.4h3M351.2 105.4h3M385.7 105.4h14.5M63.7 111.8h14.5M86.7 111.8h10.7M113.5 111.8h6.9M144.2 111.8h3M155.7 111.8h18.4M178.7 111.8h18.4M201.7 111.8h33.7M240 111.8h10.7M255.3 111.8h18.4M282.2 111.8h6.9M293.7 111.8h6.9M312.8 111.8h6.9M358.8 111.8h3M374.2 111.8h10.7M393.3 111.8h6.9M79 118.2h14.5M105.8 118.2h10.7M132.7 118.2h3M163.3 118.2h22.2M194 118.2h22.2M220.8 118.2h18.4M243.8 118.2h6.9M255.3 118.2h6.9M266.8 118.2h26M316.7 118.2h6.9M332 118.2h3M362.7 118.2h3M378 118.2h3M79 124.6h6.9M94.3 124.6h10.7M117.3 124.6h6.9M144.2 124.6h10.7M159.5 124.6h22.2M186.3 124.6h10.7M205.5 124.6h10.7M220.8 124.6h10.7M236.2 124.6h14.5M255.3 124.6h6.9M266.8 124.6h22.2M293.7 124.6h6.9M320.5 124.6h10.7M381.8 124.6h6.9M90.5 131h10.7M113.5 131h3M121.2 131h3M128.8 131h22.2M155.7 131h14.5M174.8 131h6.9M186.3 131h22.2M217 131h10.7M232.3 131h22.2M259.2 131h18.4M282.2 131h14.5M301.3 131h3M324.3 131h14.5M79 137.4h6.9M90.5 137.4h3M109.7 137.4h10.7M128.8 137.4h10.7M144.2 137.4h6.9M155.7 137.4h26M190.2 137.4h14.5M209.3 137.4h10.7M224.7 137.4h6.9M236.2 137.4h29.9M274.5 137.4h22.2M332 137.4h6.9M347.3 137.4h3M71.3 143.8h3M98.2 143.8h14.5M117.3 143.8h10.7M132.7 143.8h18.4M159.5 143.8h6.9M171 143.8h6.9M182.5 143.8h3M190.2 143.8h14.5M209.3 143.8h6.9M220.8 143.8h18.4M247.7 143.8h18.4M270.7 143.8h10.7M286 143.8h14.5M339.7 143.8h3M351.2 143.8h3M71.3 150.1h3M90.5 150.1h3M98.2 150.1h18.4M121.2 150.1h6.9M132.7 150.1h6.9M144.2 150.1h26M178.7 150.1h3M186.3 150.1h18.4M209.3 150.1h6.9M220.8 150.1h3M228.5 150.1h14.5M247.7 150.1h18.4M270.7 150.1h29.9M86.7 156.5h6.9M98.2 156.5h10.7M113.5 156.5h14.5M132.7 156.5h6.9M144.2 156.5h22.2M171 156.5h22.2M197.8 156.5h18.4M224.7 156.5h22.2M251.5 156.5h14.5M270.7 156.5h10.7M286 156.5h10.7M301.3 156.5h3M347.3 156.5h3M366.5 156.5h6.9M79 162.9h6.9M94.3 162.9h6.9M109.7 162.9h22.2M136.5 162.9h18.4M159.5 162.9h14.5M178.7 162.9h6.9M190.2 162.9h6.9M201.7 162.9h22.2M232.3 162.9h18.4M255.3 162.9h14.5M282.2 162.9h22.2M378 162.9h3M67.5 169.3h3M79 169.3h3M86.7 169.3h10.7M102 169.3h6.9M113.5 169.3h29.9M151.8 169.3h22.2M178.7 169.3h22.2M205.5 169.3h26M236.2 169.3h18.4M259.2 169.3h6.9M286 169.3h3M293.7 169.3h3M335.8 169.3h3M366.5 169.3h3M385.7 169.3h3M82.8 175.7h3M90.5 175.7h6.9M102 175.7h18.4M128.8 175.7h18.4M151.8 175.7h10.7M167.2 175.7h14.5M186.3 175.7h14.5M205.5 175.7h10.7M220.8 175.7h10.7M236.2 175.7h3M243.8 175.7h10.7M332 175.7h3M339.7 175.7h3M378 175.7h3M393.3 175.7h10.7M75.2 182.1h3M86.7 182.1h6.9M98.2 182.1h3M105.8 182.1h14.5M125 182.1h18.4M148 182.1h29.9M186.3 182.1h10.7M201.7 182.1h3M209.3 182.1h14.5M228.5 182.1h10.7M332 182.1h10.7M355 182.1h3M378 182.1h6.9M401 182.1h6.9M79 188.5h18.4M105.8 188.5h22.2M132.7 188.5h14.5M151.8 188.5h10.7M167.2 188.5h6.9M182.5 188.5h6.9M194 188.5h3M209.3 188.5h3M220.8 188.5h6.9M232.3 188.5h10.7M286 188.5h3M328.2 188.5h6.9M339.7 188.5h3M378 188.5h3M404.8 188.5h3M79 194.9h22.2M109.7 194.9h18.4M132.7 194.9h18.4M155.7 194.9h14.5M174.8 194.9h6.9M194 194.9h3M201.7 194.9h3M209.3 194.9h18.4M236.2 194.9h3M328.2 194.9h10.7M404.8 194.9h6.9M71.3 201.3h10.7M86.7 201.3h26M117.3 201.3h22.2M148 201.3h3M155.7 201.3h3M163.3 201.3h3M174.8 201.3h3M243.8 201.3h3M255.3 201.3h3M324.3 201.3h10.7M374.2 201.3h3M408.7 201.3h3M420.2 201.3h6.9M439.3 201.3h6.9M458.5 201.3h3M67.5 207.6h10.7M82.8 207.6h10.7M98.2 207.6h10.7M113.5 207.6h22.2M320.5 207.6h3M328.2 207.6h10.7M401 207.6h6.9M420.2 207.6h6.9M435.5 207.6h10.7M450.8 207.6h10.7M17.7 214h3M25.3 214h3M33 214h10.7M52.2 214h3M63.7 214h10.7M79 214h10.7M98.2 214h3M105.8 214h14.5M125 214h6.9M140.3 214h6.9M312.8 214h6.9M324.3 214h10.7M351.2 214h3M378 214h3M420.2 214h6.9M435.5 214h6.9M454.7 214h6.9M17.7 220.4h6.9M33 220.4h6.9M52.2 220.4h3M63.7 220.4h10.7M102 220.4h3M109.7 220.4h10.7M125 220.4h3M309 220.4h3M316.7 220.4h10.7M332 220.4h3M378 220.4h3M435.5 220.4h6.9M17.7 226.8h10.7M33 226.8h10.7M52.2 226.8h6.9M63.7 226.8h3M71.3 226.8h10.7M90.5 226.8h14.5M113.5 226.8h6.9M305.2 226.8h22.2M381.8 226.8h3M435.5 226.8h10.7M25.3 233.2h3M52.2 233.2h6.9M63.7 233.2h6.9M75.2 233.2h3M86.7 233.2h6.9M98.2 233.2h18.4M293.7 233.2h6.9M305.2 233.2h14.5M332 233.2h3M381.8 233.2h3M420.2 233.2h6.9M439.3 233.2h6.9M450.8 233.2h10.7M17.7 239.6h10.7M52.2 239.6h6.9M67.5 239.6h6.9M86.7 239.6h6.9M98.2 239.6h14.5M190.2 239.6h3M197.8 239.6h6.9M209.3 239.6h29.9M282.2 239.6h29.9M320.5 239.6h6.9M332 239.6h10.7M420.2 239.6h6.9M435.5 239.6h10.7M450.8 239.6h10.7M17.7 246h10.7M33 246h6.9M52.2 246h6.9M63.7 246h6.9M90.5 246h10.7M105.8 246h3M174.8 246h3M186.3 246h18.4M209.3 246h14.5M228.5 246h10.7M243.8 246h10.7M259.2 246h10.7M274.5 246h18.4M301.3 246h14.5M320.5 246h6.9M332 246h3M385.7 246h3M420.2 246h6.9M439.3 246h6.9M450.8 246h3M458.5 246h3M21.5 252.4h6.9M33 252.4h3M40.7 252.4h3M56 252.4h3M82.8 252.4h14.5M105.8 252.4h3M159.5 252.4h3M167.2 252.4h10.7M186.3 252.4h10.7M201.7 252.4h10.7M217 252.4h18.4M240 252.4h18.4M263 252.4h22.2M293.7 252.4h3M301.3 252.4h14.5M320.5 252.4h6.9M385.7 252.4h6.9M17.7 258.8h3M25.3 258.8h3M33 258.8h6.9M56 258.8h3M82.8 258.8h10.7M159.5 258.8h3M167.2 258.8h14.5M186.3 258.8h22.2M217 258.8h10.7M232.3 258.8h14.5M251.5 258.8h18.4M274.5 258.8h14.5M293.7 258.8h6.9M305.2 258.8h6.9M316.7 258.8h10.7M389.5 258.8h3M79 265.1h10.7M102 265.1h3M155.7 265.1h14.5M174.8 265.1h6.9M186.3 265.1h14.5M205.5 265.1h10.7M224.7 265.1h10.7M240 265.1h14.5M259.2 265.1h22.2M286 265.1h10.7M301.3 265.1h10.7M324.3 265.1h3M385.7 265.1h3M82.8 271.5h3M102 271.5h6.9M155.7 271.5h3M167.2 271.5h29.9M201.7 271.5h10.7M217 271.5h10.7M232.3 271.5h10.7M247.7 271.5h18.4M274.5 271.5h18.4M297.5 271.5h3M305.2 271.5h3M374.2 271.5h6.9M393.3 271.5h6.9M404.8 271.5h3M79 277.9h3M90.5 277.9h3M98.2 277.9h6.9M109.7 277.9h3M148 277.9h6.9M159.5 277.9h18.4M186.3 277.9h14.5M205.5 277.9h6.9M217 277.9h3M224.7 277.9h14.5M243.8 277.9h6.9M255.3 277.9h3M263 277.9h10.7M282.2 277.9h6.9M293.7 277.9h3M305.2 277.9h3M370.3 277.9h3M389.5 277.9h10.7M98.2 284.3h18.4M148 284.3h18.4M174.8 284.3h3M182.5 284.3h14.5M201.7 284.3h6.9M213.2 284.3h3M220.8 284.3h3M240 284.3h14.5M259.2 284.3h6.9M278.3 284.3h3M393.3 284.3h6.9M98.2 290.7h6.9M113.5 290.7h6.9M151.8 290.7h3M159.5 290.7h14.5M178.7 290.7h6.9M190.2 290.7h6.9M201.7 290.7h22.2M232.3 290.7h6.9M255.3 290.7h3M263 290.7h3M393.3 290.7h3M79 297.1h3M98.2 297.1h14.5M121.2 297.1h3M148 297.1h18.4M171 297.1h10.7M186.3 297.1h14.5M205.5 297.1h6.9M217 297.1h6.9M228.5 297.1h10.7M259.2 297.1h3M355 297.1h3M385.7 297.1h3M98.2 303.5h14.5M117.3 303.5h10.7M155.7 303.5h18.4M178.7 303.5h18.4M201.7 303.5h3M209.3 303.5h22.2M236.2 303.5h6.9M351.2 303.5h3M378 303.5h6.9M102 309.9h6.9M117.3 309.9h6.9M128.8 309.9h6.9M151.8 309.9h3M163.3 309.9h18.4M186.3 309.9h6.9M197.8 309.9h10.7M213.2 309.9h14.5M232.3 309.9h10.7M102 316.3h3M117.3 316.3h6.9M128.8 316.3h3M136.5 316.3h6.9M159.5 316.3h6.9M186.3 316.3h6.9M201.7 316.3h6.9M217 316.3h10.7M232.3 316.3h10.7M347.3 316.3h3M105.8 322.6h3M121.2 322.6h3M132.7 322.6h18.4M178.7 322.6h6.9M209.3 322.6h14.5M232.3 322.6h6.9M370.3 322.6h3M385.7 322.6h3M140.3 329h18.4M209.3 329h10.7M224.7 329h10.7M378 329h10.7M90.5 335.4h6.9M128.8 335.4h3M136.5 335.4h3M144.2 335.4h18.4M339.7 335.4h3M370.3 335.4h14.5M393.3 335.4h6.9M90.5 341.8h10.7M148 341.8h14.5M312.8 341.8h6.9M335.8 341.8h3M393.3 341.8h6.9M79 348.2h6.9M94.3 348.2h10.7M167.2 348.2h6.9M320.5 348.2h3M332 348.2h6.9M358.8 348.2h6.9M389.5 348.2h3M404.8 348.2h10.7M79 354.6h3M86.7 354.6h6.9M109.7 354.6h6.9M171 354.6h10.7M297.5 354.6h3M328.2 354.6h6.9M351.2 354.6h3M358.8 354.6h3M397.2 354.6h3M404.8 354.6h3M63.7 361h10.7M86.7 361h6.9M109.7 361h3M117.3 361h6.9M178.7 361h10.7M278.3 361h3M320.5 361h6.9M332 361h3M351.2 361h3M366.5 361h6.9M378 361h3M389.5 361h3M397.2 361h3M67.5 367.4h6.9M79 367.4h3M105.8 367.4h3M117.3 367.4h3M125 367.4h6.9M190.2 367.4h3M217 367.4h26M301.3 367.4h14.5M320.5 367.4h3M358.8 367.4h3M370.3 367.4h3M385.7 367.4h10.7M75.2 373.8h3M102 373.8h10.7M362.7 373.8h3M374.2 373.8h10.7M90.5 380.1h6.9M109.7 380.1h3M117.3 380.1h3M201.7 380.1h3M370.3 380.1h10.7M90.5 386.5h3M98.2 386.5h6.9M98.2 392.9h3M247.7 392.9h10.7M263 392.9h3M213.2 399.3h14.5M251.5 399.3h10.7M213.2 412.1h14.5M251.5 412.1h14.5M217 424.9h6.9M228.5 424.9h3M255.3 424.9h10.7M213.2 431.3h14.5M247.7 431.3h6.9M259.2 431.3h3M197.8 54.3h3M274.5 60.7h3M209.3 73.5h3M178.7 86.3h10.7M232.3 86.3h3M174.8 92.6h3M251.5 92.6h6.9M155.7 99h3M205.5 99h3M286 99h3M136.5 105.4h3M297.5 105.4h3M312.8 105.4h3M320.5 105.4h10.7M335.8 105.4h3M343.5 105.4h6.9M125 111.8h18.4M332 111.8h6.9M343.5 111.8h14.5M117.3 118.2h10.7M136.5 118.2h6.9M301.3 118.2h3M309 118.2h6.9M324.3 118.2h3M113.5 124.6h3M128.8 124.6h10.7M301.3 124.6h14.5M332 124.6h3M86.7 131h3M102 131h3M117.3 131h3M305.2 131h3M312.8 131h6.9M94.3 137.4h6.9M301.3 137.4h18.4M328.2 137.4h3M79 143.8h3M305.2 143.8h14.5M332 143.8h6.9M347.3 143.8h3M40.7 150.1h3M309 150.1h10.7M324.3 150.1h3M335.8 150.1h6.9M347.3 150.1h10.7M63.7 156.5h3M82.8 156.5h3M305.2 156.5h10.7M324.3 156.5h3M335.8 156.5h10.7M351.2 156.5h6.9M362.7 156.5h3M56 162.9h3M102 162.9h3M274.5 162.9h3M305.2 162.9h6.9M316.7 162.9h10.7M335.8 162.9h3M347.3 162.9h14.5M370.3 162.9h3M75.2 169.3h3M266.8 169.3h10.7M297.5 169.3h14.5M316.7 169.3h6.9M328.2 169.3h3M343.5 169.3h14.5M381.8 169.3h3M71.3 175.7h10.7M240 175.7h3M263 175.7h6.9M286 175.7h6.9M297.5 175.7h10.7M312.8 175.7h3M324.3 175.7h3M343.5 175.7h3M351.2 175.7h6.9M374.2 175.7h3M389.5 175.7h3M79 182.1h3M205.5 182.1h3M240 182.1h6.9M251.5 182.1h10.7M289.8 182.1h10.7M305.2 182.1h10.7M320.5 182.1h3M347.3 182.1h6.9M358.8 182.1h3M370.3 182.1h3M385.7 182.1h3M393.3 182.1h3M174.8 188.5h3M190.2 188.5h3M205.5 188.5h3M213.2 188.5h3M243.8 188.5h6.9M289.8 188.5h6.9M301.3 188.5h6.9M312.8 188.5h6.9M343.5 188.5h14.5M362.7 188.5h3M374.2 188.5h3M381.8 188.5h3M393.3 188.5h3M401 188.5h3M171 194.9h3M182.5 194.9h6.9M197.8 194.9h3M240 194.9h3M286 194.9h6.9M297.5 194.9h18.4M324.3 194.9h3M339.7 194.9h3M347.3 194.9h6.9M358.8 194.9h3M374.2 194.9h6.9M151.8 201.3h3M159.5 201.3h3M167.2 201.3h3M178.7 201.3h14.5M197.8 201.3h6.9M209.3 201.3h6.9M220.8 201.3h22.2M270.7 201.3h10.7M286 201.3h6.9M297.5 201.3h3M309 201.3h6.9M320.5 201.3h3M343.5 201.3h14.5M362.7 201.3h3M401 201.3h3M140.3 207.6h10.7M159.5 207.6h10.7M174.8 207.6h10.7M190.2 207.6h14.5M209.3 207.6h6.9M220.8 207.6h22.2M247.7 207.6h22.2M274.5 207.6h18.4M316.7 207.6h3M339.7 207.6h18.4M366.5 207.6h3M90.5 214h6.9M136.5 214h3M148 214h10.7M167.2 214h10.7M182.5 214h22.2M209.3 214h18.4M232.3 214h14.5M251.5 214h6.9M263 214h6.9M274.5 214h22.2M335.8 214h3M343.5 214h6.9M358.8 214h10.7M82.8 220.4h10.7M121.2 220.4h3M128.8 220.4h6.9M144.2 220.4h14.5M163.3 220.4h10.7M182.5 220.4h3M190.2 220.4h29.9M228.5 220.4h3M240 220.4h10.7M255.3 220.4h22.2M282.2 220.4h10.7M305.2 220.4h3M335.8 220.4h14.5M355 220.4h14.5M86.7 226.8h3M125 226.8h6.9M136.5 226.8h3M144.2 226.8h14.5M190.2 226.8h3M240 226.8h6.9M251.5 226.8h3M259.2 226.8h14.5M278.3 226.8h3M335.8 226.8h10.7M351.2 226.8h14.5M378 226.8h3M117.3 233.2h6.9M132.7 233.2h3M140.3 233.2h3M148 233.2h6.9M201.7 233.2h18.4M228.5 233.2h3M324.3 233.2h6.9M343.5 233.2h10.7M358.8 233.2h3M378 233.2h3M59.8 239.6h3M113.5 239.6h6.9M125 239.6h18.4M151.8 239.6h10.7M182.5 239.6h6.9M247.7 239.6h26M316.7 239.6h3M347.3 239.6h10.7M362.7 239.6h3M82.8 246h3M102 246h3M113.5 246h14.5M155.7 246h3M171 246h3M339.7 246h14.5M374.2 246h10.7M59.8 252.4h3M67.5 252.4h3M109.7 252.4h18.4M132.7 252.4h3M148 252.4h6.9M332 252.4h3M339.7 252.4h14.5M378 252.4h3M59.8 258.8h6.9M98.2 258.8h3M105.8 258.8h10.7M121.2 258.8h6.9M132.7 258.8h3M328.2 258.8h6.9M343.5 258.8h6.9M378 258.8h3M385.7 258.8h3M59.8 265.1h3M90.5 265.1h3M105.8 265.1h26M312.8 265.1h3M320.5 265.1h3M332 265.1h10.7M378 265.1h3M389.5 265.1h3M59.8 271.5h3M86.7 271.5h3M109.7 271.5h3M117.3 271.5h10.7M136.5 271.5h3M301.3 271.5h3M309 271.5h6.9M320.5 271.5h26M381.8 271.5h3M94.3 277.9h3M113.5 277.9h14.5M259.2 277.9h3M289.8 277.9h3M297.5 277.9h3M309 277.9h10.7M324.3 277.9h10.7M366.5 277.9h3M381.8 277.9h6.9M79 284.3h6.9M117.3 284.3h3M125 284.3h10.7M224.7 284.3h10.7M266.8 284.3h10.7M282.2 284.3h6.9M297.5 284.3h14.5M316.7 284.3h14.5M79 290.7h3M94.3 290.7h3M121.2 290.7h3M132.7 290.7h3M228.5 290.7h3M240 290.7h6.9M251.5 290.7h3M259.2 290.7h3M270.7 290.7h6.9M282.2 290.7h29.9M320.5 290.7h6.9M332 290.7h3M389.5 290.7h3M128.8 297.1h3M240 297.1h10.7M263 297.1h14.5M282.2 297.1h14.5M301.3 297.1h10.7M316.7 297.1h6.9M381.8 297.1h3M75.2 303.5h3M243.8 303.5h3M255.3 303.5h10.7M270.7 303.5h10.7M286 303.5h18.4M312.8 303.5h3M98.2 309.9h3M194 309.9h3M247.7 309.9h6.9M259.2 309.9h22.2M289.8 309.9h10.7M305.2 309.9h3M105.8 316.3h3M151.8 316.3h6.9M167.2 316.3h6.9M182.5 316.3h3M194 316.3h3M247.7 316.3h6.9M259.2 316.3h14.5M278.3 316.3h6.9M297.5 316.3h6.9M343.5 316.3h3M155.7 322.6h6.9M167.2 322.6h10.7M186.3 322.6h10.7M201.7 322.6h3M240 322.6h29.9M274.5 322.6h3M125 329h3M163.3 329h14.5M182.5 329h10.7M197.8 329h10.7M236.2 329h10.7M255.3 329h14.5M274.5 329h3M328.2 329h3M335.8 329h3M105.8 335.4h3M171 335.4h18.4M194 335.4h10.7M209.3 335.4h3M217 335.4h22.2M255.3 335.4h3M320.5 335.4h6.9M335.8 335.4h3M140.3 341.8h3M178.7 341.8h6.9M190.2 341.8h10.7M209.3 341.8h3M324.3 341.8h3M332 341.8h3M155.7 348.2h6.9M316.7 348.2h3M316.7 354.6h3M312.8 361h6.9M236.2 380.1h3M355 405.7h3M171 92.6h3M201.7 99h3M282.2 99h3M182.5 105.4h3M305.2 111.8h3M320.5 111.8h6.9M316.7 124.6h3M320.5 137.4h3M324.3 143.8h3M358.8 150.1h3M278.3 162.9h3M332 162.9h3M366.5 162.9h3M424 162.9h3M282.2 169.3h3M362.7 169.3h3M374.2 169.3h3M270.7 175.7h3M278.3 175.7h3M316.7 175.7h6.9M362.7 175.7h10.7M270.7 182.1h10.7M316.7 182.1h3M324.3 182.1h3M366.5 182.1h3M397.2 182.1h3M251.5 188.5h3M259.2 188.5h10.7M274.5 188.5h10.7M320.5 188.5h6.9M366.5 188.5h6.9M385.7 188.5h3M397.2 188.5h3M247.7 194.9h3M259.2 194.9h3M266.8 194.9h14.5M355 194.9h3M366.5 194.9h6.9M401 194.9h3M259.2 201.3h3M266.8 201.3h3M305.2 201.3h3M316.7 201.3h3M366.5 201.3h6.9M21.5 207.6h3M301.3 207.6h10.7M370.3 207.6h6.9M309 214h3M374.2 214h3M178.7 220.4h3M232.3 220.4h6.9M293.7 220.4h3M301.3 220.4h3M370.3 220.4h3M163.3 226.8h6.9M174.8 226.8h14.5M247.7 226.8h3M289.8 226.8h3M297.5 226.8h3M370.3 226.8h6.9M144.2 233.2h3M155.7 233.2h3M163.3 233.2h6.9M174.8 233.2h3M274.5 233.2h3M286 233.2h3M362.7 233.2h10.7M144.2 239.6h3M163.3 239.6h3M366.5 239.6h14.5M132.7 246h6.9M144.2 246h6.9M159.5 246h3M358.8 246h6.9M370.3 246h3M136.5 252.4h10.7M358.8 252.4h14.5M381.8 252.4h3M128.8 258.8h3M140.3 258.8h14.5M351.2 258.8h10.7M366.5 258.8h10.7M140.3 265.1h10.7M347.3 265.1h18.4M374.2 265.1h3M381.8 265.1h3M132.7 271.5h3M140.3 271.5h6.9M351.2 271.5h14.5M389.5 271.5h3M128.8 277.9h14.5M335.8 277.9h3M343.5 277.9h10.7M358.8 277.9h6.9M378 277.9h3M136.5 284.3h6.9M335.8 284.3h22.2M385.7 284.3h3M128.8 290.7h3M136.5 290.7h3M148 290.7h3M328.2 290.7h3M335.8 290.7h10.7M355 290.7h3M125 297.1h3M136.5 297.1h6.9M324.3 297.1h3M332 297.1h10.7M347.3 297.1h6.9M132.7 303.5h6.9M309 303.5h3M316.7 303.5h10.7M332 303.5h18.4M136.5 309.9h10.7M309 309.9h10.7M324.3 309.9h18.4M347.3 309.9h3M144.2 316.3h3M286 316.3h3M305.2 316.3h3M312.8 316.3h14.5M332 316.3h10.7M278.3 322.6h6.9M289.8 322.6h10.7M305.2 322.6h10.7M320.5 322.6h18.4M278.3 329h3M286 329h3M293.7 329h14.5M312.8 329h6.9M324.3 329h3M332 329h3M339.7 329h3M163.3 335.4h3M205.5 335.4h3M247.7 335.4h3M259.2 335.4h10.7M274.5 335.4h6.9M286 335.4h3M293.7 335.4h14.5M312.8 335.4h6.9M332 335.4h3M174.8 341.8h3M201.7 341.8h3M213.2 341.8h14.5M232.3 341.8h14.5M251.5 341.8h6.9M263 341.8h6.9M274.5 341.8h18.4M301.3 341.8h6.9M328.2 341.8h3M140.3 348.2h3M182.5 348.2h10.7M197.8 348.2h14.5M217 348.2h22.2M243.8 348.2h10.7M259.2 348.2h14.5M278.3 348.2h6.9M289.8 348.2h6.9M190.2 354.6h6.9M201.7 354.6h18.4M228.5 354.6h18.4M251.5 354.6h18.4M274.5 354.6h10.7M213.2 361h14.5M236.2 361h18.4M408.7 380.1h3M274.5 99h3M293.7 105.4h3M320.5 131h3M324.3 137.4h3M328.2 143.8h3M328.2 150.1h3M328.2 156.5h6.9M282.2 175.7h3M328.2 175.7h3M251.5 194.9h3M305.2 214h3M98.2 220.4h3M297.5 220.4h3M201.7 226.8h10.7M224.7 226.8h10.7M282.2 226.8h6.9M293.7 226.8h3M182.5 233.2h3M190.2 233.2h10.7M232.3 233.2h10.7M247.7 233.2h14.5M266.8 233.2h6.9M278.3 233.2h6.9M167.2 239.6h3M178.7 239.6h3M144.2 290.7h3M144.2 297.1h3M144.2 303.5h3M148 316.3h3M151.8 322.6h3M309 341.8h3M297.5 348.2h3M186.3 354.6h3M286 354.6h3M201.7 361h3M209.3 361h3M259.2 361h10.7" />
            </g>
          </svg>
        </div>
      );
    case "ascii-loong":
      // Traced from the component at 64 rows, like the brain below.
      return (
        <div style={{ display: "flex", width: 480, height: 460, borderRadius: 48, overflow: "hidden" }}>
          <svg width={480} height={460} viewBox="0 0 480 460">
            <rect width={480} height={460} fill="#12203a" />
            <g stroke="#1b0d14" fill="none">
              <path strokeWidth={7.8} stroke="#fbf3e2" d="M341 -6.3h22.5M318.5 1.3h13.5M368 1.3h18M386 8.8h9M219.5 16.3h4.5M395 16.3h9M-109 23.8h36M224 23.8h13.5M264.5 23.8h4.5M399.5 23.8h9M-118 31.3h58.5M228.5 31.3h13.5M269 31.3h4.5M404 31.3h4.5M-131.5 38.8h99M165.5 38.8h54M224 38.8h18M269 38.8h9M296 38.8h9M341 38.8h45M404 38.8h9M-149.5 46.3h144M192.5 46.3h94.5M291.5 46.3h27M332 46.3h63M404 46.3h4.5M-154 53.8h157.5M188 53.8h13.5M246.5 53.8h184.5M-167.5 61.3h189M183.5 61.3h9M201.5 61.3h256.5M-172 68.8h202.5M201.5 68.8h36M246.5 68.8h225M-172 76.3h202.5M210.5 76.3h9M255.5 76.3h220.5M-167.5 83.8h13.5M-140.5 83.8h121.5M-10 83.8h13.5M17 83.8h9M206 83.8h4.5M264.5 83.8h234M-149.5 91.3h171M44 91.3h13.5M237.5 91.3h13.5M264.5 91.3h238.5M-154 98.8h198M206 98.8h202.5M422 98.8h81M-163 106.3h238.5M192.5 106.3h207M435.5 106.3h18M494 106.3h4.5M-167.5 113.8h229.5M183.5 113.8h175.5M372.5 113.8h27M444.5 113.8h4.5M-172 121.3h252M174.5 121.3h216M444.5 121.3h4.5M-172 128.8h67.5M-64 128.8h144M170 128.8h225M440 128.8h9M-194.5 136.3h4.5M-176.5 136.3h63M-14.5 136.3h103.5M152 136.3h238.5M435.5 136.3h9M-194.5 143.8h13.5M-176.5 143.8h63M35 143.8h58.5M152 143.8h171M332 143.8h9M345.5 143.8h36M408.5 143.8h31.5M-194.5 151.3h13.5M-176.5 151.3h58.5M48.5 151.3h45M98 151.3h4.5M156.5 151.3h121.5M282.5 151.3h36M323 151.3h13.5M350 151.3h31.5M404 151.3h31.5M-203.5 158.8h4.5M-194.5 158.8h81M57.5 158.8h40.5M161 158.8h117M309.5 158.8h22.5M345.5 158.8h31.5M399.5 158.8h27M431 158.8h4.5M-203.5 166.3h94.5M62 166.3h45M147.5 166.3h126M341 166.3h4.5M359 166.3h13.5M399.5 166.3h22.5M426.5 166.3h22.5M-203.5 173.8h94.5M66.5 173.8h36M107 173.8h4.5M134 173.8h135M395 173.8h58.5M-199 181.3h90M71 181.3h45M129.5 181.3h139.5M377 181.3h72M-194.5 188.8h90M75.5 188.8h153M233 188.8h31.5M381.5 188.8h81M-208 196.3h4.5M-199 196.3h94.5M80 196.3h139.5M228.5 196.3h31.5M386 196.3h54M-208 203.8h103.5M80 203.8h135M242 203.8h13.5M390.5 203.8h49.5M-212.5 211.3h4.5M-203.5 211.3h18M-172 211.3h72M84.5 211.3h121.5M237.5 211.3h13.5M413 211.3h9M-217 218.8h27M-167.5 218.8h72M84.5 218.8h112.5M233 218.8h4.5M-208 226.3h18M-163 226.3h72M80 226.3h108M197 226.3h13.5M-208 233.8h18M-163 233.8h72M71 233.8h94.5M174.5 233.8h9M188 233.8h13.5M215 233.8h9M-226 241.3h40.5M-163 241.3h76.5M71 241.3h166.5M-212.5 248.8h27M-163 248.8h63M-91 248.8h4.5M66.5 248.8h148.5M233 248.8h9M-230.5 256.3h36M-190 256.3h9M-167.5 256.3h67.5M66.5 256.3h157.5M-203.5 263.8h4.5M-194.5 263.8h9M-167.5 263.8h67.5M62 263.8h76.5M152 263.8h58.5M219.5 263.8h9M-212.5 271.3h4.5M-172 271.3h72M57.5 271.3h85.5M170 271.3h49.5M224 271.3h4.5M-172 278.8h67.5M30.5 278.8h4.5M39.5 278.8h108M161 278.8h67.5M-172 286.3h67.5M17 286.3h4.5M26 286.3h9M39.5 286.3h139.5M188 286.3h45M-176.5 293.8h67.5M-41.5 293.8h4.5M-14.5 293.8h4.5M3.5 293.8h9M21.5 293.8h9M35 293.8h148.5M215 293.8h27M-176.5 301.3h67.5M-37 301.3h9M-10 301.3h9M8 301.3h162M174.5 301.3h9M224 301.3h18M-226 308.8h117M-59.5 308.8h13.5M-32.5 308.8h153M129.5 308.8h31.5M179 308.8h4.5M228.5 308.8h18M-239.5 316.3h130.5M-104.5 316.3h4.5M-82 316.3h13.5M-50.5 316.3h166.5M134 316.3h31.5M233 316.3h13.5M-244 323.8h162M-73 323.8h184.5M129.5 323.8h36M237.5 323.8h18M386 323.8h22.5M-262 331.3h369M125 331.3h40.5M242 331.3h22.5M359 331.3h49.5M-262 338.8h364.5M125 338.8h36M201.5 338.8h63M345.5 338.8h31.5M-262 346.3h355.5M120.5 346.3h27M152 346.3h9M192.5 346.3h85.5M332 346.3h58.5M-262 353.8h346.5M116 353.8h27M152 353.8h4.5M183.5 353.8h99M291.5 353.8h13.5M327.5 353.8h49.5M408.5 353.8h4.5M-262 361.3h328.5M116 361.3h4.5M129.5 361.3h9M179 361.3h184.5M390.5 361.3h18M-262 368.8h310.5M129.5 368.8h4.5M147.5 368.8h202.5M354.5 368.8h45M408.5 368.8h9M-262 376.3h274.5M138.5 376.3h270M-262 383.8h76.5M-145 383.8h117M129.5 383.8h261M-131.5 391.3h90M116 391.3h279M-113.5 398.8h49.5M102.5 398.8h315M98 406.3h328.5M93.5 413.8h337.5M93.5 421.3h342M98 428.8h58.5M183.5 428.8h36M237.5 428.8h171M422 428.8h9M102.5 436.3h22.5M255.5 436.3h9M336.5 436.3h63" />
              <path strokeWidth={7.8} stroke="#2b4270" d="M-109 23.8h36M-118 31.3h58.5M-131.5 38.8h99M341 38.8h45M-149.5 46.3h144M332 46.3h63M-154 53.8h76.5M-73 53.8h76.5M327.5 53.8h49.5M408.5 53.8h22.5M-167.5 61.3h76.5M-82 61.3h18M-55 61.3h76.5M341 61.3h22.5M404 61.3h54M-172 68.8h49.5M-113.5 68.8h9M-86.5 68.8h4.5M-59.5 68.8h9M-37 68.8h9M-23.5 68.8h54M408.5 68.8h63M-172 76.3h45M-28 76.3h4.5M-14.5 76.3h13.5M8 76.3h22.5M431 76.3h45M-167.5 83.8h13.5M404 83.8h27M440 83.8h58.5M399.5 91.3h36M444.5 91.3h58.5M386 98.8h4.5M399.5 98.8h9M422 98.8h18M449 98.8h54M350 106.3h4.5M372.5 106.3h4.5M381.5 106.3h13.5M435.5 106.3h9M449 106.3h4.5M494 106.3h4.5M-226 308.8h54M-239.5 316.3h76.5M-244 323.8h117M-262 331.3h148.5M-262 338.8h180M201.5 338.8h63M-262 346.3h189M192.5 346.3h85.5M-262 353.8h193.5M183.5 353.8h99M291.5 353.8h13.5M-262 361.3h220.5M179 361.3h148.5M-262 368.8h225M147.5 368.8h193.5M-262 376.3h225M138.5 376.3h238.5M-262 383.8h76.5M-86.5 383.8h49.5M129.5 383.8h256.5M116 391.3h279M102.5 398.8h315M98 406.3h328.5M93.5 413.8h337.5M93.5 421.3h342M98 428.8h58.5M183.5 428.8h36M237.5 428.8h171M422 428.8h9M102.5 436.3h22.5M255.5 436.3h9M336.5 436.3h63" />
              <path strokeWidth={7.8} stroke="#e8cfa0" d="M-100 121.3h9M-86.5 121.3h4.5M-77.5 121.3h9M-109 128.8h4.5M-64 128.8h4.5M-55 128.8h13.5M-14.5 136.3h4.5M-5.5 136.3h9M8 136.3h13.5M26 136.3h4.5M35 143.8h9M48.5 151.3h4.5M57.5 158.8h4.5M224 188.8h4.5M80 203.8h4.5M206 203.8h9M192.5 211.3h9M179 218.8h4.5M165.5 226.3h4.5M174.5 226.3h4.5M152 233.8h13.5M143 241.3h9M152 263.8h4.5M215 293.8h4.5M116 308.8h4.5M111.5 316.3h4.5M98 331.3h9M89 338.8h9M80 346.3h9M71 353.8h9M48.5 361.3h18M8 368.8h18M30.5 368.8h18M-32.5 376.3h9M-19 376.3h9M-5.5 376.3h13.5M-145 383.8h9M-37 383.8h9M-131.5 391.3h13.5M-68.5 391.3h9M-55 391.3h13.5M-113.5 398.8h4.5M-104.5 398.8h22.5M-73 398.8h9" />
              <path strokeWidth={7.8} stroke="#d9bd8c" d="M-104.5 76.3h9M-77.5 76.3h4.5M-122.5 83.8h4.5M-95.5 83.8h4.5M-86.5 83.8h13.5M-59.5 83.8h4.5M-46 83.8h4.5M-149.5 91.3h4.5M-122.5 91.3h9M-104.5 91.3h13.5M-73 91.3h4.5M-64 91.3h9M-50.5 91.3h9M-37 91.3h4.5M-23.5 91.3h4.5M-154 98.8h4.5M-140.5 98.8h9M-113.5 98.8h4.5M-91 98.8h18M-64 98.8h4.5M-37 98.8h18M-10 98.8h4.5M8 98.8h4.5M26 98.8h4.5M-158.5 106.3h4.5M-145 106.3h4.5M-131.5 106.3h9M-113.5 106.3h9M-95.5 106.3h4.5M-77.5 106.3h4.5M-64 106.3h4.5M-55 106.3h9M-37 106.3h4.5M-23.5 106.3h18M3.5 106.3h9M26 106.3h4.5M44 106.3h4.5M-167.5 113.8h13.5M-127 113.8h9M-86.5 113.8h9M-68.5 113.8h4.5M-32.5 113.8h9M-10 113.8h4.5M3.5 113.8h4.5M21.5 113.8h4.5M39.5 113.8h9M53 113.8h4.5M-154 121.3h4.5M-140.5 121.3h4.5M-118 121.3h4.5M-104.5 121.3h4.5M-91 121.3h4.5M-82 121.3h4.5M-59.5 121.3h9M-41.5 121.3h4.5M-28 121.3h22.5M3.5 121.3h4.5M21.5 121.3h27M62 121.3h4.5M-154 128.8h4.5M-136 128.8h4.5M-127 128.8h4.5M-118 128.8h4.5M-59.5 128.8h4.5M-41.5 128.8h4.5M-28 128.8h4.5M-5.5 128.8h13.5M21.5 128.8h4.5M53 128.8h9M75.5 128.8h4.5M-176.5 136.3h36M-136 136.3h4.5M-122.5 136.3h9M-10 136.3h4.5M3.5 136.3h4.5M21.5 136.3h4.5M30.5 136.3h9M44 136.3h9M71 136.3h4.5M-158.5 143.8h4.5M-140.5 143.8h4.5M-127 143.8h9M44 143.8h9M62 143.8h9M80 143.8h4.5M-172 151.3h4.5M-136 151.3h4.5M53 151.3h9M75.5 151.3h13.5M-176.5 158.8h22.5M-145 158.8h9M-127 158.8h4.5M-118 158.8h4.5M66.5 158.8h9M179 158.8h4.5M-176.5 166.3h4.5M-158.5 166.3h4.5M62 166.3h4.5M84.5 166.3h4.5M93.5 166.3h4.5M174.5 166.3h4.5M197 166.3h9M-172 173.8h4.5M-158.5 173.8h22.5M-127 173.8h4.5M75.5 173.8h9M152 173.8h4.5M165.5 173.8h4.5M183.5 173.8h4.5M-172 181.3h4.5M-163 181.3h9M-140.5 181.3h4.5M-122.5 181.3h4.5M84.5 181.3h4.5M93.5 181.3h4.5M147.5 181.3h9M165.5 181.3h9M183.5 181.3h4.5M228.5 181.3h4.5M-172 188.8h4.5M-158.5 188.8h4.5M-149.5 188.8h13.5M-131.5 188.8h9M-113.5 188.8h4.5M80 188.8h13.5M120.5 188.8h4.5M134 188.8h9M156.5 188.8h4.5M174.5 188.8h4.5M197 188.8h4.5M219.5 188.8h4.5M-163 196.3h4.5M-149.5 196.3h9M-127 196.3h4.5M84.5 196.3h4.5M116 196.3h4.5M134 196.3h9M152 196.3h9M179 196.3h4.5M215 196.3h4.5M-163 203.8h4.5M-145 203.8h18M-118 203.8h4.5M107 203.8h4.5M120.5 203.8h9M143 203.8h9M161 203.8h9M183.5 203.8h9M-158.5 211.3h9M-136 211.3h4.5M-118 211.3h4.5M-104.5 211.3h4.5M93.5 211.3h4.5M102.5 211.3h9M147.5 211.3h4.5M165.5 211.3h4.5M183.5 211.3h9M201.5 211.3h4.5M-145 218.8h22.5M-113.5 218.8h13.5M89 218.8h4.5M107 218.8h18M134 218.8h9M152 218.8h9M170 218.8h9M183.5 218.8h4.5M-163 226.3h4.5M-149.5 226.3h4.5M-131.5 226.3h4.5M-113.5 226.3h4.5M80 226.3h4.5M89 226.3h4.5M102.5 226.3h4.5M116 226.3h9M170 226.3h4.5M-163 233.8h22.5M-131.5 233.8h27M75.5 233.8h4.5M98 233.8h9M120.5 233.8h18M143 233.8h4.5M-109 241.3h4.5M-100 241.3h4.5M71 241.3h9M89 241.3h4.5M111.5 241.3h13.5M134 241.3h4.5M-158.5 248.8h4.5M-140.5 248.8h4.5M-131.5 248.8h13.5M84.5 248.8h9M107 248.8h4.5M125 248.8h4.5M134 248.8h9M147.5 248.8h4.5M-163 256.3h4.5M-127 256.3h9M-109 256.3h9M75.5 256.3h4.5M93.5 256.3h4.5M102.5 256.3h9M125 256.3h4.5M138.5 256.3h4.5M147.5 256.3h4.5M156.5 256.3h4.5M174.5 256.3h4.5M-158.5 263.8h9M-145 263.8h18M-109 263.8h4.5M71 263.8h9M89 263.8h9M161 263.8h4.5M-158.5 271.3h4.5M-140.5 271.3h4.5M-122.5 271.3h13.5M93.5 271.3h4.5M111.5 271.3h4.5M206 271.3h4.5M-172 278.8h13.5M-154 278.8h18M-109 278.8h4.5M62 278.8h18M98 278.8h4.5M111.5 278.8h4.5M201.5 278.8h4.5M210.5 278.8h4.5M-167.5 286.3h4.5M-149.5 286.3h4.5M-131.5 286.3h9M-118 286.3h4.5M57.5 286.3h4.5M80 286.3h18M210.5 286.3h9M-113.5 293.8h4.5M44 293.8h9M57.5 293.8h4.5M66.5 293.8h13.5M98 293.8h18M-172 301.3h4.5M-158.5 301.3h9M-136 301.3h9M-122.5 301.3h9M26 301.3h4.5M53 301.3h4.5M75.5 301.3h4.5M93.5 301.3h4.5M116 301.3h4.5M228.5 301.3h9M-14.5 308.8h9M3.5 308.8h4.5M17 308.8h4.5M30.5 308.8h4.5M44 308.8h13.5M62 308.8h13.5M89 308.8h9M228.5 308.8h13.5M-163 316.3h18M-136 316.3h9M-46 316.3h4.5M-32.5 316.3h13.5M3.5 316.3h4.5M17 316.3h18M48.5 316.3h4.5M71 316.3h4.5M93.5 316.3h18M-127 323.8h9M-32.5 323.8h4.5M-14.5 323.8h9M3.5 323.8h4.5M21.5 323.8h4.5M35 323.8h13.5M53 323.8h18M75.5 323.8h13.5M107 323.8h4.5M237.5 323.8h13.5M-113.5 331.3h4.5M-77.5 331.3h4.5M-68.5 331.3h9M-50.5 331.3h9M-32.5 331.3h4.5M-14.5 331.3h4.5M3.5 331.3h13.5M21.5 331.3h4.5M39.5 331.3h4.5M57.5 331.3h9M84.5 331.3h4.5M-50.5 338.8h4.5M-32.5 338.8h9M-14.5 338.8h4.5M3.5 338.8h4.5M21.5 338.8h13.5M39.5 338.8h9M62 338.8h4.5M80 338.8h4.5M-64 346.3h13.5M-46 346.3h4.5M-14.5 346.3h13.5M3.5 346.3h4.5M26 346.3h4.5M44 346.3h9M66.5 346.3h9M89 346.3h4.5M-59.5 353.8h4.5M-41.5 353.8h4.5M-28 353.8h9M8 353.8h9M26 353.8h4.5M48.5 353.8h4.5M66.5 353.8h4.5M-41.5 361.3h4.5M-23.5 361.3h4.5M-10 361.3h9M8 361.3h4.5M26 361.3h9M44 361.3h4.5M-37 368.8h18M-5.5 368.8h4.5M3.5 368.8h4.5M26 368.8h4.5M-23.5 376.3h4.5M-10 376.3h4.5M8 376.3h4.5M-131.5 383.8h4.5M-104.5 383.8h4.5M-104.5 391.3h13.5M-77.5 391.3h9M-59.5 391.3h4.5M-109 398.8h4.5M-82 398.8h9" />
              <path strokeWidth={7.8} stroke="#d8282c" d="M341 -6.3h22.5M318.5 1.3h13.5M368 1.3h18M386 8.8h9M395 16.3h9M399.5 23.8h9M404 31.3h4.5M296 38.8h9M404 38.8h9M291.5 46.3h27M404 46.3h4.5M-77.5 53.8h4.5M287 53.8h40.5M399.5 53.8h9M-91 61.3h9M-64 61.3h9M287 61.3h18M314 61.3h18M-122.5 68.8h9M-104.5 68.8h18M-82 68.8h22.5M-50.5 68.8h13.5M-28 68.8h4.5M296 68.8h45M-127 76.3h13.5M-64 76.3h36M-23.5 76.3h9M-1 76.3h9M296 76.3h22.5M327.5 76.3h13.5M399.5 76.3h31.5M-131.5 83.8h4.5M-41.5 83.8h22.5M-10 83.8h13.5M17 83.8h9M431 83.8h9M-145 91.3h4.5M-10 91.3h31.5M44 91.3h13.5M237.5 91.3h13.5M435.5 91.3h9M-145 98.8h4.5M30.5 98.8h13.5M206 98.8h49.5M440 98.8h9M48.5 106.3h27M192.5 106.3h67.5M444.5 106.3h4.5M-154 113.8h4.5M183.5 113.8h81M444.5 113.8h4.5M71 121.3h9M174.5 121.3h94.5M444.5 121.3h4.5M170 128.8h108M440 128.8h9M-194.5 136.3h4.5M84.5 136.3h4.5M152 136.3h130.5M309.5 136.3h13.5M435.5 136.3h9M-194.5 143.8h13.5M89 143.8h4.5M152 143.8h130.5M291.5 143.8h31.5M332 143.8h9M345.5 143.8h18M372.5 143.8h4.5M431 143.8h9M-194.5 151.3h13.5M98 151.3h4.5M156.5 151.3h31.5M192.5 151.3h85.5M282.5 151.3h36M323 151.3h13.5M350 151.3h31.5M422 151.3h9M-203.5 158.8h4.5M-194.5 158.8h18M-136 158.8h4.5M93.5 158.8h4.5M161 158.8h18M183.5 158.8h22.5M210.5 158.8h67.5M309.5 158.8h22.5M345.5 158.8h31.5M413 158.8h4.5M-203.5 166.3h27M-136 166.3h4.5M98 166.3h9M147.5 166.3h18M179 166.3h18M206 166.3h67.5M341 166.3h4.5M359 166.3h13.5M-203.5 173.8h27M98 173.8h4.5M107 173.8h4.5M134 173.8h18M197 173.8h72M-199 181.3h4.5M-185.5 181.3h4.5M102.5 181.3h13.5M188 181.3h40.5M233 181.3h36M107 188.8h13.5M179 188.8h18M206 188.8h13.5M233 188.8h31.5M-208 196.3h4.5M201.5 196.3h13.5M228.5 196.3h31.5M-208 203.8h9M89 203.8h13.5M197 203.8h4.5M242 203.8h13.5M237.5 211.3h13.5M233 218.8h4.5M-140.5 226.3h4.5M84.5 226.3h4.5M-140.5 233.8h4.5M71 233.8h4.5M-149.5 241.3h4.5M80 241.3h4.5M152 241.3h22.5M-149.5 248.8h9M71 248.8h9M170 248.8h4.5M-149.5 256.3h4.5M-149.5 263.8h4.5M66.5 263.8h4.5M206 263.8h4.5M-149.5 271.3h4.5M57.5 271.3h13.5M215 271.3h4.5M30.5 278.8h4.5M39.5 278.8h22.5M17 286.3h4.5M26 286.3h9M39.5 286.3h18M228.5 286.3h4.5M-41.5 293.8h4.5M-14.5 293.8h4.5M3.5 293.8h9M21.5 293.8h9M35 293.8h9M174.5 293.8h9M233 293.8h9M-37 301.3h9M-10 301.3h9M8 301.3h13.5M174.5 301.3h9M237.5 301.3h4.5M-131.5 308.8h4.5M-113.5 308.8h4.5M-59.5 308.8h13.5M-32.5 308.8h18M179 308.8h4.5M242 308.8h4.5M-118 316.3h9M-104.5 316.3h4.5M-82 316.3h13.5M-50.5 316.3h4.5M134 316.3h9M156.5 316.3h9M-118 323.8h36M-73 323.8h9M129.5 323.8h36M251 323.8h4.5M386 323.8h22.5M-109 331.3h31.5M125 331.3h40.5M251 331.3h13.5M359 331.3h49.5M98 338.8h4.5M125 338.8h36M345.5 338.8h31.5M120.5 346.3h27M152 346.3h9M332 346.3h58.5M80 353.8h4.5M116 353.8h27M152 353.8h4.5M327.5 353.8h49.5M408.5 353.8h4.5M116 361.3h4.5M129.5 361.3h9M327.5 361.3h36M390.5 361.3h18M129.5 368.8h4.5M341 368.8h9M354.5 368.8h45M408.5 368.8h9M377 376.3h31.5M386 383.8h4.5" />
              <path strokeWidth={7.8} stroke="#ecb93f" d="M219.5 16.3h4.5M224 23.8h13.5M264.5 23.8h4.5M228.5 31.3h13.5M269 31.3h4.5M165.5 38.8h54M224 38.8h18M269 38.8h9M192.5 46.3h94.5M188 53.8h13.5M246.5 53.8h40.5M183.5 61.3h9M201.5 61.3h85.5M201.5 68.8h36M246.5 68.8h49.5M210.5 76.3h9M278 76.3h18M206 83.8h4.5M287 83.8h18M390.5 98.8h9M377 106.3h4.5M372.5 113.8h13.5M377 121.3h13.5M381.5 128.8h9M-212.5 211.3h4.5M-217 218.8h9M188 218.8h9M-100 226.3h4.5M179 226.3h9M197 226.3h13.5M-100 233.8h9M174.5 233.8h9M197 233.8h4.5M215 233.8h9M-226 241.3h13.5M-95.5 241.3h9M179 241.3h4.5M210.5 241.3h27M-190 248.8h4.5M-91 248.8h4.5M233 248.8h9M-230.5 256.3h22.5M-199 256.3h4.5M-190 256.3h9M215 256.3h9M-203.5 263.8h4.5M-194.5 263.8h9M219.5 263.8h9M-212.5 271.3h4.5M224 271.3h4.5M192.5 278.8h4.5M224 278.8h4.5M188 286.3h22.5" />
              <path strokeWidth={7.8} stroke="#ffe07a" d="M327.5 83.8h22.5M327.5 91.3h18M404 181.3h27M404 188.8h31.5M404 196.3h31.5M408.5 203.8h22.5" />
              <path strokeWidth={7.8} stroke="#ff6a2b" d="M395 106.3h4.5M386 113.8h13.5M345.5 121.3h31.5M408.5 143.8h22.5M404 151.3h18M431 151.3h4.5M399.5 158.8h13.5M417.5 158.8h9M431 158.8h4.5M399.5 166.3h22.5M426.5 166.3h22.5M395 173.8h58.5M377 181.3h27M431 181.3h18M381.5 188.8h22.5M435.5 188.8h27M386 196.3h18M435.5 196.3h4.5M390.5 203.8h18M431 203.8h9M413 211.3h9" />
              <path strokeWidth={2} opacity={0.28} d="M318.5 1.3h3.5M377 1.3h3.5M386 8.8h8M395 16.3h3.5M228.5 23.8h3.5M264.5 23.8h3.5M399.5 23.8h3.5M-109 31.3h17M-86.5 31.3h12.5M269 31.3h3.5M-118 38.8h8M-104.5 38.8h12.5M-86.5 38.8h21.5M170 38.8h17M192.5 38.8h12.5M210.5 38.8h3.5M224 38.8h3.5M269 38.8h3.5M404 38.8h3.5M-136 46.3h17M-113.5 46.3h8M-100 46.3h12.5M-82 46.3h26M-50.5 46.3h17M296 46.3h3.5M305 46.3h12.5M341 46.3h12.5M359 46.3h12.5M377 46.3h8M-136 53.8h8M-122.5 53.8h30.5M-86.5 53.8h8M-68.5 53.8h17M-46 53.8h8M-32.5 53.8h12.5M-14.5 53.8h8M278 53.8h3.5M296 53.8h8M332 53.8h21.5M359 53.8h21.5M386 53.8h8M408.5 53.8h3.5M-145 61.3h21.5M-113.5 61.3h21.5M-82 61.3h8M-68.5 61.3h3.5M-50.5 61.3h12.5M-32.5 61.3h21.5M-1 61.3h3.5M183.5 61.3h8M201.5 61.3h12.5M219.5 61.3h12.5M237.5 61.3h12.5M273.5 61.3h8M323 61.3h3.5M341 61.3h12.5M359 61.3h17M381.5 61.3h8M404 61.3h3.5M413 61.3h8M426.5 61.3h3.5M-163 68.8h21.5M-136 68.8h8M-113.5 68.8h3.5M-86.5 68.8h3.5M-59.5 68.8h8M-37 68.8h8M-23.5 68.8h3.5M-14.5 68.8h21.5M12.5 68.8h8M300.5 68.8h12.5M350 68.8h12.5M368 68.8h17M408.5 68.8h8M422 68.8h17M444.5 68.8h12.5M-163 76.3h17M-140.5 76.3h8M-109 76.3h3.5M-95.5 76.3h17M-28 76.3h3.5M-14.5 76.3h3.5M-5.5 76.3h3.5M12.5 76.3h12.5M210.5 76.3h3.5M296 76.3h8M359 76.3h21.5M417.5 76.3h8M435.5 76.3h12.5M453.5 76.3h12.5M-140.5 83.8h8M-127 83.8h3.5M-113.5 83.8h8M-100 83.8h3.5M-91 83.8h3.5M-73 83.8h12.5M-55 83.8h3.5M305 83.8h3.5M327.5 83.8h8M341 83.8h8M354.5 83.8h12.5M404 83.8h8M417.5 83.8h35M462.5 83.8h8M476 83.8h8M-136 91.3h12.5M-113.5 91.3h8M-86.5 91.3h12.5M-68.5 91.3h3.5M-41.5 91.3h3.5M-32.5 91.3h8M-19 91.3h3.5M48.5 91.3h3.5M291.5 91.3h3.5M300.5 91.3h3.5M309.5 91.3h3.5M327.5 91.3h3.5M336.5 91.3h3.5M350 91.3h3.5M381.5 91.3h3.5M399.5 91.3h17M426.5 91.3h8M440 91.3h26M471.5 91.3h8M485 91.3h8M-149.5 98.8h3.5M-127 98.8h12.5M-109 98.8h8M-59.5 98.8h3.5M-50.5 98.8h8M-19 98.8h8M-5.5 98.8h12.5M17 98.8h8M273.5 98.8h21.5M318.5 98.8h8M332 98.8h8M368 98.8h8M386 98.8h3.5M399.5 98.8h8M422 98.8h17M449 98.8h3.5M458 98.8h12.5M476 98.8h17M-163 106.3h3.5M-149.5 106.3h3.5M-136 106.3h3.5M-122.5 106.3h3.5M-32.5 106.3h3.5M-5.5 106.3h8M12.5 106.3h3.5M21.5 106.3h3.5M30.5 106.3h3.5M39.5 106.3h3.5M197 106.3h3.5M210.5 106.3h3.5M264.5 106.3h3.5M359 106.3h3.5M440 106.3h3.5M449 106.3h3.5M-149.5 113.8h21.5M-14.5 113.8h3.5M-1 113.8h3.5M8 113.8h12.5M26 113.8h3.5M35 113.8h3.5M183.5 113.8h8M201.5 113.8h8M219.5 113.8h8M237.5 113.8h8M260 113.8h3.5M269 113.8h8M341 113.8h12.5M377 113.8h3.5M444.5 113.8h3.5M-167.5 121.3h12.5M-149.5 121.3h3.5M-136 121.3h3.5M53 121.3h8M174.5 121.3h17M197 121.3h3.5M206 121.3h3.5M215 121.3h3.5M228.5 121.3h12.5M273.5 121.3h8M377 121.3h8M444.5 121.3h3.5M-172 128.8h3.5M-163 128.8h8M-145 128.8h8M48.5 128.8h3.5M62 128.8h3.5M174.5 128.8h8M197 128.8h12.5M224 128.8h8M237.5 128.8h8M260 128.8h3.5M350 128.8h8M440 128.8h3.5M-194.5 136.3h3.5M-140.5 136.3h3.5M62 136.3h8M165.5 136.3h8M183.5 136.3h21.5M215 136.3h8M228.5 136.3h8M246.5 136.3h8M435.5 136.3h8M-190 143.8h8M-176.5 143.8h12.5M-154 143.8h12.5M57.5 143.8h3.5M156.5 143.8h3.5M174.5 143.8h3.5M192.5 143.8h3.5M206 143.8h8M228.5 143.8h3.5M242 143.8h3.5M300.5 143.8h8M431 143.8h3.5M-194.5 151.3h12.5M-176.5 151.3h3.5M-163 151.3h12.5M-145 151.3h8M71 151.3h3.5M98 151.3h3.5M165.5 151.3h8M192.5 151.3h3.5M201.5 151.3h3.5M219.5 151.3h8M237.5 151.3h8M255.5 151.3h3.5M350 151.3h3.5M359 151.3h3.5M372.5 151.3h8M422 151.3h3.5M-203.5 158.8h3.5M-190 158.8h8M-154 158.8h3.5M-136 158.8h3.5M75.5 158.8h3.5M183.5 158.8h3.5M215 158.8h8M233 158.8h12.5M255.5 158.8h3.5M350 158.8h3.5M368 158.8h3.5M404 158.8h17M-199 166.3h12.5M-172 166.3h12.5M-149.5 166.3h12.5M71 166.3h3.5M102.5 166.3h3.5M165.5 166.3h8M179 166.3h8M206 166.3h8M237.5 166.3h3.5M251 166.3h3.5M368 166.3h3.5M404 166.3h17M431 166.3h8M-199 173.8h8M-185.5 173.8h3.5M-167.5 173.8h8M-136 173.8h8M71 173.8h3.5M84.5 173.8h8M152 173.8h3.5M161 173.8h12.5M201.5 173.8h8M219.5 173.8h3.5M237.5 173.8h3.5M246.5 173.8h8M260 173.8h3.5M404 173.8h26M440 173.8h3.5M-199 181.3h3.5M-190 181.3h8M-167.5 181.3h3.5M-154 181.3h12.5M-136 181.3h8M71 181.3h3.5M89 181.3h3.5M102.5 181.3h3.5M134 181.3h21.5M161 181.3h3.5M188 181.3h3.5M197 181.3h3.5M215 181.3h3.5M246.5 181.3h3.5M390.5 181.3h3.5M399.5 181.3h8M413 181.3h12.5M431 181.3h8M-194.5 188.8h21.5M-163 188.8h3.5M-154 188.8h3.5M-136 188.8h3.5M125 188.8h8M143 188.8h12.5M161 188.8h3.5M179 188.8h3.5M210.5 188.8h3.5M233 188.8h12.5M386 188.8h3.5M395 188.8h8M408.5 188.8h12.5M435.5 188.8h12.5M-199 196.3h12.5M-181 196.3h17M-158.5 196.3h8M-136 196.3h8M107 196.3h8M120.5 196.3h12.5M143 196.3h3.5M161 196.3h12.5M201.5 196.3h8M228.5 196.3h3.5M251 196.3h3.5M390.5 196.3h8M404 196.3h17M-208 203.8h17M-176.5 203.8h8M-158.5 203.8h12.5M-127 203.8h3.5M102.5 203.8h8M116 203.8h8M129.5 203.8h8M152 203.8h8M246.5 203.8h3.5M404 203.8h3.5M431 203.8h3.5M-212.5 211.3h3.5M-203.5 211.3h8M-163 211.3h3.5M-149.5 211.3h3.5M-140.5 211.3h3.5M-131.5 211.3h3.5M-122.5 211.3h3.5M93.5 211.3h8M111.5 211.3h8M125 211.3h17M237.5 211.3h8M-208 218.8h8M-163 218.8h8M-149.5 218.8h3.5M84.5 218.8h3.5M93.5 218.8h12.5M125 218.8h8M-158.5 226.3h8M-145 226.3h3.5M-136 226.3h3.5M-127 226.3h3.5M89 226.3h3.5M98 226.3h3.5M111.5 226.3h3.5M125 226.3h3.5M179 226.3h3.5M197 226.3h3.5M-203.5 233.8h8M-136 233.8h3.5M89 233.8h8M107 233.8h12.5M174.5 233.8h3.5M188 233.8h8M215 233.8h8M-226 241.3h17M-203.5 241.3h17M-163 241.3h8M-145 241.3h8M-131.5 241.3h12.5M84.5 241.3h3.5M93.5 241.3h8M174.5 241.3h3.5M183.5 241.3h8M-208 248.8h3.5M-199 248.8h3.5M-163 248.8h3.5M-154 248.8h3.5M-136 248.8h3.5M93.5 248.8h3.5M102.5 248.8h3.5M-230.5 256.3h3.5M-221.5 256.3h12.5M-203.5 256.3h3.5M-154 256.3h3.5M-145 256.3h3.5M-136 256.3h8M66.5 256.3h8M84.5 256.3h8M98 256.3h3.5M-167.5 263.8h8M80 263.8h3.5M98 263.8h8M120.5 263.8h12.5M179 263.8h8M-167.5 271.3h3.5M-154 271.3h3.5M-136 271.3h8M71 271.3h8M84.5 271.3h8M116 271.3h3.5M125 271.3h8M170 271.3h12.5M224 271.3h3.5M-158.5 278.8h3.5M-136 278.8h3.5M84.5 278.8h8M120.5 278.8h3.5M129.5 278.8h3.5M170 278.8h8M-172 286.3h3.5M-158.5 286.3h8M-145 286.3h3.5M-136 286.3h3.5M66.5 286.3h12.5M125 286.3h3.5M156.5 286.3h12.5M197 286.3h8M-172 293.8h12.5M-154 293.8h17M-41.5 293.8h3.5M-14.5 293.8h3.5M53 293.8h3.5M62 293.8h3.5M80 293.8h12.5M152 293.8h8M174.5 293.8h3.5M-167.5 301.3h8M-149.5 301.3h3.5M-140.5 301.3h3.5M-37 301.3h3.5M21.5 301.3h17M44 301.3h8M57.5 301.3h8M71 301.3h3.5M80 301.3h8M-208 308.8h3.5M-199 308.8h3.5M-167.5 308.8h8M-154 308.8h26M-113.5 308.8h3.5M-55 308.8h3.5M-1 308.8h3.5M8 308.8h17M35 308.8h8M57.5 308.8h3.5M84.5 308.8h3.5M-226 316.3h26M-194.5 316.3h12.5M-176.5 316.3h3.5M-145 316.3h8M-118 316.3h8M-28 316.3h8M-14.5 316.3h26M21.5 316.3h8M35 316.3h3.5M44 316.3h3.5M53 316.3h3.5M62 316.3h8M134 316.3h8M-235 323.8h8M-221.5 323.8h21.5M-194.5 323.8h21.5M-167.5 323.8h3.5M-100 323.8h3.5M-64 323.8h3.5M-55 323.8h3.5M-46 323.8h21.5M-19 323.8h3.5M-5.5 323.8h8M8 323.8h8M26 323.8h3.5M48.5 323.8h3.5M129.5 323.8h12.5M404 323.8h3.5M-239.5 331.3h12.5M-221.5 331.3h21.5M-194.5 331.3h17M-172 331.3h8M-158.5 331.3h12.5M-140.5 331.3h8M-77.5 331.3h35M-37 331.3h12.5M-19 331.3h3.5M-10 331.3h12.5M17 331.3h3.5M26 331.3h12.5M44 331.3h12.5M125 331.3h12.5M156.5 331.3h3.5M372.5 331.3h26M404 331.3h3.5M-253 338.8h21.5M-226 338.8h12.5M-208 338.8h17M-185.5 338.8h21.5M-158.5 338.8h8M-145 338.8h8M-131.5 338.8h12.5M-73 338.8h21.5M-46 338.8h12.5M-19 338.8h3.5M-5.5 338.8h3.5M8 338.8h12.5M129.5 338.8h3.5M152 338.8h3.5M224 338.8h12.5M350 338.8h12.5M-262 346.3h12.5M-244 346.3h35M-199 346.3h26M-167.5 346.3h12.5M-149.5 346.3h26M-118 346.3h12.5M-100 346.3h12.5M-73 346.3h8M-50.5 346.3h3.5M-37 346.3h17M-1 346.3h3.5M120.5 346.3h3.5M134 346.3h8M201.5 346.3h8M219.5 346.3h30.5M255.5 346.3h8M345.5 346.3h3.5M381.5 346.3h3.5M-262 353.8h21.5M-230.5 353.8h12.5M-212.5 353.8h26M-181 353.8h21.5M-154 353.8h12.5M-136 353.8h35M-91 353.8h8M-64 353.8h3.5M-55 353.8h12.5M116 353.8h8M134 353.8h3.5M152 353.8h3.5M197 353.8h21.5M228.5 353.8h12.5M246.5 353.8h26M336.5 353.8h3.5M372.5 353.8h3.5M-262 361.3h3.5M-253 361.3h3.5M-244 361.3h21.5M-217 361.3h21.5M-190 361.3h8M-176.5 361.3h8M-163 361.3h26M-127 361.3h8M-113.5 361.3h26M-82 361.3h8M-64 361.3h8M116 361.3h3.5M129.5 361.3h3.5M192.5 361.3h17M215 361.3h26M251 361.3h21.5M278 361.3h21.5M305 361.3h8M327.5 361.3h3.5M341 361.3h8M399.5 361.3h3.5M-262 368.8h21.5M-235 368.8h12.5M-217 368.8h21.5M-185.5 368.8h44M-136 368.8h26M-104.5 368.8h8M-91 368.8h12.5M-73 368.8h21.5M129.5 368.8h3.5M161 368.8h8M174.5 368.8h26M206 368.8h12.5M224 368.8h12.5M242 368.8h35M287 368.8h17M309.5 368.8h17M363.5 368.8h3.5M372.5 368.8h3.5M413 368.8h3.5M-262 376.3h12.5M-244 376.3h21.5M-217 376.3h8M-203.5 376.3h3.5M-194.5 376.3h21.5M-163 376.3h12.5M-145 376.3h17M-122.5 376.3h17M-100 376.3h26M-68.5 376.3h12.5M-50.5 376.3h8M147.5 376.3h17M170 376.3h12.5M188 376.3h35M233 376.3h8M246.5 376.3h8M260 376.3h26M291.5 376.3h17M314 376.3h12.5M332 376.3h3.5M350 376.3h8M377 376.3h3.5M386 376.3h17M-262 383.8h17M-235 383.8h3.5M-212.5 383.8h17M-190 383.8h3.5M-86.5 383.8h3.5M-68.5 383.8h21.5M138.5 383.8h3.5M147.5 383.8h8M161 383.8h26M197 383.8h8M210.5 383.8h26M242 383.8h8M255.5 383.8h12.5M273.5 383.8h26M305 383.8h8M318.5 383.8h12.5M336.5 383.8h26M368 383.8h8M138.5 391.3h44M188 391.3h26M219.5 391.3h8M233 391.3h12.5M251 391.3h21.5M282.5 391.3h8M296 391.3h30.5M332 391.3h12.5M350 391.3h17M372.5 391.3h8M120.5 398.8h3.5M129.5 398.8h21.5M161 398.8h12.5M179 398.8h17M201.5 398.8h17M224 398.8h26M255.5 398.8h12.5M273.5 398.8h21.5M305 398.8h21.5M332 398.8h12.5M350 398.8h12.5M368 398.8h12.5M386 398.8h3.5M107 406.3h17M129.5 406.3h12.5M147.5 406.3h17M170 406.3h26M206 406.3h12.5M224 406.3h21.5M251 406.3h21.5M278 406.3h8M291.5 406.3h12.5M309.5 406.3h21.5M341 406.3h30.5M377 406.3h8M390.5 406.3h3.5M399.5 406.3h17M102.5 413.8h3.5M111.5 413.8h12.5M129.5 413.8h26M165.5 413.8h12.5M183.5 413.8h35M224 413.8h21.5M251 413.8h17M273.5 413.8h8M287 413.8h12.5M305 413.8h8M318.5 413.8h21.5M350 413.8h12.5M368 413.8h35M408.5 413.8h12.5M102.5 421.3h8M116 421.3h12.5M134 421.3h26M165.5 421.3h17M192.5 421.3h21.5M219.5 421.3h12.5M237.5 421.3h17M260 421.3h21.5M287 421.3h8M300.5 421.3h8M314 421.3h17M336.5 421.3h26M372.5 421.3h21.5M399.5 421.3h21.5M102.5 428.8h21.5M129.5 428.8h12.5M147.5 428.8h8M183.5 428.8h12.5M206 428.8h12.5M246.5 428.8h26M278 428.8h12.5M296 428.8h26M327.5 428.8h12.5M345.5 428.8h12.5M363.5 428.8h35M422 428.8h3.5M111.5 436.3h12.5M336.5 436.3h8M354.5 436.3h8M368 436.3h3.5M390.5 436.3h8" />
              <path strokeWidth={7.8} d="M327.5 1.3h4.5M368 1.3h4.5M399.5 16.3h4.5M237.5 31.3h4.5M300.5 38.8h4.5M408.5 38.8h4.5M237.5 46.3h9M251 46.3h4.5M273.5 46.3h4.5M255.5 53.8h9M269 53.8h9M287 53.8h4.5M314 53.8h4.5M323 53.8h4.5M399.5 53.8h9M287 61.3h4.5M318.5 61.3h4.5M332 61.3h9M251 68.8h4.5M291.5 68.8h4.5M399.5 68.8h4.5M255.5 76.3h22.5M291.5 76.3h4.5M318.5 76.3h9M264.5 83.8h9M278 83.8h9M291.5 83.8h13.5M323 83.8h4.5M-149.5 91.3h4.5M237.5 91.3h13.5M269 91.3h22.5M341 91.3h4.5M363.5 91.3h4.5M435.5 91.3h4.5M210.5 98.8h4.5M224 98.8h4.5M242 98.8h9M255.5 98.8h4.5M264.5 98.8h4.5M345.5 98.8h13.5M-95.5 106.3h4.5M228.5 106.3h4.5M246.5 106.3h4.5M273.5 106.3h4.5M332 106.3h9M345.5 106.3h4.5M354.5 106.3h4.5M377 106.3h4.5M-158.5 113.8h4.5M-95.5 113.8h18M-68.5 113.8h4.5M282.5 113.8h9M296 113.8h4.5M395 113.8h4.5M-118 121.3h18M-91 121.3h4.5M-64 121.3h13.5M-41.5 121.3h4.5M264.5 121.3h4.5M345.5 121.3h18M-118 128.8h9M-59.5 128.8h4.5M-32.5 128.8h9M-14.5 128.8h22.5M21.5 128.8h4.5M255.5 128.8h4.5M291.5 128.8h18M314 128.8h13.5M332 128.8h4.5M-122.5 136.3h9M30.5 136.3h9M264.5 136.3h4.5M278 136.3h31.5M323 136.3h22.5M-127 143.8h13.5M44 143.8h4.5M152 143.8h4.5M165.5 143.8h9M215 143.8h4.5M237.5 143.8h4.5M255.5 143.8h9M269 143.8h27M318.5 143.8h4.5M345.5 143.8h13.5M-122.5 151.3h4.5M161 151.3h4.5M179 151.3h13.5M206 151.3h9M228.5 151.3h9M251 151.3h4.5M269 151.3h4.5M282.5 151.3h4.5M327.5 151.3h9M-131.5 158.8h9M-118 158.8h4.5M165.5 158.8h18M201.5 158.8h9M224 158.8h9M246.5 158.8h4.5M273.5 158.8h4.5M309.5 158.8h9M327.5 158.8h4.5M363.5 158.8h4.5M-118 166.3h9M174.5 166.3h4.5M192.5 166.3h13.5M224 166.3h4.5M242 166.3h4.5M260 166.3h4.5M269 166.3h4.5M-113.5 173.8h4.5M107 173.8h4.5M183.5 173.8h13.5M215 173.8h4.5M228.5 173.8h4.5M255.5 173.8h4.5M-113.5 181.3h4.5M98 181.3h4.5M183.5 181.3h4.5M206 181.3h4.5M224 181.3h9M251 181.3h4.5M264.5 181.3h4.5M-113.5 188.8h9M102.5 188.8h4.5M111.5 188.8h4.5M174.5 188.8h4.5M188 188.8h18M219.5 188.8h9M246.5 188.8h4.5M-109 196.3h4.5M179 196.3h22.5M210.5 196.3h9M233 196.3h13.5M-185.5 203.8h4.5M-109 203.8h4.5M84.5 203.8h4.5M183.5 203.8h13.5M201.5 203.8h13.5M-104.5 211.3h4.5M84.5 211.3h4.5M165.5 211.3h4.5M174.5 211.3h18M197 211.3h9M246.5 211.3h4.5M-212.5 218.8h4.5M-194.5 218.8h4.5M-167.5 218.8h4.5M-109 218.8h13.5M156.5 218.8h4.5M165.5 218.8h13.5M-104.5 226.3h9M147.5 226.3h18M170 226.3h4.5M-149.5 233.8h4.5M-140.5 233.8h4.5M-104.5 233.8h9M75.5 233.8h4.5M129.5 233.8h22.5M-109 241.3h18M71 241.3h4.5M120.5 241.3h4.5M134 241.3h9M152 241.3h13.5M170 241.3h4.5M-194.5 248.8h4.5M-145 248.8h4.5M66.5 248.8h4.5M125 248.8h27M170 248.8h4.5M197 248.8h18M237.5 248.8h4.5M-208 256.3h4.5M-185.5 256.3h4.5M-149.5 256.3h4.5M-109 256.3h9M125 256.3h4.5M134 256.3h13.5M174.5 256.3h4.5M197 256.3h4.5M210.5 256.3h4.5M-109 263.8h9M161 263.8h4.5M170 263.8h9M197 263.8h13.5M-149.5 271.3h4.5M-118 271.3h18M111.5 271.3h4.5M138.5 271.3h4.5M188 271.3h13.5M215 271.3h4.5M-113.5 278.8h9M62 278.8h4.5M111.5 278.8h4.5M143 278.8h4.5M183.5 278.8h4.5M192.5 278.8h18M219.5 278.8h4.5M-118 286.3h4.5M-109 286.3h4.5M111.5 286.3h4.5M174.5 286.3h4.5M210.5 286.3h9M224 286.3h4.5M-118 293.8h9M98 293.8h18M170 293.8h4.5M-118 301.3h9M111.5 301.3h9M161 301.3h9M-118 308.8h4.5M102.5 308.8h4.5M111.5 308.8h4.5M129.5 308.8h4.5M179 308.8h4.5M93.5 316.3h18M143 316.3h13.5M84.5 323.8h4.5M98 323.8h13.5M237.5 323.8h4.5M84.5 331.3h13.5M102.5 331.3h4.5M62 338.8h4.5M75.5 338.8h13.5M98 338.8h4.5M372.5 338.8h4.5M44 346.3h9M62 346.3h18M89 346.3h4.5M332 346.3h4.5M354.5 346.3h4.5M363.5 346.3h9M12.5 353.8h4.5M26 353.8h4.5M48.5 353.8h22.5M80 353.8h4.5M327.5 353.8h4.5M345.5 353.8h13.5M-10 361.3h9M3.5 361.3h13.5M21.5 361.3h27M-37 368.8h45M345.5 368.8h4.5M386 368.8h13.5M-37 376.3h4.5M-10 376.3h4.5M8 376.3h4.5M404 376.3h4.5M-145 383.8h4.5M-131.5 383.8h4.5M-104.5 383.8h4.5M386 383.8h4.5M-118 391.3h4.5M-104.5 391.3h36M-59.5 391.3h4.5M-82 398.8h4.5" />
            </g>
          </svg>
        </div>
      );
    case "ascii-koi":
      // Traced from the component at 48 rows, like the brain below.
      return (
        <div style={{ display: "flex", width: 480, height: 460, borderRadius: 48, overflow: "hidden" }}>
          <svg width={480} height={460} viewBox="0 0 480 460">
            <rect width={480} height={460} fill="#2c8c86" />
            <g stroke="#06262e" fill="none" transform="translate(0 6)">
              <path strokeWidth={9.7} stroke="#fff6ea" d="M367.3 71.3h22.8M344.5 80.8h51.3M333.1 90.3h62.7M327.4 99.8h68.4M321.7 109.3h74.1M316 118.8h74.1M310.3 128.3h79.8M293.2 137.8h91.2M270.4 147.3h108.3M270.4 156.8h108.3M287.5 166.3h96.9M281.8 175.8h74.1M367.3 175.8h22.8M276.1 185.3h74.1M367.3 185.3h22.8M270.4 194.8h74.1M367.3 194.8h22.8M264.7 204.3h74.1M373 204.3h11.4M247.6 213.8h91.2M373 213.8h5.7M241.9 223.3h74.1M327.4 223.3h17.1M236.2 232.8h74.1M333.1 232.8h17.1M230.5 242.3h68.4M338.8 242.3h11.4M230.5 251.8h57M224.8 261.3h57M219.1 270.8h45.6M213.4 280.3h39.9M202 289.8h39.9M70.9 299.3h96.9M184.9 299.3h45.6M70.9 308.8h153.9M93.7 318.3h108.3M213.4 318.3h5.7M110.8 327.8h79.8M207.7 327.8h5.7M122.2 337.3h57M122.2 346.8h51.3M116.5 356.3h51.3M116.5 365.8h45.6M116.5 375.3h39.9M110.8 384.8h39.9M105.1 394.3h39.9M99.4 403.8h22.8" />
              <path strokeWidth={9.7} stroke="#f2502b" d="M350.2 80.8h34.2M373 90.3h11.4M327.4 99.8h39.9M321.7 109.3h45.6M316 118.8h11.4M333.1 118.8h28.5M310.3 128.3h11.4M350.2 128.3h17.1M350.2 137.8h17.1M355.9 147.3h11.4M281.8 175.8h5.7M316 175.8h11.4M276.1 185.3h5.7M298.9 185.3h39.9M270.4 194.8h5.7M293.2 194.8h34.2M338.8 194.8h5.7M287.5 204.3h28.5M276.1 213.8h28.5M270.4 223.3h28.5M310.3 223.3h5.7M259 232.8h28.5M253.3 242.3h28.5M247.6 251.8h28.5M236.2 261.3h28.5M219.1 270.8h5.7M230.5 270.8h22.8M219.1 280.3h28.5M213.4 289.8h22.8" />
              <path strokeWidth={3.8} opacity={0.3} d="M350.2 80.8h21.4M344.5 90.3h10M361.6 90.3h10M327.4 99.8h10M344.5 99.8h4.3M355.9 99.8h10M321.7 109.3h27.1M316 118.8h4.3M333.1 118.8h15.7M316 128.3h27.1M293.2 137.8h4.3M304.6 137.8h10M327.4 137.8h4.3M270.4 147.3h15.7M298.9 147.3h10M276.1 156.8h10M293.2 156.8h10M287.5 166.3h10M281.8 175.8h4.3M293.2 175.8h4.3M276.1 185.3h4.3M276.1 194.8h4.3M384.4 194.8h4.3M281.8 204.3h4.3M259 223.3h4.3M241.9 242.3h4.3M236.2 251.8h4.3M219.1 270.8h4.3M213.4 280.3h4.3M202 289.8h4.3M70.9 299.3h4.3M156.4 299.3h10M122.2 346.8h4.3M116.5 356.3h4.3M99.4 403.8h4.3" />
              <path strokeWidth={5} opacity={0.75} d="M384.4 80.8h4.3M373 90.3h10M367.3 99.8h4.3M378.7 99.8h4.3M361.6 109.3h4.3M350.2 118.8h10M344.5 128.3h4.3M435.7 128.3h10M298.9 137.8h4.3M316 137.8h4.3M338.8 137.8h10M424.3 137.8h10M447.1 137.8h15.7M310.3 147.3h4.3M321.7 147.3h21.4M407.2 147.3h4.3M418.6 147.3h15.7M441.4 147.3h21.4M304.6 156.8h4.3M316 156.8h10M407.2 156.8h4.3M418.6 156.8h21.4M458.5 156.8h4.3M469.9 156.8h4.3M310.3 166.3h10M378.7 166.3h4.3M390.1 166.3h4.3M401.5 166.3h4.3M430 166.3h15.7M452.8 166.3h21.4M304.6 175.8h4.3M373 175.8h15.7M401.5 175.8h10M418.6 175.8h15.7M441.4 175.8h32.8M281.8 185.3h4.3M298.9 185.3h4.3M350.2 185.3h15.7M373 185.3h27.1M407.2 185.3h21.4M435.7 185.3h27.1M270.4 194.8h4.3M287.5 194.8h10M355.9 194.8h21.4M390.1 194.8h21.4M418.6 194.8h10M435.7 194.8h15.7M458.5 194.8h10M287.5 204.3h4.3M367.3 204.3h15.7M390.1 204.3h4.3M401.5 204.3h21.4M435.7 204.3h4.3M452.8 204.3h10M270.4 213.8h4.3M367.3 213.8h21.4M401.5 213.8h4.3M412.9 213.8h27.1M452.8 213.8h10M264.7 223.3h10M361.6 223.3h21.4M390.1 223.3h21.4M424.3 223.3h10M441.4 223.3h15.7M253.3 232.8h15.7M361.6 232.8h4.3M373 232.8h15.7M401.5 232.8h21.4M430 232.8h10M447.1 232.8h4.3M230.5 242.3h4.3M247.6 242.3h4.3M304.6 242.3h4.3M316 242.3h21.4M350.2 242.3h27.1M390.1 242.3h10M412.9 242.3h27.1M316 251.8h15.7M355.9 251.8h10M373 251.8h32.8M412.9 251.8h10M430 251.8h4.3M230.5 261.3h10M333.1 261.3h27.1M373 261.3h21.4M401.5 261.3h38.5M224.8 270.8h10M338.8 270.8h15.7M367.3 270.8h10M384.4 270.8h27.1M418.6 270.8h10M219.1 280.3h4.3M327.4 280.3h4.3M338.8 280.3h15.7M361.6 280.3h15.7M384.4 280.3h4.3M395.8 280.3h4.3M407.2 280.3h4.3M418.6 280.3h15.7M207.7 289.8h4.3M321.7 289.8h15.7M344.5 289.8h21.4M378.7 289.8h27.1M412.9 289.8h10M82.3 299.3h21.4M150.7 299.3h4.3M184.9 299.3h4.3M310.3 299.3h10M333.1 299.3h21.4M373 299.3h15.7M395.8 299.3h10M82.3 308.8h10M99.4 308.8h4.3M127.9 308.8h4.3M304.6 308.8h4.3M316 308.8h4.3M327.4 308.8h15.7M350.2 308.8h4.3M361.6 308.8h21.4M395.8 308.8h4.3M127.9 318.3h4.3M298.9 318.3h4.3M310.3 318.3h4.3M333.1 318.3h10M350.2 318.3h4.3M361.6 318.3h10M293.2 327.8h21.4M327.4 327.8h10M344.5 327.8h10M127.9 337.3h4.3M281.8 337.3h4.3M298.9 337.3h27.1M264.7 346.8h4.3M281.8 346.8h4.3M293.2 346.8h4.3M310.3 346.8h10M259 356.3h15.7M287.5 356.3h21.4M116.5 365.8h4.3M247.6 365.8h4.3M259 365.8h4.3M276.1 365.8h4.3M241.9 375.3h10M259 375.3h10M122.2 384.8h21.4M207.7 384.8h4.3M230.5 384.8h15.7M105.1 394.3h15.7M173.5 394.3h38.5M105.1 403.8h10M184.9 403.8h4.3M162.1 413.3h4.3M139.3 422.8h4.3M373 71.3h10M333.1 90.3h4.3M373 99.8h4.3M384.4 99.8h10M367.3 109.3h27.1M361.6 118.8h4.3M373 118.8h15.7M355.9 128.3h27.1M321.7 137.8h4.3M350.2 137.8h15.7M373 137.8h4.3M441.4 137.8h4.3M344.5 147.3h4.3M355.9 147.3h10M412.9 147.3h4.3M327.4 156.8h10M344.5 156.8h15.7M412.9 156.8h4.3M447.1 156.8h10M298.9 166.3h4.3M327.4 166.3h15.7M350.2 166.3h10M367.3 166.3h4.3M395.8 166.3h4.3M407.2 166.3h10M310.3 175.8h4.3M321.7 175.8h32.8M390.1 175.8h4.3M287.5 185.3h4.3M304.6 185.3h27.1M298.9 194.8h10M321.7 194.8h15.7M344.5 194.8h4.3M270.4 204.3h10M293.2 204.3h4.3M304.6 204.3h27.1M395.8 204.3h4.3M441.4 204.3h10M253.3 213.8h4.3M287.5 213.8h21.4M316 213.8h4.3M333.1 213.8h4.3M395.8 213.8h4.3M247.6 223.3h4.3M276.1 223.3h10M298.9 223.3h15.7M333.1 223.3h10M418.6 223.3h4.3M236.2 232.8h4.3M270.4 232.8h15.7M293.2 232.8h15.7M338.8 232.8h10M367.3 232.8h4.3M441.4 232.8h4.3M236.2 242.3h4.3M253.3 242.3h4.3M264.7 242.3h21.4M293.2 242.3h4.3M338.8 242.3h10M407.2 242.3h4.3M230.5 251.8h4.3M247.6 251.8h32.8M310.3 251.8h4.3M333.1 251.8h10M424.3 251.8h4.3M441.4 251.8h4.3M241.9 261.3h15.7M264.7 261.3h10M236.2 270.8h4.3M247.6 270.8h10M333.1 270.8h4.3M378.7 270.8h4.3M430 270.8h4.3M224.8 280.3h4.3M236.2 280.3h15.7M378.7 280.3h4.3M390.1 280.3h4.3M401.5 280.3h4.3M219.1 289.8h15.7M367.3 289.8h4.3M105.1 299.3h10M122.2 299.3h21.4M190.6 299.3h15.7M213.4 299.3h15.7M321.7 299.3h4.3M355.9 299.3h10M390.1 299.3h4.3M412.9 299.3h4.3M93.7 308.8h4.3M110.8 308.8h15.7M133.6 308.8h15.7M156.4 308.8h27.1M190.6 308.8h21.4M310.3 308.8h4.3M344.5 308.8h4.3M390.1 308.8h4.3M93.7 318.3h27.1M133.6 318.3h10M150.7 318.3h49.9M213.4 318.3h4.3M316 318.3h4.3M327.4 318.3h4.3M355.9 318.3h4.3M110.8 327.8h10M127.9 327.8h21.4M162.1 327.8h21.4M338.8 327.8h4.3M139.3 337.3h21.4M173.5 337.3h4.3M287.5 337.3h4.3M338.8 337.3h4.3M133.6 346.8h38.5M276.1 346.8h4.3M287.5 346.8h4.3M304.6 346.8h4.3M122.2 356.3h4.3M139.3 356.3h27.1M122.2 365.8h21.4M150.7 365.8h10M253.3 365.8h4.3M281.8 365.8h4.3M116.5 375.3h10M133.6 375.3h21.4M116.5 384.8h4.3M219.1 384.8h10M122.2 394.3h4.3M133.6 394.3h4.3M219.1 394.3h4.3M167.8 403.8h10M150.7 413.3h4.3M133.6 422.8h4.3" />
              <path strokeWidth={9.7} d="M384.4 71.3h5.7M390.1 80.8h5.7M384.4 128.3h5.7M378.7 137.8h5.7M316 147.3h5.7M373 147.3h5.7M310.3 156.8h5.7M361.6 156.8h11.4M304.6 166.3h5.7M361.6 166.3h5.7M298.9 175.8h5.7M293.2 185.3h5.7M344.5 185.3h5.7M281.8 194.8h5.7M338.8 194.8h5.7M333.1 204.3h5.7M259 213.8h11.4M321.7 213.8h11.4M253.3 223.3h5.7M247.6 232.8h5.7M276.1 261.3h5.7M213.4 308.8h11.4M184.9 327.8h5.7M207.7 327.8h5.7M122.2 337.3h5.7M139.3 394.3h5.7" />
            </g>
          </svg>
        </div>
      );
    case "ascii-rose":
      // Traced from the component at 40 rows, like the brain below.
      return (
        <div style={{ display: "flex", width: 480, height: 460, borderRadius: 48, overflow: "hidden" }}>
          <svg width={480} height={460} viewBox="0 0 480 460">
            <rect width={480} height={460} fill="#1a0710" />
            <g stroke="#1a0710" fill="none" transform="translate(0 6)">
              <path strokeWidth={11.6} stroke="#e2374f" d="M174.6 108.3h95.8M147.3 119.7h184.7M126.8 131.1h232.6M113.1 142.5h259.9M99.4 153.9h287.3M85.7 165.3h314.6M72 176.7h342.0M65.2 188.1h348.8M58.4 199.5h348.8M58.4 210.9h342.0M58.4 222.3h355.7M65.2 233.7h355.7M78.9 245.1h342.0M85.7 256.5h342.0M99.4 267.9h328.3M113.1 279.3h314.6M106.2 290.7h314.6M106.2 302.1h314.6M106.2 313.5h307.8M113.1 324.9h294.1M113.1 336.3h280.4M126.8 347.7h191.5M161 359.1h54.7M236.2 359.1h20.5M243 370.5h13.7M243 381.9h20.5M284.1 381.9h41.0M243 393.3h20.5M284.1 393.3h61.6M147.3 404.7h75.2M236.2 404.7h116.3M119.9 416.1h109.4M236.2 416.1h47.9M290.9 416.1h68.4M154.1 427.5h116.3M311.4 427.5h47.9M174.6 438.9h88.9M325.1 438.9h41.0M161 450.3h68.4M249.9 450.3h13.7M345.6 450.3h20.5" />
              <path strokeWidth={11.6} stroke="#ff9a9a" d="M174.6 108.3h95.8M147.3 119.7h41.0M229.4 119.7h102.6M126.8 131.1h27.4M222.5 131.1h20.5M290.9 131.1h20.5M338.8 131.1h20.5M113.1 142.5h27.4M215.7 142.5h41.0M304.6 142.5h13.7M359.3 142.5h13.7M99.4 153.9h13.7M119.9 153.9h13.7M174.6 153.9h41.0M236.2 153.9h27.4M311.4 153.9h6.8M332 153.9h20.5M379.8 153.9h6.8M85.7 165.3h20.5M119.9 165.3h6.8M154.1 165.3h20.5M181.5 165.3h54.7M256.7 165.3h13.7M311.4 165.3h6.8M345.6 165.3h13.7M393.5 165.3h6.8M72 176.7h13.7M99.4 176.7h6.8M119.9 176.7h6.8M147.3 176.7h13.7M174.6 176.7h27.4M215.7 176.7h20.5M243 176.7h6.8M270.4 176.7h6.8M311.4 176.7h6.8M345.6 176.7h13.7M400.4 176.7h13.7M65.2 188.1h6.8M99.4 188.1h6.8M126.8 188.1h6.8M147.3 188.1h6.8M174.6 188.1h13.7M208.8 188.1h34.2M263.6 188.1h6.8M311.4 188.1h6.8M345.6 188.1h13.7M400.4 188.1h13.7M58.4 199.5h6.8M99.4 199.5h6.8M113.1 199.5h20.5M147.3 199.5h6.8M174.6 199.5h6.8M195.2 199.5h6.8M215.7 199.5h13.7M249.9 199.5h13.7M345.6 199.5h13.7M393.5 199.5h13.7M58.4 210.9h6.8M106.2 210.9h13.7M133.6 210.9h6.8M195.2 210.9h68.4M304.6 210.9h6.8M345.6 210.9h13.7M386.7 210.9h13.7M58.4 222.3h13.7M99.4 222.3h13.7M140.4 222.3h6.8M161 222.3h6.8M243 222.3h6.8M338.8 222.3h13.7M379.8 222.3h6.8M400.4 222.3h13.7M65.2 233.7h13.7M99.4 233.7h13.7M147.3 233.7h6.8M195.2 233.7h27.4M284.1 233.7h6.8M332 233.7h6.8M373 233.7h6.8M407.2 233.7h13.7M78.9 245.1h6.8M99.4 245.1h13.7M161 245.1h6.8M188.3 245.1h6.8M249.9 245.1h6.8M318.3 245.1h6.8M352.5 245.1h6.8M414 245.1h6.8M85.7 256.5h6.8M99.4 256.5h13.7M174.6 256.5h13.7M222.5 256.5h6.8M352.5 256.5h6.8M414 256.5h13.7M99.4 267.9h20.5M352.5 267.9h6.8M414 267.9h13.7M167.8 279.3h20.5M345.6 279.3h13.7M414 279.3h13.7M106.2 290.7h6.8M338.8 290.7h13.7M407.2 290.7h13.7M106.2 302.1h6.8M332 302.1h13.7M407.2 302.1h13.7M106.2 313.5h6.8M325.1 313.5h13.7M393.5 313.5h20.5M113.1 324.9h6.8M215.7 324.9h20.5M304.6 324.9h27.4M379.8 324.9h27.4M113.1 336.3h20.5M249.9 336.3h61.6M345.6 336.3h47.9M126.8 347.7h34.2M202 347.7h41.0M277.2 347.7h41.0M161 359.1h54.7" />
              <path strokeWidth={11.6} stroke="#5c9a62" d="M243 347.7h13.7M236.2 359.1h20.5M243 370.5h13.7M243 381.9h20.5M284.1 381.9h41.0M243 393.3h20.5M284.1 393.3h61.6M147.3 404.7h75.2M236.2 404.7h116.3M119.9 416.1h109.4M236.2 416.1h47.9M290.9 416.1h68.4M154.1 427.5h116.3M311.4 427.5h47.9M174.6 438.9h88.9M325.1 438.9h41.0M161 450.3h68.4M249.9 450.3h13.7M345.6 450.3h20.5" />
              <path strokeWidth={4.5} opacity={0.3} d="M174.6 108.3h5.2M188.3 108.3h18.9M215.7 108.3h12.1M243 108.3h12.1M147.3 119.7h39.4M202 119.7h18.9M243 119.7h12.1M263.6 119.7h18.9M290.9 119.7h5.2M304.6 119.7h25.8M126.8 131.1h12.1M147.3 131.1h12.1M167.8 131.1h32.6M249.9 131.1h32.6M290.9 131.1h18.9M318.3 131.1h32.6M119.9 142.5h12.1M140.4 142.5h5.2M236.2 142.5h18.9M270.4 142.5h25.8M304.6 142.5h12.1M352.5 142.5h18.9M99.4 153.9h12.1M119.9 153.9h5.2M133.6 153.9h5.2M249.9 153.9h5.2M284.1 153.9h32.6M325.1 153.9h18.9M359.3 153.9h25.8M85.7 165.3h18.9M119.9 165.3h5.2M256.7 165.3h5.2M284.1 165.3h32.6M325.1 165.3h39.4M379.8 165.3h18.9M72 176.7h12.1M99.4 176.7h25.8M290.9 176.7h5.2M304.6 176.7h12.1M332 176.7h5.2M352.5 176.7h5.2M379.8 176.7h5.2M393.5 176.7h18.9M65.2 188.1h5.2M85.7 188.1h18.9M113.1 188.1h5.2M304.6 188.1h5.2M325.1 188.1h5.2M345.6 188.1h12.1M386.7 188.1h12.1M407.2 188.1h5.2M58.4 199.5h18.9M85.7 199.5h18.9M215.7 199.5h12.1M338.8 199.5h18.9M379.8 199.5h18.9M58.4 210.9h32.6M304.6 210.9h5.2M332 210.9h12.1M352.5 210.9h5.2M373 210.9h18.9M58.4 222.3h12.1M78.9 222.3h12.1M106.2 222.3h12.1M325.1 222.3h25.8M379.8 222.3h5.2M393.5 222.3h18.9M65.2 233.7h5.2M78.9 233.7h12.1M99.4 233.7h5.2M113.1 233.7h5.2M325.1 233.7h12.1M373 233.7h5.2M407.2 233.7h5.2M78.9 245.1h12.1M99.4 245.1h12.1M318.3 245.1h5.2M359.3 245.1h5.2M407.2 245.1h12.1M85.7 256.5h5.2M99.4 256.5h5.2M113.1 256.5h12.1M222.5 256.5h5.2M400.4 256.5h25.8M106.2 267.9h18.9M338.8 267.9h12.1M379.8 267.9h46.3M167.8 279.3h12.1M325.1 279.3h12.1M345.6 279.3h12.1M379.8 279.3h12.1M400.4 279.3h18.9M106.2 290.7h12.1M325.1 290.7h25.8M373 290.7h12.1M393.5 290.7h18.9M106.2 302.1h18.9M304.6 302.1h5.2M318.3 302.1h12.1M338.8 302.1h5.2M366.2 302.1h18.9M400.4 302.1h5.2M113.1 313.5h18.9M290.9 313.5h18.9M318.3 313.5h18.9M345.6 313.5h5.2M359.3 313.5h12.1M379.8 313.5h25.8M113.1 324.9h32.6M154.1 324.9h12.1M222.5 324.9h32.6M263.6 324.9h18.9M290.9 324.9h12.1M311.4 324.9h5.2M325.1 324.9h32.6M366.2 324.9h32.6M113.1 336.3h32.6M161 336.3h18.9M188.3 336.3h18.9M215.7 336.3h32.6M256.7 336.3h12.1M277.2 336.3h5.2M290.9 336.3h39.4M345.6 336.3h32.6M386.7 336.3h5.2M126.8 347.7h25.8M167.8 347.7h12.1M188.3 347.7h39.4M236.2 347.7h5.2M270.4 347.7h18.9M297.8 347.7h18.9M167.8 359.1h18.9M195.2 359.1h18.9M154.1 404.7h32.6M195.2 404.7h25.8M119.9 416.1h5.2M147.3 416.1h18.9M181.5 416.1h32.6M222.5 416.1h5.2M195.2 427.5h12.1M215.7 427.5h12.1M174.6 438.9h12.1M195.2 438.9h25.8M345.6 438.9h12.1M161 450.3h12.1M181.5 450.3h12.1M215.7 450.3h5.2M359.3 450.3h5.2" />
              <path strokeWidth={6} opacity={0.75} d="M229.4 108.3h5.2M256.7 108.3h12.1M229.4 119.7h5.2M297.8 119.7h5.2M311.4 131.1h5.2M147.3 142.5h12.1M174.6 142.5h18.9M202 142.5h5.2M215.7 142.5h12.1M318.3 142.5h25.8M113.1 153.9h5.2M140.4 153.9h12.1M174.6 153.9h12.1M222.5 153.9h5.2M236.2 153.9h12.1M256.7 153.9h5.2M352.5 153.9h5.2M113.1 165.3h5.2M126.8 165.3h12.1M154.1 165.3h18.9M249.9 165.3h5.2M277.2 165.3h5.2M126.8 176.7h5.2M243 176.7h32.6M325.1 176.7h5.2M359.3 176.7h18.9M222.5 188.1h12.1M270.4 188.1h5.2M297.8 188.1h5.2M318.3 188.1h5.2M332 188.1h5.2M366.2 188.1h12.1M113.1 199.5h18.9M195.2 199.5h5.2M304.6 199.5h5.2M325.1 199.5h12.1M373 199.5h5.2M106.2 210.9h5.2M119.9 210.9h5.2M325.1 210.9h5.2M366.2 210.9h5.2M119.9 222.3h5.2M359.3 222.3h12.1M119.9 233.7h5.2M359.3 233.7h12.1M393.5 233.7h12.1M126.8 245.1h5.2M332 245.1h5.2M345.6 245.1h12.1M373 245.1h25.8M126.8 256.5h5.2M181.5 256.5h5.2M345.6 256.5h5.2M366.2 256.5h18.9M133.6 267.9h5.2M366.2 267.9h5.2M181.5 279.3h5.2M359.3 279.3h12.1M119.9 290.7h5.2M366.2 290.7h5.2M126.8 302.1h5.2M407.2 302.1h12.1M277.2 313.5h5.2M407.2 313.5h5.2M400.4 324.9h5.2M256.7 347.7h5.2M284.1 381.9h18.9M284.1 393.3h5.2M297.8 393.3h46.3M236.2 404.7h18.9M304.6 404.7h18.9M332 404.7h18.9M133.6 416.1h12.1M243 416.1h18.9M270.4 416.1h12.1M325.1 416.1h32.6M236.2 427.5h5.2M256.7 427.5h5.2M332 427.5h25.8M229.4 438.9h12.1M249.9 438.9h5.2M325.1 438.9h18.9M359.3 438.9h5.2M202 450.3h5.2M345.6 450.3h12.1M236.2 119.7h5.2M215.7 131.1h12.1M243 131.1h5.2M113.1 142.5h5.2M256.7 142.5h5.2M202 153.9h18.9M188.3 165.3h5.2M202 165.3h12.1M222.5 165.3h18.9M263.6 165.3h5.2M147.3 176.7h5.2M161 176.7h18.9M195.2 176.7h18.9M236.2 176.7h5.2M284.1 176.7h5.2M119.9 188.1h5.2M133.6 188.1h5.2M147.3 188.1h5.2M174.6 188.1h5.2M202 188.1h5.2M243 188.1h5.2M263.6 188.1h5.2M290.9 188.1h5.2M133.6 199.5h5.2M147.3 199.5h5.2M249.9 199.5h18.9M284.1 199.5h5.2M99.4 210.9h5.2M126.8 210.9h12.1M181.5 210.9h25.8M222.5 210.9h18.9M263.6 210.9h5.2M284.1 210.9h5.2M311.4 210.9h5.2M393.5 210.9h5.2M92.6 222.3h5.2M126.8 222.3h5.2M195.2 222.3h18.9M243 222.3h18.9M284.1 222.3h5.2M297.8 222.3h12.1M318.3 222.3h5.2M386.7 222.3h5.2M126.8 233.7h5.2M140.4 233.7h5.2M195.2 233.7h12.1M222.5 233.7h5.2M236.2 233.7h18.9M284.1 233.7h12.1M318.3 233.7h5.2M92.6 245.1h5.2M140.4 245.1h12.1M202 245.1h18.9M256.7 245.1h25.8M297.8 245.1h12.1M92.6 256.5h5.2M229.4 256.5h5.2M243 256.5h5.2M256.7 256.5h18.9M325.1 256.5h18.9M99.4 267.9h5.2M167.8 267.9h5.2M243 267.9h5.2M284.1 267.9h5.2M318.3 267.9h5.2M332 267.9h5.2M113.1 279.3h5.2M297.8 279.3h12.1M126.8 290.7h5.2M140.4 290.7h25.8M174.6 290.7h5.2M256.7 290.7h5.2M270.4 290.7h18.9M311.4 290.7h5.2M359.3 290.7h5.2M133.6 302.1h5.2M154.1 302.1h5.2M202 302.1h12.1M297.8 302.1h5.2M352.5 302.1h5.2M140.4 313.5h5.2M174.6 324.9h5.2M236.2 359.1h12.1M290.9 393.3h5.2M277.2 404.7h5.2M263.6 416.1h5.2M290.9 416.1h5.2M318.3 416.1h5.2M174.6 427.5h12.1M249.9 427.5h5.2M311.4 427.5h5.2M243 438.9h5.2M208.8 450.3h5.2" />
              <path strokeWidth={11.6} d="M229.4 131.1h13.7M208.8 142.5h6.8M161 153.9h13.7M188.3 153.9h13.7M229.4 153.9h6.8M263.6 153.9h6.8M147.3 165.3h6.8M195.2 165.3h6.8M270.4 165.3h6.8M140.4 176.7h6.8M181.5 176.7h13.7M215.7 176.7h20.5M277.2 176.7h6.8M318.3 176.7h6.8M140.4 188.1h6.8M154.1 188.1h20.5M188.3 188.1h13.7M215.7 188.1h6.8M249.9 188.1h13.7M277.2 188.1h6.8M359.3 188.1h6.8M140.4 199.5h6.8M154.1 199.5h20.5M181.5 199.5h13.7M202 199.5h13.7M229.4 199.5h20.5M270.4 199.5h13.7M297.8 199.5h6.8M311.4 199.5h6.8M359.3 199.5h6.8M140.4 210.9h41.0M208.8 210.9h13.7M249.9 210.9h13.7M270.4 210.9h13.7M297.8 210.9h6.8M359.3 210.9h6.8M133.6 222.3h61.6M215.7 222.3h27.4M270.4 222.3h13.7M290.9 222.3h6.8M352.5 222.3h6.8M133.6 233.7h6.8M147.3 233.7h47.9M215.7 233.7h6.8M229.4 233.7h6.8M263.6 233.7h20.5M297.8 233.7h6.8M311.4 233.7h6.8M338.8 233.7h13.7M133.6 245.1h6.8M154.1 245.1h6.8M167.8 245.1h34.2M222.5 245.1h6.8M236.2 245.1h13.7M290.9 245.1h6.8M311.4 245.1h6.8M325.1 245.1h6.8M366.2 245.1h6.8M133.6 256.5h20.5M161 256.5h13.7M188.3 256.5h34.2M236.2 256.5h6.8M277.2 256.5h41.0M359.3 256.5h6.8M140.4 267.9h27.4M174.6 267.9h68.4M249.9 267.9h34.2M290.9 267.9h13.7M325.1 267.9h6.8M359.3 267.9h6.8M119.9 279.3h47.9M188.3 279.3h109.4M311.4 279.3h13.7M181.5 290.7h61.6M249.9 290.7h6.8M263.6 290.7h6.8M297.8 290.7h13.7M352.5 290.7h6.8M140.4 302.1h13.7M161 302.1h41.0M215.7 302.1h82.1M345.6 302.1h6.8M147.3 313.5h130.0M338.8 313.5h6.8M181.5 324.9h34.2M243 347.7h13.7M249.9 359.1h6.8M249.9 370.5h6.8M256.7 381.9h6.8M304.6 381.9h20.5M243 393.3h20.5M270.4 404.7h6.8M284.1 404.7h13.7M297.8 416.1h20.5M167.8 427.5h6.8M229.4 427.5h6.8M318.3 427.5h13.7M256.7 438.9h6.8M256.7 450.3h6.8" />
            </g>
          </svg>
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
    case "ascii-donut":
      // Traced from the component at 40 rows, like the brain above.
      return (
        <div style={{ display: "flex", width: 480, height: 460, borderRadius: 48, overflow: "hidden" }}>
          <svg width={480} height={460} viewBox="0 0 480 460">
            <rect width={480} height={460} fill="#ffd9e4" />
            <g stroke="#4a1230" fill="none" transform="translate(0 6)">
              <path strokeWidth={11.6} stroke="#f0b97a" d="M202 51.3h123.1M174.6 62.7h177.8M154.1 74.1h225.7M147.3 85.5h239.4M126.8 96.9h273.6M119.9 108.3h280.4M99.4 119.7h307.8M92.6 131.1h321.5M85.7 142.5h328.3M72 153.9h348.8M65.2 165.3h355.7M58.4 176.7h362.5M65.2 188.1h362.5M58.4 199.5h177.8M277.2 199.5h150.5M51.5 210.9h171.0M277.2 210.9h150.5M44.7 222.3h164.2M270.4 222.3h150.5M51.5 233.7h150.5M249.9 233.7h171.0M51.5 245.1h143.6M243 245.1h177.8M44.7 256.5h164.2M215.7 256.5h198.4M44.7 267.9h362.5M51.5 279.3h355.7M51.5 290.7h348.8M51.5 302.1h342.0M58.4 313.5h328.3M65.2 324.9h307.8M72 336.3h294.1M78.9 347.7h273.6M92.6 359.1h246.2M106.2 370.5h212.0M119.9 381.9h177.8M147.3 393.3h123.1" />
              <path strokeWidth={11.6} stroke="#ff8fb8" d="M229.4 51.3h20.5M263.6 51.3h27.4M311.4 51.3h13.7M188.3 62.7h27.4M229.4 62.7h13.7M263.6 62.7h13.7M290.9 62.7h61.6M195.2 74.1h34.2M243 74.1h75.2M332 74.1h27.4M154.1 85.5h109.4M277.2 85.5h20.5M311.4 85.5h61.6M133.6 96.9h6.8M147.3 96.9h123.1M277.2 96.9h54.7M352.5 96.9h41.0M119.9 108.3h6.8M147.3 108.3h20.5M188.3 108.3h13.7M229.4 108.3h41.0M277.2 108.3h88.9M379.8 108.3h20.5M106.2 119.7h6.8M126.8 119.7h27.4M174.6 119.7h75.2M263.6 119.7h27.4M318.3 119.7h27.4M359.3 119.7h13.7M386.7 119.7h20.5M113.1 131.1h34.2M161 131.1h75.2M249.9 131.1h20.5M277.2 131.1h61.6M352.5 131.1h27.4M386.7 131.1h27.4M85.7 142.5h61.6M161 142.5h75.2M243 142.5h20.5M277.2 142.5h41.0M332 142.5h75.2M78.9 153.9h41.0M133.6 153.9h13.7M161 153.9h6.8M181.5 153.9h82.1M270.4 153.9h6.8M284.1 153.9h13.7M318.3 153.9h27.4M366.2 153.9h41.0M72 165.3h34.2M126.8 165.3h13.7M154.1 165.3h20.5M202 165.3h13.7M243 165.3h34.2M284.1 165.3h82.1M379.8 165.3h6.8M400.4 165.3h13.7M65.2 176.7h6.8M78.9 176.7h68.4M161 176.7h95.8M270.4 176.7h6.8M284.1 176.7h6.8M297.8 176.7h95.8M400.4 176.7h13.7M78.9 188.1h82.1M167.8 188.1h34.2M304.6 188.1h88.9M400.4 188.1h20.5M58.4 199.5h13.7M99.4 199.5h95.8M284.1 199.5h13.7M304.6 199.5h20.5M338.8 199.5h13.7M386.7 199.5h34.2M51.5 210.9h13.7M72 210.9h34.2M119.9 210.9h27.4M167.8 210.9h20.5M277.2 210.9h20.5M304.6 210.9h13.7M332 210.9h88.9M58.4 222.3h47.9M119.9 222.3h47.9M270.4 222.3h47.9M332 222.3h88.9M72 233.7h47.9M133.6 233.7h41.0M256.7 233.7h13.7M284.1 233.7h130.0M51.5 245.1h61.6M126.8 245.1h27.4M181.5 245.1h6.8M243 245.1h13.7M277.2 245.1h75.2M379.8 245.1h13.7M51.5 256.5h13.7M78.9 256.5h34.2M119.9 256.5h54.7M229.4 256.5h54.7M297.8 256.5h41.0M359.3 256.5h20.5M72 267.9h6.8M99.4 267.9h27.4M174.6 267.9h34.2M215.7 267.9h68.4M297.8 267.9h41.0M352.5 267.9h20.5M51.5 279.3h6.8M65.2 279.3h20.5M106.2 279.3h13.7M126.8 279.3h41.0M174.6 279.3h6.8M195.2 279.3h34.2M243 279.3h47.9M304.6 279.3h27.4M345.6 279.3h20.5M58.4 290.7h130.0M202 290.7h13.7M222.5 290.7h95.8M332 290.7h34.2M58.4 302.1h13.7M85.7 302.1h13.7M106.2 302.1h41.0M154.1 302.1h95.8M263.6 302.1h41.0M325.1 302.1h34.2M65.2 313.5h6.8M78.9 313.5h20.5M113.1 313.5h27.4M154.1 313.5h13.7M174.6 313.5h61.6M256.7 313.5h13.7M277.2 313.5h27.4M311.4 313.5h34.2M65.2 324.9h6.8M78.9 324.9h20.5M113.1 324.9h27.4M154.1 324.9h13.7M195.2 324.9h41.0M243 324.9h34.2M297.8 324.9h41.0M72 336.3h20.5M99.4 336.3h123.1M236.2 336.3h54.7M297.8 336.3h34.2M78.9 347.7h13.7M106.2 347.7h27.4M154.1 347.7h68.4M229.4 347.7h95.8M106.2 359.1h47.9M174.6 359.1h41.0M229.4 359.1h34.2M277.2 359.1h41.0M113.1 370.5h61.6M195.2 370.5h54.7M270.4 370.5h34.2M133.6 381.9h54.7M161 393.3h20.5" />
              <path strokeWidth={11.6} stroke="#fff6d8" d="M243 62.7h20.5M167.8 74.1h27.4M229.4 74.1h13.7M263.6 85.5h13.7M126.8 96.9h6.8M270.4 96.9h6.8M126.8 108.3h20.5M167.8 108.3h20.5M270.4 108.3h6.8M366.2 108.3h13.7M113.1 119.7h13.7M154.1 119.7h20.5M249.9 119.7h13.7M345.6 119.7h13.7M373 119.7h13.7M92.6 131.1h6.8M236.2 131.1h13.7M338.8 131.1h13.7M379.8 131.1h6.8M236.2 142.5h6.8M140.4 165.3h13.7M215.7 165.3h27.4M147.3 176.7h13.7M161 188.1h6.8M325.1 199.5h13.7M318.3 210.9h13.7M318.3 222.3h13.7M119.9 233.7h13.7M249.9 233.7h6.8M113.1 245.1h13.7M113.1 256.5h6.8M174.6 256.5h34.2M284.1 256.5h13.7M338.8 256.5h13.7M78.9 267.9h20.5M126.8 267.9h47.9M284.1 267.9h13.7M338.8 267.9h13.7M85.7 279.3h20.5M119.9 279.3h6.8M167.8 279.3h6.8M229.4 279.3h13.7M290.9 279.3h13.7M332 279.3h13.7M215.7 290.7h6.8M99.4 302.1h6.8M147.3 302.1h6.8M99.4 313.5h13.7M140.4 313.5h13.7M270.4 313.5h6.8M99.4 324.9h13.7M140.4 324.9h13.7M277.2 324.9h20.5M290.9 336.3h6.8" />
              <path strokeWidth={11.6} stroke="#ffd84d" d="M174.6 62.7h13.7M154.1 74.1h13.7M318.3 74.1h13.7M359.3 74.1h20.5M147.3 85.5h6.8M297.8 85.5h13.7M140.4 96.9h6.8M332 96.9h20.5M99.4 119.7h6.8M99.4 131.1h13.7M147.3 131.1h13.7M147.3 142.5h13.7M318.3 142.5h13.7M147.3 153.9h13.7M297.8 153.9h20.5M386.7 165.3h13.7M290.9 176.7h6.8M393.5 176.7h6.8M277.2 188.1h27.4M393.5 188.1h6.8M72 199.5h27.4M277.2 199.5h6.8M297.8 199.5h6.8M352.5 199.5h34.2M65.2 210.9h6.8M106.2 210.9h13.7M297.8 210.9h6.8M44.7 222.3h13.7M106.2 222.3h13.7M51.5 233.7h20.5M270.4 233.7h13.7M154.1 245.1h27.4M256.7 245.1h20.5M65.2 256.5h13.7M58.4 267.9h13.7M58.4 279.3h6.8M318.3 290.7h13.7M249.9 302.1h13.7M304.6 302.1h20.5M167.8 313.5h6.8M236.2 313.5h20.5M304.6 313.5h6.8M167.8 324.9h27.4M236.2 324.9h6.8M92.6 336.3h6.8M92.6 347.7h13.7M92.6 359.1h13.7M167.8 359.1h6.8M174.6 370.5h20.5M188.3 381.9h6.8" />
              <path strokeWidth={11.6} stroke="#7fe0d0" d="M202 51.3h27.4M249.9 51.3h13.7M290.9 51.3h20.5M215.7 62.7h13.7M277.2 62.7h13.7M373 85.5h13.7M393.5 96.9h6.8M202 108.3h27.4M290.9 119.7h27.4M270.4 131.1h6.8M263.6 142.5h13.7M72 153.9h6.8M119.9 153.9h13.7M167.8 153.9h13.7M263.6 153.9h6.8M277.2 153.9h6.8M345.6 153.9h20.5M65.2 165.3h6.8M106.2 165.3h20.5M174.6 165.3h27.4M277.2 165.3h6.8M366.2 165.3h13.7M58.4 176.7h6.8M72 176.7h6.8M277.2 176.7h6.8M65.2 188.1h13.7M147.3 210.9h20.5M167.8 222.3h13.7M352.5 245.1h27.4M44.7 256.5h6.8M215.7 256.5h13.7M352.5 256.5h6.8M44.7 267.9h13.7M208.8 267.9h6.8M181.5 279.3h13.7M51.5 290.7h6.8M188.3 290.7h13.7M51.5 302.1h6.8M72 302.1h13.7M58.4 313.5h6.8M72 313.5h6.8M72 324.9h6.8M222.5 336.3h13.7M133.6 347.7h20.5M222.5 347.7h6.8M154.1 359.1h13.7M215.7 359.1h13.7M263.6 359.1h13.7M249.9 370.5h20.5" />
              <path strokeWidth={4.5} opacity={0.3} d="M215.7 51.3h25.8M249.9 51.3h25.8M284.1 51.3h18.9M174.6 62.7h5.2M195.2 62.7h12.1M215.7 62.7h53.1M277.2 62.7h5.2M290.9 62.7h39.4M154.1 74.1h18.9M181.5 74.1h12.1M202 74.1h32.6M243 74.1h25.8M277.2 74.1h18.9M304.6 74.1h12.1M325.1 74.1h18.9M147.3 85.5h5.2M161 85.5h18.9M188.3 85.5h32.6M229.4 85.5h12.1M249.9 85.5h39.4M304.6 85.5h5.2M318.3 85.5h25.8M352.5 85.5h12.1M373 85.5h5.2M126.8 96.9h12.1M147.3 96.9h32.6M188.3 96.9h12.1M208.8 96.9h60.0M284.1 96.9h32.6M325.1 96.9h25.8M119.9 108.3h12.1M140.4 108.3h18.9M167.8 108.3h5.2M181.5 108.3h12.1M202 108.3h18.9M229.4 108.3h32.6M277.2 108.3h32.6M318.3 108.3h18.9M345.6 108.3h12.1M366.2 108.3h5.2M106.2 119.7h18.9M133.6 119.7h18.9M161 119.7h32.6M202 119.7h39.4M263.6 119.7h25.8M297.8 119.7h18.9M325.1 119.7h5.2M338.8 119.7h12.1M373 119.7h12.1M92.6 131.1h12.1M113.1 131.1h25.8M147.3 131.1h18.9M174.6 131.1h32.6M236.2 131.1h12.1M270.4 131.1h5.2M284.1 131.1h18.9M311.4 131.1h32.6M352.5 131.1h18.9M85.7 142.5h18.9M113.1 142.5h39.4M161 142.5h25.8M270.4 142.5h5.2M284.1 142.5h18.9M311.4 142.5h25.8M345.6 142.5h18.9M373 142.5h12.1M78.9 153.9h32.6M119.9 153.9h32.6M167.8 153.9h12.1M263.6 153.9h5.2M277.2 153.9h5.2M290.9 153.9h12.1M311.4 153.9h5.2M325.1 153.9h18.9M359.3 153.9h5.2M373 153.9h5.2M65.2 165.3h5.2M78.9 165.3h32.6M126.8 165.3h18.9M154.1 165.3h5.2M229.4 165.3h12.1M277.2 165.3h5.2M290.9 165.3h60.0M366.2 165.3h5.2M386.7 165.3h5.2M58.4 176.7h5.2M85.7 176.7h12.1M106.2 176.7h32.6M147.3 176.7h12.1M277.2 176.7h5.2M297.8 176.7h32.6M338.8 176.7h18.9M366.2 176.7h12.1M393.5 176.7h5.2M65.2 188.1h12.1M92.6 188.1h39.4M297.8 188.1h5.2M311.4 188.1h46.3M393.5 188.1h5.2M58.4 199.5h5.2M85.7 199.5h46.3M284.1 199.5h5.2M297.8 199.5h5.2M311.4 199.5h5.2M325.1 199.5h5.2M338.8 199.5h12.1M359.3 199.5h12.1M58.4 210.9h12.1M78.9 210.9h53.1M154.1 210.9h5.2M284.1 210.9h5.2M297.8 210.9h18.9M325.1 210.9h5.2M338.8 210.9h5.2M352.5 210.9h18.9M44.7 222.3h12.1M65.2 222.3h32.6M106.2 222.3h5.2M119.9 222.3h12.1M277.2 222.3h5.2M290.9 222.3h32.6M332 222.3h25.8M366.2 222.3h5.2M51.5 233.7h18.9M78.9 233.7h5.2M92.6 233.7h12.1M113.1 233.7h18.9M263.6 233.7h32.6M304.6 233.7h18.9M332 233.7h25.8M58.4 245.1h5.2M78.9 245.1h60.0M154.1 245.1h18.9M249.9 245.1h12.1M270.4 245.1h18.9M297.8 245.1h32.6M338.8 245.1h25.8M44.7 256.5h39.4M92.6 256.5h12.1M113.1 256.5h12.1M140.4 256.5h12.1M181.5 256.5h18.9M215.7 256.5h12.1M243 256.5h18.9M270.4 256.5h5.2M284.1 256.5h5.2M297.8 256.5h32.6M345.6 256.5h5.2M44.7 267.9h12.1M65.2 267.9h39.4M119.9 267.9h32.6M161 267.9h32.6M202 267.9h12.1M222.5 267.9h25.8M256.7 267.9h32.6M304.6 267.9h39.4M58.4 279.3h5.2M72 279.3h12.1M99.4 279.3h12.1M119.9 279.3h5.2M133.6 279.3h32.6M181.5 279.3h25.8M215.7 279.3h5.2M229.4 279.3h12.1M249.9 279.3h46.3M311.4 279.3h12.1M332 279.3h5.2M51.5 290.7h5.2M72 290.7h18.9M99.4 290.7h18.9M126.8 290.7h18.9M154.1 290.7h18.9M181.5 290.7h18.9M215.7 290.7h5.2M229.4 290.7h5.2M243 290.7h46.3M304.6 290.7h25.8M65.2 302.1h5.2M78.9 302.1h5.2M92.6 302.1h12.1M113.1 302.1h18.9M140.4 302.1h25.8M174.6 302.1h32.6M222.5 302.1h18.9M249.9 302.1h12.1M270.4 302.1h18.9M304.6 302.1h12.1M58.4 313.5h5.2M72 313.5h5.2M92.6 313.5h32.6M133.6 313.5h12.1M154.1 313.5h60.0M229.4 313.5h18.9M263.6 313.5h12.1M72 324.9h5.2M85.7 324.9h5.2M106.2 324.9h5.2M119.9 324.9h25.8M161 324.9h32.6M202 324.9h18.9M236.2 324.9h5.2M249.9 324.9h12.1M277.2 324.9h18.9M92.6 336.3h5.2M106.2 336.3h5.2M119.9 336.3h32.6M167.8 336.3h5.2M188.3 336.3h25.8M222.5 336.3h5.2M236.2 336.3h18.9M92.6 347.7h18.9M119.9 347.7h12.1M147.3 347.7h5.2M167.8 347.7h12.1M188.3 347.7h25.8M222.5 347.7h5.2M99.4 359.1h5.2M133.6 359.1h5.2M161 359.1h12.1M188.3 359.1h5.2M202 359.1h5.2M256.7 359.1h18.9M181.5 370.5h5.2M256.7 370.5h5.2" />
              <path strokeWidth={6} opacity={0.75} d="M311.4 51.3h5.2M188.3 62.7h5.2M338.8 62.7h5.2M345.6 74.1h5.2M154.1 85.5h5.2M311.4 85.5h5.2M352.5 96.9h5.2M366.2 96.9h18.9M195.2 108.3h5.2M379.8 108.3h12.1M256.7 119.7h5.2M318.3 119.7h5.2M366.2 119.7h5.2M208.8 131.1h12.1M249.9 131.1h18.9M277.2 131.1h5.2M373 131.1h5.2M386.7 131.1h12.1M202 142.5h5.2M256.7 142.5h12.1M386.7 142.5h12.1M284.1 153.9h5.2M318.3 153.9h5.2M366.2 153.9h5.2M386.7 153.9h12.1M147.3 165.3h5.2M379.8 165.3h5.2M65.2 176.7h5.2M99.4 176.7h5.2M140.4 176.7h5.2M379.8 176.7h12.1M140.4 188.1h12.1M161 188.1h5.2M277.2 188.1h5.2M366.2 188.1h25.8M65.2 199.5h5.2M133.6 199.5h12.1M290.9 199.5h5.2M304.6 199.5h5.2M332 199.5h5.2M373 199.5h5.2M51.5 210.9h5.2M140.4 210.9h5.2M277.2 210.9h5.2M379.8 210.9h18.9M113.1 222.3h5.2M140.4 222.3h5.2M167.8 222.3h5.2M270.4 222.3h5.2M373 222.3h12.1M72 233.7h5.2M140.4 233.7h12.1M249.9 233.7h5.2M359.3 233.7h12.1M386.7 233.7h5.2M65.2 245.1h5.2M174.6 245.1h5.2M366.2 245.1h5.2M106.2 256.5h5.2M154.1 256.5h12.1M229.4 256.5h5.2M277.2 256.5h5.2M359.3 256.5h12.1M345.6 267.9h18.9M51.5 279.3h5.2M65.2 279.3h5.2M113.1 279.3h5.2M126.8 279.3h5.2M174.6 279.3h5.2M325.1 279.3h5.2M338.8 279.3h12.1M202 290.7h5.2M222.5 290.7h5.2M332 290.7h18.9M58.4 302.1h5.2M72 302.1h5.2M297.8 302.1h5.2M65.2 313.5h5.2M78.9 313.5h5.2M249.9 313.5h5.2M284.1 313.5h18.9M325.1 313.5h5.2M65.2 324.9h5.2M92.6 324.9h5.2M229.4 324.9h5.2M270.4 324.9h5.2M318.3 324.9h5.2M72 336.3h12.1M215.7 336.3h5.2M256.7 336.3h12.1M277.2 336.3h12.1M113.1 347.7h5.2M154.1 347.7h12.1M236.2 347.7h5.2M249.9 347.7h5.2M263.6 347.7h5.2M106.2 359.1h5.2M126.8 359.1h5.2M140.4 359.1h5.2M174.6 359.1h5.2M195.2 359.1h5.2M222.5 359.1h12.1M243 359.1h5.2M126.8 370.5h18.9M154.1 370.5h18.9M154.1 381.9h5.2M188.3 381.9h5.2M243 51.3h5.2M352.5 74.1h5.2M366.2 85.5h5.2M359.3 108.3h5.2M393.5 108.3h5.2M393.5 119.7h12.1M400.4 131.1h5.2M208.8 142.5h12.1M229.4 142.5h5.2M243 142.5h5.2M400.4 142.5h5.2M181.5 153.9h5.2M195.2 153.9h25.8M229.4 153.9h12.1M249.9 153.9h12.1M161 165.3h5.2M188.3 165.3h5.2M208.8 165.3h12.1M270.4 165.3h5.2M373 165.3h5.2M400.4 165.3h5.2M161 176.7h18.9M407.2 176.7h5.2M174.6 188.1h5.2M407.2 188.1h5.2M154.1 199.5h18.9M400.4 199.5h12.1M161 210.9h5.2M332 210.9h5.2M400.4 210.9h12.1M147.3 222.3h12.1M393.5 222.3h18.9M167.8 233.7h5.2M379.8 233.7h5.2M393.5 233.7h5.2M243 245.1h5.2M167.8 256.5h5.2M352.5 256.5h5.2M407.2 256.5h5.2M379.8 267.9h5.2M393.5 267.9h5.2M222.5 279.3h5.2M359.3 279.3h12.1M386.7 279.3h12.1M352.5 290.7h5.2M379.8 290.7h12.1M318.3 302.1h32.6M373 302.1h12.1M304.6 313.5h5.2M332 313.5h5.2M366.2 313.5h12.1M297.8 324.9h5.2M311.4 324.9h5.2M352.5 324.9h18.9M99.4 336.3h5.2M304.6 336.3h18.9M338.8 336.3h18.9M229.4 347.7h5.2M270.4 347.7h32.6M311.4 347.7h32.6M215.7 359.1h5.2M249.9 359.1h5.2M284.1 359.1h18.9M318.3 359.1h5.2M195.2 370.5h12.1M229.4 370.5h18.9M263.6 370.5h12.1M140.4 381.9h12.1M161 381.9h5.2M174.6 381.9h12.1M202 381.9h12.1M229.4 381.9h5.2M202 393.3h5.2M215.7 393.3h12.1M249.9 393.3h5.2" />
              <path strokeWidth={11.6} d="M373 74.1h6.8M386.7 96.9h6.8M359.3 119.7h6.8M407.2 131.1h6.8M236.2 142.5h6.8M407.2 142.5h6.8M222.5 153.9h6.8M270.4 153.9h6.8M407.2 153.9h13.7M167.8 165.3h20.5M195.2 165.3h13.7M243 165.3h27.4M407.2 165.3h13.7M188.3 176.7h88.9M414 176.7h6.8M154.1 188.1h6.8M167.8 188.1h6.8M181.5 188.1h95.8M400.4 188.1h6.8M414 188.1h13.7M181.5 199.5h54.7M386.7 199.5h6.8M414 199.5h13.7M167.8 210.9h54.7M414 210.9h13.7M161 222.3h6.8M174.6 222.3h34.2M414 222.3h6.8M133.6 233.7h6.8M174.6 233.7h27.4M256.7 233.7h6.8M400.4 233.7h13.7M181.5 245.1h13.7M386.7 245.1h20.5M414 245.1h6.8M373 256.5h34.2M366.2 267.9h13.7M386.7 267.9h6.8M373 279.3h13.7M400.4 279.3h6.8M359.3 290.7h20.5M393.5 290.7h6.8M352.5 302.1h20.5M386.7 302.1h6.8M311.4 313.5h6.8M338.8 313.5h27.4M379.8 313.5h6.8M99.4 324.9h6.8M243 324.9h6.8M332 324.9h20.5M181.5 336.3h6.8M297.8 336.3h6.8M325.1 336.3h13.7M359.3 336.3h6.8M78.9 347.7h6.8M345.6 347.7h6.8M92.6 359.1h6.8M147.3 359.1h6.8M277.2 359.1h6.8M304.6 359.1h13.7M332 359.1h6.8M106.2 370.5h13.7M174.6 370.5h6.8M208.8 370.5h20.5M277.2 370.5h27.4M119.9 381.9h20.5M195.2 381.9h6.8M215.7 381.9h13.7M236.2 381.9h61.6M147.3 393.3h54.7M208.8 393.3h6.8M229.4 393.3h6.8M256.7 393.3h13.7" />
            </g>
          </svg>
        </div>
      );
    case "ascii-reach": {
      // Sample the same pose at card size, with strokes for the type.
      const shade = reachSurface(120, 30, 603);
      let marks = "", highlights = "";
      for (let row = 0; row < 30; row++) for (let col = 0; col < 120; col++) {
        const value = shade(row * 120 + col);
        if (value < 0) continue;
        const at = `M${col * 4 + 2} ${row * 6.5 + 136}`;
        if (value > 0.76) highlights += at + "h2v6.5h-4v-6.5h2m-1 2v2h2v-2z";
        else marks += at + (value < 0.26 ? "v1" : value < 0.47 ? "v3m-1.5-2h3" : "v5m-1.5-4h3m-3 2h3");
      }
      return (
        <div style={{ display: "flex", width: 480, height: 460, borderRadius: 48, overflow: "hidden" }}>
          <svg width={480} height={460} viewBox="0 0 480 460">
            <rect width={480} height={460} fill="#000" />
            <path d={marks} stroke="#faf9f6" strokeWidth={1.3} fill="none" />
            <path d={highlights} fill="#faf9f6" fillRule="evenodd" />
          </svg>
        </div>
      );
    }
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
    case "paper-crane": {
      // One frame of the component in flight, over the creases of its sheet. Every facet is its outline on
      // the print, the matrix that folds it into place, whether that lights or darkens the print (l, d) or
      // darkens the back (D), and by how much.
      const facets = "243.5 23.1L276.9 56.5L277 57.3L264.6 87.3L263.3 87.2L242.3 23.8|.662 -1.568 1.831 1.082 -11.9 527.7|d|.03;300.6 .3L289.5 27.3L288.3 27.5L272.5 11.7L272.7 10.5L299.7 -.7|1.066 -1.744 1.428 1.313 -110.7 567.2|d|.26;242.7 23L272.7 10.5L273.5 10.7L289.3 26.5L288.8 27.7L242.9 24.3|.832 -1.689 1.662 1.258 -49.3 552.7|d|.12;289.5 27.3L277 57.3L275.9 57.5L242.5 24.1L243.1 22.9L288.9 26.3|.832 -1.684 1.66 1.198 -49.3 553|d|.12;263.5 87.5L212.5 36.5L212.7 35.4L242.7 23L243.7 23.4L264.6 86.8|.666 -1.657 1.829 1.111 -13 548.5|d|.03;264.6 87.3L260.3 97.6L259.2 97.8L202.2 40.8L203.1 39.8L264.4 86.4|.529 -1.579 1.97 1.011 11 536.7|l|.01;202.4 39.7L212.7 35.4L213.5 35.5L264.5 86.5L263.5 87.6L202.3 40.9|.54 -1.652 1.956 1.106 9.4 547.5|l|.01;203.2 39.8L260.2 96.8L260.1 97.9L243.4 109L242.4 108.8L202.1 40.7|1.011 -1.848 1.488 1.28 -67.2 580.3|d|.25;203.3 40L243.6 108.1L242.5 109L191 57.5L190.9 56.6L202.1 39.9|1.086 -1.951 1.444 1.341 -80.6 598.8|d|.27;192 56.5L243.5 108L242.8 109.1L172.6 85.6L172.3 84.6L190.9 56.6|.655 -1.877 1.874 1.266 -22.6 588.8|d|.06;299.3 300.1L271.5 160.3L271.9 159.5L299.8 149.3L300.7 150L300.7 300|-1.485 -.947 .93 -2.029 609 948.6|d|.3;299.4 300.4L220.2 181.8L220.3 180.9L242.1 160.9L243.2 161.2L300.6 299.7|-1.007 -1.596 1.37 -1.558 333.5 1002.1|d|.32;299.9 300.7L160 272.9L159.4 272.1L160.7 242.6L161.7 241.9L300.3 299.4|.113 -2.276 2.109 .159 -224 691.1|d|.09;300 300.7L150 300.7L149.3 299.8L159.5 271.9L160.3 271.5L300.1 299.3|.878 -2.043 -1.738 -1.013 700.5 972.6|D|.15;299.6 300.6L181 221.3L180.8 220.5L193.3 193.6L194.4 193.4L300.5 299.5|-.574 -2.112 1.844 -.783 61.6 924.4|d|.2;149.9 199.1L193.8 193.2L194.6 194.2L182.1 221.1L181 221.3L149.6 200.3|-1.413 1.821 1.453 1.051 300.2 -193.9|D|.28;149.5 150.5L105.6 106.6L106 105.4L149.9 99.5L150.7 100.2L150.7 150|-1.624 -1.422 1.445 -1.835 317.4 711|d|.16;117.5 78.3L106.7 106.3L105.6 106.6L35.6 36.6L36.4 35.4L117.1 77.4|.358 2.128 2.083 -.519 39.5 194.9|D|.22;138.3 58L46.9 20.2L47.2 18.8L137.9 26.7L138.5 27.4L139.3 57.4|1.114 1.601 1.642 -1.294 40.2 216.6|D|.25;47.6 19L117.3 77.5L116.4 78.6L39.6 27.3L39.5 26.3L46.6 19|2.184 1.669 -.565 .339 32.9 181.5|d|.27;.4 -.6L40.4 26.2L40.7 27L36.7 36.3L35.6 36.6L-.5 .5|.149 -1.433 2.462 -1.083 33.4 343.7|d|.1;.7 -.3L20.2 46.9L19.5 47.8L9.4 47.9L8.7 47.3L-.7 .1|1.699 1.373 1.251 -2.197 33.4 343.7|D|.19;.6 -.4L27.3 39.6L27.2 40.5L20 47.6L18.9 47.4L-.7 .3|-.373 -2.02 2.109 -.791 33.4 343.7|d|.31;139.1 57.9L117.3 78.6L116.4 78.6L46.7 20.1L47.4 18.9L138.8 56.8|1.876 .2 -.199 2.089 40.2 216.6|d|.27;27.7 138.4L.3 150.6L-.7 150L-.7 51L.7 50.8L28.1 137.6|-.991 1.951 1.788 1.091 36.9 203.6|D|.16;26.7 138L-.7 51.2L-.3 50.4L9.1 46.6L10.1 47.1L28.1 137.7|-1.329 .009 1.894 1.704 31.4 172.3|D|.17;77.4 117.1L35.4 36.4L36.6 35.6L106.6 105.6L106.3 106.7L78.3 117.5|1.925 -.571 .515 2.179 39.5 194.9|d|.23;150.7 150L150.7 199.8L149.5 200.3L99.7 150.5L100.2 149.3L150 149.3|1.075 -1.928 1.768 1.339 -135.9 310.8|d|.08;96.7 260L56.4 191.9L57.5 191L109 242.5L109 243.4L97.9 260.1|1.538 1.309 1.321 -1.884 -103.1 594.6|D|.21;57.2 190.9L127.4 214.4L127.8 215.4L109 243.4L108 243.5L56.5 192|1.148 .99 1.711 -1.565 -155.6 551.7|D|.43;56.6 190.9L84.6 172.3L85.5 172.3L127.7 214.5L126.9 215.7L56.8 192.2|1.192 1.041 1.579 -1.717 -132.8 577.8|D|.41;77.5 117.2L26.2 40.4L26.5 39.4L35.8 35.4L36.7 35.7L78.7 116.5|2.26 .213 .341 1.772 33.7 181.4|d|.23;40 203.3L-.3 183.6L0 182.3L36.4 182.3L37.1 182.9L41 202.5|-1.838 .312 -.195 -2.282 338.8 713.1|d|.3;97.5 259L117.1 262.9L117.7 263.6L117.7 300L116.4 300.3L96.7 260|.094 2.177 -2.155 .441 940.2 -93.8|d|.18;117.1 262.9L160.3 271.5L160.5 272.8L117.4 300.6L116.3 300L116.3 263.6|.079 2.059 -2.155 .441 941.9 -80|d|.25;160.8 272.4L150.7 300.2L150 300.7L117 300.7L116.6 299.4L159.8 271.6|.185 2.091 -1.991 .491 880.3 -98.8|d|.24;162.1 242.6L160.8 272.2L160 272.9L116.9 264.3L116.7 263L161.1 242|-.761 2.077 2.07 .349 -73.5 -57.7|D|.2;96.7 259.3L107.9 242.6L108.7 242.4L123.3 248.4L123.3 249.7L97.6 260.3|-1.697 1.461 -.84 -1.784 773.1 553.7|d|.27;122.8 249.7L108.2 243.7L107.9 242.6L126.6 214.6L127.9 215.1L123.7 249.1|-1.908 1.288 -.331 -1.366 672.3 471.1|d|.56;87.3 264.6L57.3 277L56.5 276.9L23.1 243.5L23.8 242.3L87.2 263.3|1.116 1.052 1.848 -1.549 -196.7 534.6|D|.44;149.7 237.3L181.1 220.2L181.9 221.2L161.9 243.1L161.2 243.2L149.7 238.5|.499 1.322 -2.234 .928 767.2 -76.3|d|.52;122.3 249L126.5 214.9L127.7 214.5L150.5 237.4L150.3 238.5L123.3 249.7|-1.775 1.424 -.315 -1.35 651.8 450.2|d|.58;149.3 237.9L149.3 199.8L150.4 199.2L181.8 220.2L181.8 221.4L150.3 238.5|.747 1.583 -1.779 1.407 621.8 -229.4|d|.38;28 138.2L.6 183.4L-.7 183L-.7 150L-.3 149.4L27.1 137.2|-1.813 .496 -.058 -2.178 313.7 693.9|d|.33;36.4 183.7L0 183.7L-.6 182.6L26.8 137.4L28.1 137.7L37.1 182.9|-1.838 .312 -.074 -2.29 316.6 714.4|d|.3;40.8 202.2L97.8 259.2L97.6 260.3L87.3 264.6L86.4 264.4L39.8 203.1|.957 .902 1.929 -1.434 -204.4 517.3|D|.5;98 259.4L117.6 299.7L117 300.7L87 300.7L86.3 299.8L96.7 259.5|-.538 1.75 -1.847 .649 921.6 -106.3|d|.62;-.7 213L-.7 183L.3 182.4L40.6 202L40.5 203.3L.2 213.7|-2.203 .062 .552 -1.77 202 619.3|d|.5;98 259.9L87.7 300.2L86.3 300L86.3 264L86.7 263.3L97.1 259|-.616 1.767 -1.867 .654 934.5 -109|d|.62;24.1 242.5L57.5 275.9L57.3 277L27.3 289.5L26.3 288.9L22.9 243.1|1.32 1.281 1.643 -1.779 -151.8 585|D|.33;57 300.7L27 300.7L26.3 300L26.3 288.8L27.2 288.2L57.3 299.3|-.14 2.301 -1.907 .552 912.8 -115.6|d|.42;26.7 288.2L56.7 275.7L57.7 276.4L57.7 300L56.8 300.7L26.8 289.5|-.145 2.275 -1.894 .62 909.3 -134.6|d|.41;56.7 275.7L86.7 263.3L87.7 264L87.7 300L86.6 300.6L56.6 276.9|-.423 1.964 -1.867 .654 917.6 -126.2|d|.53;87 300.7L57 300.7L56.3 300L56.3 276.4L57.4 275.8L87.4 299.4|-.401 1.99 -1.894 .62 923.9 -118.4|d|.54;11.2 273.7L0 273.7L-.7 273L-.7 243L.7 242.8L11.8 272.8|-2.308 .099 .151 -2.32 295.5 745.5|d|.3;-.7 299.7L10.5 272.7L11.7 272.5L27.5 288.3L27.3 289.5L.3 300.6|1.607 1.461 1.398 -1.924 -88.9 622.1|D|.19;-.3 299.4L26.7 288.2L27.7 288.8L27.7 300L27 300.7L0 300.7|.238 2.487 -1.907 .552 902.6 -120.6|d|.25;-.7 300L-.7 273L0 272.3L11.2 272.3L11.8 273.3L.7 300.3|-2.308 .099 -.223 -2.488 397.6 791.4|d|.14;0 242.3L23.6 242.3L24.3 243.3L11.8 273.3L10.5 273.3L-.7 243.2|-2.266 .057 .135 -2.305 299.3 741.7|d|.3;23.6 243.7L0 243.7L-.7 243L-.7 213L.6 212.6L24.2 242.6|-2.266 .057 .415 -2.019 231.2 672.3|d|.42;41 202.9L36.7 213.3L36 213.7L0 213.7L-.2 212.3L40.1 202|-2.214 .047 .508 -1.829 211.3 631.7|d|.5;0 212.3L36 212.3L36.7 213.3L24.3 243.3L23.1 243.4L-.6 213.4|-2.214 .047 .374 -2.011 239.9 670.6|d|.42;58 138.9L37 183.3L35.7 183.1L26.7 137.9L27.4 137.1L57.4 137.9|1.815 -1.192 -.8 -1.99 316.5 714.4|D|.23;61.5 150.3L56.8 138.8L56.9 138.1L77.5 116.3L78.7 117.1L62.8 150.3|-1.734 -.299 1.106 -1.887 256.1 648.7|d|.52;50.3 176.7L61.5 149.7L62.6 149.5L85.5 172.3L85 173.5L51 177.7|-1.158 1.812 -2.032 -.831 691.1 359.2|d|.3;39.6 202.8L35.7 183.1L36.1 182.3L50.7 176.3L51.6 177.2L41 202.9|2.086 -.992 -.976 -2.023 338.8 713.1|D|.17;39.7 202.4L50.3 176.7L51.6 176.7L57.6 191.3L57.4 192.1L40.7 203.3|-.666 2.264 -2.115 -.675 680.7 308.5|d|.19;50.9 176.3L84.9 172.1L85.4 173.4L57.4 192.1L56.4 191.8L50.3 177.2|-1.144 1.852 -1.917 -.504 670.1 299.3|d|.44;62.1 149.3L100.2 149.3L100.8 150.4L85.5 173.2L84.5 173.3L61.6 150.5|-2.029 -.753 -1.161 1.734 614.5 133.8|D|.3;61.5 149.7L77.4 116.5L78.6 116.4L100.8 149.6L100.2 150.7L62.1 150.7|-2.029 -.753 .964 -2.104 295.8 709.6|d|.22";
      const tones = { l: "#fde8e4", d: "#1f0301", D: "#6c170b" };
      return (
        <div style={{ display: "flex", width: 480, height: 460, borderRadius: 48, overflow: "hidden" }}>
          <svg width={480} height={460} viewBox="0 0 480 460">
            <defs>
              <pattern id="waves" width={42.35} height={21.18} patternUnits="userSpaceOnUse">
                <path d="M0 21.18a21.18 21.18 0 0 1 42.35 0M6.9 21.18a14.3 14.3 0 0 1 28.6 0M13.8 21.18a7.4 7.4 0 0 1 14.8 0" fill="none" stroke="#e2593f" strokeWidth={1.6} />
              </pattern>
              <g id="print">
                <path d="M0 0H300V300H0Z" fill="#cf3520" />
                <path d="M0 0H300V300H0Z" fill="url(#waves)" />
              </g>
              {facets.split(";").map((facet, i) => <clipPath key={i} id={`f${i}`}><path d={`M${facet.split("|")[0]}Z`} /></clipPath>)}
            </defs>
            <rect width={480} height={460} fill="#c9e4f4" />
            <g transform="translate(240 236) rotate(14) scale(1.18) translate(-150 -150)">
              <path d="M0 0H300V300H0Z" fill="#eef8fe" />
              <path d="M0 0L202.7 40.3M0 0L150 62.1M0 0L150 100.2M0 0L300 300M0 0L100.2 150M0 0L62.1 150M0 0L40.3 202.7M300 0L237.9 150M300 0L150 62.1M300 300L150 237.9M300 300L150 199.8M300 300L199.8 150M300 300L237.9 150M300 300L259.7 97.3M300 300L97.3 259.7M0 300L62.1 150M0 300L150 237.9M150 62.1L150 237.9M62.1 150L237.9 150M40.3 202.7L85 172.8M202.7 40.3L172.8 85M97.3 259.7L127.2 215M259.7 97.3L215 127.2M62.1 150L150 237.9M150 62.1L237.9 150M181.4 220.8L161.4 242.6M242.6 161.4L220.8 181.4M78.1 116.8L57.4 138.6M27.4 137.8L57.4 138.6M19.5 47.1L26.7 40M9.4 47.2L19.5 47.1M138.6 57.4L137.8 27.4M138.6 57.4L116.8 78.1M47.1 19.5L47.2 9.4M40 26.7L47.1 19.5M161.4 242.6L160.1 272.2M272.2 160.1L242.6 161.4M0 51L9.4 47.2M27.4 137.8L0 150M47.2 9.4L51 0M137.8 27.4L150 0M160.1 272.2L150 300M300 150L272.2 160.1M150 199.8L127.2 215M85 172.8L100.2 150M26.7 40L36.1 36.1M106.1 106.1L78.1 116.8M150 100.2L172.8 85M36.1 36.1L40 26.7M116.8 78.1L106.1 106.1M193.9 193.9L181.4 220.8M215 127.2L199.8 150M220.8 181.4L193.9 193.9" fill="none" stroke="#8abbd9" strokeWidth={1.6} />
            </g>
            {facets.split(";").map((facet, i) => {
              const [, matrix, tone, amount] = facet.split("|") as [string, string, keyof typeof tones, string];
              return (
                <g key={i} transform={`matrix(${matrix})`} clipPath={`url(#f${i})`}>
                  {tone === "D" ? <path d="M0 0H300V300H0Z" fill="#fce1dc" /> : <use href="#print" />}
                  <path d="M-9 -9H309V309H-9Z" fill={tones[tone]} opacity={amount} />
                </g>
              );
            })}
          </svg>
        </div>
      );
    }
    case "milky-way": {
      // The component's sky, cut from the middle of the band: light torn into clouds by noise, with dust in front that reddens it.
      // Written as a string, because Satori drops `color-interpolation-filters` and the noise comes out wrong without it.
      const colors = { clouds: "#9092a8", core: "#ead8b8", arms: "#9fb6ea", white: "#fff8ec", gas: "#f08db4", pale: "#ffe9ee", red: "#e0553c", amber: "#c98a4a", blue: "#5b8bd6" };
      type Light = [color: keyof typeof colors, x: number, y: number, rx: number, ry: number, opacity: number];
      const haze: Light[] = [["clouds", 0, 8, 770, 290, 0.56], ["core", 0, -14, 380, 260, 0.62]];
      const light: Light[] = [
        ["clouds", 0, 8, 640, 150, 0.78], ["core", 10, -44, 260, 160, 0.6], ["core", -240, 44, 350, 74, 0.7], ["core", 250, 38, 340, 70, 0.7], ["arms", -430, 14, 180, 92, 0.4], ["clouds", 420, 4, 190, 104, 0.5],
        ["white", 6, 52, 330, 96, 0.95], ["white", 16, 54, 170, 56, 0.95], ["white", 30, -50, 190, 90, 0.6], ["white", -150, 58, 130, 36, 0.5], ["white", 170, 42, 120, 34, 0.5],
      ];
      const nebulae: Light[] = [
        ["gas", -150, 16, 29, 20, 0.95], ["pale", -150, 16, 10, 7, 0.66], ["gas", -122, -6, 17, 14, 0.8], ["gas", 118, 10, 41, 29, 0.5], ["gas", -252, 24, 19, 14, 0.6], ["red", 198, 20, 13, 9, 0.85], ["red", 224, 8, 9, 7, 0.7],
        ["amber", 114, -164, 46, 42, 0.7], ["gas", 82, -138, 70, 42, 0.36], ["blue", 140, -196, 40, 44, 0.7], ["blue", 166, -146, 58, 40, 0.36],
      ];
      const dust: Array<[d: string, width: number, depth: number]> = [
        ["M-540 -34C-500 -42 -450 -38 -400 -44S-190 -40 -110 -22", 96, 0.5], ["M-430 -40C-300 -66 -170 -58 -60 -34", 80, 0.42], ["M-560 2C-460 -8 -360 6 -260 0S-90 6 0 4S160 -8 280 -6S440 8 560 0", 38, 0.74], ["M-120 -4C-40 8 60 8 150 -6", 24, 0.55],
        ["M-60 -62C40 -100 120 -92 200 -62", 130, 0.36], ["M-10 -44C60 -60 130 -52 210 -34", 44, 0.32], ["M200 -40C270 -66 350 -60 430 -30S510 -20 550 -22", 56, 0.4], ["M40 -80C70 -100 90 -84 124 -96S160 -120 172 -110", 22, 0.66],
        ["M170 -62C196 -96 184 -128 138 -156", 15, 0.62], ["M-30 -70C-60 -120 -110 -140 -190 -160", 20, 0.4], ["M-60 20C-90 50 -130 66 -190 84", 13, 0.4], ["M100 14C140 44 190 54 250 78", 12, 0.38], ["M-470 4L470 4", 190, 0.15],
      ];
      const falloff = [[0, 1], [0.12, 0.94], [0.25, 0.77], [0.4, 0.52], [0.55, 0.28], [0.7, 0.115], [0.85, 0.025], [1, 0]];
      const area = 'x="-620" y="-400" width="1240" height="800" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB"';
      const glows = (lights: Light[]) => lights.map(([color, x, y, rx, ry, opacity]) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="url(#${color})" fill-opacity="${opacity}"/>`).join("");
      let state = 5;
      const random = () => (state = (state * 16807) % 2147483647) / 2147483647;
      const stars = Array.from({ length: 620 }, (_, i) => `<circle cx="${(random() * 640 - 320).toFixed(1)}" cy="${(random() * 620 - 310).toFixed(1)}" r="${(0.35 + random() ** 9 * 1.5).toFixed(2)}" fill="${["#fff", "#ffe6c6", "#c6d8ff"][i % 3]}" opacity="${(0.4 + random() * 0.6).toFixed(2)}"/>`).join("");
      const sky = `<svg xmlns="http://www.w3.org/2000/svg" width="1372" height="1328" viewBox="-447 -433 894 866"><defs>
        ${Object.entries(colors).map(([name, color]) => `<radialGradient id="${name}">${falloff.map(([at, strength]) => `<stop offset="${at}" stop-color="${color}" stop-opacity="${strength}"/>`).join("")}</radialGradient>`).join("")}
        <filter id="torn" ${area}><feTurbulence type="fractalNoise" baseFrequency="0.006 0.0085" numOctaves="6" seed="8" result="noise"/><feDisplacementMap in="SourceGraphic" in2="noise" scale="80" xChannelSelector="R" yChannelSelector="G"/></filter>
        <filter id="wisps" ${area}><feTurbulence type="fractalNoise" baseFrequency="0.028" numOctaves="5" seed="5" result="noise"/><feDisplacementMap in="SourceGraphic" in2="noise" scale="40" xChannelSelector="R" yChannelSelector="G" result="torn"/><feColorMatrix in="noise" values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 3 0 -0.6"/><feComposite in="torn" operator="in"/></filter>
        <filter id="dust" ${area}><feGaussianBlur stdDeviation="20" result="soft"/><feTurbulence type="fractalNoise" baseFrequency="0.0078 0.011" numOctaves="8" seed="21" result="noise"/><feDisplacementMap in="soft" in2="noise" scale="130" xChannelSelector="R" yChannelSelector="G" result="torn"/><feColorMatrix in="noise" values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 4.4 0 -1.7" result="patches"/><feTurbulence type="turbulence" baseFrequency="0.017 0.024" numOctaves="7" seed="4" result="fine"/><feDisplacementMap in="fine" in2="noise" scale="66" xChannelSelector="G" yChannelSelector="B" result="bent"/><feColorMatrix in="bent" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -5.2 0 0 0 1.42" result="veins"/><feComposite in="torn" in2="patches" operator="arithmetic" k1="0.95" k2="0.13" k3="0" k4="0" result="thin"/><feComposite in="torn" in2="veins" operator="arithmetic" k1="0.82" k2="0" k3="0" k4="0" result="thick"/><feComposite in="thick" in2="thin" operator="arithmetic" k1="0" k2="1" k3="1" k4="0"/><feColorMatrix values="0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 0 0 1"/><feComponentTransfer><feFuncR type="table" tableValues="1 .93 .81 .65 .46 .3 .2"/><feFuncG type="table" tableValues="1 .87 .67 .46 .3 .21 .16"/><feFuncB type="table" tableValues="1 .78 .48 .28 .19 .16 .15"/></feComponentTransfer></filter>
        </defs><rect x="-447" y="-433" width="894" height="866" fill="#090c17"/><g transform="rotate(-34) translate(20 0)">${glows(haze)}<g filter="url(#torn)">${glows(light)}</g>
        <g filter="url(#dust)" fill="none" stroke="#000" stroke-linecap="round" style="mix-blend-mode:multiply">${dust.map(([d, width, depth]) => `<path d="${d}" stroke-width="${width}" stroke-opacity="${depth}"/>`).join("")}</g>
        <g filter="url(#wisps)" style="mix-blend-mode:screen">${glows(nebulae)}</g></g>${stars}</svg>`;
      return (
        <div style={{ display: "flex", position: "relative", width: 480, height: 460, borderRadius: 48, overflow: "hidden" }}>
          {/* Larger than its frame, because the noise can't pull in light from outside the picture. */}
          <img alt="" src={`data:image/svg+xml,${encodeURIComponent(sky)}`} width={686} height={664} style={{ position: "absolute", left: -103, top: -102 }} />
        </div>
      );
    }
    case "guilloche": {
      const rings = Array.from({ length: 24 }, (_, i) => {
        const d = Array.from({ length: 361 }, (_, j) => {
          const a = j * Math.PI / 180;
          const r = 137 + i * 1.65 + 42 * Math.cos(12 * a + i * .24);
          return `${j ? "L" : "M"}${(240 + r * Math.cos(a)).toFixed(1)} ${(230 + r * Math.sin(a)).toFixed(1)}`;
        }).join("");
        return <path key={i} d={d} stroke={i % 4 ? "#e5b461" : "#fff2b4"} strokeWidth="1.2" fill="none" />;
      });
      return (
        <div style={{ display: "flex", width: 480, height: 460, borderRadius: 48, overflow: "hidden" }}>
          <svg width={480} height={460} viewBox="0 0 480 460">
            <rect width={480} height={460} fill="#003328" />
            {rings}
            <circle cx="240" cy="230" r="108" fill="#00251e" stroke="#ebb967" strokeWidth="3" />
            <circle cx="240" cy="230" r="101" fill="none" stroke="#ebb967" strokeDasharray="2 4" strokeWidth="2" />
            {[8, 5, 1.5].map((size) => (
              <path key={size} transform="translate(178 166)" fill="none" stroke={size === 5 ? "#00251e" : "#fff3b6"} strokeWidth={size}
                d="M112 1V46H98Q89 15 68 15Q43 15 43 64Q43 114 65 114Q77 114 77 102V83Q77 73 63 73V61H124V73Q114 73 114 83V117Q91 130 62 130Q0 130 0 64Q0 -2 62 -2Q79 -2 95 6L102 1Z" />
            ))}
          </svg>
        </div>
      );
    }
    case "nebula": {
      // The component's halo in its first frame: white light drawn once in red, once in green and once in blue.
      const glow = (t: number) => (1 - t * t) ** 3;
      const ring = (t: number) => (1 - (1 - Math.exp(-(((t - 0.62) / (t < 0.62 ? 0.1 : 0.155)) ** 2))) ** 1.5) * (1 - t ** 8);
      const tones = [[255, 255, 255], [47, 116, 232], [255, 122, 112]] as const;
      const places = [
        ["188.8 9.5 -11.9 237.4 516.7 276.7", "234 11.7 -15.6 311.9 516.7 316.7"],
        ["189 0 0 237.7 493.8 279", "225.8 0 0 319.5 493.8 319"],
        ["188.8 -9.5 11.9 237.4 483.3 258.5", "217.1 -10.9 16.3 326.3 483.3 298.5"],
      ] as const;
      return (
        <div style={{ display: "flex", width: 480, height: 460, borderRadius: 48, overflow: "hidden" }}>
          <svg width={480} height={460} viewBox="187 0 626 600">
            <defs>
              {places.flatMap((_, i) => [...tones, "ring" as const].map((tone, kind) => (
                <radialGradient key={`${i}${kind}`} id={`n${kind}${i}`}>
                  {Array.from({ length: 21 }, (_, k) => k / 20).map((t) => (
                    <stop key={t} offset={t} stopColor={["#f00", "#0f0", "#00f"][i]} stopOpacity={tone === "ring" ? ring(t) : (glow(t) * tone[i]!) / 255} />
                  ))}
                </radialGradient>
              )))}
              <radialGradient id="flare">
                <stop offset="0" stopColor="#fff" />
                <stop offset="0.16" stopColor="#fff" stopOpacity={0.9} />
                <stop offset="0.4" stopColor="#ffe9d6" stopOpacity={0.28} />
                <stop offset="1" stopColor="#ffd9b8" stopOpacity={0} />
              </radialGradient>
            </defs>
            <rect x={187} width={626} height={600} fill="#101118" />
            {places.map(([beam, edge], i) => (
              <g key={i} style={{ mixBlendMode: "screen" }}>
                <circle r="1" fill={`url(#n1${i})`} transform="matrix(780 0 0 330 500 307.6)" opacity={0.95} />
                <circle r="1" fill={`url(#n1${i})`} transform={`matrix(${beam})`} opacity={0.9} />
                <circle r="1" fill={`url(#n3${i})`} transform={`matrix(${edge})`} />
                <circle r="1" fill={`url(#n2${i})`} transform="matrix(153.2 15.4 -13 130.1 500 398.7)" opacity={0.72} />
                <circle r="1" fill={`url(#n0${i})`} transform="matrix(161 0 0 217.9 500 347.2)" opacity={0.42} />
              </g>
            ))}
            <g fill="url(#flare)" transform="translate(500 300) rotate(5) scale(48)">
              <circle r="0.5" opacity={0.6} />
              <circle r="0.17" />
              <ellipse rx="1" ry="0.03" />
              <ellipse rx="0.03" ry="1.25" />
            </g>
          </svg>
        </div>
      );
    }
    case "dither": {
      // The component's dunes, worked out once at a coarser size.
      const colors = ["#6b2d7b", "#f2545b", "#ffb56b", "#fff1c9"];
      const order = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
      const paths = colors.map(() => "");
      for (let y = 0; y < 46; y++) {
        for (let x = 0; x < 48; x++) {
          const depth = y / 21 + 0.42 * Math.sin(x / 15 + 0.9) + 0.16 * Math.sin(x / 7 + y / 20) + 3.2;
          const down = depth % 1;
          const light = (1 - down) ** 1.6 * (0.8 + 0.3 * Math.sin(x / 14 + Math.floor(depth) * 2.4)) * colors.length;
          colors.forEach((_, i) => {
            if (light - i > (order[(y % 4) * 4 + (x % 4)]! + 0.5) / 16) paths[i] += `M${x * 10} ${y * 10}h10v10h-10z`;
          });
        }
      }
      return (
        <div style={{ display: "flex", width: 480, height: 460, borderRadius: 48, overflow: "hidden" }}>
          <svg width={480} height={460} viewBox="0 0 480 460">
            <rect width={480} height={460} fill="#1a0f2e" />
            {colors.map((fill, i) => <path key={fill} fill={fill} d={paths[i]} />)}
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
    case "umbra": {
      // The component's first picture. Written as a string, because Satori drops `color-interpolation-filters`.
      const soft = Array.from({ length: 13 }, (_, i) => [i / 12, (1 - (i / 12) ** 2) ** 3] as const);
      const ease = (a: number, b: number, value: number) => { const t = Math.min(1, Math.max(0, (value - a) / (b - a))); return t * t * t * (t * (t * 6 - 15) + 10); };
      const colors = { sky: "#5c80cc", glow: "#ecc9e8", warm: "#f4dff1", mist: "#9db3e0", pale: "#cbd6ef", blush: "#dac7e8", halo: "#f5e1f2", light: "#ffffff" };
      const patch = (color: keyof typeof colors, x: number, y: number, turn: number, rx: number, ry: number) => `<circle r="1" fill="url(#${color})" transform="translate(${x} ${y}) rotate(${turn}) scale(${rx} ${ry})"/>`;
      // Three gray waves laid over each other, softened, and a table that turns their heights (.15 to .56) into ink. See the component.
      const waves = [[-29.1, 0, 500, 1], [71, -650, 650, 0.487], [9.5, -195, 390, 0.115]] as const;
      const table = (into: number, out: number) => Array.from({ length: 81 }, (_, i) => 0.15 + (0.41 * i) / 80).map((height) => Math.min(1, 1 - ease(0.26 + into, 0.36 + into, height) + ease(0.448 + out, 0.512 + out, height)).toFixed(3)).join(" ");
      const page = 'x="-10" y="-10" width="646" height="620"';
      const picture = `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="920" viewBox="0 0 626 600"><defs>
        ${Object.entries(colors).map(([name, color]) => `<radialGradient id="${name}">${soft.map(([at, strength]) => `<stop offset="${at.toFixed(3)}" stop-color="${color}" stop-opacity="${strength.toFixed(4)}"/>`).join("")}</radialGradient>`).join("")}
        ${waves.map(([turn, start, half], i) => `<linearGradient id="wave${i}" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="1" y2="0" spreadMethod="reflect" gradientTransform="translate(313 300) scale(.768) translate(15.65 -67.96) rotate(${turn}) translate(${start} 0) scale(${half})">${Array.from({ length: 25 }, (_, k) => { const gray = Math.round(127.5 + 127.5 * Math.cos((Math.PI * k) / 24)); return `<stop offset="${(k / 24).toFixed(3)}" stop-color="rgb(${gray},${gray},${gray})"/>`; }).join("")}</linearGradient>`).join("")}
        <filter id="ink" filterUnits="userSpaceOnUse" ${page} color-interpolation-filters="sRGB"><feColorMatrix values="${"2.439 0 0 0 -.3659 ".repeat(3)}0 0 0 1 0"/><feGaussianBlur stdDeviation="6"/><feComponentTransfer><feFuncR type="table" tableValues="${table(-0.0128, -0.0136)}"/><feFuncG type="table" tableValues="${table(-0.0013, 0.0032)}"/><feFuncB type="table" tableValues="${table(0.0128, 0.0072)}"/><feFuncA type="linear" slope="0" intercept="1"/></feComponentTransfer></filter>
        </defs><rect width="626" height="600" fill="${colors.sky}"/>
        <g transform="translate(313 300) scale(.768) rotate(3)">${patch("glow", 0, 0, 28, 640, 320)}${patch("warm", 0, 0, 30, 260, 150)}${patch("mist", 460, -250, 0, 480, 340)}${patch("pale", -420, 300, 0, 560, 360)}${patch("blush", 460, 360, 0, 460, 330)}</g>
        <g style="mix-blend-mode:multiply"><g filter="url(#ink)">${waves.map(([, , , share], i) => `<rect ${page} fill="url(#wave${i})" fill-opacity="${share}"/>`).join("")}</g></g>
        <g transform="translate(313 300) rotate(65) scale(.765)">${patch("halo", 0, 0, 0, 170, 104)}${patch("light", 0, 0, 0, 98, 64)}</g></svg>`;
      return (
        <div style={{ display: "flex", width: 480, height: 460, borderRadius: 48, overflow: "hidden" }}>
          <img alt="" src={`data:image/svg+xml,${encodeURIComponent(picture)}`} width={480} height={460} />
        </div>
      );
    }
    case "ethereal": {
      const light: [number, number, number, number, string][] = [
        [390, 398, 238, 117, "#7869b5"], [249, 211, 307, 167, "#ffbf82"],
        [157, 158, 131, 180, "#f4cce7"], [288, 226, 114, 217, "#f8bdcd"],
        [98, 136, 83, 97, "#fffcc1"], [63, 213, 43, 95, "#fff6c6"],
        [339, 253, 94, 82, "#ffffdf"], [396, 283, 76, 85, "#efbddd"],
        [280, 331, 26, 23, "#fff4ac"], [226, 366, 60, 28, "#ffefc8"],
      ];
      return (
        <div style={{ display: "flex", width: 480, height: 460, borderRadius: 48, overflow: "hidden" }}>
          <svg width={480} height={460} viewBox="0 0 480 460">
            <defs>
              {light.map(([, , , , color], i) => (
                <radialGradient key={i} id={`glint${i}`}>
                  <stop offset="0" stopColor={color} /><stop offset=".38" stopColor={color} stopOpacity=".8" />
                  <stop offset="1" stopColor={color} stopOpacity="0" />
                </radialGradient>
              ))}
            </defs>
            <rect width={480} height={460} fill="#df5d48" />
            {light.map(([x, y, rx, ry], i) => (
              <ellipse key={i} cx={x} cy={y} rx={rx} ry={ry} fill={`url(#glint${i})`} />
            ))}
          </svg>
        </div>
      );
    }
    case "cloudscape": {
      // The component's clouds as bunches of circles. One gradient runs down each bunch so it reads as a single head,
      // and each circle catches the light along its top, which draws the billows.
      // Written as a string, because the gradients are shared by many circles.
      const heads: Array<[top: number, bottom: number, light: string, shade: string, circles: number[][]]> = [
        [105, 390, "#fbdcd0", "#b49ac6", [[92, 272, 56], [150, 165, 52], [198, 156, 46], [116, 214, 56], [240, 214, 56], [180, 222, 74], [286, 260, 48], [308, 310, 52], [150, 290, 72], [232, 282, 72], [118, 270, 40], [214, 196, 34]]],
        [262, 420, "#f9d3c8", "#a794c2", [[388, 306, 40], [426, 324, 36], [358, 340, 42], [456, 362, 40], [402, 352, 56]]],
        [320, 470, "#e8c3cd", "#9d88bd", [[24, 362, 52], [480, 404, 48], [86, 382, 58], [412, 414, 56], [168, 390, 56], [328, 398, 52], [252, 376, 60]]],
        [388, 490, "#c4a5c9", "#8c79ac", [[10, 440, 50], [80, 454, 46], [148, 434, 52], [306, 444, 48], [226, 462, 58], [372, 466, 52], [454, 456, 56]]],
      ];
      const dot = ([x, y, r]: number[], fill: string) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
      const sky = `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="460" viewBox="0 0 480 460"><defs>
        ${heads.map(([top, bottom, light, shade], i) => `<linearGradient id="c${i}" gradientUnits="userSpaceOnUse" x1="0" y1="${top}" x2="0" y2="${bottom}"><stop offset="0" stop-color="${light}"/><stop offset="1" stop-color="${shade}"/></linearGradient><linearGradient id="l${i}" x1=".68" y1="0" x2=".4" y2=".72"><stop offset="0" stop-color="${i < 2 ? "#fdecd4" : light}" stop-opacity="1"/><stop offset=".35" stop-color="${light}" stop-opacity=".6"/><stop offset="1" stop-color="${light}" stop-opacity="0"/></linearGradient>`).join("")}
        </defs><rect width="480" height="460" fill="#665b95"/>
        ${[[40, 70, 2], [96, 134, 1.4], [330, 90, 2.4], [414, 168, 1.6], [356, 224, 2], [452, 252, 1.4], [30, 196, 1.6], [274, 140, 1.2]].map((star) => dot(star, "#fdecd4")).join("")}
        ${heads.map(([, , , , circles], i) => circles.map((c) => dot(c, `url(#c${i})`) + dot(c, `url(#l${i})`)).join("")).join("")}
        </svg>`;
      return (
        <div style={{ display: "flex", width: 480, height: 460, borderRadius: 48, overflow: "hidden" }}>
          <img alt="" src={`data:image/svg+xml,${encodeURIComponent(sky)}`} width={480} height={460} />
        </div>
      );
    }
    case "hedgerow":
      return (
        <div style={{ display: "flex", width: 480, height: 460, borderRadius: 48, overflow: "hidden" }}>
          <svg width={480} height={460} viewBox="0 0 480 460">
            <rect width="480" height="460" fill="#6da4dc" />
            <path fill="#fdf0de" d="M0 199Q21 167 68 173Q119 174 116 213C189 209 187 235 112 231Q67 240 213 245Q258 249 213 262L272 270L353 257Q372 246 269 258Q237 253 322 237C340 190 379 214 382 235Q415 208 447 239L480 243V460H0Z M46 145Q95 132 137 159Q92 150 46 154Z" />
            <path fill="#f48663" d="M0 376L31 367L46 373L68 371L181 388L229 374L248 377L282 362L299 366L339 346L357 351L394 339L421 349L458 321L480 332V400H0Z" />
            <path fill="#6da4dc" d="M107 388L93 344L57 323L90 331L68 300L99 328L101 290L109 337L149 305L115 349L127 388Z M43 338L32 324L42 306L39 291L66 276L76 263L101 267L111 260L135 272L142 287L158 295L152 319L142 331L148 346L118 359L99 343L78 359L69 350L43 357Z" />
            <path fill="#adb47b" stroke="#fdf0de" strokeWidth={4} d="M-10 375Q84 378 192 390Q331 364 490 354V470H-10Z" />
            <path fill="#fdf0de" d="M-5 404L101 398L-5 417Z M-5 437L88 409L-5 456Z M181 389L497 368L230 395L460 460H413Z M322 397L492 423V439Z M370 382L480 386V395Z" />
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
