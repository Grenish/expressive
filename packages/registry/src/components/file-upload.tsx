"use client";

import * as React from "react";
import { Button } from "@/registry/components/button";
import { Shape } from "@/registry/components/shape";
import { clamp, n, useSprings } from "@/registry/lib/dial";
import { useLeaving } from "@/registry/lib/use-leaving";
import type { MotionProp } from "@/registry/lib/use-motion";
import { useReducedMotion } from "@/registry/lib/use-reduced-motion";
import { cn } from "@/registry/lib/utils";

/*
 * Pick, drop or paste files, and watch them go up:
 *   <FileUpload label="Photos" accept="image/*" multiple maxSize={10e6} upload={uploadTo("/api/photos")} />
 *
 * The edge of the drop zone is soft: it swells toward a file held over it. Each
 * file is its own progress bar, filling up behind its name, and can be canceled,
 * retried or removed. Without `upload` the files are only collected: read them
 * with `onItemsChange`, or give a `name` and submit the form.
 */

export interface UploadItem<Result = unknown> {
  id: string;
  file: File;
  /** `ready` is a file that isn't uploaded from here, because there is no `upload`. */
  status: "ready" | "waiting" | "uploading" | "done" | "error";
  /** 0 to 1, or null when it isn't known. */
  progress: number | null;
  error?: string;
  /** What `upload` returned. */
  result?: Result;
}

export type UploadFunction<Result = unknown> = (file: File, options: { onProgress: (progress: number) => void; signal: AbortSignal }) => Promise<Result>;

export interface FileUploadLabels {
  drop: string;
  /** For touch screens, where nothing can be dropped. */
  choose: string;
  browse: string;
  release: (count: number) => string;
  wrongType: string;
  tooLarge: (name: string, limit: string) => string;
  notAccepted: (name: string) => string;
  tooMany: (limit: number) => string;
  waiting: string;
  uploading: string;
  uploaded: string;
  failed: string;
  retry: string;
  cancel: string;
  remove: string;
  added: (count: number) => string;
}

const defaultLabels: FileUploadLabels = {
  drop: "Drop files here",
  choose: "Choose files",
  browse: "or browse",
  release: (count) => (count > 1 ? `Drop ${count} files` : "Drop it"),
  wrongType: "This kind of file doesn’t go here",
  tooLarge: (name, limit) => `${name} is larger than ${limit}.`,
  notAccepted: (name) => `${name} isn’t the right kind of file.`,
  tooMany: (limit) => (limit === 1 ? "Only one file fits here." : `Only ${limit} files fit here.`),
  waiting: "Waiting",
  uploading: "Uploading",
  uploaded: "Uploaded",
  failed: "Upload failed",
  retry: "Retry",
  cancel: "Cancel",
  remove: "Remove",
  added: (count) => (count === 1 ? "1 file added" : `${count} files added`),
};

export interface FileUploadProps<Result = unknown> extends Omit<React.ComponentProps<"div">, "children" | "onDrop"> {
  /** Names the drop zone, e.g. "Photos". */
  label: string;
  /** What fits, under the call to drop something: "PDF or Word, up to 10 MB". */
  description?: React.ReactNode;
  /** The same as an input's `accept`: extensions and types, separated by commas. */
  accept?: string;
  multiple?: boolean;
  /** In bytes. */
  maxSize?: number;
  maxFiles?: number;
  /** Sends one file and resolves when it has arrived. Rejecting shows the error's message and offers a retry. */
  upload?: UploadFunction<Result>;
  /** How many go up at once. */
  parallel?: number;
  onItemsChange?: (items: UploadItem<Result>[]) => void;
  /** `grid` shows pictures as tiles that come up out of the water. */
  layout?: "list" | "grid";
  /** Submits the files with the form around it. */
  name?: string;
  disabled?: boolean;
  /** Text for everything, for translation. */
  labels?: Partial<FileUploadLabels>;
  motion?: MotionProp;
}

