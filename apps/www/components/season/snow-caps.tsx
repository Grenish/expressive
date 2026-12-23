"use client";

import * as React from "react";
import { useReducedMotion } from "@/registry/lib/use-reduced-motion";
import { useSeason } from "@/lib/playground";

/*
 * Snow for the hero's "Expressive", in thousandths of an em from the text's
 * start and baseline. Shaped from Bricolage Grotesque's outlines at weight 800,
 * optical size 96 and -0.009em tracking, which christmas.css pins during the
 * season, so the snow sits on the letters at every size. If the word, font or
 * tracking changes, these no longer fit.
 */
const caps = [
  "M40 -653C38 -660 47 -673 53 -680C60 -687 69 -692 78 -697C87 -702 97 -705 107 -708C116 -711 126 -713 136 -714C146 -716 156 -717 166 -718C177 -719 187 -719 197 -720C207 -720 217 -720 227 -720C237 -720 247 -720 258 -720C268 -720 278 -719 288 -719C298 -718 308 -718 318 -717C328 -716 338 -714 348 -713C358 -711 368 -709 378 -707C388 -705 398 -702 407 -699C417 -696 427 -692 436 -688C445 -684 456 -679 462 -673C469 -667 477 -656 474 -651C471 -646 454 -646 445 -642C435 -639 426 -633 416 -631C407 -628 396 -626 387 -626C377 -626 367 -631 357 -633C347 -634 337 -637 327 -636C317 -635 308 -631 298 -627C289 -624 280 -618 270 -616C260 -615 250 -616 240 -618C230 -620 221 -627 212 -630C202 -632 192 -636 182 -635C172 -635 163 -630 153 -628C143 -625 133 -621 124 -621C114 -621 104 -624 94 -627C85 -631 76 -636 67 -641C58 -645 42 -647 40 -654Z",
  "M882 -518C880 -524 887 -535 893 -541C899 -547 910 -552 919 -556C928 -560 938 -563 948 -565C958 -567 968 -568 978 -568C988 -568 998 -568 1008 -567C1018 -565 1028 -563 1037 -558C1045 -554 1056 -546 1059 -539C1063 -532 1062 -521 1057 -516C1052 -511 1038 -510 1028 -507C1019 -504 1009 -500 999 -498C990 -496 980 -495 970 -495C960 -496 950 -499 940 -501C931 -504 921 -508 912 -511C902 -514 886 -514 883 -519Z",
  "M1317 -497C1313 -501 1315 -512 1318 -520C1320 -529 1328 -538 1333 -546C1339 -555 1346 -563 1353 -569C1360 -576 1369 -582 1377 -587C1386 -592 1396 -595 1406 -596C1416 -598 1426 -598 1436 -597C1446 -597 1457 -595 1466 -592C1475 -588 1484 -583 1492 -577C1500 -571 1507 -563 1513 -555C1519 -547 1525 -538 1529 -529C1534 -520 1542 -507 1540 -501C1539 -496 1527 -497 1519 -496C1510 -494 1498 -492 1489 -493C1479 -494 1470 -499 1460 -503C1451 -507 1443 -515 1434 -517C1424 -519 1414 -516 1405 -513C1395 -510 1387 -502 1377 -500C1368 -498 1357 -501 1347 -501C1337 -500 1323 -494 1318 -497Z",
  "M2141 -491C2137 -495 2140 -507 2144 -515C2147 -523 2155 -532 2162 -540C2168 -548 2175 -555 2183 -562C2190 -569 2198 -576 2207 -581C2216 -586 2225 -591 2235 -594C2244 -597 2254 -599 2265 -601C2275 -602 2285 -602 2295 -602C2305 -601 2316 -601 2326 -598C2336 -596 2345 -593 2354 -588C2363 -583 2372 -577 2379 -570C2387 -563 2394 -555 2400 -547C2406 -539 2414 -528 2415 -521C2416 -513 2414 -506 2408 -502C2401 -499 2387 -500 2377 -499C2367 -498 2357 -494 2347 -495C2337 -495 2327 -500 2318 -503C2308 -507 2299 -514 2290 -516C2280 -517 2269 -516 2259 -514C2250 -511 2241 -504 2231 -501C2222 -498 2212 -495 2202 -494C2192 -493 2181 -497 2171 -497C2161 -496 2146 -489 2141 -492Z",
  "M3153 -501C3150 -507 3157 -521 3162 -530C3166 -539 3172 -547 3179 -555C3186 -563 3194 -569 3202 -575C3210 -581 3219 -586 3228 -590C3238 -594 3248 -596 3257 -598C3267 -600 3278 -601 3288 -602C3298 -602 3308 -602 3318 -601C3328 -601 3338 -600 3348 -597C3358 -595 3368 -592 3377 -588C3387 -585 3396 -580 3404 -575C3413 -569 3421 -563 3429 -556C3436 -550 3443 -542 3450 -535C3456 -527 3463 -518 3467 -510C3471 -501 3479 -486 3475 -482C3472 -479 3456 -489 3447 -490C3437 -492 3426 -490 3416 -490C3406 -491 3396 -491 3386 -493C3376 -495 3367 -500 3358 -504C3348 -507 3339 -513 3330 -515C3320 -517 3309 -517 3300 -515C3290 -513 3281 -508 3271 -504C3262 -501 3252 -496 3243 -494C3233 -493 3222 -494 3212 -495C3202 -495 3192 -498 3182 -499C3172 -500 3156 -496 3153 -502Z",
  "M3593 -694C3590 -700 3599 -715 3604 -724C3609 -734 3616 -743 3624 -750C3632 -756 3642 -761 3652 -764C3662 -766 3674 -766 3684 -764C3694 -761 3705 -756 3713 -750C3721 -743 3727 -734 3732 -725C3737 -716 3746 -700 3743 -695C3741 -689 3725 -693 3715 -691C3705 -689 3694 -685 3683 -684C3673 -683 3662 -683 3651 -684C3641 -685 3630 -689 3620 -690C3610 -692 3596 -689 3593 -694Z",
  "M3781 -521C3779 -528 3787 -541 3794 -548C3800 -555 3811 -560 3820 -563C3830 -567 3840 -567 3850 -568C3861 -569 3871 -568 3881 -567C3891 -566 3902 -565 3911 -561C3920 -558 3931 -553 3938 -547C3945 -540 3956 -528 3954 -522C3952 -516 3936 -514 3927 -511C3917 -507 3907 -503 3898 -501C3888 -498 3878 -495 3868 -495C3858 -495 3847 -497 3837 -500C3827 -502 3818 -505 3808 -509C3799 -513 3783 -515 3781 -522Z",
  "M4373 -479C4371 -484 4379 -499 4383 -508C4387 -517 4393 -526 4399 -534C4404 -542 4411 -550 4418 -557C4425 -564 4433 -571 4442 -576C4450 -581 4459 -586 4469 -589C4478 -593 4488 -595 4498 -597C4508 -598 4518 -599 4528 -599C4538 -599 4548 -599 4558 -597C4568 -596 4578 -593 4587 -590C4597 -586 4606 -581 4614 -576C4622 -570 4630 -564 4637 -556C4644 -549 4653 -541 4656 -533C4660 -525 4663 -514 4658 -510C4654 -506 4638 -510 4628 -509C4618 -507 4609 -502 4599 -502C4589 -501 4579 -502 4569 -504C4559 -506 4550 -512 4540 -514C4531 -516 4520 -517 4511 -515C4501 -514 4492 -507 4483 -503C4474 -498 4466 -492 4457 -488C4448 -485 4437 -483 4427 -482C4418 -481 4406 -480 4397 -480C4388 -479 4375 -475 4373 -480Z",
];

