"use client";

import * as React from "react";
import { Grain } from "@/registry/components/shaders/grain";
import { type SceneryProps, useScenery } from "@/registry/lib/scenery";
import { round } from "@/registry/lib/shader";

/*
 * Guilloché keeps the lettering fixed while two concentric sets of cuts
 * counter-rotate inside it. All the roses share just two moving SVG paths.
 */
const inks = {
  emerald: { edge: "#001a17", center: "#084f40", cut: "#00251e", low: "#a26a2c", ink: "#ebb967", high: "#fff3b6" },
  midnight: { edge: "#050f26", center: "#18396a", cut: "#061733", low: "#788eb7", ink: "#cedfff", high: "#fbfdff" },
  paper: { edge: "#cbb28d", center: "#fff1d2", cut: "#f5e5c3", low: "#6d5033", ink: "#281c16", high: "#100e0c" },
};

export interface GuillocheProps extends Omit<SceneryProps, "seed" | "children"> {
  text?: string;
  palette?: keyof typeof inks;
  /** Number of teeth on the rose engine. */
  petals?: number;
  /** Lines in each bundle of nested curves. */
  density?: number;
  /** Show the matching engravings above and below the letters. */
  flourishes?: boolean;
}

// Broad, bracketed serifs with room for a lathe cut. Each glyph shares a
// 128-unit cap height. The last pairs are the centres of the engraved roses.
type Glyph = [width: number, outline: string, ...centres: [number, number][]];
const glyphs: Record<string, Glyph> = {
  A: [134, "M0 128V116Q10 115 14 103L49 0H85L121 105Q125 116 134 116V128H68V116Q83 115 79 104L76 95H39L36 104Q32 116 47 116V128ZM45 78H71L58 37Z", [85,65]],
  B: [118, "M0 0H69Q113 0 113 32Q113 55 88 62Q117 67 117 93Q117 128 69 128H0V116Q13 116 13 106V22Q13 12 0 12ZM50 15V55H56Q75 55 75 35Q75 15 56 15ZM50 70V113H58Q78 113 78 92Q78 70 58 70Z", [32,64],[94,33],[96,94]],
  C: [113, "M108 1V49H94Q87 15 68 15Q43 15 43 64Q43 111 68 111Q90 111 96 82L112 86Q105 130 61 130Q0 130 0 64Q0 -2 61 -2Q79 -2 91 6L97 1Z", [22,64]],
  D: [122, "M0 0H57Q121 0 121 64Q121 128 57 128H0V116Q13 116 13 106V22Q13 12 0 12ZM52 16V112H57Q79 112 79 64Q79 16 57 16Z", [32,64],[100,64]],
  E: [110, "M0 0H108V43H95Q90 16 68 16H52V55H58Q71 55 71 37H83V91H71Q71 71 58 71H52V112H68Q92 112 97 82H110V128H0V116Q13 116 13 106V22Q13 12 0 12Z", [32,64]],
  F: [107, "M0 0H107V44H94Q89 16 67 16H52V56H58Q71 56 71 38H83V93H71Q71 72 58 72H52V105Q52 116 71 116V128H0V116Q13 116 13 106V22Q13 12 0 12Z", [32,64]],
  G: [124, "M112 1V46H98Q89 15 68 15Q43 15 43 64Q43 114 65 114Q77 114 77 102V83Q77 73 63 73V61H124V73Q114 73 114 83V117Q91 130 62 130Q0 130 0 64Q0 -2 62 -2Q79 -2 95 6L102 1Z", [22,64],[95,91]],
  H: [133, "M0 0H63V12Q51 12 51 22V54H82V22Q82 12 70 12V0H133V12Q120 12 120 22V106Q120 116 133 116V128H70V116Q82 116 82 106V73H51V106Q51 116 63 116V128H0V116Q13 116 13 106V22Q13 12 0 12Z", [32,64],[101,64]],
  I: [80, "M0 0H80V13Q61 13 61 26V102Q61 115 80 115V128H0V115Q19 115 19 102V26Q19 13 0 13Z", [40,60]],
  J: [100, "M31 0H100V12Q87 12 87 22V87Q87 130 42 130Q0 130 0 99A19 19 0 1 1 30 115Q48 120 48 96V22Q48 12 31 12Z", [68,63]],
  K: [137, "M0 0H62V12Q50 12 50 22V60L79 25Q90 12 72 12V0H130V12Q115 12 104 25L83 49L119 105Q126 116 137 116V128H69V116Q83 116 77 106L57 74L50 82V106Q50 116 62 116V128H0V116Q13 116 13 106V22Q13 12 0 12Z", [33,64],[91,95]],
  L: [108, "M0 0H70V12Q52 12 52 22V112H66Q89 112 94 78H108V128H0V116Q13 116 13 106V22Q13 12 0 12Z", [32,64]],
  M: [158, "M0 0H56L79 64L101 0H158V13Q145 13 145 24V104Q145 115 158 115V128H94V115Q107 115 107 104V35L75 128H61L30 36V99Q30 115 46 115V128H0V115Q13 115 13 99V24Q13 13 0 13Z", [55,48],[126,77]],
  N: [130, "M0 0H51L98 75V29Q98 13 81 13V0H130V13Q116 13 116 29V128H85L32 44V99Q32 115 49 115V128H0V115Q14 115 14 99V24Q14 13 0 13Z", [65,64]],
  O: [125, "M62 -2C100 -2 125 22 125 64S100 130 62 130S0 106 0 64S24 -2 62 -2ZM62 14C47 14 43 32 43 64S47 114 62 114S82 96 82 64S77 14 62 14Z", [22,64],[103,64]],
  P: [115, "M0 0H67Q114 0 114 39Q114 79 68 79H52V106Q52 116 70 116V128H0V116Q13 116 13 106V22Q13 12 0 12ZM52 15V64H56Q75 64 75 39Q75 15 56 15Z", [32,64],[94,39]],
  Q: [126, "M62 -2C101 -2 124 24 124 63Q124 111 85 124Q107 140 122 126L126 135Q111 158 79 144L48 129Q0 118 0 64C0 22 24 -2 62 -2ZM62 14C47 14 43 33 43 64S47 114 62 114S81 95 81 64S77 14 62 14Z", [22,64],[102,64]],
  R: [129, "M0 0H67Q114 0 114 34Q114 60 84 66Q105 69 109 93L112 105Q115 116 129 116V128H86Q77 124 74 105L71 88Q68 74 56 74H52V106Q52 116 65 116V128H0V116Q13 116 13 106V22Q13 12 0 12ZM52 15V59H56Q75 59 75 37Q75 15 56 15Z", [32,64],[94,36],[91,95]],
  S: [106, "M100 0V42H87Q78 14 51 14Q33 14 33 25Q33 34 63 44Q106 58 106 88Q106 130 54 130Q33 130 18 122L12 128H2V82H15Q25 114 54 114Q72 114 72 102Q72 93 42 82Q0 67 0 40Q0 -2 49 -2Q68 -2 85 6L90 0Z", [53,63]],
  T: [120, "M0 0H120V48H107Q102 16 80 16V103Q80 115 99 115V128H21V115Q40 115 40 103V16Q18 16 13 48H0Z", [60,48]],
  U: [132, "M0 0H68V12Q53 12 53 22V87Q53 110 73 110Q96 110 96 82V30Q96 12 80 12V0H132V12Q116 12 116 30V82Q116 130 67 130Q13 130 13 85V22Q13 12 0 12Z", [33,60]],
  V: [133, "M0 0H68V12Q54 12 58 25L78 91L97 29Q102 12 85 12V0H133V12Q121 12 116 28L82 128H47L13 24Q9 12 0 12Z", [50,64]],
  W: [179, "M0 0H61V12Q48 12 52 26L68 88L87 0H113L136 88L151 28Q155 12 139 12V0H179V12Q170 12 166 28L140 128H105L87 58L70 128H37L10 24Q7 12 0 12Z", [43,64],[111,64]],
  X: [130, "M0 0H68V12Q56 12 62 22L77 45L91 25Q99 12 81 12V0H128V12Q116 12 106 26L86 59L116 105Q123 116 130 116V128H65V116Q78 116 72 105L54 78L37 104Q29 116 48 116V128H0V116Q11 116 21 102L45 64L18 24Q10 12 0 12Z", [65,64]],
  Y: [132, "M0 0H66V12Q52 12 59 25L77 60L94 25Q101 12 84 12V0H132V12Q122 12 113 28L86 77V105Q86 116 103 116V128H29V116Q46 116 46 105V78L15 23Q9 12 0 12Z", [66,83]],
  Z: [109, "M2 0H108V12L46 112H62Q89 112 95 78H109V128H0V116L62 16H48Q21 16 15 48H2Z", [55,64]],
  "0": [109, "M54 -2Q109 -2 109 64Q109 130 54 130Q0 130 0 64Q0 -2 54 -2ZM54 13Q39 13 39 64Q39 115 54 115Q70 115 70 64Q70 13 54 13Z", [20,64],[89,64]],
  "1": [87, "M3 128V114Q26 114 26 101V37H1V23Q29 18 49 0H64V101Q64 114 87 114V128Z", [45,65]],
  "2": [104, "M0 128V107Q65 57 65 33Q65 12 43 12Q31 12 24 19A18 18 0 1 1 1 36Q1 -2 51 -2Q103 -2 103 36Q103 59 58 82L32 96H73Q88 96 90 77H104L100 128Z", [77,52],[57,112]],
  "3": [103, "M20 19A17 17 0 1 1 2 34Q2 -2 49 -2Q99 -2 99 30Q99 51 72 60Q103 66 103 92Q103 130 47 130Q0 130 0 96A17 17 0 1 1 21 113Q28 117 41 117Q63 117 63 93Q63 70 31 70V53Q61 53 61 32Q61 12 41 12Q28 12 20 19Z", [79,36],[82,90]],
  "4": [111, "M0 92V74L59 0H90V74H111V92H90V106Q90 116 106 116V128H36V116Q54 116 54 106V92ZM22 74H54V33Z", [72,75]],
  "5": [104, "M9 0H102L95 29H27L25 49Q39 42 58 42Q104 42 104 84Q104 130 49 130Q0 130 0 97A18 18 0 1 1 25 114Q64 123 64 86Q64 47 19 70L4 65Z", [83,86],[49,15]],
  "6": [107, "M85 14A16 16 0 1 0 104 30Q104 -2 62 -2Q0 -2 0 69Q0 130 55 130Q107 130 107 88Q107 37 39 55Q44 5 85 14ZM40 72Q70 55 70 88Q70 115 55 115Q40 115 40 72Z", [22,68],[88,87]],
  "7": [105, "M3 0H105V16Q65 70 65 128H23Q24 83 79 31H35Q17 31 14 52H0Z", [50,96],[47,16]],
  "8": [107, "M52 -2Q103 -2 103 30Q103 51 81 60Q107 71 107 92Q107 130 53 130Q0 130 0 97Q0 75 26 64Q4 52 4 34Q4 -2 52 -2ZM64 51Q85 12 52 12Q36 12 36 26Q36 37 64 51ZM42 74Q17 116 54 116Q72 116 72 102Q72 89 42 74Z", [54,63]],
  "9": [107, "M22 114A16 16 0 1 0 3 98Q3 130 45 130Q107 130 107 59Q107 -2 52 -2Q0 -2 0 40Q0 91 68 73Q63 123 22 114ZM67 56Q37 73 37 40Q37 13 52 13Q67 13 67 56Z", [85,60],[19,41]],
  " ": [42, ""],
};