/** Sends files to a URL as form data, with progress, which `fetch` can't report. */
export function uploadTo(url: string, { method = "POST", field = "file", headers = {} }: { method?: string; field?: string; headers?: Record<string, string> } = {}): UploadFunction<string> {
  return (file, { onProgress, signal }) =>
    new Promise((resolve, reject) => {
      const request = new XMLHttpRequest();
      request.open(method, url);
      for (const [name, value] of Object.entries(headers)) request.setRequestHeader(name, value);
      request.upload.onprogress = (event) => event.lengthComputable && onProgress(event.loaded / event.total);
      request.onload = () => (request.status >= 200 && request.status < 300 ? resolve(request.responseText) : reject(new Error(request.statusText || `Error ${request.status}`)));
      request.onerror = () => reject(new Error("No connection"));
      signal.addEventListener("abort", () => request.abort());
      const body = new FormData();
      body.append(field, file);
      request.send(body);
    });
}

/* --------------------------------------------------------------- helpers -- */

/** Whether a type (and a name, unless it's still being dragged) fits an `accept` list. */
function fits(accept: string | undefined, type: string, name?: string) {
  const wanted = accept?.split(",").map((part) => part.trim().toLowerCase()).filter(Boolean) ?? [];
  if (!wanted.length) return true;
  return wanted.some((part) => {
    if (part.startsWith(".")) return name === undefined || name.toLowerCase().endsWith(part);
    if (part.endsWith("/*")) return type.startsWith(part.slice(0, -1));
    return type === part;
  });
}

const units = ["byte", "kilobyte", "megabyte", "gigabyte"] as const;
function formatSize(bytes: number) {
  const step = clamp(Math.floor(Math.log10(Math.max(bytes, 1)) / 3), 0, 3);
  return new Intl.NumberFormat(undefined, { style: "unit", unit: units[step], unitDisplay: "short", maximumFractionDigits: step > 1 ? 1 : 0 }).format(bytes / 1000 ** step);
}

const formatPercent = (part: number) => new Intl.NumberFormat(undefined, { style: "percent" }).format(part);
const extension = (name: string) => (/\.([a-z0-9]{1,5})$/i.exec(name)?.[1] ?? "file").toUpperCase();
const isPicture = (file: File) => /^image\/(?!svg|hei|tiff)/.test(file.type);
let count = 0;

function Icon({ d, className }: { d: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d={d} />
    </svg>
  );
}

/* ------------------------------------------------------------- component -- */

