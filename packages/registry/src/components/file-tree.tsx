"use client";

import * as React from "react";
import { Ripple } from "@/registry/components/ripple";
import { useComposedRef, useFluidPress } from "@/registry/lib/use-fluid";
import type { MotionProp } from "@/registry/lib/use-motion";
import { cn } from "@/registry/lib/utils";

export interface FileTreeNode {
  /** Stable and unique across the whole tree. */
  id: string;
  name: string;
  /** Omit for files. An empty array represents an empty folder. */
  children?: readonly FileTreeNode[];
  icon?: React.ReactNode;
  /** Non-interactive metadata, e.g. a file size. */
  trailing?: React.ReactNode;
}

export interface FileTreeProps extends Omit<React.ComponentProps<"div">, "children" | "role"> {
  items: readonly FileTreeNode[];
  selectedId?: string | null;
  defaultSelectedId?: string | null;
  onSelectedIdChange?: (id: string, item: FileTreeNode) => void;
  expandedIds?: readonly string[];
  defaultExpandedIds?: readonly string[];
  onExpandedIdsChange?: (ids: string[]) => void;
  onFileOpen?: (item: FileTreeNode) => void;
  empty?: React.ReactNode;
  motion?: MotionProp;
}

interface Row {
  item: FileTreeNode;
  parent?: string;
  depth: number;
  position: number;
  count: number;
  open?: boolean;
}

// Render only visible items. Explicit levels and sibling positions preserve the
// hierarchy for assistive technology when a branch isn't mounted.
function visibleRows(items: readonly FileTreeNode[], expanded: Set<string>) {
  const rows: Row[] = [];
  function visit(nodes: readonly FileTreeNode[], depth: number, parent?: string) {
    nodes.forEach((item, index) => {
      const open = item.children?.length ? expanded.has(item.id) : undefined;
      rows.push({ item, parent, depth, position: index + 1, count: nodes.length, open });
      if (open) visit(item.children!, depth + 1, item.id);
    });
  }
  visit(items, 1);
  return rows;
}

function ItemIcon({ item, open }: Row) {
  if (item.icon != null) return item.icon;
  if (item.children) {
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" className="text-primary">
        <path opacity={open ? 0.55 : 1} d="M2 6a3 3 0 0 1 3-3h5l3 3h6a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3Z" />
        {open && <path d="M2 20 5 11a2 2 0 0 1 2-1.5h15q2 0 1.5 2L21 19q-.5 2-3 2H4q-1.5 0-2-1Z" />}
      </svg>
    );
  }
  const extension = item.name.includes(".") ? item.name.slice(item.name.lastIndexOf(".") + 1).toLowerCase() : "";
  const code = /^(js|jsx|ts|tsx|py|html|css|json|rs|go|vue|svelte)$/.test(extension);
  const image = /^(png|jpe?g|webp|gif|svg|avif)$/.test(extension);
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={code ? "text-tertiary" : "text-on-surface-variant"}
    >
      {code ? (
        <path d="m7 7-5 5 5 5M17 7l5 5-5 5M14 4l-4 16" />
      ) : image ? (
        <>
          <rect x="3" y="3" width="18" height="18" rx="4" />
          <circle cx="9" cy="9" r="1.5" />
          <path d="m4 18 5-5 3 3 4-5 5 5" />
        </>
      ) : (
        <path d="M5 4a2 2 0 0 1 2-2h7l5 5v13a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2ZM14 2v6h5M9 12h6m-6 4h4" />
      )}
    </svg>
  );
}

