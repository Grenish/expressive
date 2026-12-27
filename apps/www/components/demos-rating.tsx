"use client";

import * as React from "react";
import { Rating } from "@/registry/components/rating";

const words = ["Rather not", "It was fine", "Good", "Really good", "Loved it"];

const reviews = [
  { name: "Lemon risotto", rating: 4.7, count: 218 },
  { name: "Miso aubergine", rating: 4.3, count: 96 },
  { name: "Pumpkin ramen", rating: 3.5, count: 41 },
];

export function RatingDemo() {
  const [half, setHalf] = React.useState(3.5);
  return (
    <div className="flex w-full max-w-xl flex-col gap-10">
      <div className="flex flex-col items-center gap-2">
        <p className="text-title-large text-balance">How was the lemon risotto?</p>
        <Rating label="Rate the lemon risotto" size="lg" labels={words} className="flex-col [&>[data-slot=rating-label]]:min-h-6" />
      </div>
      <div className="grid gap-x-8 gap-y-6 sm:grid-cols-2">
        <Use title="Half steps" note={half ? `${half} of 5` : "Not rated"}>
          <Rating label="Rate in half steps" step={0.5} value={half} onValueChange={setHalf} color="secondary" />
        </Use>
        <Use title="Hearts" note="Any shape">
          <Rating label="How much do you like it?" shape="heart" color="error" defaultValue={4} />
        </Use>
        <Use title="Heat" note="Three is hot">
          <Rating label="How spicy?" shape="soft-burst" max={3} color="tertiary" defaultValue={2} />
        </Use>
        <Use title="Energy" note="Out of six">
          <Rating label="How much energy do you have?" shape="cookie-7" max={6} defaultValue={3} />
        </Use>
      </div>
      <ul className="flex flex-col gap-1">
        {reviews.map(({ name, rating, count }) => (
          <li key={name} className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-shape-large bg-surface-container-low px-5 py-3.5">
            <span className="min-w-36 flex-1 truncate text-body-large">{name}</span>
            <span className="flex items-center gap-2 text-body-medium text-on-surface-variant tabular-nums">
              <Rating label={`${name}, average rating`} value={rating} readOnly size="sm" />
              {rating}
              <span className="w-10 text-end">({count})</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Use({ title, note, children }: { title: string; note: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-1">
      <span className="flex w-full items-baseline gap-2 px-1">
        <span className="text-label-large">{title}</span>
        <span className="text-body-small text-on-surface-variant tabular-nums">{note}</span>
      </span>
      {children}
    </div>
  );
}
