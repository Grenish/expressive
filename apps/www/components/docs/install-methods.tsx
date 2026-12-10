"use client";

import * as React from "react";
import { ConnectedButton, ConnectedButtonGroup } from "@/registry/components/button-group";

/*
 * Installation, two ways: Expressive's own CLI or the shadcn CLI (every
 * component is also a shadcn registry item). The choice is shared by every
 * page and remembered across visits, like the package-manager tabs. Both
 * panels stay in the HTML, so search and the Markdown copy keep both commands.
 */
type Method = "expressive" | "shadcn";

const KEY = "expressive:install-method";
const listeners = new Set<() => void>();
let current: Method | null = null;

function read(): Method {
  try {
    if (localStorage.getItem(KEY) === "shadcn") return "shadcn";
  } catch {}
  return "expressive";
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  const onStorage = (event: StorageEvent) => {
    if (event.key !== KEY) return;
    current = read();
    onChange();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onStorage);
  };
}

function choose(method: Method) {
  current = method;
  try {
    localStorage.setItem(KEY, method);
  } catch {}
  for (const listener of listeners) listener();
}

export function InstallMethods({ expressive, shadcn }: { expressive: React.ReactNode; shadcn: React.ReactNode }) {
  const method = React.useSyncExternalStore(
    subscribe,
    () => (current ??= read()),
    () => "expressive" as const,
  );
  return (
    <div className="flex flex-col gap-4">
      <div data-md-skip="" data-pagefind-ignore="all">
        <ConnectedButtonGroup
          aria-label="Install with"
          size="xs"
          value={[method]}
          onValueChange={(next) => next[0] && choose(next[0] as Method)}
        >
          <ConnectedButton value="expressive">Expressive CLI</ConnectedButton>
          <ConnectedButton value="shadcn">shadcn CLI</ConnectedButton>
        </ConnectedButtonGroup>
      </div>
      <div hidden={method !== "expressive"} className="flex flex-col gap-5">
        {expressive}
      </div>
      {/* Out of the search index: the same component, a second command. */}
      <div hidden={method !== "shadcn"} data-pagefind-ignore="all" className="flex flex-col gap-5">
        {shadcn}
      </div>
    </div>
  );
}