export function FileUpload<Result = unknown>({
  label,
  description,
  accept,
  multiple = false,
  maxSize,
  maxFiles = multiple ? Infinity : 1,
  upload,
  parallel = 3,
  onItemsChange,
  layout = "list",
  name,
  disabled,
  labels: labelsProp,
  motion,
  className,
  ...props
}: FileUploadProps<Result>) {
  const id = React.useId();
  const labels = { ...defaultLabels, ...labelsProp };
  const [items, setItems] = React.useState<UploadItem<Result>[]>([]);
  /** The items as of right now: several uploads report between two renders. */
  const now = React.useRef(items);
  const [problems, setProblems] = React.useState<string[]>([]);
  const [said, setSaid] = React.useState("");
  const stops = React.useRef(new Map<string, AbortController>());
  const root = React.useRef<HTMLDivElement>(null);
  const picker = React.useRef<HTMLInputElement>(null);
  const carrier = React.useRef<HTMLInputElement>(null);

  const latest = React.useRef({ upload, onItemsChange, labels });
  React.useEffect(() => {
    latest.current = { upload, onItemsChange, labels };
  });
  React.useEffect(() => {
    const running = stops.current;
    return () => running.forEach((stop) => stop.abort());
  }, []);

  const change = (next: UploadItem<Result>[]) => {
    now.current = next;
    setItems(next);
    latest.current.onItemsChange?.(next);
    if (carrier.current && typeof DataTransfer !== "undefined") {
      const files = new DataTransfer();
      for (const { file } of next) files.items.add(file);
      carrier.current.files = files.files;
    }
  };
  const patch = (id: string, values: Partial<UploadItem<Result>>) => change(now.current.map((item) => (item.id === id ? { ...item, ...values } : item)));

  /** Starts whatever is next in line. */
  const run = () => {
    const send = latest.current.upload;
    if (!send) return;
    const free = parallel - now.current.filter((item) => item.status === "uploading").length;
    for (const { id, file } of now.current.filter((item) => item.status === "waiting").slice(0, Math.max(free, 0))) {
      const stop = new AbortController();
      stops.current.set(id, stop);
      patch(id, { status: "uploading", progress: null, error: undefined });
      const settle = (values: Partial<UploadItem<Result>>, message: string) => {
        if (stop.signal.aborted) return;
        stops.current.delete(id);
        patch(id, values);
        setSaid(message);
        run();
      };
      send(file, { signal: stop.signal, onProgress: (progress) => !stop.signal.aborted && patch(id, { progress: clamp(progress, 0, 1) }) }).then(
        (result) => settle({ status: "done", progress: 1, result }, `${file.name}: ${latest.current.labels.uploaded}`),
        (reason: unknown) => {
          const error = (reason instanceof Error && reason.message) || latest.current.labels.failed;
          settle({ status: "error", progress: null, error }, `${file.name}: ${error}`);
        },
      );
    }
  };

  const add = (files: Iterable<File>) => {
    const refused: string[] = [];
    const good: File[] = [];
    for (const file of files) {
      if (!fits(accept, file.type, file.name)) refused.push(labels.notAccepted(file.name));
      else if (maxSize !== undefined && file.size > maxSize) refused.push(labels.tooLarge(file.name, formatSize(maxSize)));
      else good.push(file);
    }
    // One file replaces the last one. More than one join the others.
    if (maxFiles === 1 && good.length) now.current.forEach((item) => stops.current.get(item.id)?.abort());
    const kept = maxFiles === 1 && good.length ? [] : now.current;
    const room = Math.max(maxFiles - kept.length, 0);
    if (good.length > room) refused.push(labels.tooMany(maxFiles));
    const added = good.slice(0, room).map((file): UploadItem<Result> => ({ id: `${id}${++count}`, file, status: upload ? "waiting" : "ready", progress: null }));
    setProblems(refused);
    if (!added.length) return;
    change([...kept, ...added]);
    setSaid(labels.added(added.length));
    run();
  };

  const remove = (id: string) => {
    stops.current.get(id)?.abort();
    stops.current.delete(id);
    // The button that was pressed goes away: on to the next file, or back to the zone.
    const buttons = [...(root.current?.querySelectorAll<HTMLElement>("li:not([data-leaving]) [data-remove]") ?? [])];
    const index = buttons.findIndex((button) => button.dataset.remove === id);
    (buttons[index + 1] ?? buttons[index - 1] ?? root.current?.querySelector<HTMLElement>("[data-slot=file-upload-zone]"))?.focus();
    change(now.current.filter((item) => item.id !== id));
    run();
  };
  const retry = (id: string) => {
    patch(id, { status: "waiting" });
    run();
  };

  const { over, near, wrong, held, handlers } = useFileDrag(root, accept, disabled, add);
  const rows = useLeaving(items, (item) => item.id);
  const full = maxFiles > 1 && items.length >= maxFiles;
  const off = disabled || full;

  return (
    <div
      ref={root}
      data-slot="file-upload"
      data-motion={motion}
      data-dragging={over ? "over" : near ? "near" : undefined}
      onPaste={(event) => {
        if (off || !event.clipboardData.files.length) return;
        event.preventDefault();
        add(event.clipboardData.files);
      }}
      {...handlers}
      {...props}
      className={cn("@container/upload flex w-full flex-col gap-2 text-on-surface", className)}
    >
      <input ref={picker} type="file" hidden accept={accept} multiple={multiple} disabled={off} onChange={({ target }) => { add([...(target.files ?? [])]); target.value = ""; }} />
      {name && <input ref={carrier} type="file" hidden multiple name={name} disabled={disabled} />}
      <button
        type="button"
        data-slot="file-upload-zone"
        disabled={off}
        aria-describedby={`${id}-hint`}
        onClick={() => picker.current?.click()}
        className={cn(
          "group/zone focus-ring relative isolate flex w-full cursor-pointer flex-col items-center gap-3 rounded-shape-extra-large px-6 py-7 text-center select-none",
          "disabled:cursor-default disabled:opacity-(--ex-disabled-content)",
        )}
      >
        <Edge pointer={over} awake={near} wrong={wrong} motion={motion} />
        <span className="relative grid size-16 place-items-center">
          <Shape
            name={wrong ? "soft-burst" : over ? "clover-4" : near ? "cookie-6" : "cookie-9"}
            motion={motion}
            className={cn("absolute inset-0 size-full transition-[color,scale] spring-spatial-default", over && "scale-125", wrong ? "text-error" : near ? "text-primary" : "text-primary-container group-hover/zone:scale-108")}
          />
          <Icon
            d={wrong ? "m7 7 10 10M17 7 7 17" : "M12 18V6.5M6.5 11.5 12 6l5.5 5.5"}
            className={cn("relative size-7 transition-[color,translate] spring-spatial-default", wrong ? "text-on-error" : near ? "text-on-primary" : "text-on-primary-container", over && !wrong && "translate-y-1 rotate-180")}
          />
        </span>
        <span className="relative flex flex-col gap-0.5">
          <span className="sr-only">{label}: </span>
          <span className="text-title-medium">
            {over || near ? (
              wrong ? labels.wrongType : labels.release(held)
            ) : (
              <>
                <span className="pointer-coarse:hidden">
                  {labels.drop} <span className="text-primary underline-offset-4 group-hover/zone:underline">{labels.browse}</span>
                </span>
                <span className="hidden pointer-coarse:inline">{labels.choose}</span>
              </>
            )}
          </span>
          <span id={`${id}-hint`} className="text-body-small text-on-surface-variant">
            {full ? labels.tooMany(maxFiles) : description}
          </span>
        </span>
      </button>
      <div role="alert" className={cn("flex flex-col px-4 text-body-small text-error", !problems.length && "sr-only")}>
        {problems.map((problem) => (
          <span key={problem} className="animate-fade-in">
            {problem}
          </span>
        ))}
      </div>
      <span role="status" className="sr-only">
        {said}
      </span>
      {rows.length > 0 && (
        <ul aria-label={label} className={cn(layout === "grid" ? "grid grid-cols-3 gap-2 @md/upload:grid-cols-4 @xl/upload:grid-cols-5" : "flex flex-col")}>
          {rows.map(({ key, item, leaving, ref }) => {
            const Row = layout === "grid" ? Tile : Line;
            return <Row key={key} ref={ref} item={item} leaving={leaving} labels={labels} disabled={disabled} motion={motion} onRemove={() => remove(item.id)} onRetry={() => retry(item.id)} />;
          })}
        </ul>
      )}
    </div>
  );
}

