"use client";

import * as React from "react";
import {
  type DateRange,
  type DayButtonProps,
  DayPicker,
  type DayPickerProps,
  type DayProps,
  type DropdownProps,
  type MonthCaptionProps,
  useDayPicker,
} from "react-day-picker";
import { Select as BaseSelect } from "@base-ui/react/select";
import { cn } from "@/registry/lib/utils";
import { SelectItem } from "@/registry/components/select";

/*
 * Calendar: a month grid for picking a date, several dates or a range. The
 * date logic, keyboard grid (arrows, Home/End, Page Up/Down), localization and
 * ARIA come from react-day-picker; this file gives it the M3 Expressive look
 * and motion:
 *
 * - Months slide in on the spatial spring as you page, captions cross-fade.
 * - The selected day's circle springs open; today is outlined.
 * - Ranges: the two ends are filled circles joined by a tonal band that fades
 *   in, wraps from row to row as a rounded capsule, and never leaks out of a
 *   one-day range. After the first pick, pointing at (or arrowing to) another
 *   day previews the range in a lighter tone before you commit it.
 * - The caption opens M3's year picker: a grid of years, the current one
 *   selected. Pick one to jump straight there (Escape goes back).
 *
 *   <Calendar mode="single" selected={date} onSelect={setDate} />
 *   <Calendar mode="range" selected={range} onSelect={setRange} numberOfMonths={2} />
 *
 * Every react-day-picker prop works: `disabled`, `startMonth`/`endMonth` (they
 * also bound the year picker), `captionLayout="dropdown"` (month and year
 * menus in the caption instead of the year picker), `locale`, `weekStartsOn`,
 * `timeZone`, and for ranges `min`/`max` (the preview respects them) and
 * `excludeDisabled`…
 */

export type CalendarProps = DayPickerProps & {
  className?: string;
  /** Open a year grid from the month caption. Ignored with a dropdown `captionLayout`. */
  yearPicker?: boolean;
  /** In `mode="range"`, preview the range under the pointer or keyboard focus once the first end is picked. */
  rangePreview?: boolean;
};

function Chevron({ orientation = "left", className }: { orientation?: "up" | "down" | "left" | "right"; className?: string }) {
  const rotate = { left: "rtl:rotate-180", right: "rotate-180 rtl:rotate-0", up: "rotate-90", down: "-rotate-90" }[orientation];
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" className={cn("size-6", rotate, className)}>
      <path d="M14 18 8 12l6-6 1.4 1.4-4.6 4.6 4.6 4.6Z" />
    </svg>
  );
}

const navButton =
  "state-layer focus-ring inline-flex size-10 cursor-pointer items-center justify-center rounded-shape-full text-on-surface-variant disabled:cursor-default disabled:opacity-(--ex-disabled-content)";

/** Calendar days as whole numbers, read in the date's own zone (a `TZDate` with `timeZone`), so days compare and subtract exactly. */
const dayIndex = (date: Date) => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000;

/** The day the pointer or keyboard is on, while a range waits for its second end. */
const RangePreviewContext = React.createContext<{ hovered: Date | undefined; setHovered: (date: Date | undefined) => void } | null>(null);

/** The first end of a range still waiting for its second: `{ from }`, or `{ from, to }` on the same day (react-day-picker's first click). */
function pendingStart(selected: unknown) {
  const range = selected as DateRange | undefined;
  if (!range?.from) return undefined;
  return !range.to || dayIndex(range.from) === dayIndex(range.to) ? range.from : undefined;
}

/**
 * A day cell. In range mode it carries the band: `data-band` says which part
 * of it this day is (the ends draw half of it, toward the middle), and
 * `data-band-preview` marks a range that's only being pointed at, with
 * `data-band-pointed` on the day that would close it.
 */
