"use client";

import * as React from "react";

/*
 * Copy text to the clipboard and remember, briefly, that it worked.
 *
 *   const { copied, copy } = useCopy();
 *   <button onClick={() => copy(text)}>{copied ? "Copied" : "Copy"}</button>
 *
 * `copied` flips back to false after `timeout` ms. Pair it with a polite live
 * region (`<span aria-live="polite" className="sr-only">`) so screen readers
 * hear the confirmation; the icon swap alone is silent.
 */

export interface UseCopyOptions {
  /** How long `copied` stays true, in ms. */
  timeout?: number;
}

export function useCopy({ timeout = 2000 }: UseCopyOptions = {}) {
  const [copied, setCopied] = React.useState(false);

  React.useEffect(() => {
    if (!copied) return;
    const id = setTimeout(() => setCopied(false), timeout);
    return () => clearTimeout(id);
  }, [copied, timeout]);

  const copy = React.useCallback(async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      return true;
    } catch {
      // The clipboard can be unavailable (insecure context, denied permission).
      return false;
    }
  }, []);

  return { copied, copy };
}