/* -------------------------------------------------------------- dragging -- */

const hasFiles = (transfer: DataTransfer | null) => Boolean(transfer && [...transfer.types].includes("Files"));

/** Where files are held: anywhere in the window, or over the drop zone. */
function useFileDrag(root: React.RefObject<HTMLElement | null>, accept: string | undefined, disabled: boolean | undefined, onFiles: (files: File[]) => void) {
  const [over, setOver] = React.useState<{ x: number; y: number }>();
  const [near, setNear] = React.useState(false);
  const [drag, setDrag] = React.useState({ held: 1, wrong: false });

  React.useEffect(() => {
    if (disabled) return;
    // Enter and leave come in pairs for every element on the way.
    let depth = 0;
    const enter = (event: DragEvent) => {
      if (!hasFiles(event.dataTransfer)) return;
      if (!depth++) {
        // Safari doesn't tell what is held until it's dropped.
        const files = [...event.dataTransfer!.items].filter((item) => item.kind === "file");
        setDrag({ held: Math.max(files.length, 1), wrong: files.length > 0 && files.every((item) => item.type && !fits(accept, item.type)) });
      }
      setNear(true);
    };
    const end = () => {
      depth = 0;
      setNear(false);
      setOver(undefined);
    };
    const leave = () => depth && !--depth && end();
    // A file dropped next to the zone would open in place of the page.
    const move = (event: DragEvent) => {
      if (event.defaultPrevented || !hasFiles(event.dataTransfer)) return;
      event.preventDefault();
      event.dataTransfer!.dropEffect = "none";
    };
    const listeners = { dragenter: enter, dragleave: leave, dragover: move, drop: end, dragend: end };
    for (const [type, listener] of Object.entries(listeners)) window.addEventListener(type, listener as EventListener);
    return () => {
      for (const [type, listener] of Object.entries(listeners)) window.removeEventListener(type, listener as EventListener);
      end();
    };
  }, [accept, disabled]);

  const handlers = {
    onDragOver: (event: React.DragEvent) => {
      if (disabled || !hasFiles(event.dataTransfer)) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = "copy";
      const box = root.current!.querySelector("[data-slot=file-upload-zone]")!.getBoundingClientRect();
      setOver({ x: event.clientX - box.x, y: event.clientY - box.y });
    },
    onDragLeave: (event: React.DragEvent) => !root.current!.contains(event.relatedTarget as Node | null) && setOver(undefined),
    onDrop: (event: React.DragEvent) => {
      if (disabled || !hasFiles(event.dataTransfer)) return;
      event.preventDefault();
      onFiles([...event.dataTransfer.files]);
    },
  };
  return { over, near: near || Boolean(over), held: drag.held, wrong: drag.wrong && near, handlers };
}