function Day({ day, modifiers, children, ...props }: DayProps) {
  const preview = React.useContext(RangePreviewContext);
  const { selected, dayPickerProps } = useDayPicker();
  let band: "start" | "middle" | "end" | undefined;
  let tentative = false;
  let pointed = false;
  if (dayPickerProps.mode === "range" && !modifiers.hidden) {
    const range = selected as DateRange | undefined;
    let ends: [number, number] | undefined;
    if (range?.from && range.to && dayIndex(range.from) !== dayIndex(range.to)) {
      ends = [dayIndex(range.from), dayIndex(range.to)];
    } else {
      const from = pendingStart(selected);
      if (from && preview?.hovered) {
        const [a, b] = [dayIndex(from), dayIndex(preview.hovered)];
        // Mirror react-day-picker: a pick past `max` or short of `min` starts over instead of closing the range.
        const length = Math.abs(b - a);
        const { min = 0, max = 0 } = dayPickerProps;
        if (length > 0 && !(max > 0 && length > max) && !(min > 1 && length < min)) {
          ends = a < b ? [a, b] : [b, a];
          tentative = true;
        }
      }
    }
    const index = dayIndex(day.date);
    if (ends && index >= ends[0] && index <= ends[1]) band = index === ends[0] ? "start" : index === ends[1] ? "end" : "middle";
    pointed = tentative && band !== "middle" && dayIndex(preview!.hovered!) === index;
  }
  // Without outside days the month's first and last days are the band's visible edge, so it rounds off there too.
  let cap: "start" | "end" | undefined;
  if (band && !dayPickerProps.showOutsideDays) {
    const date = day.date;
    if (date.getDate() === 1) cap = "start";
    else if (new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1).getMonth() !== date.getMonth()) cap = "end";
  }
  return (
    <td
      {...props}
      data-band={band}
      data-band-preview={tentative ? "" : undefined}
      data-band-pointed={pointed ? "" : undefined}
      data-band-cap={cap}
    >
      {children}
    </td>
  );
}

/** A day: the selection circle sits under the number and springs open when the day is picked. */
function DayButton({ day, modifiers, children, onMouseEnter, onMouseLeave, onFocus, onBlur, ...props }: DayButtonProps) {
  const ref = React.useRef<HTMLButtonElement>(null);
  const preview = React.useContext(RangePreviewContext);
  const { selected } = useDayPicker();
  React.useEffect(() => {
    if (modifiers.focused) ref.current?.focus();
  }, [modifiers.focused]);
  const filled = Boolean(modifiers.selected) && !modifiers.range_middle;
  // Only a range waiting for its second end needs to know where you are; otherwise hovering costs nothing.
  const point = () => preview?.setHovered(pendingStart(selected) && !modifiers.disabled ? day.date : undefined);
  const leave = () => preview?.setHovered(undefined);
  return (
    <button
      ref={ref}
      data-filled={filled ? "" : undefined}
      onMouseEnter={(event) => {
        onMouseEnter?.(event);
        point();
      }}
      onMouseLeave={(event) => {
        onMouseLeave?.(event);
        leave();
      }}
      onFocus={(event) => {
        onFocus?.(event);
        point();
      }}
      onBlur={(event) => {
        onBlur?.(event);
        leave();
      }}
      {...props}
    >
      <span
        aria-hidden="true"
        className={cn(
          "absolute inset-0 -z-2 rounded-shape-full bg-primary transition-[scale,opacity] spring-spatial-fast",
          filled ? "scale-100 opacity-100" : "scale-50 opacity-0",
          modifiers.disabled && "bg-on-surface/(--ex-disabled-container)",
        )}
      />
      <span className="relative">{children}</span>
    </button>
  );
}

/*
 * Caption dropdowns (`captionLayout="dropdown"`): Expressive menus instead of
 * the browser's native select list. react-day-picker only reads
 * `event.target.value` from its dropdowns, so a change is handed over in that
 * shape.
 */
