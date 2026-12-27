"use client";

import * as React from "react";
import { ClockCounterClockwiseIcon, DeviceMobileIcon, EnvelopeSimpleIcon, MapPinIcon, NavigationArrowIcon, SignpostIcon } from "@phosphor-icons/react/ssr";
import { Avatar } from "@/registry/components/avatar";
import { ConnectedButton, ConnectedButtonGroup } from "@/registry/components/button-group";
import { FilterChip } from "@/registry/components/chip";
import { Search, type SearchItem } from "@/registry/components/search";
import { Icon } from "@/components/icons";

/* One component, four places to search. The mail and the people are made up. */

type Container = React.RefObject<HTMLDivElement | null>;

const person = (name: string, email: string): SearchItem => ({
  value: email,
  label: name,
  supportingText: email,
  keywords: [email],
  icon: <Avatar alt={name} size="xs" color="secondary" />,
});
const mail = (value: string, label: string, from: string, trailing: string, tags: string[] = []): SearchItem & { tags: string[] } => ({
  value,
  label,
  supportingText: from,
  keywords: [from, ...tags],
  trailing,
  icon: <Icon name={tags.includes("file") ? "document" : "inbox"} />,
  tags,
});

const people = [person("Amara Okafor", "amara@fern.studio"), person("Jonas Berg", "jonas@northlight.no"), person("Priya Nair", "priya@fern.studio")];
const messages = [
  mail("m1", "Kitchen plans, second draft", "Amara Okafor", "9:12", ["file", "unread"]),
  mail("m2", "Your train to Bergen", "Northlight Travel", "Tue", ["file"]),
  mail("m3", "Re: Tiles for the café", "Priya Nair", "Tue", ["unread"]),
  mail("m4", "Invoice for November", "Jonas Berg", "Dec 2", ["file"]),
  mail("m5", "Dinner on Friday?", "Jonas Berg", "Nov 28"),
];

/** Groups, recent searches before typing, and chips that narrow the results. */
function Mail({ container }: { container: Container }) {
  const [filters, setFilters] = React.useState<string[]>([]);
  const [note, setNote] = React.useState("Try “tiles”, “jb” for a person’s initials, or “cafe” without the accent.");
  const matching = messages.filter(({ tags }) => filters.every((filter) => tags.includes(filter)));
  const chip = (value: string, label: string) => (
    <FilterChip
      pressed={filters.includes(value)}
      onPressedChange={(on) => setFilters(on ? [...filters, value] : filters.filter((filter) => filter !== value))}
    >
      {label}
    </FilterChip>
  );
  return (
    <>
      <Search
        label="Search mail"
        items={filters.length ? matching : [{ label: "Mail", items: matching }, { label: "People", items: people }]}
        suggestions={
          filters.length
            ? matching
            : [{ label: "Recent", items: ["kitchen", "train tickets"].map((label) => ({ value: label, label, icon: <ClockCounterClockwiseIcon weight="bold" /> })) }, { label: "People", items: people }]
        }
        trailing={<Avatar alt="Maya Chen" size="sm" className="mx-1" />}
        onSelect={(item) => setNote(`Opened “${item.label}”.`)}
        onSearch={(query) => setNote(query ? `Every result for “${query}”.` : "All mail.")}
        portalContainer={container}
      >
        <div className="flex gap-2">
          {chip("unread", "Unread")}
          {chip("file", "Has a file")}
        </div>
      </Search>
      <Note>{note}</Note>
    </>
  );
}

const cities = [
  ["Bergen", "Norway"], ["Berlin", "Germany"], ["Bern", "Switzerland"], ["Bogotá", "Colombia"], ["Kathmandu", "Nepal"], ["Kraków", "Poland"], ["Kyoto", "Japan"],
  ["Lagos", "Nigeria"], ["Lisbon", "Portugal"], ["Montréal", "Canada"], ["Nairobi", "Kenya"], ["Pokhara", "Nepal"], ["Porto", "Portugal"], ["Reykjavík", "Iceland"],
  ["São Paulo", "Brazil"], ["Seoul", "South Korea"], ["Zürich", "Switzerland"],
].map(([label, country]) => ({ value: label!, label: label!, supportingText: country, icon: <MapPinIcon weight="bold" /> }));
const plain = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** Results from a server: it does the matching, and takes a moment. */
function Places({ container }: { container: Container }) {
  const [query, setQuery] = React.useState("");
  const [answer, setAnswer] = React.useState<{ query: string; items: SearchItem[] }>({ query: "", items: [] });
  React.useEffect(() => {
    if (!query.trim()) return;
    const timer = window.setTimeout(() => {
      setAnswer({ query, items: cities.filter(({ label, supportingText }) => plain(`${label} ${supportingText}`).includes(plain(query.trim()))).slice(0, 5) });
    }, 600);
    return () => window.clearTimeout(timer);
  }, [query]);
  return (
    <>
      <Search
        label="Search places"
        placeholder="Where to?"
        leadingIcon={<MapPinIcon weight="bold" />}
        value={query}
        onValueChange={setQuery}
        items={answer.items}
        suggestions={[{ value: "here", label: "Use my location", icon: <NavigationArrowIcon weight="bold" /> }]}
        filter={false}
        loading={Boolean(query.trim()) && query !== answer.query}
        emptyText="No city by that name"
        portalContainer={container}
      />
      <Note>Cities load as you type, like they would from a server. Try “nepal”.</Note>
    </>
  );
}

