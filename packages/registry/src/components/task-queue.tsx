"use client";

import * as React from "react";
import { Button } from "@/registry/components/button";
import { useLeaving } from "@/registry/lib/use-leaving";
import { type MotionProp, useMotion } from "@/registry/lib/use-motion";
import { cn } from "@/registry/lib/utils";

/*
 * What to send to the agent once it's done with what it's doing. Sits above the
 * composer while messages are waiting, and takes no room when none are:
 *   <TaskQueue items={queue} onItemsChange={setQueue} onSendNow={steer} attached />
 *   <PromptInput onSubmit={(message) => (busy ? enqueue(message) : send(message))}>…</PromptInput>
 *
 * Messages can be edited in place, put in another order (drag the number, or
 * use the arrow keys on it), sent right away or taken out. It only keeps the
 * list: when the agent is free, take the first item out and send it. Don't take
 * one that is being edited (`onEditingChange` tells) or while it's `paused`.
 */

export interface QueuedTask {
  id: string;
  text: string;
  /** A second line, e.g. what is attached: "2 files". */
  detail?: React.ReactNode;
}

export interface TaskQueueLabels {
  /** Names the queue: "3 queued". */
  queued: (count: number) => string;
  next: string;
  paused: string;
  pause: string;
  resume: string;
  clear: string;
  show: string;
  hide: string;
  sendNow: string;
  edit: string;
  save: string;
  cancel: string;
  remove: string;
  reorder: string;
  moved: (position: number, count: number) => string;
}

const defaultLabels: TaskQueueLabels = {
  queued: (count) => `${count} queued`,
  next: "Next",
  paused: "Paused",
  pause: "Pause the queue",
  resume: "Resume the queue",
  clear: "Clear the queue",
  show: "Show the queue",
  hide: "Hide the queue",
  sendNow: "Send now",
  edit: "Edit",
  save: "Save",
  cancel: "Cancel",
  remove: "Remove",
  reorder: "Reorder",
  moved: (position, count) => `Moved to ${position} of ${count}`,
};

export interface TaskQueueProps<Task extends QueuedTask = QueuedTask> extends Omit<React.ComponentProps<"section">, "children"> {
  items: readonly Task[];
  /** Called with the whole list after an edit, a move or a removal. */
  onItemsChange: (items: Task[]) => void;
  /** Adds a button that sends a message into the running answer. It's out of `items` by then. */
  onSendNow?: (item: Task) => void;
  /** Nothing is sent on its own while paused. */
  paused?: boolean;
  /** Adds the pause button. */
  onPausedChange?: (paused: boolean) => void;
  /** The message that is being edited, or null. Hold it back until this is null again. */
  onEditingChange?: (id: string | null) => void;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Tucks it behind the composer below it. */
  attached?: boolean;
  /** Words for the buttons and screen readers, for translation. */
  labels?: Partial<TaskQueueLabels>;
  motion?: MotionProp;
}

function Icon({ d, className }: { d: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d={d} />
    </svg>
  );
}

const paths = {
  queue: "M4 6h16M4 12h10M4 18h10M18 11v7M15 15l3 3 3-3",
  pause: "M9 6v12M15 6v12",
  resume: "M8 5.5v13l10.5-6.5Z",
  clear: "M5 7h14M10 11v6M14 11v6M7 7l1 13h8l1-13M9 7V4h6v3",
  chevron: "m7 14.5 5-5 5 5",
  send: "M12 19V5.500M6 11.500l6-6 6 6",
  edit: "M4.5 19.500v-3.500L16 4.500l3.5 3.500L8 19.500Z",
  save: "m5.5 12.5 4.5 4.500L18.5 8",
  cross: "m7 7 10 10M17 7 7 17",
  grip: "M9 6h.01M9 12h.01M9 18h.01M15 6h.01M15 12h.01M15 18h.01",
};

const opening = "grid transition-[grid-template-rows,opacity] spring-spatial-default";

