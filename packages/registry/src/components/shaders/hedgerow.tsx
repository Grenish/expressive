"use client";

import * as React from "react";
import { useScenery, type SceneryProps } from "@/registry/lib/scenery";
import { round, seededRandom } from "@/registry/lib/shader";

// Four inks. The tree is printed from the same plate as the sky.
const inks = {
  summer: ["#6da4dc", "#fdf0de", "#f48663", "#adb47b"],
  harvest: ["#498d91", "#fff1cf", "#cc543a", "#dea444"],
  dusk: ["#70639e", "#ffddbd", "#e77473", "#635075"],
} as const;

export interface HedgerowProps extends SceneryProps {
  palette?: keyof typeof inks;
  /** Strength of the paper grain, from 0 to 1. */
  grain?: number;
}

// Each impression is a little fan of leaves. Leave openings between them for
// the branches and the paper to show through.
const canopy = [
  [210, 477], [225, 485], [241, 479], [186, 489], [167, 498], [207, 493],
  [251, 500], [277, 501], [153, 516], [183, 518], [202, 510], [226, 513],
  [246, 519], [282, 515], [143, 543], [170, 541], [196, 530], [217, 532],
  [262, 536], [291, 534], [277, 550], [147, 558], [185, 555],
  [217, 559], [253, 567], [279, 579], [143, 585], [170, 578], [194, 577],
  [218, 584], [236, 594], [258, 584], [273, 592], [164, 600], [196, 601],
  [218, 603],
] as const;

// Position and size of the copses along the two hills, from left to right.
const hedges = [
  [1, 617, .38], [30, 616, .52], [58, 618, .34], [86, 618, .2], [112, 621, .36],
  [141, 621, .25], [172, 623, .3], [204, 625, .19], [285, 630, .38], [308, 630, .31],
  [333, 633, .33], [361, 636, .29], [447, 643, .38], [478, 643, .5], [505, 641, .53],
  [535, 641, .66], [570, 639, .52], [609, 637, .52], [652, 635, .52], [693, 632, .41],
  [716, 631, .48], [757, 628, .82], [804, 624, 1.15], [835, 621, 1.22], [875, 619, .93],
  [931, 616, 1.1], [982, 613, 1.52], [1040, 610, 1], [1096, 609, 1.27],
  [1126, 609, 1.8], [1178, 607, 1.35], [1210, 607, 1.12],
] as const;

function foliage(id: string, seed: number, aspect: number) {
  const random = seededRandom(seed);
  const leaves = canopy.map(([x, y], i) => {
    const angle = Math.round(random() * 58 - 29 + (x < 220 ? -38 : 15));
    const size = round(.79 + random() * .4, 2);
    return <use key={i} href={`#${id}sprig`} transform={`translate(${x} ${y}) rotate(${angle}) scale(${size})`} />;
  });
  const bushes = hedges.map(([x, y, size], i) => {
    const sx = round(size * (.96 + random() * .42) * (random() > .5 ? -1 : 1), 2);
    const sy = round(size * Math.min(1, .48 + aspect * .6));
    return <use key={i} href={`#${id}copse`} transform={`translate(${x} ${y}) scale(${sx} ${sy})`} />;
  });
  return { leaves, bushes };
}

