"use client";

import * as React from "react";
import { HeartIcon } from "@phosphor-icons/react/ssr";
import { ToggleButton } from "@/registry/components/button";
import { ConnectedButton, ConnectedButtonGroup } from "@/registry/components/button-group";
import { RollingNumber } from "@/registry/components/rolling-number";
import { Slider } from "@/registry/components/slider";

const stats: Array<{ label: string; value: number; format?: Intl.NumberFormatOptions }> = [
  { label: "Tickets sold", value: 48260 },
  { label: "Seats taken", value: 0.974, format: { style: "percent", maximumFractionDigits: 1 } },
  { label: "Songs played", value: 312 },
];

const places = [
  { id: "USD", locale: "en-US", rate: 1, format: { style: "currency", currency: "USD" } },
  { id: "EUR", locale: "de-DE", rate: 0.92, format: { style: "currency", currency: "EUR" } },
  { id: "JPY", locale: "ja-JP", rate: 151, format: { style: "currency", currency: "JPY" } },
  { id: "INR", locale: "en-IN", rate: 84, format: { style: "currency", currency: "INR", maximumFractionDigits: 0 } },
] satisfies Array<{ id: string; locale: string; rate: number; format: Intl.NumberFormatOptions }>;

export function RollingNumberDemo() {
  const [seats, setSeats] = React.useState(12);
  const [yearly, setYearly] = React.useState(false);
  const [liked, setLiked] = React.useState(false);
  const [place, setPlace] = React.useState(places[0]!);
  const [fare, setFare] = React.useState(89);
  return (
    <div className="flex w-full max-w-xl flex-col gap-6">
      <section className="flex flex-col gap-5 rounded-shape-extra-large bg-surface-container-low p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-title-large">Team plan</h3>
          <ConnectedButtonGroup value={[yearly ? "year" : "month"]} onValueChange={(next) => next[0] && setYearly(next[0] === "year")}>
            <ConnectedButton value="month">Monthly</ConnectedButton>
            <ConnectedButton value="year">Yearly</ConnectedButton>
          </ConnectedButtonGroup>
        </div>
        <p className="flex flex-wrap items-baseline gap-x-2">
          <span className="text-display-medium-emphasized">
            <RollingNumber value={yearly ? seats * 9 * 10 : seats * 9} locale="en-US" format={{ style: "currency", currency: "USD", maximumFractionDigits: 0 }} />
          </span>
          <span className="text-body-large text-on-surface-variant">
            a {yearly ? "year" : "month"} for <RollingNumber value={seats} /> people
          </span>
        </p>
        <Slider aria-label="People" value={seats} min={1} max={140} onValueChange={(next) => setSeats(next as number)} />
      </section>

      <dl className="grid gap-2 sm:grid-cols-3">
        {stats.map(({ label, value, format }) => (
          <div key={label} className="flex gap-1 rounded-shape-large bg-secondary-container px-5 py-4 text-on-secondary-container max-sm:items-center max-sm:justify-between max-sm:py-3 sm:flex-col-reverse">
            <dt className="text-body-medium">{label}</dt>
            <dd className="text-headline-medium-emphasized">
              <RollingNumber value={value} startFrom={0} locale="en-US" format={format} />
            </dd>
          </div>
        ))}
      </dl>

      <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
        <div className="flex flex-col gap-4 rounded-shape-large bg-surface-container-low px-5 py-4">
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-body-large">Lisbon to Oslo</span>
            <span className="text-headline-small-emphasized">
              <RollingNumber value={fare * place.rate} locale={place.locale} format={place.format} className="transition-colors spring-effects-default data-[rolling=down]:text-primary data-[rolling=up]:text-error" />
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {places.map((option) => (
              <ToggleButton key={option.id} size="xs" variant="tonal" pressed={option === place} onPressedChange={() => setPlace(option)}>
                {option.id}
              </ToggleButton>
            ))}
            <ToggleButton size="xs" variant="outlined" pressed={fare < 80} onPressedChange={(cheap) => setFare(cheap ? 54 : 89)} className="ms-auto">
              Off season
            </ToggleButton>
          </div>
        </div>
        <div className="flex items-center justify-center gap-3 rounded-shape-large bg-surface-container-low px-6 py-4">
          <ToggleButton size="icon-md" variant="tonal" pressed={liked} onPressedChange={setLiked} aria-label="Like this photo">
            <HeartIcon weight={liked ? "fill" : "bold"} />
          </ToggleButton>
          <span className="min-w-16 text-title-large">
            <RollingNumber value={liked ? 2000 : 1999} locale="en-US" />
          </span>
        </div>
      </div>
    </div>
  );
}
