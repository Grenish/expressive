"use client";

import * as React from "react";

/*
 * Keeps removed items of a list around until their way out has finished:
 *   const rows = useLeaving(files, (file) => file.id);
 *   rows.map(({ item, leaving, ref }) => <li ref={ref} data-leaving={leaving ? "" : undefined} className="transition-opacity data-leaving:opacity-0" />)
 */

interface Row<Item> {
  key: string;
  item: Item;
  leaving: boolean;
}

export function useLeaving<Item>(items: readonly Item[], keyOf: (item: Item) => string) {
  const [rows, setRows] = React.useState<Row<Item>[]>(() => items.map((item) => ({ key: keyOf(item), item, leaving: false })));
  const elements = React.useRef(new Map<string, HTMLElement>());
  const waiting = React.useRef(new Set<string>());

  const here = rows.filter((row) => !row.leaving);
  let shown = rows;
  if (here.length !== items.length || here.some((row, i) => row.item !== items[i])) {
    shown = items.map((item) => ({ key: keyOf(item), item, leaving: false }));
    rows.forEach((row, i) => {
      if (shown.some(({ key }) => key === row.key)) return;
      // After the neighbor it had.
      const before = rows.slice(0, i).reverse().find((other) => shown.some(({ key }) => key === other.key));
      shown.splice(before ? shown.findIndex(({ key }) => key === before.key) + 1 : 0, 0, row.leaving ? row : { ...row, leaving: true });
    });
    setRows(shown);
  }

  React.useEffect(() => {
    for (const { key, leaving } of rows) {
      if (!leaving || waiting.current.has(key)) continue;
      waiting.current.add(key);
      const moving = elements.current.get(key)?.getAnimations?.({ subtree: true }) ?? [];
      // An endless one, like a loader, would keep it here forever.
      const ending = moving.filter((animation) => animation.effect?.getComputedTiming().endTime !== Infinity);
      void Promise.allSettled(ending.map((animation) => animation.finished)).then(() => {
        waiting.current.delete(key);
        setRows((now) => now.filter((row) => row.key !== key || !row.leaving));
      });
    }
  }, [rows]);

  return shown.map((row) => ({
    ...row,
    ref: (element: HTMLElement | null) => {
      if (element) elements.current.set(row.key, element);
      else elements.current.delete(row.key);
    },
  }));
}