function TreeRow({
  row,
  active,
  selected,
  motion,
  ...props
}: React.ComponentProps<"div"> & {
  row: Row;
  active: boolean;
  selected: boolean;
  motion?: MotionProp;
}) {
  const ref = React.useRef<HTMLDivElement>(null);
  useFluidPress(ref, motion);
  const { item, depth, open } = row;
  return (
    <div
      {...props}
      ref={ref}
      role="treeitem"
      data-slot="file-tree-item"
      data-active={active ? "" : undefined}
      aria-label={item.name}
      aria-describedby={item.trailing != null ? `${props.id}-detail` : undefined}
      aria-level={depth}
      aria-posinset={row.position}
      aria-setsize={row.count}
      aria-expanded={open}
      aria-selected={selected}
      title={item.name}
      className={cn(
        "state-layer flex min-h-10 cursor-pointer items-center rounded-shape-medium pe-3 ps-2 text-body-medium select-none",
        "transition-colors spring-effects-fast aria-selected:bg-secondary-container aria-selected:text-on-secondary-container aria-selected:font-medium",
        "group-focus-visible/tree:data-active:outline-2 group-focus-visible/tree:data-active:-outline-offset-2 group-focus-visible/tree:data-active:outline-primary",
      )}
    >
      {Array.from({ length: depth - 1 }, (_, index) => (
        <span key={index} aria-hidden="true" className="flex w-5 shrink self-stretch justify-center">
          <span className="border-s border-outline-variant/70" />
        </span>
      ))}
      <span data-slot="file-tree-toggle" aria-hidden="true" className="grid w-5 shrink-0 self-stretch place-items-center">
        {open !== undefined && (
          <svg
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className={cn("size-4 transition-transform spring-spatial-fast", open ? "rotate-90" : "rtl:-scale-x-100")}
          >
            <path d="m8 5 5 5-5 5" />
          </svg>
        )}
      </span>
      <span
        data-slot="file-tree-icon"
        aria-hidden="true"
        className="ms-1 me-2.5 grid size-5 shrink-0 place-items-center [&_svg]:size-5"
      >
        <ItemIcon {...row} />
      </span>
      <span className="min-w-0 truncate">{item.name}</span>
      {item.trailing != null && (
        <span
          id={`${props.id}-detail`}
          data-slot="file-tree-trailing"
          className="ms-auto max-w-1/3 truncate ps-2 text-label-small text-on-surface-variant"
        >
          {item.trailing}
        </span>
      )}
      <Ripple motion={motion} />
    </div>
  );
}

/** Single-select file browser. Focus stays on the tree even when a parent
 * collapses or the caller replaces the current list of files. */
