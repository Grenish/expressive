"use client";

import * as React from "react";

/* Small helpers for files that people pick, drop or paste. */

/** Whether a type (and a name, unless it's still being dragged) fits an input's `accept` list. No list, or "*", takes everything. */
export function fitsAccept(accept: string | undefined, type: string, name?: string) {
  const wanted = accept?.split(",").map((part) => part.trim().toLowerCase()).filter(Boolean) ?? [];
  if (!wanted.length) return true;
  return wanted.some((part) => {
    if (part === "*" || part === "*/*") return true;
    if (part.startsWith(".")) return name === undefined || name.toLowerCase().endsWith(part);
    if (part.endsWith("/*")) return type.startsWith(part.slice(0, -1));
    return type === part;
  });
}

const units = ["byte", "kilobyte", "megabyte", "gigabyte"] as const;

/** "2.4 MB", in the reader's language. */
export function formatSize(bytes: number) {
  const step = Math.min(Math.floor(Math.log10(Math.max(bytes, 1)) / 3), 3);
  return new Intl.NumberFormat(undefined, { style: "unit", unit: units[step], unitDisplay: "short", maximumFractionDigits: step > 1 ? 1 : 0 }).format(bytes / 1000 ** step);
}

/** "PDF" for "tickets.pdf". */
export const extension = (name: string) => (/\.([a-z0-9]{1,5})$/i.exec(name)?.[1] ?? "file").toUpperCase();

/** Pictures every browser can show. */
export const isPicture = (file: File) => /^image\/(?!svg|hei|tiff)/.test(file.type);

/** An address for a file's own data, to show it before it's uploaded. Let go again when the file or the component leaves. */
export function useObjectUrl(file: File, enabled = true) {
  const [url, setUrl] = React.useState<string>();
  React.useEffect(() => {
    if (!enabled || typeof URL.createObjectURL !== "function") return;
    const made = URL.createObjectURL(file);
    setUrl(made);
    return () => URL.revokeObjectURL(made);
  }, [file, enabled]);
  return url;
}

/** Keeps the end of a long name in sight: "quarterly-rep…2026.pdf". `dir` keeps the halves in order on a right-to-left page. */
export function FileName({ children }: { children: string }) {
  const tail = children.length > 24 ? children.slice(-10) : "";
  return (
    <span dir="auto" title={children} className="flex w-fit max-w-full min-w-0">
      <span className="truncate">{tail ? children.slice(0, -10) : children}</span>
      <span className="shrink-0 whitespace-pre">{tail}</span>
    </span>
  );
}