/** How round the zone is, and how far it swells. */
const CORNER = 28;
const SWELL = 13;

/** The zone's edge and surface. A plain rectangle, until something is held over it. */
function Edge({ pointer, awake, wrong, motion }: { pointer?: { x: number; y: number }; awake: boolean; wrong: boolean; motion?: MotionProp }) {
  const ref = React.useRef<SVGSVGElement>(null);
  const spot = React.useRef({ x: 0, y: 0 });
  if (pointer) spot.current = pointer;
  const { swell, x, y } = useSprings(ref, { swell: { to: pointer ? (wrong ? -0.6 : 1) : 0 }, x: { to: spot.current.x }, y: { to: spot.current.y } }, motion);
  const box = Math.abs(swell) > 0.004 ? ref.current : null;
  const look = {
    className: cn("transition-[fill,stroke] spring-effects-default", wrong ? "fill-error-container/40 stroke-error" : awake ? "fill-primary-container/50 stroke-primary" : "fill-surface-container-low stroke-outline group-hover/zone:fill-surface-container"),
    strokeWidth: awake ? 2 : 1.5,
    strokeDasharray: "7 7",
    strokeLinecap: "round" as const,
  };
  return (
    <svg ref={ref} aria-hidden="true" className="absolute inset-px -z-10 size-[calc(100%-2px)] overflow-visible">
      {box ? <path d={edgePath(box.clientWidth, box.clientHeight, x, y, swell)} {...look} /> : <rect width="100%" height="100%" rx={CORNER} {...look} />}
    </svg>
  );
}

/** A rounded rectangle, from the same corner and the same way around as `<rect>`, so the dashes stay put. */
function edgePath(width: number, height: number, px: number, py: number, swell: number) {
  const corner = Math.min(CORNER, width / 2, height / 2);
  const points: string[] = [];
  const put = (x: number, y: number, dx: number, dy: number) => {
    const far = Math.hypot(x - px, y - py);
    const out = swell * SWELL * Math.exp(-((far / 110) ** 2));
    points.push(`${n(x + dx * out)} ${n(y + dy * out)}`);
  };
  const side = (length: number, at: (along: number) => [number, number], dx: number, dy: number) => {
    const steps = Math.max(Math.round(length / 9), 1);
    for (let i = 0; i <= steps; i++) put(...at((i / steps) * length), dx, dy);
  };
  const turn = (cx: number, cy: number, start: number) => {
    for (let i = 1; i < 10; i++) {
      const angle = start + (i / 10) * (Math.PI / 2);
      put(cx + corner * Math.cos(angle), cy + corner * Math.sin(angle), Math.cos(angle), Math.sin(angle));
    }
  };
  side(width - 2 * corner, (along) => [corner + along, 0], 0, -1);
  turn(width - corner, corner, -Math.PI / 2);
  side(height - 2 * corner, (along) => [width, corner + along], 1, 0);
  turn(width - corner, height - corner, 0);
  side(width - 2 * corner, (along) => [width - corner - along, height], 0, 1);
  turn(corner, height - corner, Math.PI / 2);
  side(height - 2 * corner, (along) => [0, height - corner - along], -1, 0);
  turn(corner, corner, Math.PI);
  return `M${points.join("L")}Z`;
}

/* ----------------------------------------------------------------- files -- */

interface RowProps {
  ref: (element: HTMLElement | null) => void;
  item: UploadItem;
  leaving: boolean;
  labels: FileUploadLabels;
  disabled?: boolean;
  motion?: MotionProp;
  onRemove: () => void;
  onRetry: () => void;
}

/** A picture's own pixels, for as long as it's on screen. */
function usePicture(file: File) {
  const [url, setUrl] = React.useState<string>();
  React.useEffect(() => {
    if (!isPicture(file) || typeof URL.createObjectURL !== "function") return;
    const made = URL.createObjectURL(file);
    setUrl(made);
    return () => URL.revokeObjectURL(made);
  }, [file]);
  return url;
}