function Dropdown({ options = [], value, onChange, disabled, "aria-label": ariaLabel }: DropdownProps) {
  const current = Number(value);
  return (
    <BaseSelect.Root
      value={current}
      onValueChange={(next) => onChange?.({ target: { value: String(next) } } as React.ChangeEvent<HTMLSelectElement>)}
      disabled={disabled}
      items={options.map((option) => ({ value: option.value, label: option.label }))}
    >
      <BaseSelect.Trigger
        aria-label={ariaLabel}
        className="group/dropdown state-layer focus-ring inline-flex h-10 cursor-pointer items-center gap-0.5 rounded-shape-full ps-3 pe-2 text-title-small text-on-surface-variant data-disabled:cursor-default data-disabled:opacity-(--ex-disabled-content)"
      >
        <BaseSelect.Value />
        <Chevron orientation="down" className="size-5 transition-transform spring-spatial-fast group-data-popup-open/dropdown:rotate-90" />
      </BaseSelect.Trigger>
      <BaseSelect.Portal>
        <BaseSelect.Positioner alignItemWithTrigger={false} sideOffset={4} collisionPadding={8} className="z-50 outline-none">
          <BaseSelect.Popup
            data-slot="calendar-dropdown"
            className={cn(
              "flex max-h-[min(20rem,var(--available-height))] min-w-(--anchor-width) flex-col overflow-y-auto overscroll-contain rounded-shape-large bg-surface-container p-1 text-on-surface shadow-elevation-2 outline-none",
              "origin-(--transform-origin) transition-[transform,translate,scale,rotate,opacity] spring-spatial-fast",
              "data-starting-style:scale-y-75 data-starting-style:opacity-0 data-ending-style:scale-95 data-ending-style:opacity-0",
            )}
          >
            <BaseSelect.List className="flex flex-col gap-0.5">
              {options.map((option) => (
                <SelectItem key={option.value} value={option.value} disabled={option.disabled} className="h-10 tabular-nums">
                  {option.label}
                </SelectItem>
              ))}
            </BaseSelect.List>
          </BaseSelect.Popup>
        </BaseSelect.Positioner>
      </BaseSelect.Portal>
    </BaseSelect.Root>
  );
}

const YearsContext = React.createContext<{ open: boolean; setOpen: (open: boolean) => void; id: string } | null>(null);

/** The caption as a button that opens the year picker. */
function MonthCaption({ calendarMonth, displayIndex, children, ...props }: MonthCaptionProps) {
  const years = React.useContext(YearsContext);
  const { goToMonth } = useDayPicker();
  const trigger = React.useRef<HTMLButtonElement>(null);
  if (!years) return <div {...props}>{children}</div>;

  const close = (refocus: boolean) => {
    years.setOpen(false);
    if (refocus) requestAnimationFrame(() => trigger.current?.focus());
  };
  const pick = (year: number) => {
    // Keep the month; the first displayed month moves so this caption lands on `year`.
    const target = new Date(calendarMonth.date);
    target.setFullYear(year);
    target.setMonth(target.getMonth() - displayIndex);
    close(true);
    goToMonth(target);
  };

  return (
    <div {...props}>
      <button
        ref={trigger}
        type="button"
        aria-expanded={years.open}
        aria-controls={years.open ? years.id : undefined}
        onClick={() => years.setOpen(!years.open)}
        className="state-layer focus-ring -ms-1 inline-flex h-10 cursor-pointer items-center gap-0.5 rounded-shape-full ps-3 pe-2 text-on-surface-variant"
      >
        {children}
        <Chevron orientation={years.open ? "up" : "down"} className="size-5 transition-transform spring-spatial-fast" />
      </button>
      {years.open && displayIndex === 0 && (
        <YearGrid id={years.id} current={calendarMonth.date.getFullYear()} onPick={pick} onClose={() => close(true)} />
      )}
    </div>
  );
}

