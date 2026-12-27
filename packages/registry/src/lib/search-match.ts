import type { ReactNode } from "react";

/*
 * Finding things by name, for Search, Command palette and Mentions: which items
 * match what was typed, the best ones first, and which letters matched.
 * Accents and case don't matter ("cafe" finds "Café"), the words can come in
 * any order, and initials work ("tdm" finds "Toggle dark mode").
 */

export interface SearchItem {
  /** Unique, and stable between requests: a record's ID, for example. */
  value: string;
  /** Shown in the list and matched against what people type. */
  label: string;
  /** A second, quieter line. Not matched; use `keywords` for that. */
  supportingText?: ReactNode;
  icon?: ReactNode;
  /** Shown at the end of the row: a date, a count, a badge. */
  trailing?: ReactNode;
  /** Other words that should find it: synonyms, a folder, an email address. */
  keywords?: readonly string[];
  disabled?: boolean;
}

export interface SearchGroup<Item extends SearchItem = SearchItem> {
  label: string;
  items: readonly Item[];
}

/** A flat list, or groups with a heading each. */
export type SearchItems<Item extends SearchItem = SearchItem> = readonly Item[] | readonly SearchGroup<Item>[];

export function isGroup<Item extends SearchItem>(entry: Item | SearchGroup<Item>): entry is SearchGroup<Item> {
  return "items" in entry && !("value" in entry);
}

/** Every item, without its group. */
export function flatten<Item extends SearchItem>(items: SearchItems<Item>): Item[] {
  return (items as ReadonlyArray<Item | SearchGroup<Item>>).flatMap((entry) => (isGroup(entry) ? entry.items : [entry]));
}

/** Without case and accents. Only the marks Latin, Greek and Cyrillic letters carry: in other scripts they are letters. */
const fold = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").normalize("NFC").toLowerCase();

/** Folded text, and where each of its characters sits in the original. */
function foldWithPlaces(text: string) {
  let folded = "";
  const places: number[] = [];
  let place = 0;
  for (const character of text) {
    const plain = fold(character);
    for (let i = 0; i < plain.length; i++) places.push(place);
    folded += plain;
    place += character.length;
  }
  places.push(place);
  return { folded, places };
}

const letter = /[\p{L}\p{N}\p{M}]/u;
const startsWord = (text: string, index: number) => index === 0 || !letter.test(text[index - 1]!);
const wordsOf = (query: string) => fold(query).split(/\s+/).filter(Boolean);

/** Where a word sits best in the text: at the start of a word if it can, else anywhere. -1 when it doesn't. */
function find(text: string, word: string) {
  const first = text.indexOf(word);
  for (let index = first; index !== -1; index = text.indexOf(word, index + 1)) if (startsWord(text, index)) return index;
  return first;
}

/** The places of a text's initials that spell `word`, or null. */
function findInitials(text: string, word: string) {
  if (word.length < 2) return null;
  const starts = Array.from(text, (_, index) => index).filter((index) => letter.test(text[index]!) && startsWord(text, index));
  const at = starts.map((index) => text[index]).join("").indexOf(word);
  return at === -1 ? null : starts.slice(at, at + word.length);
}

function score(item: SearchItem, words: string[]) {
  const label = fold(item.label);
  const keywords = item.keywords?.map(fold) ?? [];
  let total = label.startsWith(words.join(" ")) ? 4 : 0;
  for (const word of words) {
    const index = find(label, word);
    const best = Math.max(
      index === -1 ? 0 : index === 0 ? 5 : startsWord(label, index) ? 4 : 2,
      words.length === 1 && findInitials(label, word) ? 3 : 0,
      ...keywords.map((keyword) => {
        // Only from the start of a word: nobody can see why "he" would find "theme".
        const place = find(keyword, word);
        return place !== -1 && startsWord(keyword, place) ? 1 : 0;
      }),
    );
    // Every word has to be somewhere.
    if (!best) return 0;
    total += best;
  }
  return total;
}

/** The items that match, best first. Groups keep their items and move up with their best one. */
export function rank<Item extends SearchItem>(items: SearchItems<Item>, query: string): SearchItems<Item> {
  const words = wordsOf(query);
  if (!words.length) return items;
  const scored = (list: readonly Item[]) =>
    list
      .map((item) => ({ item, score: score(item, words) }))
      .filter((entry) => entry.score > 0)
      .sort((a, b) => b.score - a.score);

  const [first] = items;
  if (!first || !isGroup<Item>(first)) return scored(items as readonly Item[]).map(({ item }) => item);
  return (items as readonly SearchGroup<Item>[])
    .map((group) => ({ group, matches: scored(group.items) }))
    .filter(({ matches }) => matches.length)
    .sort((a, b) => b.matches[0]!.score - a.matches[0]!.score)
    .map(({ group, matches }) => ({ ...group, items: matches.map(({ item }) => item) }));
}

/** The parts of a label that match, in order: [start, end) pairs. */
export function matchRanges(label: string, query: string): Array<[number, number]> {
  const words = wordsOf(query);
  const { folded, places } = foldWithPlaces(label);
  const found = words.flatMap((word): Array<[number, number]> => {
    const index = find(folded, word);
    if (index !== -1) return [[places[index]!, places[index + word.length]!]];
    return (words.length === 1 ? (findInitials(folded, word) ?? []) : []).map((start) => [places[start]!, places[start + 1]!]);
  });
  const merged: Array<[number, number]> = [];
  for (const [start, end] of found.sort((a, b) => a[0] - b[0])) {
    const last = merged.at(-1);
    if (last && start <= last[1]) last[1] = Math.max(last[1], end);
    else merged.push([start, end]);
  }
  return merged;
}