function typeset(text: string) {
  const chars = Array.from(text.toUpperCase());
  const letters = chars.map((c) => glyphs[c]);
  const fallback = letters.some((glyph) => !glyph);
  const centres: [number, number][] = [];
  let width = 0;
  const gap = 22;
  const standard: Glyph = [114, "", [57, 64]];
  const outlines = letters.map((glyph) => {
    const [advance, path, ...roses] = fallback || !glyph ? standard : glyph;
    const x = width;
    width += advance + gap;
    for (const [cx, cy] of roses) centres.push([x + cx, cy]);
    return { x, path };
  });
  return { width: width - gap, outlines, centres, fallback };
}

const count = (n: number, min: number, max: number) => Math.min(max, Math.max(min, Math.round(n) || min));
const series = (length: number) => Array.from({ length }, (_, i) => i);

// Interpolate one turn of a rose engine with cubic Hermite segments. The
// tangent includes the angular wobble of the cutting tool as well as its
// radial excursion. The last handle returns to the first without a seam.
function rose(teeth: number, inner: number, outer: number, twist: number) {
  const step = Math.PI * 2 / (teeth * 6);
  const point = (x: number, y: number) => round(x, 2) + " " + round(y, 2);
  let d = "", handle = "";
  for (let i = 0; i <= teeth * 6; i++) {
    const phase = i * step * teeth;
    const c = Math.cos(phase), s = Math.sin(phase);
    const r = inner + (outer - inner) * (.5 + .5 * c);
    const a = i * step + twist * s / teeth;
    const x = r * Math.cos(a), y = r * Math.sin(a);
    const dr = -(outer - inner) * .5 * teeth * s;
    const da = 1 + twist * c;
    const dx = (dr * Math.cos(a) - da * y) * step / 3;
    const dy = (dr * Math.sin(a) + da * x) * step / 3;
    d += (i ? "C" + handle + " " + point(x - dx, y - dy) + " " : "M") + point(x, y);
    handle = point(x + dx, y + dy);
  }
  return d + "Z";
}