/** M3's year picker: three columns of years, the shown year filled, this year outlined. */
function YearGrid({ id, current, onPick, onClose }: { id: string; current: number; onPick: (year: number) => void; onClose: () => void }) {
  const { dayPickerProps } = useDayPicker();
  const grid = React.useRef<HTMLDivElement>(null);
  const thisYear = new Date().getFullYear();
  const from = dayPickerProps.startMonth?.getFullYear() ?? Math.min(thisYear - 100, current);
  const to = dayPickerProps.endMonth?.getFullYear() ?? Math.max(thisYear + 25, current);
  const list = Array.from({ length: to - from + 1 }, (_, i) => from + i);

  // Open centred on the shown year, with focus on it.
  React.useLayoutEffect(() => {
    const root = grid.current;
    const selected = root?.querySelector<HTMLButtonElement>('[aria-pressed="true"]');
    if (!root || !selected) return;
    root.scrollTop = selected.offsetTop - root.clientHeight / 2 + selected.offsetHeight / 2;
    selected.focus({ preventScroll: true });
  }, []);

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "Escape") {
      // Close just the years: inside a date picker's popover, the first Escape shouldn't close the whole picker.
      event.preventDefault();
      event.stopPropagation();
      onClose();
      return;
    }
    const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 3, ArrowUp: -3 }[event.key];
    if (!step) return;
    const buttons = Array.from(grid.current?.querySelectorAll<HTMLButtonElement>("button") ?? []);
    const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
    const rtl = getComputedStyle(grid.current!).direction === "rtl" && Math.abs(step) === 1 ? -1 : 1;
    const next = buttons[Math.min(buttons.length - 1, Math.max(0, index + step * rtl))];
    if (next) {
      event.preventDefault();
      next.focus({ preventScroll: true });
      // Keep it in view by scrolling the grid only, never the page.
      const root = grid.current!;
      if (next.offsetTop < root.scrollTop) root.scrollTop = next.offsetTop - 8;
      else if (next.offsetTop + next.offsetHeight > root.scrollTop + root.clientHeight) root.scrollTop = next.offsetTop + next.offsetHeight - root.clientHeight + 8;
    }
  };

  return (
    <div
      ref={grid}
      id={id}
      role="group"
      aria-label="Choose a year"
      onKeyDown={onKeyDown}
      className="absolute inset-x-0 top-12 bottom-0 z-10 grid animate-fade-in auto-rows-min grid-cols-3 gap-x-2 gap-y-2 overflow-y-auto overscroll-contain px-1 py-2 [scrollbar-width:thin]"
    >
      {list.map((year) => (
        <button
          key={year}
          type="button"
          aria-pressed={year === current}
          aria-current={year === thisYear ? "date" : undefined}
          onClick={() => onPick(year)}
          className={cn(
            "state-layer focus-ring h-9 cursor-pointer rounded-pill text-body-large tabular-nums text-on-surface-variant [--ex-control-height:2.25rem]",
            "transition-[background-color,color] spring-effects-fast",
            "aria-pressed:bg-primary aria-pressed:text-on-primary",
            year === thisYear && year !== current && "text-primary shadow-[inset_0_0_0_1px_var(--ex-color-primary)]",
          )}
        >
          {year}
        </button>
      ))}
    </div>
  );
}