const pages: SearchItem[] = [
  { value: "theming", label: "Theming", href: "/docs/theming", keywords: ["color", "dark mode"] },
  { value: "motion", label: "Motion", href: "/docs/motion", keywords: ["animation", "spring"] },
  { value: "shape", label: "Shape", href: "/docs/components/shape", keywords: ["morph", "flower"] },
  { value: "command-palette", label: "Command palette", href: "/docs/components/command-palette", keywords: ["shortcut"] },
  { value: "combobox", label: "Combobox", href: "/docs/components/combobox", keywords: ["select", "autocomplete"] },
];

/** Small enough for an app bar. Rows are links, and Enter opens the best match. */
function Site({ container }: { container: Container }) {
  return (
    <>
      <div className="flex w-full items-center gap-4 rounded-shape-extra-large bg-surface-container py-2 ps-5 pe-2">
        <span className="flex-1 truncate text-title-medium max-sm:hidden">Fernbook</span>
        <Search label="Search the docs" placeholder="Search" size="sm" shortcut="s" autoHighlight items={pages} className="sm:max-w-72 [&_[data-slot=search-bar]]:bg-surface-container-highest" portalContainer={container} />
      </div>
      <Note>Press S anywhere on this page. Enter opens the highlighted page.</Note>
    </>
  );
}

const recipes = [
  ["Miso aubergine", "35 min"], ["Lemon risotto", "40 min"], ["Dal bhat", "50 min"], ["Shakshuka", "25 min"], ["Pumpkin ramen", "1 h"], ["Tomato galette", "1 h 10"], ["Momo", "1 h 30"],
].map(([label, time]) => ({ value: label!, label: label!, trailing: time }));

/** What phones get on their own, here on every screen. */
function Phone() {
  return (
    <>
      <Search label="Search recipes" view="fullscreen" items={recipes} suggestions={recipes.slice(0, 4)} />
      <Note>Phones get this full-screen view by themselves. Here it’s on for every screen.</Note>
    </>
  );
}

const Note = ({ children }: { children: React.ReactNode }) => (
  <p aria-live="polite" className="px-4 text-body-medium text-on-surface-variant">
    {children}
  </p>
);

const uses = [
  { value: "mail", label: "Mail", icon: <EnvelopeSimpleIcon weight="bold" />, Example: Mail },
  { value: "places", label: "Places", icon: <MapPinIcon weight="bold" />, Example: Places },
  { value: "site", label: "App bar", icon: <SignpostIcon weight="bold" />, Example: Site },
  { value: "phone", label: "Full screen", icon: <DeviceMobileIcon weight="bold" />, Example: Phone },
];

export function SearchDemo() {
  const container = React.useRef<HTMLDivElement>(null);
  const [current, setCurrent] = React.useState("mail");
  const { Example } = uses.find((use) => use.value === current)!;
  return (
    <div ref={container} className="@container mx-auto w-full max-w-xl self-start">
      <div className="flex flex-col items-center gap-8">
        <ConnectedButtonGroup value={[current]} onValueChange={([next]) => next && setCurrent(next)} aria-label="Example">
          {uses.map(({ value, label, icon }) => (
            <ConnectedButton key={value} value={value} aria-label={label}>
              {icon}
              <span className="hidden @lg:inline">{label}</span>
            </ConnectedButton>
          ))}
        </ConnectedButtonGroup>
        <div className="flex min-h-105 w-full flex-col gap-4">
          <Example key={current} container={container} />
        </div>
      </div>
    </div>
  );
}
