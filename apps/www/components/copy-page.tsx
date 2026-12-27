"use client";

import * as React from "react";
import { Button } from "@/registry/components/button";
import { Icon } from "@/components/icons";
import { track } from "@/lib/analytics";

/** Copies the page's Markdown copy (written at build time) for pasting into an AI chat or notes. */
export function CopyPage({ href, className }: { href: string; className?: string }) {
  const [state, setState] = React.useState<"idle" | "copied" | "failed">("idle");
  const copy = async () => {
    try {
      const response = await fetch(href);
      if (!response.ok) throw new Error(String(response.status));
      await navigator.clipboard.writeText(await response.text());
      setState("copied");
      track("page_markdown_copied", { markdown_path: href });
    } catch {
      setState("failed");
    }
    setTimeout(() => setState("idle"), 1800);
  };
  return (
    <Button variant="text" size="xs" icon={<Icon name={state === "copied" ? "check" : "copy"} />} onClick={copy} aria-live="polite" className={className}>
      {state === "copied" ? "Copied" : state === "failed" ? "Not available" : <span>Copy<span className="max-[460px]:sr-only"> as Markdown</span></span>}
    </Button>
  );
}
