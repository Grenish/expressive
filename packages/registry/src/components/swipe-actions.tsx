"use client";

import * as React from "react";
import { getSpring } from "@/registry/tokens/motion";
import { clamp, n } from "@/registry/lib/dial";
import { springSettled, stepSpring } from "@/registry/lib/spring";
import { resolveScheme } from "@/registry/lib/use-fluid";
import { type MotionProp, useMotion } from "@/registry/lib/use-motion";
import { useReducedMotion } from "@/registry/lib/use-reduced-motion";
import { cn } from "@/registry/lib/utils";

/*
 * Actions behind a row: swipe it aside to uncover them, swipe further to do the
 * first one right away. Works around anything:
 *   <SwipeActions
 *     start={{ label: "Mark as read", icon: <Mail />, onAction: read }}
 *     end={[{ label: "Delete", icon: <Trash />, color: "error", dismiss: true, onAction: remove }, …]}
 *   >
 *     <MessageRow />
 *   </SwipeActions>
 *
 * In a <SwipeActionsGroup> the rows hold on to each other: the ones next to the
 * swiped row come along a little, until it snaps free. The group is a list and
 * the rows its items, and only one of them is open at a time.
 *
 * The actions are buttons, so they also work without swiping: tabbing to one
 * uncovers it. Always offer them somewhere else, too, like a menu.
 */

export interface SwipeAction {
  label: string;
  icon: React.ReactNode;
  color?: "primary" | "secondary" | "tertiary" | "error" | "neutral";
  /**
   * Does it. With `dismiss` this comes after the row has slid out and closed:
   * remove the item here, or return false to bring the row back.
   */
  onAction: () => unknown;
  /** The row leaves: for archive and delete. */
  dismiss?: boolean;
}

export interface SwipeActionsProps extends Omit<React.ComponentProps<"div">, "ref"> {
  /** Uncovered by swiping toward the end. The first one sits at the edge, and a full swipe does it. */
  start?: SwipeAction | SwipeAction[];
  /** Uncovered by swiping toward the start. */
  end?: SwipeAction | SwipeAction[];
  /** Whether swiping all the way does the first action. Otherwise it has to be pressed. */
  fullSwipe?: boolean;
  disabled?: boolean;
  motion?: MotionProp;
  /** Classes for the part that moves. */
  contentClassName?: string;
}

type Side = "start" | "end";

/** Room for one action, and between it and the row. */
const ACTION = 72;
const GAP = 6;
/** How far a row is pulled before it lets go of its neighbors. */
const HOLD = 44;
/** How much the first, second and third neighbor come along. */
const PULL = [0.34, 0.12, 0.04];

const colors: Record<NonNullable<SwipeAction["color"]>, string> = {
  primary: "bg-primary-container text-on-primary-container data-picked:bg-primary data-picked:text-on-primary",
  secondary: "bg-secondary-container text-on-secondary-container data-picked:bg-secondary data-picked:text-on-secondary",
  tertiary: "bg-tertiary-container text-on-tertiary-container data-picked:bg-tertiary data-picked:text-on-tertiary",
  error: "bg-error-container text-on-error-container data-picked:bg-error data-picked:text-on-error",
  neutral: "bg-surface-container-highest text-on-surface data-picked:bg-inverse-surface data-picked:text-inverse-on-surface",
};

const list = (actions?: SwipeAction | SwipeAction[]) => (actions ? [actions].flat() : []);
const tick = () => typeof navigator !== "undefined" && navigator.vibrate?.(8);

/* ----------------------------------------------------------------- group -- */

interface Row {
  element: HTMLElement;
  /** Comes along with a neighbor, or springs back from it. */
  tug: (x: number, held: boolean) => void;
  close: () => void;
}

const GroupContext = React.createContext<React.RefObject<Set<Row>> | null>(null);

export function SwipeActionsGroup({ className, ...props }: React.ComponentProps<"ul">) {
  const rows = React.useRef(new Set<Row>());
  return (
    <GroupContext value={rows}>
      <ul
        data-slot="swipe-actions-group"
        // Safari drops list semantics when list-style is none; restore them.
        role="list"
        className={cn("flex flex-col gap-0.5", className)}
        {...props}
      />
    </GroupContext>
  );
}

/* ------------------------------------------------------------------- row -- */

