"use client";

import * as React from "react";
import { cn } from "@/registry/lib/utils";

/*
 * Keyboard shortcuts, written once for every platform: "mod+k" is ⌘K on a Mac
 * and Ctrl+K elsewhere. `useShortcut` listens for one and `<Shortcut>` shows it.
 */

const onMac = () => /Mac|iPhone|iPad/.test(navigator.platform);

/** False on the server and for the first render, so the page hydrates cleanly. */
function useMac() {
  return React.useSyncExternalStore(() => () => {}, onMac, () => false);
}

const modifiers = ["mod", "ctrl", "alt", "shift"];

function parse(keys: string) {
  const parts = keys.toLowerCase().split("+");
  return { key: parts.at(-1)!, held: modifiers.filter((name) => parts.slice(0, -1).includes(name)) };
}

function matches(event: KeyboardEvent, keys: string) {
  const { key, held } = parse(keys);
  const mac = onMac();
  return (
    event.key.toLowerCase() === key &&
    event.metaKey === (mac && held.includes("mod")) &&
    event.ctrlKey === (held.includes("ctrl") || (!mac && held.includes("mod"))) &&
    event.altKey === held.includes("alt") &&
    // Some keyboards need Shift to reach a symbol, "/" on a German one for example.
    (event.shiftKey === held.includes("shift") || !/^[a-z0-9]$/.test(key))
  );
}

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));

/** Run `onPress` when the keys are pressed anywhere on the page. A key on its own, like "/", waits while someone is typing. */
export function useShortcut(keys: string | null | undefined, onPress: () => void) {
  const latest = React.useRef(onPress);
  React.useEffect(() => {
    latest.current = onPress;
  });
  React.useEffect(() => {
    if (!keys) return;
    const alone = !parse(keys).held.some((name) => name !== "shift");
    const listen = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.repeat || event.isComposing || !matches(event, keys)) return;
      if (alone && isTyping(event.target)) return;
      event.preventDefault();
      latest.current();
    };
    window.addEventListener("keydown", listen);
    return () => window.removeEventListener("keydown", listen);
  }, [keys]);
}

const names: Record<string, [mac: string, other: string]> = {
  mod: ["⌘", "Ctrl"],
  ctrl: ["⌃", "Ctrl"],
  alt: ["⌥", "Alt"],
  shift: ["⇧", "Shift"],
  enter: ["↵", "↵"],
  escape: ["esc", "Esc"],
  backspace: ["⌫", "⌫"],
  arrowup: ["↑", "↑"],
  arrowdown: ["↓", "↓"],
};

export interface ShortcutProps extends Omit<React.ComponentProps<"kbd">, "children"> {
  /** Like "mod+k", "shift+enter" or "/". `mod` is ⌘ on a Mac and Ctrl elsewhere. */
  keys: string;
}

/** The keys to press, as the reader's own keyboard names them. */
export function Shortcut({ keys, className, ...props }: ShortcutProps) {
  const mac = useMac();
  const { key, held } = parse(keys);
  const label = [...held, key].map((name) => names[name]?.[mac ? 0 : 1] ?? name.toUpperCase());
  return (
    <kbd
      data-slot="shortcut"
      className={cn(
        "inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-shape-small bg-on-surface/8 px-1.5 font-[inherit] text-label-small whitespace-nowrap text-on-surface-variant",
        className,
      )}
      {...props}
    >
      {label.join(mac ? "" : " ")}
    </kbd>
  );
}