function engraving(teeth: number, angle: number, pulse: number) {
  return {
    outer: rose(teeth, 12 + 7 * pulse, 30 + 42 * pulse, -.95 + pulse * 1.85),
    inner: rose(teeth, 4 + 4 * pulse, 17 + 6 * pulse, -.1 + 1.65 * pulse),
    turn: `rotate(${round(angle, 2)})`,
    counter: `rotate(${round(-angle * .74, 2)})`,
  };
}

function Flourish({ id, width, density, sweep }: { id: string; width: number; density: number; sweep: React.Ref<SVGGElement> }) {
  const reach = Math.min(width * .46, 305);
  // Each pair of opposing scrolls runs out to a single point.
  const scroll = series(density + 3).map((i) => {
    const f = i / (density + 2);
    return `M16 0C${28 + round(f * 33)} ${round(45 - f * 79)} 91 ${round(-41 + 58 * f)} 135 0S207 ${round(-17 + 32 * f)} 246 0`;
  }).join("");
  return (
    <g id={id + "flourish"} fill="none" stroke={`url(#${id}foil)`} transform={`translate(${width / 2} 0) scale(${round(reach / 255, 3)})`}>
      <g ref={sweep} id={id + "wing"} strokeWidth=".51">
        <path d={scroll} />
        <path d="M22 -4C55 -46 83 -11 136 -6S208 -18 241 -2M22 4C55 46 83 11 136 6S208 18 241 2" strokeWidth=".85" />
        <path d="M21 0H245" strokeDasharray=".35 3.7" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M246 0L253 -3L260 0L253 3Z" fill="currentColor" />
      </g>
      <use href={`#${id}wing`} transform="scale(-1 1)" />
      <use href={`#${id}wheel`} transform="scale(.44)" stroke={`url(#${id}foil)`} />
    </g>
  );
}

