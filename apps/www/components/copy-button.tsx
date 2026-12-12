"use client";

import * as React from "react";
import { Button } from "@/registry/components/button";
import { Icon } from "@/components/icons";

export function CopyButton({ value, label = "Copy code", className }: { value: string; label?: string; className?: string }) {
  const [copied, setCopied] = React.useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {}
  };
  return (
    <Button aria-label={copied ? "Copied" : label} size="icon-xs" variant="standard" className={className} onClick={copy}>
      <Icon name={copied ? "check" : "copy"} />
    </Button>
  );
}