export function SwipeActions({ start, end, fullSwipe = true, disabled, motion, className, contentClassName, children, ...props }: SwipeActionsProps) {
  const group = React.useContext(GroupContext);
  const Root = (group ? "li" : "div") as "div";
  const root = React.useRef<HTMLDivElement>(null);
  const content = React.useRef<HTMLDivElement>(null);
  const trays = { start: React.useRef<HTMLDivElement>(null), end: React.useRef<HTMLDivElement>(null) };
  const actions = { start: list(start), end: list(end) };
  const reducedMotion = useReducedMotion();
  const { animate } = useMotion(motion);

  /** The action that takes over its side: what letting go would do, or what was pressed. */
  const [picked, setPicked] = React.useState<{ side: Side; index: number }>();

  const live = React.useRef({
    x: { value: 0, velocity: 0 },
    /** Where it's going when nobody holds it. */
    goal: 0,
    /** While held: how far the finger went, and how much the row still has to catch up. */
    held: null as null | number,
    slack: { value: 0, velocity: 0 },
    free: false,
    frame: 0,
    time: 0,
    leaving: false,
    arrived: undefined as undefined | (() => void),
  });
  const now = live.current;

  /** 1 when `side` is uncovered by moving right. */
  const direction = (side: Side) => ((getComputedStyle(root.current!).direction === "rtl") === (side === "end") ? 1 : -1);
  const sideAt = (x: number): Side => (Math.sign(x) === direction("start") ? "start" : "end");
  const reveal = (side: Side) => actions[side].length * (ACTION + GAP);
  const threshold = (side: Side) => clamp(root.current!.offsetWidth * 0.5, reveal(side) + 40, reveal(side) + 150);

  const draw = () => {
    const { value } = now.x;
    content.current!.style.transform = value ? `translate3d(${n(value)}px, 0, 0)` : "";
    root.current!.toggleAttribute("data-moved", Math.abs(value) > 0.5);
    for (const side of ["start", "end"] as const) {
      const tray = trays[side].current;
      if (!tray) continue;
      const room = Math.max(value * direction(side) - GAP, 0);
      tray.style.width = `${n(room)}px`;
      tray.style.setProperty("--ex-swipe-part", String(n(clamp(room / (reveal(side) - GAP), 0, 1))));
    }
  };

  const run = () => {
    cancelAnimationFrame(now.frame);
    const scheme = resolveScheme(root.current, motion);
    const still = reducedMotion || scheme === "none";
    const spring = getSpring(still ? "expressive" : scheme, "spatial", "default", root.current);
    const step = (time: number) => {
      const dt = clamp((time - (now.time || time)) / 1000, 0, 0.064);
      now.time = time;
      if (now.held !== null) {
        if (still) now.slack.value = 0;
        else stepSpring(now.slack, 0, spring, dt);
        now.x.value = now.held + now.slack.value;
      } else if (still) Object.assign(now.x, { value: now.goal, velocity: 0 });
      else stepSpring(now.x, now.goal, spring, dt);

      const there = now.held !== null ? springSettled(now.slack, 0, 40) : springSettled(now.x, now.goal, 80) || (now.leaving && Math.abs(now.x.value) > Math.abs(now.goal));
      if (there && now.held === null) Object.assign(now.x, { value: now.goal, velocity: 0 });
      draw();
      if (!there) return void (now.frame = requestAnimationFrame(step));
      now.time = 0;
      now.arrived?.();
      now.arrived = undefined;
    };
    if (still) step(0);
    else now.frame = requestAnimationFrame(step);
  };

  const moveTo = (goal: number, arrived?: () => void) => {
    now.goal = goal;
    now.held = null;
    now.arrived = arrived;
    run();
  };
  const close = () => {
    if (now.leaving) return;
    setPicked(undefined);
    moveTo(0);
  };
  const others = () => [...(group?.current ?? [])].filter((row) => row.element !== root.current);
  const open = (side: Side) => {
    others().forEach((row) => row.close());
    setPicked(undefined);
    moveTo(direction(side) * reveal(side));
  };

  /** Called when the row goes away while it's still leaving, so the action isn't lost. */
  const pending = React.useRef<() => unknown>(undefined);
  const commit = (side: Side, index: number) => {
    const { dismiss, onAction } = actions[side][index]!;
    if (now.leaving) return;
    if (!dismiss) {
      onAction();
      setPicked(undefined);
      return moveTo(0);
    }
    setPicked({ side, index });
    now.leaving = true;
    pending.current = onAction;
    const element = root.current!;
    const back = () => {
      now.leaving = false;
      element.style.height = element.style.overflow = "";
      close();
    };
    moveTo(direction(side) * (element.offsetWidth + GAP), () => {
      const height = element.offsetHeight;
      element.style.overflow = "clip";
      void animate(element, { height: [`${height}px`, "0px"], opacity: [1, 0] }, { speed: "fast" }).finished.then(async () => {
        if (!pending.current) return;
        pending.current = undefined;
        moveFocus();
        if ((await onAction()) !== false || !root.current) return;
        await animate(element, { height: ["0px", `${height}px`], opacity: [0, 1] }).finished;
        element.style.opacity = "";
        back();
      }, () => {});
    });
  };

  /** What had the focus is about to go: hand it to the row below, or above. */
  const moveFocus = () => {
    if (!root.current?.contains(document.activeElement)) return;
    const rows = sorted();
    const index = rows.findIndex(({ element }) => element === root.current);
    (rows[index + 1] ?? rows[index - 1])?.element.focus({ preventScroll: true });
  };
  const sorted = () => [...(group?.current ?? [])].sort((a, b) => (a.element.compareDocumentPosition(b.element) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));

  // What the group and the listeners call always sees the latest render.
  const latest = React.useRef({ close, run });
  React.useEffect(() => {
    latest.current = { close, run };
  });

  React.useEffect(() => {
    const rows = group?.current;
    const row: Row = {
      element: root.current!,
      close: () => now.goal && latest.current.close(),
      tug: (x, held) => {
        if (now.leaving || now.goal) return;
        now.held = held ? x : null;
        now.slack = { value: 0, velocity: 0 };
        latest.current.run();
      },
    };
    rows?.add(row);
    return () => {
      rows?.delete(row);
      cancelAnimationFrame(now.frame);
      void pending.current?.();
      pending.current = undefined;
    };
  }, [group, now]);

  // Pressing anywhere else closes it.
  React.useEffect(() => {
    const press = (event: PointerEvent) => now.goal && !root.current?.contains(event.target as Node) && latest.current.close();
    document.addEventListener("pointerdown", press);
    return () => document.removeEventListener("pointerdown", press);
  }, [now]);

  /* ------------------------------------------------------------- pointer -- */

  const drag = React.useRef<{ id: number; x: number; y: number; from: number; locked: boolean; last: number; at: number; speed: number; near: Array<{ row: Row; pull: number }> }>(undefined);
  /** The press that ends a swipe is not a press on the row. */
  const swallow = React.useRef(false);

  const onPointerDown = (event: React.PointerEvent) => {
    swallow.current = false;
    if (disabled || now.leaving || event.button !== 0 || drag.current) return;
    if ((event.target as Element).closest("input, textarea, select, [contenteditable=true], [data-swipe-ignore]")) return;
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, from: now.x.value, locked: false, last: event.clientX, at: event.timeStamp, speed: 0, near: [] };
  };

  const onPointerMove = (event: React.PointerEvent) => {
    const hold = drag.current;
    if (!hold || hold.id !== event.pointerId) return;
    let dx = event.clientX - hold.x;
    if (!hold.locked) {
      const dy = Math.abs(event.clientY - hold.y);
      if (Math.max(Math.abs(dx), dy) < 7) return;
      if (dy > Math.abs(dx)) return void (drag.current = undefined);
      hold.locked = true;
      // It starts where it is, instead of jumping the distance it took to be sure.
      hold.x += Math.sign(dx) * 7;
      dx -= Math.sign(dx) * 7;
      swallow.current = true;
      root.current!.setPointerCapture?.(event.pointerId);
      root.current!.setAttribute("data-dragging", "");
      if (event.pointerType === "mouse") getSelection()?.removeAllRanges();
      others().forEach((row) => row.close());
      const rows = sorted();
      const index = rows.findIndex(({ element }) => element === root.current);
      hold.near = rows.flatMap((row, i) => {
        const pull = PULL[Math.abs(i - index) - 1];
        return i === index || !pull ? [] : [{ row, pull }];
      });
      now.free = !hold.near.length || hold.from !== 0;
      now.slack = { value: 0, velocity: 0 };
    }
    const dt = Math.max(event.timeStamp - hold.at, 1) / 1000;
    hold.speed += ((event.clientX - hold.last) / dt - hold.speed) * 0.5;
    [hold.last, hold.at] = [event.clientX, event.timeStamp];

    let x = hold.from + dx;
    const side = sideAt(x);
    // Nothing there: it gives a little.
    if (!actions[side].length) x = Math.sign(x) * 22 * (1 - Math.exp(-Math.abs(x) / 90));
    if (!now.free) {
      const pulled = x * 0.55;
      if (Math.abs(x) > HOLD * 1.8) {
        now.free = true;
        tick();
        // Snaps to the finger.
        now.slack = { value: pulled - x, velocity: 0 };
        hold.near.forEach(({ row }) => row.tug(0, false));
      } else {
        x = pulled;
        hold.near.forEach(({ row, pull }) => row.tug(pulled * pull, true));
      }
    }
    now.held = x;
    const armed = fullSwipe && actions[side].length > 0 && Math.abs(x) > threshold(side);
    if (armed !== Boolean(picked) || (picked && picked.side !== side)) {
      if (armed) tick();
      setPicked(armed ? { side, index: 0 } : undefined);
    }
    run();
  };

  const onPointerEnd = (event: React.PointerEvent) => {
    const hold = drag.current;
    if (!hold || hold.id !== event.pointerId) return;
    drag.current = undefined;
    if (!hold.locked) return;
    root.current!.removeAttribute("data-dragging");
    hold.near.forEach(({ row }) => row.tug(0, false));
    // Where the finger is. The row may still be catching up with it.
    const value = now.held ?? now.x.value;
    const side = sideAt(value);
    // A finger that rested before letting go isn't throwing it.
    const speed = event.timeStamp - hold.at > 80 ? 0 : hold.speed;
    now.x.velocity = speed;
    if (event.type === "pointercancel" || !actions[side].length) return close();
    if (picked) return commit(picked.side, picked.index);
    const outward = speed * Math.sign(value);
    if (outward > 400 || (outward > -400 && Math.abs(value) > reveal(side) / 2)) open(side);
    else close();
  };

  /* -------------------------------------------------------------- render -- */

  const tray = (side: Side) =>
    actions[side].length > 0 && (
      <div
        ref={trays[side]}
        data-slot="swipe-actions-tray"
        className={cn("absolute inset-y-0 flex w-0 gap-1", side === "start" ? "start-0" : "end-0 flex-row-reverse")}
        onFocus={(event) => event.target.matches(":focus-visible") && now.goal !== direction(side) * reveal(side) && open(side)}
        onBlur={(event) => !now.leaving && !event.currentTarget.contains(event.relatedTarget as Node | null) && close()}
      >
        {actions[side].map((action, index) => {
          const mine = picked?.side === side && picked.index === index;
          return (
            <button
              key={action.label}
              type="button"
              disabled={disabled}
              aria-label={action.label}
              data-picked={mine ? "" : undefined}
              onClick={() => commit(side, index)}
              className={cn(
                "state-layer focus-ring relative flex min-w-0 basis-0 cursor-pointer items-center justify-center gap-2 overflow-hidden rounded-shape-full whitespace-nowrap [--ex-focus-ring-offset:-3px]",
                "transition-[flex-grow,background-color,color,opacity] spring-spatial-fast",
                picked?.side === side && !mine ? "grow-0 opacity-0" : "grow",
                colors[action.color ?? "secondary"],
              )}
            >
              <span aria-hidden="true" className={cn("flex shrink-0 transition-[scale] spring-spatial-fast [&_svg]:size-6", mine && "scale-115")}>
                <span className="flex scale-(--ex-swipe-part)">{action.icon}</span>
              </span>
              <span aria-hidden="true" className={cn("overflow-hidden text-label-large transition-[max-width,opacity] spring-spatial-fast", mine ? "max-w-40" : "-me-2 max-w-0 opacity-0")}>
                {action.label}
              </span>
            </button>
          );
        })}
      </div>
    );

  return (
    <Root
      ref={root}
      data-slot="swipe-actions"
      data-motion={motion}
      tabIndex={-1}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      // Links and pictures would be dragged away instead.
      onDragStart={(event) => event.preventDefault()}
      onClickCapture={(event) => {
        const inside = content.current!.contains(event.target as Node);
        // A press on an open row closes it.
        if (!swallow.current && !(inside && now.goal)) return;
        event.preventDefault();
        event.stopPropagation();
        if (!swallow.current) close();
        swallow.current = false;
      }}
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !now.goal) return;
        event.stopPropagation();
        root.current!.focus({ preventScroll: true });
        close();
      }}
      {...props}
      className={cn("group/swipe relative touch-pan-y overflow-x-clip outline-none data-dragging:select-none", className)}
    >
      {tray("start")}
      <div
        ref={content}
        data-slot="swipe-actions-content"
        className={cn("relative rounded-shape-none transition-[border-radius] spring-spatial-fast group-data-moved/swipe:overflow-clip group-data-moved/swipe:rounded-shape-extra-large", contentClassName)}
      >
        {children}
      </div>
      {tray("end")}
    </Root>
  );
}