export function Calendar({
  className,
  classNames,
  components,
  showOutsideDays = true,
  animate = true,
  yearPicker = true,
  rangePreview = true,
  ...props
}: CalendarProps) {
  const [yearsOpen, setYearsOpen] = React.useState(false);
  const [hovered, setHoveredState] = React.useState<Date | undefined>();
  const setHovered = React.useCallback(
    (date: Date | undefined) => setHoveredState((current) => (current && date && dayIndex(current) === dayIndex(date) ? current : date)),
    [],
  );
  const preview = React.useMemo(() => (props.mode === "range" && rangePreview ? { hovered, setHovered } : null), [props.mode, rangePreview, hovered, setHovered]);
  const id = React.useId();
  const dropdowns = Boolean(props.captionLayout?.startsWith("dropdown"));
  const years = yearPicker && !dropdowns ? { open: yearsOpen, setOpen: setYearsOpen, id: `${id}-years` } : null;
  // Dropdown captions list 100 years back and, unlike react-day-picker's default (this year), 25 ahead, like the year picker.
  const [bounds] = React.useState(() => {
    const year = new Date().getFullYear();
    return { startMonth: new Date(year - 100, 0, 1), endMonth: new Date(year + 25, 11, 1) };
  });

  return (
    <YearsContext value={years}>
      <RangePreviewContext value={preview}>
        <DayPicker
          data-slot="calendar"
          data-years={years?.open ? "" : undefined}
          showOutsideDays={showOutsideDays}
          animate={animate}
          startMonth={dropdowns ? bounds.startMonth : undefined}
          endMonth={dropdowns ? bounds.endMonth : undefined}
          className={cn("group/calendar relative w-fit text-on-surface", className)}
          classNames={{
            root: "",
            months: "relative flex flex-col gap-6 sm:flex-row",
            month: "flex flex-col gap-2",
            month_caption: "flex h-10 items-center pe-24",
            caption_label: "inline-flex items-center gap-1 text-title-small [&_svg]:size-5",
            dropdowns: "-ms-1 flex items-center",
            // The year picker covers the grid, so the month arrows and days step aside while it's open.
            nav: "absolute end-0 top-0 flex items-center transition-opacity spring-effects-fast group-data-years/calendar:invisible group-data-years/calendar:opacity-0",
            button_previous: navButton,
            button_next: navButton,
            chevron: "",
            month_grid: "border-collapse group-data-years/calendar:invisible",
            weekdays: "",
            weekday: "size-10 p-0 text-center text-body-medium text-on-surface",
            weeks: "",
            week: "",
            week_number_header: "size-10 text-label-medium text-on-surface-variant",
            week_number: "size-10 text-center text-label-medium text-on-surface-variant",
            day: cn(
              "relative size-10 p-0 text-center",
              // The range band: a layer behind the day. The ends draw the half toward the middle (under their circle), it
              // rounds off where a row (or, without outside days, the month) breaks it, fades in, and deepens from preview
              // to committed.
              "before:pointer-events-none before:absolute before:inset-y-0 before:start-0 before:end-0 before:bg-secondary-container before:opacity-0",
              "before:transition-[opacity,background-color] before:spring-effects-fast",
              "data-band:before:opacity-100 data-band-preview:before:bg-secondary-container/55",
              "data-[band=start]:before:start-1/2 data-[band=end]:before:end-1/2",
            // A preview ends in a round cap under the day you're pointing at, outlined as the end you'd pick.
            "data-band-preview:data-[band=start]:before:start-0 data-band-preview:data-[band=start]:before:rounded-s-full",
            "data-band-preview:data-[band=end]:before:end-0 data-band-preview:data-[band=end]:before:rounded-e-full",
            "data-band-pointed:[&>button]:shadow-[inset_0_0_0_1px_var(--ex-color-primary)]",
              "first-of-type:before:rounded-s-full last-of-type:before:rounded-e-full",
              "data-[band-cap=start]:before:rounded-s-full data-[band-cap=end]:before:rounded-e-full",
            ),
            day_button: cn(
              "state-layer focus-ring relative z-1 inline-flex size-10 cursor-pointer items-center justify-center rounded-shape-full text-body-large tabular-nums text-on-surface",
              "transition-[color,box-shadow] spring-effects-fast disabled:cursor-default",
              // Picked days: the circle (in DayButton) carries the color.
              "data-filled:text-on-primary data-filled:shadow-none",
            ),
            // Modifiers land on the day cell; style its button through it.
            today: "[&>button]:text-primary [&>button]:shadow-[inset_0_0_0_1px_var(--ex-color-primary)]",
            selected: "",
            outside: "[&>button]:text-on-surface-variant [&>button]:opacity-60",
            disabled: "[&>button]:opacity-(--ex-disabled-content)",
            hidden: "invisible",
            focused: "",
            // Ranges: the band is drawn by the day cell (see `day` and Day); the days inside it take its text color.
            range_start: "",
            range_end: "",
            range_middle: "[&>button]:text-on-secondary-container",
            // Paging: the new month slides in from the side it comes from, the old one slides out the other way.
            weeks_after_enter: "animate-slide-from-end",
            weeks_before_enter: "animate-slide-from-start",
            weeks_before_exit: "animate-slide-to-start",
            weeks_after_exit: "animate-slide-to-end",
            caption_after_enter: "animate-fade-in",
            caption_before_enter: "animate-fade-in",
            caption_after_exit: "animate-fade-out",
            caption_before_exit: "animate-fade-out",
            ...classNames,
          }}
          components={{ Chevron, Day, DayButton, Dropdown, ...(years && { MonthCaption }), ...components }}
          {...props}
        />
      </RangePreviewContext>
    </YearsContext>
  );
}