const tile = (width: number, height: number, d: string) =>
  `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${width}' height='${height}'><path d='${d}'/></svg>`)}")`;
const waves = {
  across: { maskImage: tile(8, 24, "M0 0H4Q10 6 4 12T4 24H0Z"), maskSize: "8px 24px" },
  up: { maskImage: tile(24, 8, "M0 0V4Q6 10 12 4T24 4V0Z"), maskSize: "24px 8px" },
};

/** Covers part of what it's in, with a wave running along the edge that moves. */
function Tide({ axis, amount, className }: { axis: keyof typeof waves; amount: number; className: string }) {
  const wave = React.useRef<HTMLSpanElement>(null);
  const reducedMotion = useReducedMotion();
  React.useEffect(() => {
    if (reducedMotion) return;
    const running = wave.current?.animate?.({ transform: ["translate(0, 0)", axis === "across" ? "translate(0, -24px)" : "translate(-24px, 0)"] }, { duration: 1400, iterations: Infinity });
    return () => running?.cancel();
  }, [axis, reducedMotion]);
  return (
    <span
      aria-hidden="true"
      style={{ "--ex-tide": `${n((amount - 1) * 100)}%` } as React.CSSProperties}
      className={cn(
        "absolute inset-0 transition-[translate] spring-spatial-slow",
        axis === "across" ? "translate-x-(--ex-tide) rtl:translate-x-[calc(var(--ex-tide)*-1)] rtl:-scale-x-100" : "translate-y-(--ex-tide)",
        className,
      )}
    >
      <span ref={wave} style={waves[axis]} className={cn("absolute bg-inherit", axis === "across" ? "-inset-y-6 left-[calc(100%-0.5px)] w-2" : "-inset-x-6 top-[calc(100%-0.5px)] h-2")} />
    </span>
  );
}

/** Keeps the end of a long name in sight: "quarterly-rep…2026.pdf". */
function Name({ children }: { children: string }) {
  const tail = children.length > 24 ? children.slice(-10) : "";
  return (
    <span className="flex min-w-0" title={children}>
      <span className="truncate">{tail ? children.slice(0, -10) : children}</span>
      <span className="shrink-0 whitespace-pre">{tail}</span>
    </span>
  );
}

function statusText({ status, progress, error }: UploadItem, labels: FileUploadLabels) {
  if (status === "uploading") return progress === null ? labels.uploading : formatPercent(progress);
  return status === "waiting" ? labels.waiting : status === "done" ? labels.uploaded : status === "error" ? error : undefined;
}

const cross = "m7 7 10 10M17 7 7 17";
const again = "M19.5 12a7.5 7.5 0 1 1-2.2-5.300L20 9.400M20 4.500v4.900h-4.9";

function Line({ ref, item, leaving, labels, disabled, motion, onRemove, onRetry }: RowProps) {
  const { file, status, progress } = item;
  const picture = usePicture(file);
  const text = statusText(item, labels);
  const busy = status === "uploading" || status === "waiting";
  return (
    <li
      ref={ref}
      data-slot="file-upload-item"
      data-status={status}
      data-leaving={leaving ? "" : undefined}
      inert={leaving}
      className="grid grid-rows-[1fr] transition-[grid-template-rows,opacity,scale] spring-spatial-default starting:scale-95 starting:grid-rows-[0fr] starting:opacity-0 data-leaving:scale-95 data-leaving:grid-rows-[0fr] data-leaving:opacity-0"
    >
      <div className="min-h-0 overflow-hidden">
        <div className={cn("relative isolate mb-2 flex min-h-16 items-center gap-3 overflow-hidden rounded-shape-large bg-surface-container py-1 ps-3 pe-2 transition-colors spring-effects-default", status === "error" && "bg-error-container/50")}>
          <span aria-hidden="true" className={cn("absolute inset-0 -z-10 transition-opacity spring-effects-slow", status !== "uploading" && "opacity-0")}>
            <Tide axis="across" amount={status === "done" ? 1.03 : status === "uploading" ? (progress ?? 0) : 0} className="bg-secondary-container" />
          </span>
          <span className={cn("grid size-10 shrink-0 place-items-center overflow-hidden rounded-shape-medium text-label-small", status === "error" ? "bg-error text-on-error" : "bg-tertiary-container text-on-tertiary-container")}>
            {picture ? <img src={picture} alt="" className="size-full animate-fade-in object-cover" /> : extension(file.name).slice(0, 4)}
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-body-large">
              <Name>{file.name}</Name>
            </span>
            <span className={cn("text-body-small tabular-nums", status === "error" ? "line-clamp-2 text-on-error-container" : "truncate text-on-surface-variant")}>
              {status !== "error" && formatSize(file.size)}
              {text && status !== "error" && " · "}
              {text}
            </span>
          </span>
          {status === "done" && <Done motion={motion} />}
          {status === "error" && (
            <Button size="icon-sm" variant="standard" motion={motion} disabled={disabled} aria-label={`${labels.retry} ${file.name}`} onClick={onRetry}>
              <Icon d={again} />
            </Button>
          )}
          <Button size="icon-sm" variant="standard" motion={motion} disabled={disabled} data-remove={item.id} aria-label={`${busy ? labels.cancel : labels.remove} ${file.name}`} onClick={onRemove}>
            <Icon d={cross} />
          </Button>
        </div>
      </div>
    </li>
  );
}

