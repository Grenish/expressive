"use client";

import * as React from "react";
import { Grain } from "@/registry/components/shaders/grain";
import { useScenery, type SceneryProps } from "@/registry/lib/scenery";

const palettes = {
  coral: {
    top: "#df6157", base: "#df4c30", warm: "#fc984a", cool: "#646dcc", edge: "#db629c",
    mist: "#e4b9e2", blush: "#f7d0da", gold: "#f7ca77", lemon: "#faf6b3", pearl: "#fffdf6",
  },
  iris: {
    top: "#624395", base: "#301858", warm: "#ac58d2", cool: "#1c67d8", edge: "#6964ea",
    mist: "#acbaff", blush: "#f5bbeb", gold: "#fe99b9", lemon: "#ffd7be", pearl: "#fff7ed",
  },
  lagoon: {
    top: "#088c96", base: "#064b73", warm: "#24c2ae", cool: "#39409b", edge: "#318be8",
    mist: "#a3c5fb", blush: "#a4f1ea", gold: "#a3e599", lemon: "#effdab", pearl: "#f2fffa",
  },
};

export interface EtherealProps extends Omit<SceneryProps, "seed"> {
  palette?: keyof typeof palettes;
  /** Strength of the light above the base gradient, from 0 to 1. */
  intensity?: number;
  /** Fine surface noise, from 0 to 1. */
  grain?: number;
}