export function FileTree({
  items,
  selectedId,
  defaultSelectedId = null,
  onSelectedIdChange,
  expandedIds,
  defaultExpandedIds = [],
  onExpandedIdsChange,
  onFileOpen,
  empty = "No files",
  motion,
  className,
  ref,
  onKeyDown,
  onFocus,
  onBlur,
  "aria-label": label = "Files",
  ...props
}: FileTreeProps) {
  const root = React.useRef<HTMLDivElement>(null);
  const mergedRef = useComposedRef(root, ref);
  const prefix = React.useId();
  const [selection, setSelection] = React.useState(defaultSelectedId);
  const selected = selectedId === undefined ? selection : selectedId;
  const [expansion, setExpansion] = React.useState(defaultExpandedIds);
  const expanded = React.useMemo(() => new Set(expandedIds ?? expansion), [expandedIds, expansion]);
  const rows = React.useMemo(() => visibleRows(items, expanded), [items, expanded]);
  const [cursor, setCursor] = React.useState<string | null>(null);
  const search = React.useRef({ text: "", time: 0 });

  const index = Math.max(
    0,
    rows.findIndex(({ item }) => item.id === (cursor ?? selected)),
  );
  const active = rows[index];
  const activeId = active && `${prefix}-${index}`;
  const revealActive = React.useCallback(() => {
    const tree = root.current;
    if (activeId && tree && tree.ownerDocument.activeElement === tree) {
      tree.ownerDocument.getElementById(activeId)?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
    }
  }, [activeId]);
  React.useLayoutEffect(revealActive, [revealActive, active?.item.id]);

  function changeExpansion(next: Set<string>) {
    const ids = [...next];
    if (expandedIds === undefined) setExpansion(ids);
    onExpandedIdsChange?.(ids);
  }

  function toggle({ item, open }: Row) {
    if (open === undefined) return;
    const next = new Set(expanded);
    if (open) next.delete(item.id);
    else next.add(item.id);
    changeExpansion(next);
  }

  function select(item: FileTreeNode) {
    if (selected === item.id) return;
    if (selectedId === undefined) setSelection(item.id);
    onSelectedIdChange?.(item.id, item);
  }

  function activate(row: Row) {
    select(row.item);
    if (row.item.children) toggle(row);
    else onFileOpen?.(row.item);
  }

  function handleKey(event: React.KeyboardEvent<HTMLDivElement>) {
    onKeyDown?.(event);
    if (!active || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.nativeEvent.isComposing)
      return;
    const { key } = event;
    if (key.length !== 1 || key === " " || key === "*") search.current.text = "";
    let target: Row | undefined;
    switch (key) {
      case "ArrowUp":
        target = rows[index - 1];
        break;
      case "ArrowDown":
        target = rows[index + 1];
        break;
      case "Home":
        target = rows[0];
        break;
      case "End":
        target = rows.at(-1);
        break;
      case "ArrowRight":
      case "ArrowLeft": {
        const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
        if ((key === "ArrowRight") !== rtl) {
          if (active.open) target = rows[index + 1];
          else toggle(active);
        } else if (active.open) toggle(active);
        else target = rows.find(({ item }) => item.id === active.parent);
        break;
      }
      case "Enter":
        activate(active);
        break;
      case " ":
        select(active.item);
        break;
      case "*": {
        const next = new Set(expanded);
        for (const row of rows) {
          if (row.parent === active.parent && row.open === false) next.add(row.item.id);
        }
        if (next.size !== expanded.size) changeExpansion(next);
        break;
      }
      default: {
        if (key.length !== 1) return;
        const now = Date.now();
        const letter = key.toLocaleLowerCase();
        const previous = now - search.current.time < 600 ? search.current.text : "";
        const text = previous === letter ? letter : previous + letter;
        search.current = { text, time: now };
        for (let step = 1; step <= rows.length; step++) {
          const row = rows[(index + step) % rows.length]!;
          if (row.item.name.toLocaleLowerCase().startsWith(text)) {
            target = row;
            break;
          }
        }
      }
    }
    event.preventDefault();
    if (target) setCursor(target.item.id);
  }

  if (!active)
    return (
      <div
        {...props}
        ref={mergedRef}
        role="status"
        data-slot="file-tree-empty"
        className={cn("p-4 text-body-medium text-on-surface-variant", className)}
      >
        {empty}
      </div>
    );
  return (
    <div
      {...props}
      ref={mergedRef}
      data-slot="file-tree"
      data-motion={motion}
      role="tree"
      aria-label={label}
      aria-activedescendant={activeId}
      tabIndex={0}
      className={cn("group/tree min-w-0 overflow-auto text-on-surface outline-none", className)}
      onFocus={(event) => {
        if (event.currentTarget.matches(":focus-visible")) revealActive();
        onFocus?.(event);
      }}
      onKeyDown={handleKey}
      onBlur={(event) => {
        search.current.text = "";
        setCursor(null);
        onBlur?.(event);
      }}
    >
      {rows.map((row, i) => (
        <TreeRow
          key={row.item.id}
          row={row}
          id={`${prefix}-${i}`}
          active={row === active}
          selected={selected === row.item.id}
          motion={motion}
          onClick={(event) => {
            root.current?.focus({ preventScroll: true });
            setCursor(row.item.id);
            if (row.open !== undefined && (event.target as Element).closest('[data-slot="file-tree-toggle"]')) toggle(row);
            else activate(row);
          }}
        />
      ))}
    </div>
  );
}
