"use client";

import * as React from "react";
import { ArrowCounterClockwiseIcon } from "@phosphor-icons/react/ssr";
import { Button } from "@/registry/components/button";
import { ConnectedButtonGroup, ConnectedButton } from "@/registry/components/button-group";
import { Checkbox } from "@/registry/components/checkbox";
import { FilterChip } from "@/registry/components/chip";
import { TextMarker, type TextMarkerColor, type TextMarkerVariant } from "@/registry/components/text-marker";

const variants: [TextMarkerVariant, string][] = [
  ["highlight", "Highlight"],
  ["underline", "Underline"],
  ["double", "Double"],
  ["wavy", "Wavy"],
  ["dotted", "Dotted"],
  ["circle", "Circle"],
  ["box", "Box"],
  ["brackets", "Brackets"],
  ["burst", "Burst"],
  ["strike", "Strike"],
  ["scribble", "Scribble"],
];
const colors: TextMarkerColor[] = ["primary", "secondary", "tertiary", "error"];

export function TextMarkerDemo() {
  return (
    <div className="flex w-full max-w-3xl flex-col gap-6">
      <Pens />
      <div className="grid gap-6 md:grid-cols-2">
        <Note />
        <div className="flex flex-col gap-6">
          <Packing />
          <Price />
        </div>
      </div>
    </div>
  );
}

function Pens() {
  const [variant, setVariant] = React.useState<TextMarkerVariant>("circle");
  const [color, setColor] = React.useState<TextMarkerColor>("tertiary");
  const [drawn, setDrawn] = React.useState<boolean>();

  // Off the page and back on, a moment later.
  React.useEffect(() => {
    if (drawn !== false) return;
    const timer = setTimeout(setDrawn, 450, true);
    return () => clearTimeout(timer);
  }, [drawn]);

  return (
    <section aria-label="Try the marks" className="flex flex-col items-center gap-8 rounded-shape-extra-large bg-surface-container-low px-4 py-10 sm:px-8">
      <p className="text-center text-headline-large text-balance sm:text-display-medium">
        The quick brown fox jumps over the{" "}
        <TextMarker variant={variant} color={color} drawn={drawn}>
          lazy dog
        </TextMarker>
        .
      </p>
      <div role="group" aria-label="Mark" className="flex flex-wrap justify-center gap-2">
        {variants.map(([name, label]) => (
          <FilterChip key={name} pressed={variant === name} onPressedChange={() => setVariant(name)}>
            {label}
          </FilterChip>
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <ConnectedButtonGroup aria-label="Color" size="xs" value={[color]} onValueChange={([next]) => next && setColor(next as TextMarkerColor)}>
          {colors.map((name) => (
            <ConnectedButton key={name} value={name} className="capitalize max-sm:px-2.5">
              {name}
            </ConnectedButton>
          ))}
        </ConnectedButtonGroup>
        <Button variant="text" size="xs" icon={<ArrowCounterClockwiseIcon weight="bold" />} onClick={() => setDrawn(false)}>
          Draw again
        </Button>
      </div>
    </section>
  );
}

function Note() {
  return (
    <article className="flex flex-col gap-4 rounded-shape-extra-large border border-outline-variant p-6">
      <h3 className="text-title-large">
        Looking after <TextMarker variant="wavy" color="primary">Fernando</TextMarker>
      </h3>
      <p className="text-body-large text-pretty">
        He&rsquo;s a fern, and he&rsquo;s dramatic. Water him{" "}
        <TextMarker variant="circle" color="error" delay={300}>on Sundays</TextMarker>, and only when{" "}
        <TextMarker delay={600}>the soil feels dry as far down as your first knuckle</TextMarker>.
      </p>
      <p className="text-body-large text-pretty">
        No direct sun. The bathroom is fine, <TextMarker variant="underline" color="primary" delay={1100}>he likes the steam</TextMarker>. If the tips turn brown, it isn&rsquo;t your fault. It was like
        that <TextMarker variant="dotted" color="secondary" delay={1400}>before you came</TextMarker>.
      </p>
    </article>
  );
}

const things = ["Passport", "The charger you forgot last time", "A jumper, because you always say you won’t need one"];

function Packing() {
  const [packed, setPacked] = React.useState([true, false, false]);
  return (
    <section aria-label="Packing list" className="flex flex-col gap-2 rounded-shape-extra-large bg-surface-container p-5">
      <h3 className="px-2 text-title-medium">To pack</h3>
      <ul className="flex flex-col">
        {things.map((thing, i) => (
          <li key={thing}>
            <label className="flex cursor-pointer items-start gap-1 text-body-large">
              <Checkbox checked={packed[i]} onCheckedChange={(checked) => setPacked((now) => now.map((was, k) => (k === i ? checked : was)))} />
              <span className="py-2">
                <TextMarker variant="strike" color="primary" drawn={packed[i]}>
                  {thing}
                </TextMarker>
              </span>
            </label>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Price() {
  return (
    <section aria-label="Offer" className="flex flex-wrap items-baseline gap-x-5 gap-y-2 rounded-shape-extra-large bg-surface-container p-6">
      <span className="text-headline-small text-on-surface-variant">
        <span className="sr-only">Was </span>
        <TextMarker variant="scribble" color="error" render={<s className="no-underline" />}>
          $48
        </TextMarker>
      </span>
      <span className="text-display-small">
        <span className="sr-only">Now </span>
        <TextMarker variant="burst" delay={500}>$36</TextMarker>
      </span>
      <span className="text-body-medium text-on-surface-variant">Until Sunday</span>
    </section>
  );
}
