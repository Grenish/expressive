"use client";

import * as React from "react";
import { Button } from "@/registry/components/button";
import { Icon } from "@/components/icons";
import { type CopySource, trackCopy } from "@/lib/analytics";

interface CopyButtonProps {
  value: string;
  label?: string;
  className?: string;
  /** What the code is, for analytics, when the page alone doesn't say. */
  source?: CopySource;
}

export function CopyButton({ value, label = "Copy code", className, source }: CopyButtonProps) {
  const [copied, setCopied] = React.useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
      trackCopy(value, { label, ...source });
    } catch {}
  };
  return (
    <Button aria-label={copied ? "Copied" : label} size="icon-xs" variant="standard" className={className} onClick={copy}>
      <Icon name={copied ? "check" : "copy"} />
    </Button>
  );
}