/** Two sheets of soft, refracted light against a warm color field. */
export function Ethereal({ palette = "coral", intensity = 1, grain = 0.03, children, ...props }: EtherealProps) {
  const veil = React.useRef<SVGSVGElement>(null);
  const glints = React.useRef<SVGSVGElement>(null);
  const { id, width, root } = useScenery("ethereal", intensity > 0 ? props : { ...props, playing: false }, ({ time, x, y, weight }) => {
    // Keep both blurs static. Only the two outer SVG transforms change per frame.
    const dx = (x / width - 0.5) * weight;
    const dy = (y / 600 - 0.5) * weight;
    const drift = Math.sin(time * 0.23);
    const lift = Math.sin(time * 0.31);
    if (veil.current) {
      veil.current.style.transform = `translate3d(${dx * 5 + drift * 2}%, ${dy * 4 - lift * 2}%, 0) scale(${1 + 0.04 * Math.sin(time * 0.18)})`;
    }
    if (glints.current) {
      glints.current.style.transform = `translate3d(${dx * 12 + drift * 3}%, ${dy * 8 + lift * 1.8}%, 0) scale(${1 + 0.07 * Math.sin(time * 0.27)}, ${1 - 0.06 * Math.sin(time * 0.19)})`;
    }
  });
  const { top, base, warm, cool, edge, mist, blush, gold, lemon, pearl } = palettes[palette];
  // Reflect across the diagonal on wide screens, keeping the violet corner
  // at lower right and the small highlights round in both orientations.
  const across = width > 600;
  const flip = across ? "matrix(0 1 1 0 0 0)" : undefined;
  const frame = {
    "aria-hidden": true, viewBox: across ? "0 0 1200 673" : "0 0 673 1200",
    preserveAspectRatio: "none",
  } as const;
  const layer = { ...frame, overflow: "visible", className: "absolute inset-0 size-full motion-safe:will-change-transform" };
  const paint = (name: string) => `url(#${id}${name})`;

  return (
    <div {...root}>
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <svg {...frame} className="absolute inset-0 size-full">
          <defs>
            <linearGradient id={id + "field"} x2=".1" y2="1">
              <stop stopColor={top} /><stop offset=".38" stopColor={top} /><stop offset="1" stopColor={base} />
            </linearGradient>
            {Object.entries({ warm, cool, edge, mist, blush, gold }).map(([name, color]) => (
              <radialGradient key={name} id={id + name}>
                <stop stopColor={color} /><stop offset=".43" stopColor={color} stopOpacity=".72" />
                <stop offset=".8" stopColor={color} stopOpacity=".13" /><stop offset="1" stopColor={color} stopOpacity="0" />
              </radialGradient>
            ))}
          </defs>
          <g transform={flip}>
            <rect width="673" height="1200" fill={paint("field")} />
            <ellipse cx="-48" cy="320" rx="410" ry="560" opacity=".25" fill={paint("blush")} />
            <ellipse cx="598" cy="844" rx="408" ry="382" opacity=".67" fill={paint("edge")} />
            <ellipse rx="387" ry="146" transform="translate(653 935) rotate(-19)" opacity=".66" fill={paint("cool")} />
            <ellipse cx="606" cy="1070" rx="294" ry="336" opacity=".39" fill={paint("cool")} />
            <ellipse cx="713" cy="1225" rx="261" ry="198" opacity=".32" fill={paint("gold")} />
            <ellipse cx="646" cy="526" rx="320" ry="324" fill={paint("edge")} />
            <ellipse cx="558" cy="612" rx="329" ry="291" fill={paint("gold")} />
            <ellipse cx="225" cy="735" rx="350" ry="366" opacity=".61" fill={paint("warm")} />
            <ellipse cx="254" cy="455" rx="422" ry="335" opacity=".65" fill={paint("blush")} />
            <ellipse cx="416" cy="403" rx="204" ry="236" opacity=".78" fill={paint("mist")} />
            <ellipse rx="107" ry="48" transform="translate(51 1205) rotate(-37)" opacity=".58" fill={paint("mist")} />
          </g>
        </svg>
        {intensity > 0 && (
          <div className="absolute inset-0" style={{ opacity: Math.min(1, intensity) }}>
            <svg {...layer} ref={veil}>
              <defs>
                <filter id={id + "diffuse"} x="-25%" y="-25%" width="150%" height="150%" colorInterpolationFilters="sRGB">
                  <feGaussianBlur stdDeviation="25" />
                </filter>
                <linearGradient id={id + "arc"} x1="0" y1=".6" x2="1" y2=".4">
                  <stop stopColor={blush} /><stop offset=".21" stopColor={mist} />
                  <stop offset=".37" stopColor={gold} /><stop offset=".57" stopColor={mist} /><stop offset=".73" stopColor={gold} />
                  <stop offset=".84" stopColor={mist} />
                  <stop offset="1" stopColor={gold} />
                </linearGradient>
                <linearGradient id={id + "flare"} x1=".31" y1="0" x2=".6" y2="1">
                  <stop stopColor={mist} /><stop offset=".3" stopColor={gold} />
                  <stop offset=".6" stopColor={blush} /><stop offset="1" stopColor={warm} stopOpacity=".2" />
                </linearGradient>
              </defs>
              <g transform={flip} filter={paint("diffuse")}>
                <path fill={edge} opacity=".78" d="M254 313Q457 119 579 407C427 286 393 272 254 313Z" />
                <path fill={paint("arc")} opacity=".84" d="M193 338C331 285 343 240 441 262C530 261 515 415 555 430C613 412 625 332 719 440L718 740C583 779 702 420 581 604C509 747 465 521 377 493C329 369 280 314 193 338Z" />
                <path fill={paint("flare")} opacity=".82" d="M3 501C54 391 41 278 98 205Q112 178 166 213Q213 143 234 225C222 321 282 342 241 458C185 542 97 535 131 752C54 642 61 575 3 501Z" />
                <path fill={blush} opacity=".69" d="M188 258C305 352 303 171 370 359C410 472 351 484 463 590L425 703C358 473 297 627 278 388Z" />
                <path fill={gold} opacity=".56" d="M120 930Q128 772 222 805C279 783 322 674 375 720C433 742 458 602 519 555L551 836C405 706 299 893 120 930Z" />
                <path fill={mist} opacity=".64" d="M442 568C549 523 537 657 654 699Q560 719 596 860C481 812 475 641 442 568Z" />
                <path fill={blush} opacity=".59" d="M251 918Q396 886 432 1049L351 1014Z" />
              </g>
            </svg>
            <svg {...layer} ref={glints}>
              <defs>
                <filter id={id + "soft"} x="-25%" y="-25%" width="150%" height="150%" colorInterpolationFilters="sRGB">
                  <feGaussianBlur stdDeviation="12" />
                </filter>
                <linearGradient id={id + "rim"} x1=".32" y1="1" x2=".53" y2="0">
                  <stop stopColor={gold} /><stop offset=".31" stopColor={lemon} />
                  <stop offset=".8" stopColor={pearl} /><stop offset="1" stopColor={mist} />
                </linearGradient>
                <linearGradient id={id + "prism"} x1=".1" y1=".65" x2=".95" y2=".4">
                  <stop stopColor={lemon} /><stop offset=".17" stopColor={lemon} /><stop offset=".48" stopColor={pearl} />
                  <stop offset=".67" stopColor={blush} /><stop offset="1" stopColor={mist} />
                </linearGradient>
              </defs>
              <g transform={flip} filter={paint("soft")}>
                <path fill={mist} opacity=".65" d="M-50 180Q52 327-12 352Z" />
                <path fill={paint("rim")} opacity=".79" d="M27 442C39 359 88 349 91 238Q103 192 166 218C198 136 263 231 217 274C185 333 216 390 199 475L110 593C125 508 182 411 85 450Z" />
                <path fill={top} opacity=".47" d="M55 462Q125 415 135 461L101 543Z" />
                <path fill={paint("rim")} opacity=".87" d="M126 743L58 642Q60 576 19 489C7 379 78 479 102 551L64 522C142 654 107 623 126 743Z" />
                <path fill={mist} opacity=".52" d="M61 448Q137 539 109 575Z" />
                <path fill={mist} opacity=".66" d="M289 312Q391 303 390 438Z" />
                <path fill={pearl} opacity=".42" d="M201 200Q256 287 164 310Z M337 343Q393 374 387 422Z M328 438L375 451L357 505Z" />
                <path fill={paint("prism")} opacity=".78" d="M229 316Q282 292 308 264L350 307Q264 353 229 316Z" />
                <path fill={paint("prism")} opacity=".65" d="M380 467Q443 513 461 563Q388 551 380 467Z" />
                <path fill={paint("prism")} opacity=".81" d="M372 724Q452 645 407 567Q523 579 607 696C495 623 561 771 566 838Q483 712 372 724Z" />
                <path fill={pearl} opacity=".86" d="M421 581Q499 562 585 668Z" />
                <path fill={lemon} opacity=".8" d="M306 805L366 715Q364 791 306 805Z" />
                <path fill={lemon} d="M368 853L423 845L405 914Z" />
                <path fill={paint("prism")} d="M255 946C292 896 367 921 392 1002Q348 950 272 971Z" />
              </g>
            </svg>
          </div>
        )}
        {grain > 0 && <Grain opacity={Math.min(1, grain)} />}
      </div>
      {children}
    </div>
  );
}