/** A four-color landscape with the grain and broken edges of a screen print. */
export function Hedgerow({ palette = "summer", grain = 0.22, children, ...props }: HedgerowProps) {
  const [sky, paper, hedge, field] = inks[palette];
  const clouds = React.useRef<SVGGElement>(null);
  const wisps = React.useRef<SVGGElement>(null);
  const tree = React.useRef<SVGGElement>(null);
  const { id, width, seed, root } = useScenery("hedgerow", props, ({ time, x, y, weight }) => {
    const wind = Math.max(-1, Math.min(1, x / width * 2 - 1)) * weight;
    const lift = Math.max(-1, Math.min(1, y / 300 - 1)) * weight;
    const drift = Math.sin(time * .12) * 28 + wind * 37;
    clouds.current?.setAttribute("transform", `translate(${drift} ${lift * 11})`);
    wisps.current?.setAttribute("transform", `translate(${drift + Math.sin(time * .21) * 13 + wind * 10} ${lift * 14})`);
    const sway = Math.sin(time * 1.4) * .85 + Math.sin(time * 2.3) * .34;
    tree.current?.setAttribute("transform", `skewX(${-sway - wind * 4})`);
  });

  // Keep the horizon in place as the field widens, but give the tree square
  // pixels and a little more room on a portrait cover.
  const aspect = (width / 600) / (1200 / 706);
  const size = Math.min(1, aspect * 2);
  const treeX = Math.max(250, 155 * size / aspect);
  const cloudHeight = Math.min(1, .5 + aspect * .6);
  const { leaves, bushes } = React.useMemo(() => foliage(id, seed, aspect), [id, seed, aspect]);
  // The same small noise tile gives the paper its tooth and breaks up a few cloud edges.
  const texture = `url(#${id}paper)`;
  const opacity = Math.min(1, Math.max(0, grain));
  const dryBrush = { fill: texture, opacity: Math.min(1, opacity * 2.5), style: { mixBlendMode: "screen" } } as const;

  return (
    <div {...root}>
      <svg aria-hidden className="pointer-events-none absolute inset-0 -z-10 size-full" viewBox="0 0 1200 706" preserveAspectRatio="none">
        <defs>
          <path id={id + "sprig"} d="M-16 2l2-6 5 5-4-9 3-1 5 7-2-7 3-3 6 9-2-6 4-3 4 8 1-5 4 2 3 8-6-3 4 8-4 2-5-6 3 7-4 1-4-5 1 5-4 2-4-6 1 4-4-1-5-6 6 2Z M-9 2l-1-4 5 6Z M5 0l-1-5 5 7Z" fillRule="evenodd" />
          <g id={id + "copse"}>
            <path d="M-41 2l9-12 5 3 8-8 4 5 6-5 4 1 7-8 6 3 6-7 7 9 4-3 5 12 6-3 8 14Z" />
            <use href={`#${id}sprig`} transform="translate(-25 -14) rotate(-49) scale(.75)" />
            <use href={`#${id}sprig`} transform="translate(-12 -26) rotate(-27) scale(.64)" />
            <use href={`#${id}sprig`} transform="translate(3 -32) rotate(-4) scale(.7)" />
            <use href={`#${id}sprig`} transform="translate(20 -22) rotate(23) scale(.82)" />
            <use href={`#${id}sprig`} transform="translate(32 -12) rotate(29) scale(.7)" />
            <use href={`#${id}sprig`} transform="translate(-4 -17) rotate(-21) scale(.72)" />
            <path fill={paper} d="M-32-8l3-4 3 2-2 3Z M-21-7l7-5-4 6Z M-11-19l7 1-5 3Z M-6-8l1-4 4 1-2 4Z M3-23l4-4 1 3-4 3Z M8-18l5-2-1 3-6 3Z M16-10l6-5-2 4Z M24-16l1-3 4 4Z" />
          </g>
          <filter id={id + "cut"} colorInterpolationFilters="sRGB">
            <feTurbulence type="fractalNoise" baseFrequency=".46" numOctaves="2" seed={seed} result="leaves" />
            <feDisplacementMap in="SourceGraphic" in2="leaves" scale="3.3" xChannelSelector="R" yChannelSelector="G" />
          </filter>
          <filter id={id + "edge"} colorInterpolationFilters="sRGB">
            <feTurbulence type="fractalNoise" baseFrequency=".35" numOctaves="2" seed={seed} result="fibers" />
            <feDisplacementMap in="SourceGraphic" in2="fibers" scale="2.4" xChannelSelector="R" yChannelSelector="G" />
          </filter>
          <filter id={id + "noise"} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
            <feTurbulence type="fractalNoise" baseFrequency=".59" numOctaves="3" stitchTiles="stitch" />
            <feColorMatrix values="1.6 0 0 0 -.3  1.6 0 0 0 -.3  1.6 0 0 0 -.3  0 0 3 0 -1" />
          </filter>
          <pattern id={id + "paper"} width="192" height="192" patternUnits="userSpaceOnUse" patternTransform={`scale(${round(1 / aspect)} 1)`}>
            <rect width="192" height="192" filter={`url(#${id}noise)`} />
          </pattern>
        </defs>

        <rect width="1200" height="706" fill={sky} />
        <g fill={paper} transform={`translate(0 450) scale(1 ${round(cloudHeight)}) translate(0 -450)`}>
          <g ref={clouds}>
            <path d="M-100 384Q-36 341 34 377C40 333 75 334 117 332C189 328 255 344 248 386Q243 406 258 403
              C312 400 354 404 365 425C376 451 265 431 205 438Q196 439 196 445C244 458 360 454 413 457
              Q428 457 437 452C466 444 522 453 519 476C518 496 449 472 438 487C442 498 493 486 524 506
              Q540 514 555 506Q579 495 605 506C615 488 655 494 691 489L855 473Q872 472 867 464
              C860 448 612 489 616 472C618 460 727 440 758 444C765 404 783 380 819 381Q858 380 866 434
              C915 385 994 413 1004 449C1052 439 1085 462 1084 494Q1127 480 1200 502L1300 489V950H-100Z" />
            <path {...dryBrush} d="M240 360Q255 369 257 394L274 402L297 382L287 403L248 406Z
              M431 487L444 483L460 494L533 502L545 515L442 495Z M650 454L711 438L671 463Z
              M763 423Q781 373 830 381L846 390L801 387Z M950 407Q993 413 1017 448L1002 451Z" />
          </g>
          <g ref={wisps}>
            <path d="M146 293C172 285 291 293 302 331C256 315 214 304 167 309Q143 310 146 293Z
              M342 383C346 368 412 383 406 396Q400 403 356 395Q342 392 342 383Z
              M684 438Q690 423 717 419C720 397 740 394 753 385C752 396 743 402 734 406Q731 411 730 424Q728 432 684 438Z" />
            <path {...dryBrush} d="M107 301L170 300L175 309L129 310L139 307Z M391 384L429 394L403 400Z M653 442L701 428L690 438Z" />
          </g>
        </g>

        <g fill={hedge} filter={`url(#${id}cut)`}>{bushes}</g>
        <g fill={sky} transform={`translate(${round(treeX)} ${round(626 + (treeX - 250) * .065)}) scale(${round(size / aspect)} ${round(size)})`}>
          <g ref={tree}>
            <g transform="translate(-250 -626)" filter={`url(#${id}cut)`}>
              <path d="M239 631C241 603 220 585 201 569L176 544L196 559L179 528L204 562L229 582L201 531L216 549L206 516L226 561L235 574L231 503L238 530L248 489L241 537L243 565L269 504L261 534L289 518L256 542L247 574L271 554L257 573L285 558L249 584L250 600L277 577L260 599L286 592L252 605L261 632Z" />
              <path d="M146 515l48-30-28 22 22 13-26-9Z M146 557l26-3 18-20-15 23Z M210 547l-51 39 24-12 9 17-5-21Z M278 503l4 32-31-43 26 28Z M198 530l22 9 15 20-12-23Z M224 551l-20 15 18-8 11 10Z" />
              {leaves}
              <path fill={paper} d="M254 631L241 594L244 614Z M243 574L237 547L241 586Z M226 555L232 571L230 561Z M241 593L239 584L244 578Z M211 579L219 581L226 588Z M250 548l8-6-5 10Z M257 573l6-7 1 4Z M187 563l9 5-6 1Z M220 521l3 8-6-7Z" />
            </g>
          </g>
        </g>

        <g filter={`url(#${id}edge)`}>
          <path fill={field} stroke={paper} strokeWidth="3" d="M-12 616Q218 620 466 642C703 625 954 607 1212 606V720H-12Z" />
          <path fill={paper} d="M447 641Q819 694 902 717H970Q836 687 544 651Q878 619 1196 609Q831 617 509 645Z
            M736 646L969 623L872 635L1048 630L962 638L1166 648L1104 649L1173 655L921 640L1030 665L847 643L810 646L823 643Z
            M914 624L1210 612V620L1091 619L1164 617Z M960 631L1113 625L1209 629V634L1061 632Z M1029 638L1210 644V654Z
            M769 650L870 666L978 715H951L861 671Z M824 650L914 672L1030 715H1001Z
            M861 648L994 678L1114 716H1078Z M965 661L1090 685L1196 715H1160Z M1095 666L1212 690V700Z M1133 654L1213 663V671Z
            M-12 630L134 637L85 628L230 645L144 640L184 646L99 640L146 649L-12 638Z
            M-12 648L131 653L-12 655Z M-12 671L75 655L-12 681Z M-12 692L99 661L-12 703Z
            M-8 717L95 674L52 706Z M59 716L124 679L88 716Z
            M399 680L528 682L620 688L483 686Z M453 687L649 698L560 698Z M484 696L626 707H562Z" />
        </g>
        <rect width="1200" height="706" fill={texture} opacity={opacity} style={{ mixBlendMode: "overlay" }} />
      </svg>
      {children}
    </div>
  );
}