export function TaskQueue<Task extends QueuedTask = QueuedTask>({
  items,
  onItemsChange,
  onSendNow,
  paused = false,
  onPausedChange,
  onEditingChange,
  open: openProp,
  defaultOpen = true,
  onOpenChange,
  attached,
  labels: labelsProp,
  motion,
  className,
  ...props
}: TaskQueueProps<Task>) {
  const id = React.useId();
  const labels = { ...defaultLabels, ...labelsProp };
  const list = React.useRef<HTMLOListElement>(null);
  const [innerOpen, setInnerOpen] = React.useState(defaultOpen);
  const open = openProp ?? innerOpen;
  const [editing, setEditing] = React.useState<{ id: string; text: string } | null>(null);
  const [said, setSaid] = React.useState("");
  const rows = useLeaving(items, (item) => item.id);
  const keepPlaces = usePlaces(list, items, motion);

  const edit = (item: Task | null) => {
    setEditing(item && { id: item.id, text: item.text });
    onEditingChange?.(item?.id ?? null);
  };
  /** Back to the button that opened it, once it's there again. */
  const focusRow = (id: string, part: string) => requestAnimationFrame(() => list.current?.querySelector<HTMLElement>(`[data-task="${CSS.escape(id)}"] [data-part=${part}]`)?.focus());

  const remove = (item: Task) => {
    if (list.current?.contains(document.activeElement)) {
      const index = items.indexOf(item);
      const neighbor = items[index + 1] ?? items[index - 1];
      if (neighbor) focusRow(neighbor.id, "remove");
    }
    if (editing?.id === item.id) edit(null);
    onItemsChange(items.filter((other) => other !== item));
  };
  const save = () => {
    const item = items.find((other) => other.id === editing?.id);
    const text = editing?.text.trim();
    edit(null);
    if (!item) return;
    if (!text) return remove(item);
    if (text !== item.text) onItemsChange(items.map((other) => (other === item ? { ...item, text } : other)));
    focusRow(item.id, "edit");
  };
  const move = (from: number, to: number) => {
    if (from === to || to < 0 || to >= items.length) return;
    keepPlaces();
    const next = [...items];
    next.splice(to, 0, ...next.splice(from, 1));
    onItemsChange(next);
    setSaid(labels.moved(to + 1, items.length));
    focusRow(items[from]!.id, "handle");
  };
  const grab = useSort(list, items.length, move);

  if (!rows.length) return null;
  const small = { size: "icon-xs", variant: "standard", motion } as const;

  return (
    <section
      data-slot="task-queue"
      data-motion={motion}
      data-paused={paused ? "" : undefined}
      aria-labelledby={`${id}-title`}
      className={cn(opening, "w-full text-on-surface starting:grid-rows-[0fr] starting:opacity-0", items.length ? "grid-rows-[1fr]" : "grid-rows-[0fr] opacity-0", attached && "-mb-5 px-3", className)}
      {...props}
    >
      <div className="min-h-0 min-w-0 overflow-hidden">
        <div className={cn("overflow-hidden rounded-shape-large border border-outline-variant/60 bg-surface-container-low", attached && "rounded-b-none border-b-0 pb-5")}>
          <div className="flex min-h-11 items-center gap-1 ps-3 pe-1.5">
            <Icon d={paused ? paths.pause : paths.queue} className={cn("me-1.5 size-4.5 shrink-0", paused ? "text-on-surface-variant" : "text-tertiary")} />
            <h3 id={`${id}-title`} className="shrink-0 text-title-small tabular-nums">
              {labels.queued(items.length)}
            </h3>
            <span className="min-w-0 flex-1 truncate ps-1.5 text-body-small text-on-surface-variant">
              {paused ? labels.paused : !open && items[0]?.text}
            </span>
            {onPausedChange && (
              <Button {...small} aria-label={paused ? labels.resume : labels.pause} onClick={() => onPausedChange(!paused)}>
                <Icon d={paused ? paths.resume : paths.pause} className="size-4.5!" />
              </Button>
            )}
            {items.length > 1 && (
              <Button {...small} aria-label={labels.clear} onClick={() => { edit(null); onItemsChange([]); }}>
                <Icon d={paths.clear} className="size-4.5!" />
              </Button>
            )}
            <Button
              {...small}
              aria-label={open ? labels.hide : labels.show}
              aria-expanded={open}
              aria-controls={`${id}-list`}
              onClick={() => {
                if (openProp === undefined) setInnerOpen(!open);
                onOpenChange?.(!open);
              }}
            >
              <Icon d={paths.chevron} className={cn("size-4.5! transition-[rotate] spring-spatial-fast", open && "rotate-180")} />
            </Button>
          </div>
          <div inert={!open} className={cn(opening, open ? "grid-rows-[1fr]" : "grid-rows-[0fr] opacity-0")}>
            <div className="min-h-0 overflow-hidden">
              <ol ref={list} id={`${id}-list`} role="list" className="relative flex max-h-72 flex-col overflow-y-auto overscroll-contain px-1.5 pb-1.5">
                {rows.map(({ key, item, leaving, ref }) => {
                  const index = items.indexOf(item);
                  const active = editing?.id === item.id && !leaving;
                  const name = item.text.length > 60 ? `${item.text.slice(0, 60)}…` : item.text;
                  return (
                    <li
                      key={key}
                      ref={ref}
                      data-slot="task-queue-item"
                      data-task={item.id}
                      data-leaving={leaving ? "" : undefined}
                      inert={leaving}
                      className={cn(opening, "relative shrink-0 grid-rows-[1fr] starting:grid-rows-[0fr] starting:opacity-0 data-leaving:grid-rows-[0fr] data-leaving:opacity-0 data-lifted:z-10")}
                    >
                      <div className="min-h-0 overflow-hidden in-data-lifted:overflow-visible">
                        <div className={cn("group/task flex items-start gap-1 rounded-shape-medium py-0.5 pe-0.5 transition-[background-color,box-shadow,scale] spring-spatial-fast in-data-lifted:scale-[1.02] in-data-lifted:bg-surface-container-highest in-data-lifted:shadow-elevation-3", active ? "bg-surface-container-high" : "hover:bg-surface-container")}>
                          <button
                            type="button"
                            data-part="handle"
                            disabled={items.length < 2 || active}
                            aria-label={`${labels.reorder} ${name}`}
                            aria-describedby={`${id}-${key}`}
                            onPointerDown={(event) => grab(event, index)}
                            onKeyDown={(event) => {
                              const by = event.key === "ArrowUp" ? -1 : event.key === "ArrowDown" ? 1 : 0;
                              if (!by) return;
                              event.preventDefault();
                              move(index, index + by);
                            }}
                            className="focus-ring grid size-8 shrink-0 cursor-grab touch-none place-items-center rounded-shape-small text-label-medium text-on-surface-variant tabular-nums disabled:cursor-default"
                          >
                            <span className={cn("col-start-1 row-start-1 transition-opacity spring-effects-fast in-[button:enabled:is(:hover,:focus-visible)]:opacity-0", index === 0 && !paused && "text-tertiary")}>{index + 1 || ""}</span>
                            <Icon d={paths.grip} className="col-start-1 row-start-1 size-4.5 stroke-[2.6] opacity-0 transition-opacity spring-effects-fast in-[button:enabled:is(:hover,:focus-visible)]:opacity-100" />
                          </button>
                          {active ? (
                            <textarea
                              aria-label={labels.edit}
                              value={editing.text}
                              rows={1}
                              ref={(field) => {
                                if (field && document.activeElement !== field && !field.dataset.ready) {
                                  field.dataset.ready = "";
                                  field.focus();
                                  field.setSelectionRange(field.value.length, field.value.length);
                                }
                              }}
                              onChange={(event) => setEditing({ id: item.id, text: event.target.value })}
                              onKeyDown={(event) => {
                                if (event.nativeEvent.isComposing) return;
                                if (event.key === "Enter" && !event.shiftKey) {
                                  event.preventDefault();
                                  save();
                                } else if (event.key === "Escape") {
                                  event.stopPropagation();
                                  edit(null);
                                  focusRow(item.id, "edit");
                                }
                              }}
                              className="field-sizing-content max-h-40 min-w-0 flex-1 resize-none bg-transparent py-1.5 text-body-medium text-on-surface outline-none"
                            />
                          ) : (
                            <div id={`${id}-${key}`} className="min-w-0 flex-1 py-1.5" onDoubleClick={() => edit(item)}>
                              <p className="line-clamp-2 text-body-medium wrap-anywhere">
                                {index === 0 && !paused && <span className="me-1.5 text-label-medium text-tertiary">{labels.next}</span>}
                                {item.text}
                              </p>
                              {item.detail && <div className="text-body-small text-on-surface-variant">{item.detail}</div>}
                            </div>
                          )}
                          <div className="flex shrink-0">
                            {active ? (
                              <>
                                <Button {...small} aria-label={labels.cancel} onClick={() => { edit(null); focusRow(item.id, "edit"); }}>
                                  <Icon d={paths.cross} className="size-4.5!" />
                                </Button>
                                <Button {...small} variant="tonal" aria-label={labels.save} onClick={save}>
                                  <Icon d={paths.save} className="size-4.5!" />
                                </Button>
                              </>
                            ) : (
                              <>
                                {onSendNow && (
                                  <Button {...small} aria-label={`${labels.sendNow}: ${name}`} onClick={() => { remove(item); onSendNow(item); }}>
                                    <Icon d={paths.send} className="size-4.5!" />
                                  </Button>
                                )}
                                <Button {...small} data-part="edit" aria-label={`${labels.edit} ${name}`} onClick={() => edit(item)}>
                                  <Icon d={paths.edit} className="size-4.5!" />
                                </Button>
                                <Button {...small} data-part="remove" aria-label={`${labels.remove} ${name}`} onClick={() => remove(item)}>
                                  <Icon d={paths.cross} className="size-4.5!" />
                                </Button>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </div>
          </div>
        </div>
      </div>
      <span role="status" className="sr-only">
        {said}
      </span>
    </section>
  );
}

/* --------------------------------------------------------------- sorting -- */

const rowsIn = (list: HTMLElement | null) => [...(list?.querySelectorAll<HTMLElement>(":scope > :not([data-leaving])") ?? [])];

/** Has rows glide to their new place when the order changes. Call what it returns just before changing it. */
function usePlaces(list: React.RefObject<HTMLElement | null>, items: readonly unknown[], motion?: MotionProp) {
  const { animate } = useMotion(motion);
  const places = React.useRef<Map<Element, number>>(undefined);
  React.useLayoutEffect(() => {
    const before = places.current;
    places.current = undefined;
    if (!before) return;
    for (const row of rowsIn(list.current)) {
      // Where a drag left it. Off without a transition: the new order has it in the right place.
      row.style.transition = "none";
      row.style.translate = "";
      const by = (before.get(row) ?? 0) - row.getBoundingClientRect().top;
      row.style.transition = "";
      if (before.has(row) && Math.abs(by) > 0.5) {
        void animate(row, { transform: [`translateY(${by}px)`, "translateY(0px)"] }, { speed: "fast" }).finished.then(
          () => (row.style.transform = ""),
          () => {},
        );
      }
    }
  }, [items, list, animate]);
  return () => (places.current = new Map(rowsIn(list.current).map((row) => [row, row.getBoundingClientRect().top])));
}

/** Lifts a row and lets the others make room. Nothing changes until it's dropped. */
function useSort(list: React.RefObject<HTMLElement | null>, count: number, onMove: (from: number, to: number) => void) {
  const latest = React.useRef(onMove);
  React.useEffect(() => {
    latest.current = onMove;
  });
  const stop = React.useRef<() => void>(undefined);
  React.useEffect(() => () => stop.current?.(), []);

  return (event: React.PointerEvent, from: number) => {
    if (event.button !== 0 || count < 2) return;
    const rows = rowsIn(list.current);
    const boxes = rows.map((row) => row.getBoundingClientRect());
    const [row, box] = [rows[from]!, boxes[from]!];
    const { clientY: start, pointerId } = event;
    let to = from;
    row.setAttribute("data-lifted", "");

    const place = (by: number) => {
      // Not further than the ends of the list.
      const offset = Math.min(Math.max(by, boxes[0]!.top - box.top), boxes.at(-1)!.bottom - box.bottom);
      const [top, bottom] = [box.top + offset, box.bottom + offset];
      to = from;
      rows.forEach((other, i) => {
        if (i === from) return;
        const middle = boxes[i]!.top + boxes[i]!.height / 2;
        const passed = i < from ? top < middle : bottom > middle;
        if (passed) to = i < from ? Math.min(to, i) : Math.max(to, i);
        other.style.transition = "translate var(--ex-spring-spatial-fast-duration) var(--ex-spring-spatial-fast-easing)";
        other.style.translate = passed ? `0 ${i < from ? box.height : -box.height}px` : "";
      });
      row.style.transition = "none";
      row.style.translate = `0 ${offset}px`;
    };
    const move = (moved: PointerEvent) => moved.pointerId === pointerId && place(moved.clientY - start);
    const end = (ended?: PointerEvent) => {
      if (ended && ended.pointerId !== pointerId) return;
      stop.current?.();
      if (ended?.type === "pointerup" && to !== from) latest.current(from, to);
      else for (const other of rows) Object.assign(other.style, { transition: "", translate: "" });
    };
    const key = (pressed: KeyboardEvent) => pressed.key === "Escape" && end();
    stop.current = () => {
      row.removeAttribute("data-lifted");
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
      window.removeEventListener("keydown", key, true);
      stop.current = undefined;
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
    window.addEventListener("keydown", key, true);
  };
}