/** Drops one cap, then lets it pile up again. Distances are in thousandths of an em, like the shapes. */
function shake(cap: SVGGElement, delay: number) {
  const side = Math.random() < 0.5 ? -1 : 1;
  const drift = side * (20 + Math.random() * 90);
  const tilt = side * (8 + Math.random() * 22);
  const fall = cap.animate(
    [
      { transform: "none", opacity: 1, easing: "cubic-bezier(.4, 0, .9, .6)" },
      { transform: `translate(${side * 14}px, 26px) rotate(${tilt * 0.2}deg)`, opacity: 1, offset: 0.22, easing: "cubic-bezier(.5, 0, .9, .7)" },
      { opacity: 1, offset: 0.7 },
      { transform: `translate(${drift}px, 1500px) rotate(${tilt}deg) scale(.7)`, opacity: 0 },
    ],
    { duration: 720 + Math.random() * 180, delay, fill: "forwards" },
  );
  const settle = cap.animate(
    [
      { transform: "scale(.5, 0)", opacity: 0 },
      { transform: "scale(.8, .35)", opacity: 1, offset: 0.3 },
      { transform: "none", opacity: 1 },
    ],
    { duration: 3800, delay: delay + 1700 + Math.random() * 900, easing: "ease-out" },
  );
  settle.finished.then(
    () => fall.cancel(),
    () => {},
  );
  return [fall, settle];
}

/**
 * Goes right before the wordmark's text: an empty box that sits on its baseline.
 * Clicking the wordmark shakes the snow off, starting from the pointer.
 */
export function SnowCaps() {
  const { active } = useSeason();
  const reducedMotion = useReducedMotion();
  const rootRef = React.useRef<HTMLSpanElement>(null);

  React.useEffect(() => {
    const root = rootRef.current;
    const wordmark = root?.parentElement;
    if (!root || !wordmark || reducedMotion) return;
    const running = new Map<SVGGElement, Animation[]>();
    const onClick = (event: MouseEvent) => {
      // Dragging over the word to copy it isn't a shake.
      if (!window.getSelection()?.isCollapsed) return;
      for (const cap of root.querySelectorAll<SVGGElement>("g")) {
        if (running.get(cap)?.some((animation) => animation.playState !== "finished")) continue;
        const box = cap.getBoundingClientRect();
        const distance = Math.abs(box.left + box.width / 2 - event.clientX);
        running.set(cap, shake(cap, (distance / wordmark.clientWidth) * 420));
      }
    };
    wordmark.addEventListener("click", onClick);
    return () => {
      wordmark.removeEventListener("click", onClick);
      for (const animation of [...running.values()].flat()) animation.cancel();
    };
  }, [active, reducedMotion]);

  if (!active) return null;
  return (
    <span ref={rootRef} aria-hidden="true" data-md-skip="" className="season-caps">
      <svg viewBox="0 -1000 4800 1000">
        {caps.map((cap) => (
          <g key={cap}>
            <path className="season-caps-edge" d={cap} />
            <path d={cap} />
          </g>
        ))}
      </svg>
    </span>
  );
}