function Tile({ ref, item, leaving, labels, disabled, motion, onRemove, onRetry }: RowProps) {
  const { file, status, progress } = item;
  const picture = usePicture(file);
  const text = statusText(item, labels);
  const busy = status === "uploading" || status === "waiting";
  return (
    <li
      ref={ref}
      data-slot="file-upload-item"
      data-status={status}
      data-leaving={leaving ? "" : undefined}
      inert={leaving}
      className="group/tile relative isolate aspect-square overflow-hidden rounded-shape-large bg-surface-container transition-[scale,opacity] spring-spatial-default starting:scale-50 starting:opacity-0 data-leaving:scale-50 data-leaving:opacity-0"
    >
      {picture ? (
        <img src={picture} alt={file.name} className="absolute inset-0 size-full object-cover" />
      ) : (
        <span className="absolute inset-0 flex flex-col items-center justify-center gap-1 p-3 text-center">
          <span className="text-title-medium text-on-surface-variant">{extension(file.name)}</span>
          <span className="w-full truncate text-body-small text-on-surface-variant">{file.name}</span>
        </span>
      )}
      {(busy || status === "done") && (
        // The picture comes up out of it, from the bottom.
        <span className={cn("absolute inset-0 transition-opacity spring-effects-slow", status === "done" && "opacity-0")}>
          <Tide axis="up" amount={status === "waiting" ? 1 : 1 - (progress ?? 0)} className="bg-surface/75" />
        </span>
      )}
      {status === "error" && <span className="absolute inset-0 bg-error-container/85" />}
      {text && (
        <span
          title={status === "error" ? text : undefined}
          className={cn(
            "absolute start-1.5 bottom-1.5 max-w-[calc(100%-0.75rem)] truncate rounded-shape-full px-2 py-0.5 text-label-medium tabular-nums",
            status === "error" ? "bg-error-container text-on-error-container" : "bg-surface/85 text-on-surface",
            status === "done" && "sr-only",
          )}
        >
          {text}
        </span>
      )}
      {status === "error" && (
        <Button size="icon-sm" variant="filled" motion={motion} disabled={disabled} className="absolute inset-0 m-auto" aria-label={`${labels.retry} ${file.name}`} onClick={onRetry}>
          <Icon d={again} />
        </Button>
      )}
      <Button size="icon-xs" variant="tonal" motion={motion} disabled={disabled} data-remove={item.id} className="absolute end-1.5 top-1.5" aria-label={`${busy ? labels.cancel : labels.remove} ${file.name}`} onClick={onRemove}>
        <Icon d={cross} />
      </Button>
    </li>
  );
}

/** A check that lands with a pop. */
function Done({ motion }: { motion?: MotionProp }) {
  return (
    <span aria-hidden="true" className="grid size-8 shrink-0 animate-pop place-items-center text-primary">
      <Shape name="cookie-9" motion={motion} className="col-start-1 row-start-1 size-7" />
      <Icon d="m8 12.5 2.8 2.800L16.2 9.5" className="col-start-1 row-start-1 size-6 text-on-primary" />
    </span>
  );
}