export function Guilloche({
  text = "MINT", palette = "emerald", petals = 9, density = 12, flourishes = true, ...props
}: GuillocheProps) {
  const label = text.trim() || "MINT";
  const { width, outlines, centres, fallback } = React.useMemo(() => typeset(label), [label]);
  const teeth = count(petals, 4, 18);
  const lines = count(density, 5, 20);
  const colors = inks[palette];
  const outer = React.useRef<SVGPathElement>(null);
  const inner = React.useRef<SVGPathElement>(null);
  const wheel = React.useRef<SVGGElement>(null);
  const core = React.useRef<SVGGElement>(null);
  const foil = React.useRef<SVGLinearGradientElement>(null);
  const mesh = React.useRef<SVGPatternElement>(null);
  const weave = React.useRef<SVGPatternElement>(null);
  const sweep = React.useRef<SVGGElement>(null);
  const start = React.useMemo(() => engraving(teeth, 0, .5), [teeth]);
  const scene = useScenery("guilloche", props, ({ time, x, y, weight }) => {
    const turn = weight * (x / scene.width - .5);
    const angle = time * 8 + turn * 126;
    const natural = .5 + .5 * Math.sin(time * .82);
    const spread = natural + weight * .88 * (1 - Math.max(0, Math.min(1, y / 600)) - natural);
    const cuts = engraving(teeth, angle, spread);
    outer.current?.setAttribute("d", cuts.outer);
    inner.current?.setAttribute("d", cuts.inner);
    wheel.current?.setAttribute("transform", cuts.turn);
    core.current?.setAttribute("transform", cuts.counter);
    mesh.current?.setAttribute("patternTransform", `rotate(${round(32 + angle * .29, 2)})`);
    weave.current?.setAttribute("patternTransform", `translate(${round(-angle * .54, 2)} 0)`);
    sweep.current?.setAttribute("transform", `scale(1 ${round(.73 + .54 * spread, 3)})`);
    foil.current?.setAttribute("gradientTransform", `translate(${round(width * (.16 * Math.sin(time * .49) + turn * .74), 2)} 0)`);
  }, 24, 36);
  const { root, id } = scene;
  const href = (name: string) => "#" + id + name;
  const paint = (name: string) => "url(" + href(name) + ")";
  const pad = Math.max(17, Math.round(width * .085));
  const clearance = fallback ? 66 : label.toUpperCase().includes("Q") ? 35 : 16;
  const margin = flourishes ? Math.min(80, Math.round(10 + width * .13)) + clearance : clearance + 6;
  const viewHeight = 128 + 2 * margin;
  const ornament = Math.min(37, Math.round(width * .07)) + clearance;
  const word = fallback ? (
    <text fontFamily="Georgia, 'Times New Roman', serif" fontWeight="900" fontSize="176" textAnchor="middle" x={width / 2} letterSpacing="8" textLength={width} lengthAdjust="spacingAndGlyphs" y="126">
      {label.toUpperCase()}
    </text>
  ) : outlines.map(({ x, path }) => path && <path key={x} transform={`translate(${x} 0)`} d={path} />);
  return (
    <div {...root} style={{
      background: `radial-gradient(ellipse at 48% 43%, ${colors.center}, ${colors.edge} 85%)`,
      ...root.style,
    }}>
      <svg aria-hidden="true" className="pointer-events-none absolute inset-0 size-full" viewBox="-500 -360 1000 720" preserveAspectRatio="xMidYMid slice" fill="none">
        <defs>
          <path id={id + "ripple"} d={rose(16, 303, 372, .35)} />
          <g id={id + "ground"} stroke={colors.ink} strokeWidth=".65">
            {series(42).map((i) => (
              <use key={i} href={href("ripple")} transform={`rotate(${round(.48 * i, 2)}) scale(${round(.58 + i * .013, 3)})`} />
            ))}
          </g>
        </defs>
        <g opacity={palette === "paper" ? .09 : .105}>
          <use href={href("ground")} transform="translate(-162 -523)" />
          <use href={href("ground")} transform="translate(162 523) rotate(180)" />
        </g>
      </svg>
      <svg
        className="relative block size-full" role="img" aria-label={label}
        viewBox={`${-pad} ${-margin} ${width + pad * 2} ${viewHeight}`}
        fill="none" color={colors.ink} strokeLinejoin="round"
      >
        <defs>
          <linearGradient id={id + "foil"} ref={foil} gradientUnits="userSpaceOnUse" x1={-width * .2} x2={width * 1.2} y1="90" y2="0" spreadMethod="reflect">
            {[colors.low, colors.ink, colors.high, colors.ink, colors.low, colors.ink, colors.high, colors.ink, colors.low].map((stop, i) => (
              <stop key={i} offset={i / 8} stopColor={stop} />
            ))}
          </linearGradient>
          <pattern id={id + "hatch"} patternUnits="userSpaceOnUse" width="2" height="2" patternTransform="rotate(35)">
            <path d="M1 0V2" stroke={colors.ink} strokeWidth=".75" />
          </pattern>
          {/* Each repeat has four crossings. Cut a gap under alternate threads. */}
          <pattern ref={mesh} id={id + "mesh"} patternUnits="userSpaceOnUse" width="12" height="12" patternTransform="rotate(32)">
            <path d="M0 3Q3 1 6 3T12 3M0 9Q3 7 6 9T12 9M3 0Q1 3 3 6T3 12M9 0Q7 3 9 6T9 12" stroke={colors.ink} strokeWidth=".55" />
            <path id={id + "over"} d="M0 3Q3 1 6 3M6 9Q9 11 12 9M3 6Q5 9 3 12M9 0Q7 3 9 6" />
            <use href={href("over")} stroke={colors.cut} strokeWidth="2.2" />
            <use href={href("over")} stroke={colors.ink} strokeWidth=".65" />
          </pattern>
          <pattern ref={weave} id={id + "weave"} patternUnits="userSpaceOnUse" width="88" height="72">
            {series(lines).map((i) => {
              const amp = round(12 + i / lines * 46, 2);
              return <path key={i} d={`M0 0q22 ${amp} 44 0t44 0M0 36q22 ${-amp} 44 0t44 0M0 72q22 ${amp} 44 0t44 0`} stroke={colors.ink} strokeWidth=".52" />;
            })}
          </pattern>
          <path ref={outer} id={id + "outer"} d={start.outer} />
          <path ref={inner} id={id + "inner"} d={start.inner} />
          <g id={id + "wheel"}>
            <g ref={wheel} transform={start.turn}>
              {series(lines).map((i) => {
                const f = i / (lines - 1);
                return (
                  <use key={i} href={href("outer")} transform={`rotate(${round(f * 287 / teeth, 2)}) scale(${round(.56 + .44 * f, 3)})`}
                    strokeWidth={i === lines - 1 ? .78 : .49} />
                );
              })}
            </g>
            <circle r="12" fill={colors.cut} strokeWidth=".45" />
            <g ref={core} transform={start.counter}>
              {series(lines).map((i) => (
                <use key={i} href={href("inner")} transform={`rotate(${round(i * 360 / (teeth * lines), 2)})`} strokeWidth=".39" />
              ))}
            </g>
            <circle r="9" strokeWidth=".4" strokeDasharray=".4 1.37" />
            <circle r="3.6" fill={colors.cut} strokeWidth=".8" />
            <path d="M-2 0L0 -2L2 0L0 2Z" fill="currentColor" stroke="none" />
          </g>
          <g id={id + "word"} fillRule="evenodd">{word}</g>
          <mask id={id + "clip"}><use href={href("word")} fill="white" /></mask>
          {flourishes && <Flourish id={id} width={width} density={lines} sweep={sweep} />}
        </defs>
        {flourishes && (
          <>
            <use href={href("flourish")} transform={`translate(0 ${-ornament})`} />
            <use href={href("flourish")} transform={`translate(0 ${128 + ornament}) scale(1 -1)`} />
          </>
        )}
        <g transform="translate(-2 -2)">
          <use href={href("word")} transform="translate(5 6)" stroke={colors.cut} strokeWidth="6" fill={colors.cut} />
          <use href={href("word")} transform="translate(5 6)" stroke={paint("foil")} strokeWidth="4.5" />
          <use href={href("word")} transform="translate(3 4)" stroke={colors.cut} strokeWidth="6" />
          <use href={href("word")} transform="translate(3 4)" stroke={paint("hatch")} strokeWidth="6" />
          <use href={href("word")} fill={colors.cut} stroke={colors.cut} strokeWidth="9" />
          <use href={href("word")} stroke={paint("foil")} strokeWidth="7" />
          <use href={href("word")} stroke={colors.cut} strokeWidth="4.3" />

          <g mask={paint("clip")}>
            <rect x="-2" y="-8" width={width + 4} height="160" fill={paint("mesh")} opacity=".36" />
            <rect width={width} height="128" fill={paint("weave")} opacity=".86" />
            <g stroke={paint("foil")}>
              {centres.map(([x, y], i) => (
                <use key={i} href={href("wheel")} transform={`translate(${x} ${y}) scale(${i % 2 ? -1 : 1} 1)`} />
              ))}
            </g>
          </g>
          <use href={href("word")} stroke={colors.cut} strokeWidth="4" />
          <use href={href("word")} stroke={paint("foil")} strokeWidth="1.65" />
        </g>
      </svg>
      <Grain opacity={palette === "paper" ? .21 : .13} />
    </div>
  );
}
