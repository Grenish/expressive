"use client";

import * as React from "react";
import {
  AlertDialog,
  AlertDialogActions,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogIcon,
  AlertDialogTitle,
} from "@/registry/components/alert-dialog";
import { Avatar, AvatarGroup } from "@/registry/components/avatar";
import { Button } from "@/registry/components/button";
import { ConnectedButton, ConnectedButtonGroup } from "@/registry/components/button-group";
import { Calendar } from "@/registry/components/calendar";
import { Checkbox } from "@/registry/components/checkbox";
import { FilterChip } from "@/registry/components/chip";
import { DatePicker } from "@/registry/components/date-picker";
import {
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/registry/components/dialog";
import { Divider } from "@/registry/components/divider";
import { Fab } from "@/registry/components/fab";
import { Select, type SelectItemData } from "@/registry/components/select";
import { Shape } from "@/registry/components/shape";
import {
  SideSheet,
  SideSheetActions,
  SideSheetBody,
  SideSheetClose,
  SideSheetContent,
  SideSheetDescription,
  SideSheetHeader,
  SideSheetTitle,
} from "@/registry/components/side-sheet";
import { Switch } from "@/registry/components/switch";
import { TextField } from "@/registry/components/text-field";
import { cn } from "@/registry/lib/utils";

/*
 * Calendar & scheduler block: an adaptive Material 3 Expressive workspace for
 * planning across Month, Week, Day, and Agenda views, picking dates from a
 * synced mini calendar, filtering multiple calendars, and creating or editing
 * events.
 *
 * The layout adapts to its own width via container queries (`@container/shell`):
 * wide containers dock the mini calendar, calendar filters, and upcoming card
 * in a side rail; narrower containers fold them into a left SideSheet and keep
 * quick filter chips and a floating New Event FAB within thumb reach.
 *
 * Out of the box it runs on deterministic sample events anchored around
 * December 13, 2026 so server and client renders match. Pass `initialEvents`,
 * `defaultDate`, `today`, `onSaveEvent`, and `onDeleteEvent` to wire up your
 * calendar backend (Google Calendar, CalDAV, Postgres, etc.).
 */

export type CalendarViewMode = "month" | "week" | "day" | "agenda";
export type CalendarTone = "primary" | "secondary" | "tertiary" | "error";

export interface CalendarCategory {
  id: string;
  label: string;
  tone: CalendarTone;
}

export interface CalendarAttendee {
  name: string;
  status?: "Accepted" | "Pending" | "Organizer";
  avatarSrc?: string;
}

export interface CalendarEvent {
  id: string;
  title: string;
  /** ISO calendar date (`YYYY-MM-DD`). */
  date: string;
  /** Start time in minutes from midnight (ignored when `allDay` is true). */
  startMinutes: number;
  /** End time in minutes from midnight (ignored when `allDay` is true). */
  endMinutes: number;
  allDay?: boolean;
  calendarId: string;
  location?: string;
  description?: string;
  attendees?: CalendarAttendee[];
}

export interface CalendarSchedulerBlockProps {
  brandName?: string;
  brandMark?: React.ReactNode;
  calendars?: CalendarCategory[];
  initialEvents?: CalendarEvent[];
  defaultView?: CalendarViewMode;
  /** Initially focused ISO date (`YYYY-MM-DD`). Defaults to `"2026-12-13"`. */
  defaultDate?: string;
  /** Highlighted "today" ISO date (`YYYY-MM-DD`). Defaults to `"2026-12-13"`. */
  today?: string;
  /** Persist a newly created or edited event. Throw to display an inline error and retain the draft. */
  onSaveEvent?: (event: CalendarEvent, mode: "create" | "edit") => void | Promise<void>;
  /** Persist an event deletion. */
  onDeleteEvent?: (eventId: string) => void | Promise<void>;
  className?: string;
}

// ---------------------------------------------------------------------------
// Icons (24px stroked SVGs; swap for your icon set)

function Svg({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      {children}
    </svg>
  );
}

const iconPaths = {
  plus: <path d="M12 5v14M5 12h14" />,
  chevronLeft: <path d="m14.5 6.5-5.5 5.5 5.5 5.5" />,
  chevronRight: <path d="m9.5 6.5 5.5 5.5-5.5 5.5" />,
  calendar: (
    <>
      <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" />
      <path d="M8 3v4M16 3v4M3.5 10h17" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  pin: (
    <>
      <path d="M12 21s6.5-5.4 6.5-10.8a6.5 6.5 0 1 0-13 0C5.5 15.6 12 21 12 21Z" />
      <circle cx="12" cy="10.2" r="2.2" />
    </>
  ),
  users: (
    <>
      <circle cx="9" cy="8.5" r="3" />
      <path d="M3 19.5a6 6 0 0 1 12 0M16.5 6a2.8 2.8 0 0 1 0 5.4M19 15.5a5 5 0 0 1 2.5 4" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m20 20-4.2-4.2" />
    </>
  ),
  edit: <path d="M4 20h4l10.5-10.5a2 2 0 0 0-4-4L4 16v4ZM13.5 6.5l4 4" />,
  trash: <path d="M4 7h16M9 7V4.8A.8.8 0 0 1 9.8 4h4.4a.8.8 0 0 1 .8.8V7M6.5 7l1 12.2a1.5 1.5 0 0 0 1.5 1.3h6a1.5 1.5 0 0 0 1.5-1.3l1-12.2M10 11.5v5M14 11.5v5" />,
  copy: (
    <>
      <rect x="8.5" y="8.5" width="11" height="11" rx="2" />
      <path d="M5.5 15.5H5a1.5 1.5 0 0 1-1.5-1.5V5A1.5 1.5 0 0 1 5 3.5h9A1.5 1.5 0 0 1 15.5 5v.5" />
    </>
  ),
  close: <path d="M18 6 6 18M6 6l12 12" />,
  menu: <path d="M4 6h16M4 12h16M4 18h16" />,
  notes: <path d="M5 6.5h14M5 12h14M5 17.5h9" />,
} satisfies Record<string, React.ReactNode>;

type IconName = keyof typeof iconPaths;

function Icon({ name, className }: { name: IconName; className?: string }) {
  return <Svg className={className}>{iconPaths[name]}</Svg>;
}

// ---------------------------------------------------------------------------
// Semantic Material 3 tone styles (100% seed-reactive in light & dark mode)

const toneStyles: Record<CalendarTone, { pill: string; block: string; dot: string; badge: string }> = {
  primary: {
    pill: "bg-primary-container text-on-primary-container hover:bg-primary-container/85",
    block: "bg-primary-container/90 text-on-primary-container border-primary/40 hover:bg-primary-container",
    dot: "bg-primary",
    badge: "bg-primary-container text-on-primary-container",
  },
  secondary: {
    pill: "bg-secondary-container text-on-secondary-container hover:bg-secondary-container/85",
    block: "bg-secondary-container/90 text-on-secondary-container border-secondary/40 hover:bg-secondary-container",
    dot: "bg-secondary",
    badge: "bg-secondary-container text-on-secondary-container",
  },
  tertiary: {
    pill: "bg-tertiary-container text-on-tertiary-container hover:bg-tertiary-container/85",
    block: "bg-tertiary-container/90 text-on-tertiary-container border-tertiary/40 hover:bg-tertiary-container",
    dot: "bg-tertiary",
    badge: "bg-tertiary-container text-on-tertiary-container",
  },
  error: {
    pill: "bg-error-container text-on-error-container hover:bg-error-container/85",
    block: "bg-error-container/90 text-on-error-container border-error/40 hover:bg-error-container",
    dot: "bg-error",
    badge: "bg-error-container text-on-error-container",
  },
};

const defaultCalendars: CalendarCategory[] = [
  { id: "product", label: "Product", tone: "primary" },
  { id: "design", label: "Design", tone: "tertiary" },
  { id: "engineering", label: "Engineering", tone: "secondary" },
  { id: "personal", label: "Personal", tone: "error" },
];

const ANCHOR_DATE = "2026-12-13";
const START_HOUR = 8;
const END_HOUR = 19;
const HOUR_HEIGHT = 64;
const HOURS = Array.from({ length: END_HOUR - START_HOUR }, (_, i) => START_HOUR + i);
const WEEKDAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

const defaultEvents: CalendarEvent[] = [
  {
    id: "evt-freeze",
    title: "Design system release freeze",
    date: "2026-12-14",
    startMinutes: 0,
    endMinutes: 0,
    allDay: true,
    calendarId: "product",
    location: "All workspaces",
    description: "Final registry verification, docs checks, and changelog review ahead of the December release.",
    attendees: [
      { name: "Mira Chen", status: "Organizer" },
      { name: "Priya Nair", status: "Accepted" },
      { name: "Devon Brooks", status: "Accepted" },
    ],
  },
  {
    id: "evt-sunday-prep",
    title: "Weekly roadmap notes",
    date: "2026-12-13",
    startMinutes: 10 * 60,
    endMinutes: 11 * 60 + 30,
    calendarId: "personal",
    location: "Home studio",
    description: "Draft priorities for blocks release wave and review open GitHub milestones.",
  },
  {
    id: "evt-standup-mon",
    title: "Design systems sync",
    date: "2026-12-14",
    startMinutes: 9 * 60 + 30,
    endMinutes: 10 * 60 + 30,
    calendarId: "product",
    location: "Room 4B · Meet",
    description: "Align on container-query blocks, motion token defaults, and CLI roadmap scope.",
    attendees: [
      { name: "Mira Chen", status: "Organizer" },
      { name: "Devon Brooks", status: "Accepted" },
      { name: "Sora Takahashi", status: "Accepted" },
    ],
  },
  {
    id: "evt-critique-mon",
    title: "Component critique: Calendar & Sheets",
    date: "2026-12-14",
    startMinutes: 13 * 60,
    endMinutes: 14 * 60 + 30,
    calendarId: "design",
    location: "Figma Live",
    description: "Walk through keyboard focus rings, dark-mode surface elevation, and narrow-width patterns.",
    attendees: [
      { name: "Devon Brooks", status: "Organizer" },
      { name: "Mira Chen", status: "Accepted" },
    ],
  },
  {
    id: "evt-arch-tue",
    title: "CLI v0.2 architecture review",
    date: "2026-12-15",
    startMinutes: 10 * 60,
    endMinutes: 11 * 60 + 30,
    calendarId: "engineering",
    location: "Huddle · #cli",
    description: "Review parallel registry tree resolution, schema validation, and theme studio commands.",
    attendees: [
      { name: "Priya Nair", status: "Organizer" },
      { name: "Mira Chen", status: "Accepted" },
    ],
  },
  // Deliberately overlaps Tuesday 10:30-11:30 to showcase collision layout
  {
    id: "evt-a11y-tue",
    title: "Screen reader audit",
    date: "2026-12-15",
    startMinutes: 10 * 60 + 30,
    endMinutes: 11 * 60 + 30,
    calendarId: "design",
    location: "QA Lab",
    description: "Verify VoiceOver and NVDA announcements for breadcrumbs, floating toolbars, and date pickers.",
    attendees: [
      { name: "Sora Takahashi", status: "Organizer" },
      { name: "Devon Brooks", status: "Pending" },
    ],
  },
  {
    id: "evt-focus-wed",
    title: "Deep work: Spring physics polish",
    date: "2026-12-16",
    startMinutes: 9 * 60,
    endMinutes: 11 * 60,
    calendarId: "engineering",
    location: "Do not disturb",
    description: "Benchmark fluid motion hooks across GSAP and Motion adapters.",
  },
  {
    id: "evt-launch-wed",
    title: "Q4 launch readiness",
    date: "2026-12-16",
    startMinutes: 14 * 60,
    endMinutes: 15 * 60 + 30,
    calendarId: "product",
    location: "Boardroom A · Meet",
    description: "Final sign-off on landing showcase, launch video teaser, and npm release checklist.",
    attendees: [
      { name: "Mira Chen", status: "Organizer" },
      { name: "Devon Brooks", status: "Accepted" },
      { name: "Priya Nair", status: "Accepted" },
      { name: "Sora Takahashi", status: "Pending" },
    ],
  },
  {
    id: "evt-1on1-thu",
    title: "1:1 Mira & Devon",
    date: "2026-12-17",
    startMinutes: 11 * 60,
    endMinutes: 11 * 60 + 45,
    calendarId: "personal",
    location: "Blue Bottle · 2nd St",
    description: "Quarterly check-in and Q1 shader explorations.",
    attendees: [
      { name: "Mira Chen", status: "Organizer" },
      { name: "Devon Brooks", status: "Accepted" },
    ],
  },
  {
    id: "evt-demo-thu",
    title: "Interactive blocks demo day",
    date: "2026-12-17",
    startMinutes: 15 * 60,
    endMinutes: 16 * 60 + 30,
    calendarId: "design",
    location: "Town Hall · Stream",
    description: "Live walkthrough of Settings, File Manager, and Calendar & Scheduler blocks.",
    attendees: [
      { name: "Devon Brooks", status: "Organizer" },
      { name: "Mira Chen", status: "Accepted" },
      { name: "Priya Nair", status: "Accepted" },
    ],
  },
  {
    id: "evt-release-fri",
    title: "Registry publish & tag cut",
    date: "2026-12-18",
    startMinutes: 10 * 60,
    endMinutes: 11 * 60,
    calendarId: "engineering",
    location: "GitHub Releases",
    description: "Cut Changesets release PR, verify shadcn registry JSON, and publish CLI package.",
    attendees: [{ name: "Priya Nair", status: "Organizer" }],
  },
  {
    id: "evt-retro-fri",
    title: "Team retro & coffee",
    date: "2026-12-18",
    startMinutes: 14 * 60 + 30,
    endMinutes: 15 * 60 + 30,
    calendarId: "personal",
    location: "Courtyard Lounge",
    description: "Celebrate shipping the first wave of Expressive blocks.",
  },
  {
    id: "evt-next-week",
    title: "Voice assistant prototype kickoff",
    date: "2026-12-21",
    startMinutes: 10 * 60 + 30,
    endMinutes: 11 * 60 + 30,
    calendarId: "product",
    location: "Design Lab · Meet",
    description: "Connect VoiceOrb states to live transcripts and streaming responses.",
    attendees: [
      { name: "Mira Chen", status: "Organizer" },
      { name: "Priya Nair", status: "Accepted" },
    ],
  },
];

// ---------------------------------------------------------------------------
// Timezone-safe date helpers (all arithmetic uses UTC mid-day or pure Y/M/D)

function parseIso(iso: string): [number, number, number] {
  const [y = 2026, m = 12, d = 13] = iso.split("-").map(Number);
  return [y, m, d];
}

function toIso(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/** Local-noon Date for react-day-picker / DatePicker without UTC midnight drift. */
function isoToLocalDate(iso: string): Date {
  const [y, m, d] = parseIso(iso);
  return new Date(y, m - 1, d, 12, 0, 0);
}

function localDateToIso(date: Date): string {
  return toIso(date.getFullYear(), date.getMonth() + 1, date.getDate());
}

function addDays(iso: string, delta: number): string {
  const [y, m, d] = parseIso(iso);
  const next = new Date(Date.UTC(y, m - 1, d + delta));
  return toIso(next.getUTCFullYear(), next.getUTCMonth() + 1, next.getUTCDate());
}

function addMonths(iso: string, delta: number): string {
  const [y, m, d] = parseIso(iso);
  const firstOfTarget = new Date(Date.UTC(y, m - 1 + delta, 1));
  const lastDay = new Date(Date.UTC(firstOfTarget.getUTCFullYear(), firstOfTarget.getUTCMonth() + 1, 0)).getUTCDate();
  return toIso(firstOfTarget.getUTCFullYear(), firstOfTarget.getUTCMonth() + 1, Math.min(d, lastDay));
}

function dayOfWeek(iso: string): number {
  const [y, m, d] = parseIso(iso);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

function startOfWeek(iso: string): string {
  return addDays(iso, -dayOfWeek(iso));
}

function weekDays(iso: string): string[] {
  const start = startOfWeek(iso);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

function monthGridDays(iso: string): string[] {
  const [y, m] = parseIso(iso);
  const firstIso = toIso(y, m, 1);
  const gridStart = startOfWeek(firstIso);
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const trailing = dayOfWeek(firstIso) + daysInMonth;
  const totalCells = trailing > 35 ? 42 : 35;
  return Array.from({ length: totalCells }, (_, i) => addDays(gridStart, i));
}

const monthYearFmt = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
const fullDayFmt = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
const shortDayFmt = new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
const shortMonthDayFmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

function utcDate(iso: string) {
  const [y, m, d] = parseIso(iso);
  return new Date(Date.UTC(y, m - 1, d));
}

function formatMinutes(minutes: number): string {
  const clamped = Math.max(0, Math.min(24 * 60 - 1, minutes));
  const h24 = Math.floor(clamped / 60);
  const m = clamped % 60;
  const suffix = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return m === 0 ? `${h12}:00 ${suffix}` : `${h12}:${String(m).padStart(2, "0")} ${suffix}`;
}

function formatHourGutter(hour: number): string {
  const suffix = hour >= 12 ? "PM" : "AM";
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${h12} ${suffix}`;
}

function formatEventTime(event: CalendarEvent): string {
  if (event.allDay) return "All day";
  return `${formatMinutes(event.startMinutes)} – ${formatMinutes(event.endMinutes)}`;
}

/** 30-minute time options from 07:00 to 21:00 for event creation/editing. */
const TIME_OPTIONS: SelectItemData<number>[] = Array.from({ length: 29 }, (_, i) => {
  const value = (7 * 60) + i * 30;
  return { value, label: formatMinutes(value) };
});

// ---------------------------------------------------------------------------
// Collision layout for overlapping timed events inside a single day column

interface PositionedEvent {
  event: CalendarEvent;
  col: number;
  cols: number;
  top: number;
  height: number;
}

function layoutDayEvents(dayEvents: CalendarEvent[]): PositionedEvent[] {
  const timed = dayEvents
    .filter((event) => !event.allDay)
    .sort((a, b) => a.startMinutes - b.startMinutes || b.endMinutes - a.endMinutes);

  const clusters: CalendarEvent[][] = [];
  let currentCluster: CalendarEvent[] = [];
  let clusterEnd = -1;

  for (const event of timed) {
    if (currentCluster.length === 0 || event.startMinutes < clusterEnd) {
      currentCluster.push(event);
      clusterEnd = Math.max(clusterEnd, event.endMinutes);
    } else {
      clusters.push(currentCluster);
      currentCluster = [event];
      clusterEnd = event.endMinutes;
    }
  }
  if (currentCluster.length > 0) clusters.push(currentCluster);

  const positioned: PositionedEvent[] = [];
  const minMinute = START_HOUR * 60;
  const maxMinute = END_HOUR * 60;

  for (const cluster of clusters) {
    const columnEnds: number[] = [];
    const assignments: Array<{ event: CalendarEvent; col: number }> = [];

    for (const event of cluster) {
      let placed = columnEnds.findIndex((end) => end <= event.startMinutes);
      if (placed === -1) {
        placed = columnEnds.length;
        columnEnds.push(event.endMinutes);
      } else {
        columnEnds[placed] = event.endMinutes;
      }
      assignments.push({ event, col: placed });
    }

    const totalCols = Math.max(1, columnEnds.length);
    for (const { event, col } of assignments) {
      const clampedStart = Math.max(minMinute, Math.min(maxMinute - 30, event.startMinutes));
      const clampedEnd = Math.max(clampedStart + 30, Math.min(maxMinute, event.endMinutes));
      const top = ((clampedStart - minMinute) / 60) * HOUR_HEIGHT;
      const height = Math.max(28, ((clampedEnd - clampedStart) / 60) * HOUR_HEIGHT - 2);
      positioned.push({ event, col, cols: totalCols, top, height });
    }
  }
  return positioned;
}

function BrandMark() {
  return (
    <span className="relative grid size-8 shrink-0 place-items-center text-primary">
      <Shape name="cookie-9" className="size-8" />
      <span className="absolute size-2.5 rounded-shape-full bg-on-primary" />
    </span>
  );
}

// ---------------------------------------------------------------------------
// Draft state for Create / Edit dialog

interface EventDraft {
  id: string | null;
  title: string;
  date: Date | undefined;
  allDay: boolean;
  startMinutes: number;
  endMinutes: number;
  calendarId: string;
  location: string;
  description: string;
  attendees: CalendarAttendee[];
}

// ---------------------------------------------------------------------------
// Main block

export function CalendarSchedulerBlock({
  brandName = "Calendar",
  brandMark,
  calendars = defaultCalendars,
  initialEvents,
  defaultView = "week",
  defaultDate = ANCHOR_DATE,
  today = ANCHOR_DATE,
  onSaveEvent,
  onDeleteEvent,
  className,
}: CalendarSchedulerBlockProps) {
  const nextId = React.useRef(1);
  const [events, setEvents] = React.useState<CalendarEvent[]>(() => initialEvents ?? defaultEvents);
  const [view, setView] = React.useState<CalendarViewMode>(defaultView);
  const [selectedIso, setSelectedIso] = React.useState<string>(defaultDate);
  const [miniMonth, setMiniMonth] = React.useState<Date>(() => isoToLocalDate(defaultDate));
  const [enabledCalendars, setEnabledCalendars] = React.useState<Set<string>>(
    () => new Set(calendars.map((calendar) => calendar.id)),
  );
  const [query, setQuery] = React.useState("");
  const [sidebarOpen, setSidebarOpen] = React.useState(false);

  // Event inspector, editor dialog, delete confirmation, and live status banner
  const [inspectedId, setInspectedId] = React.useState<string | null>(null);
  const [editorOpen, setEditorOpen] = React.useState(false);
  const [draft, setDraft] = React.useState<EventDraft>({
    id: null,
    title: "",
    date: isoToLocalDate(defaultDate),
    allDay: false,
    startMinutes: 10 * 60,
    endMinutes: 11 * 60,
    calendarId: calendars[0]?.id ?? "product",
    location: "",
    description: "",
    attendees: [],
  });
  const [titleError, setTitleError] = React.useState<string | null>(null);
  const [timeError, setTimeError] = React.useState<string | null>(null);
  const [saveError, setSaveError] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);

  const [deleteTargetId, setDeleteTargetId] = React.useState<string | null>(null);
  const [statusMessage, setStatusMessage] = React.useState<string | null>(null);

  const calendarMap = React.useMemo(
    () => new Map(calendars.map((calendar) => [calendar.id, calendar])),
    [calendars],
  );

  const calendarOptions = React.useMemo<SelectItemData<string>[]>(
    () =>
      calendars.map((calendar) => ({
        value: calendar.id,
        label: calendar.label,
        icon: <span className={cn("size-2.5 rounded-shape-full", toneStyles[calendar.tone].dot)} />,
      })),
    [calendars],
  );

  const toneFor = (calendarId: string): CalendarTone => calendarMap.get(calendarId)?.tone ?? "primary";

  // Select a date and keep the mini calendar month in sync
  const selectDate = (iso: string) => {
    setSelectedIso(iso);
    setMiniMonth(isoToLocalDate(iso));
  };

  const stepPeriod = (direction: -1 | 1) => {
    if (view === "month") selectDate(addMonths(selectedIso, direction));
    else if (view === "week") selectDate(addDays(selectedIso, direction * 7));
    else if (view === "day") selectDate(addDays(selectedIso, direction));
    else selectDate(addDays(selectedIso, direction * 14));
  };

  // Filtered events across active calendars and search query
  const filteredEvents = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return events.filter((event) => {
      if (!enabledCalendars.has(event.calendarId)) return false;
      if (!q) return true;
      return (
        event.title.toLowerCase().includes(q) ||
        (event.location?.toLowerCase().includes(q) ?? false) ||
        (event.description?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [events, enabledCalendars, query]);

  const eventsByDate = React.useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    for (const event of filteredEvents) {
      const bucket = map.get(event.date);
      if (bucket) bucket.push(event);
      else map.set(event.date, [event]);
    }
    for (const bucket of map.values()) {
      bucket.sort((a, b) => Number(Boolean(b.allDay)) - Number(Boolean(a.allDay)) || a.startMinutes - b.startMinutes);
    }
    return map;
  }, [filteredEvents]);

  const countsByCalendar = React.useMemo(() => {
    const counts = new Map<string, number>();
    for (const event of events) {
      counts.set(event.calendarId, (counts.get(event.calendarId) ?? 0) + 1);
    }
    return counts;
  }, [events]);

  const activeWeek = React.useMemo(() => weekDays(selectedIso), [selectedIso]);
  const activeMonthDays = React.useMemo(() => monthGridDays(selectedIso), [selectedIso]);
  const [selectedYear, selectedMonth] = parseIso(selectedIso);

  const inspectedEvent = React.useMemo(
    () => (inspectedId ? events.find((event) => event.id === inspectedId) ?? null : null),
    [events, inspectedId],
  );
  const deleteTarget = React.useMemo(
    () => (deleteTargetId ? events.find((event) => event.id === deleteTargetId) ?? null : null),
    [events, deleteTargetId],
  );

  // Agenda groups: all matching events from selectedIso onward (or all matches while searching)
  const agendaGroups = React.useMemo(() => {
    const searching = query.trim().length > 0;
    const endWindow = addDays(selectedIso, 30);
    const matching = filteredEvents
      .filter((event) => searching || (event.date >= selectedIso && event.date <= endWindow))
      .sort((a, b) => a.date.localeCompare(b.date) || Number(Boolean(b.allDay)) - Number(Boolean(a.allDay)) || a.startMinutes - b.startMinutes);

    const groups: Array<{ date: string; events: CalendarEvent[] }> = [];
    for (const event of matching) {
      const last = groups.at(-1);
      if (last && last.date === event.date) last.events.push(event);
      else groups.push({ date: event.date, events: [event] });
    }
    return groups;
  }, [filteredEvents, selectedIso, query]);

  // Next event on the selected date for the sidebar summary card
  const selectedDayEvents = eventsByDate.get(selectedIso) ?? [];
  const nextEvent = selectedDayEvents[0] ?? null;

  // Dynamic period heading
  const periodHeading = React.useMemo(() => {
    if (view === "month") return monthYearFmt.format(utcDate(selectedIso));
    if (view === "day") return fullDayFmt.format(utcDate(selectedIso));
    if (view === "week") {
      const first = activeWeek[0]!;
      const last = activeWeek[6]!;
      const [fy, fm] = parseIso(first);
      const [ly, lm, ld] = parseIso(last);
      if (fy === ly && fm === lm) {
        return `${shortMonthDayFmt.format(utcDate(first))} – ${ld}, ${ly}`;
      }
      return `${shortMonthDayFmt.format(utcDate(first))} – ${shortMonthDayFmt.format(utcDate(last))}, ${ly}`;
    }
    return `Agenda · ${shortMonthDayFmt.format(utcDate(selectedIso))}`;
  }, [view, selectedIso, activeWeek]);

  const stepUnit = view === "month" ? "month" : view === "week" ? "week" : view === "day" ? "day" : "range";

  // Toggle calendar filter
  const toggleCalendar = (calendarId: string, checked?: boolean) => {
    setEnabledCalendars((prev) => {
      const next = new Set(prev);
      const enable = checked ?? !next.has(calendarId);
      if (enable) next.add(calendarId);
      else next.delete(calendarId);
      return next;
    });
  };

  // Open Create Event dialog
  const openCreateDialog = (dateIso = selectedIso, startHour?: number) => {
    const startMinutes = startHour !== undefined ? startHour * 60 : 10 * 60;
    const endMinutes = Math.min(21 * 60, startMinutes + 60);
    const firstEnabled = calendars.find((c) => enabledCalendars.has(c.id))?.id ?? calendars[0]?.id ?? "product";
    setDraft({
      id: null,
      title: "",
      date: isoToLocalDate(dateIso),
      allDay: false,
      startMinutes,
      endMinutes,
      calendarId: firstEnabled,
      location: "",
      description: "",
      attendees: [],
    });
    setTitleError(null);
    setTimeError(null);
    setSaveError(null);
    setEditorOpen(true);
  };

  // Open Edit Event dialog
  const openEditDialog = (event: CalendarEvent) => {
    setDraft({
      id: event.id,
      title: event.title,
      date: isoToLocalDate(event.date),
      allDay: Boolean(event.allDay),
      startMinutes: event.allDay ? 9 * 60 : event.startMinutes,
      endMinutes: event.allDay ? 10 * 60 : event.endMinutes,
      calendarId: event.calendarId,
      location: event.location ?? "",
      description: event.description ?? "",
      attendees: event.attendees ?? [],
    });
    setTitleError(null);
    setTimeError(null);
    setSaveError(null);
    setEditorOpen(true);
  };

  // Save created or edited event
  const handleSave = async (formEvent: React.FormEvent) => {
    formEvent.preventDefault();
    const trimmedTitle = draft.title.trim();
    let invalid = false;
    if (!trimmedTitle) {
      setTitleError("Enter an event title.");
      invalid = true;
    }
    if (!draft.allDay && draft.endMinutes <= draft.startMinutes) {
      setTimeError("End time must be after start time.");
      invalid = true;
    }
    if (invalid) return;

    const mode: "create" | "edit" = draft.id ? "edit" : "create";
    const dateIso = draft.date ? localDateToIso(draft.date) : selectedIso;
    const saved: CalendarEvent = {
      id: draft.id ?? `evt-new-${nextId.current++}`,
      title: trimmedTitle,
      date: dateIso,
      startMinutes: draft.allDay ? 0 : draft.startMinutes,
      endMinutes: draft.allDay ? 0 : draft.endMinutes,
      allDay: draft.allDay,
      calendarId: draft.calendarId,
      location: draft.location.trim() || undefined,
      description: draft.description.trim() || undefined,
      attendees: draft.attendees.length > 0 ? draft.attendees : undefined,
    };

    setSaving(true);
    setSaveError(null);
    try {
      await onSaveEvent?.(saved, mode);
      setEvents((prev) =>
        mode === "edit" ? prev.map((item) => (item.id === saved.id ? saved : item)) : [...prev, saved],
      );
      if (!enabledCalendars.has(saved.calendarId)) {
        setEnabledCalendars((prev) => new Set(prev).add(saved.calendarId));
      }
      selectDate(saved.date);
      setEditorOpen(false);
      setStatusMessage(mode === "create" ? `Scheduled "${saved.title}"` : `Updated "${saved.title}"`);
    } catch (error) {
      setSaveError(error instanceof Error && error.message ? error.message : "Could not save event. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const duplicateEvent = async (source: CalendarEvent) => {
    const copy: CalendarEvent = {
      ...source,
      id: `evt-copy-${nextId.current++}`,
      title: `${source.title} (copy)`,
      date: addDays(source.date, 1),
    };
    await onSaveEvent?.(copy, "create");
    setEvents((prev) => [...prev, copy]);
    setInspectedId(copy.id);
    selectDate(copy.date);
    setStatusMessage(`Duplicated "${source.title}" to ${shortDayFmt.format(utcDate(copy.date))}`);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    await onDeleteEvent?.(target.id);
    setEvents((prev) => prev.filter((item) => item.id !== target.id));
    if (inspectedId === target.id) setInspectedId(null);
    setDeleteTargetId(null);
    setStatusMessage(`Deleted "${target.title}"`);
  };

  const resetFilters = () => {
    setQuery("");
    setEnabledCalendars(new Set(calendars.map((calendar) => calendar.id)));
  };

  const hasActiveFilters = query.trim().length > 0 || enabledCalendars.size < calendars.length;
  const mark = brandMark ?? <BrandMark />;

  // Reusable sidebar body (rendered docked on wide shells and in left SideSheet on compact/medium)
  function renderSidebarContent(inSheet: boolean) {
    return (
      <div className="flex flex-col gap-5">
        {!inSheet && (
          <div className="flex items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-2.5">
              {mark}
              <span className="font-brand text-title-large font-semibold text-on-surface">{brandName}</span>
            </div>
          </div>
        )}

        <Fab
          color="primary-container"
          icon={<Icon name="plus" />}
          label="New event"
          onClick={() => {
            if (inSheet) setSidebarOpen(false);
            openCreateDialog(selectedIso);
          }}
          className="w-fit"
        />

        <div className="rounded-shape-extra-large bg-surface-container-low p-2">
          <Calendar
            mode="single"
            selected={isoToLocalDate(selectedIso)}
            month={miniMonth}
            onMonthChange={setMiniMonth}
            today={isoToLocalDate(today)}
            onSelect={(picked) => {
              if (!picked) return;
              selectDate(localDateToIso(picked));
              if (inSheet) setSidebarOpen(false);
            }}
          />
        </div>

        <section aria-label="Calendars" className="flex flex-col gap-1 px-1">
          <div className="flex items-center justify-between pb-1">
            <h3 className="text-title-small text-on-surface">Calendars</h3>
            {enabledCalendars.size < calendars.length && (
              <Button
                size="xs"
                variant="text"
                onClick={() => setEnabledCalendars(new Set(calendars.map((c) => c.id)))}
              >
                Show all
              </Button>
            )}
          </div>
          {calendars.map((calendar) => {
            const checked = enabledCalendars.has(calendar.id);
            const count = countsByCalendar.get(calendar.id) ?? 0;
            return (
              <label
                key={calendar.id}
                className="state-layer flex cursor-pointer items-center justify-between gap-2 rounded-shape-medium pe-2.5 text-body-medium text-on-surface"
              >
                <span className="flex min-w-0 items-center gap-1">
                  <Checkbox
                    aria-label={calendar.label}
                    checked={checked}
                    onCheckedChange={(next) => toggleCalendar(calendar.id, next)}
                  />
                  <span className={cn("size-2.5 shrink-0 rounded-shape-full", toneStyles[calendar.tone].dot)} />
                  <span className="ms-1.5 truncate text-label-large">{calendar.label}</span>
                </span>
                <span className="text-label-medium tabular-nums text-on-surface-variant">{count}</span>
              </label>
            );
          })}
        </section>

        {/* Focused day quick summary */}
        <section
          aria-label="Selected day summary"
          className="flex flex-col gap-2 rounded-shape-large bg-surface-container-low p-3.5"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-label-large text-on-surface-variant">
              {shortDayFmt.format(utcDate(selectedIso))}
            </h3>
            <span className="text-label-small tabular-nums text-on-surface-variant">
              {selectedDayEvents.length} {selectedDayEvents.length === 1 ? "event" : "events"}
            </span>
          </div>
          {nextEvent ? (
            <button
              type="button"
              onClick={() => {
                if (inSheet) setSidebarOpen(false);
                setInspectedId(nextEvent.id);
              }}
              className="state-layer focus-ring flex flex-col gap-1 rounded-shape-medium bg-surface p-3 text-start transition-colors spring-effects-fast hover:bg-surface-container-high"
            >
              <div className="flex items-center gap-2">
                <span className={cn("size-2 shrink-0 rounded-shape-full", toneStyles[toneFor(nextEvent.calendarId)].dot)} />
                <span className="truncate text-title-small text-on-surface">{nextEvent.title}</span>
              </div>
              <span className="text-body-small tabular-nums text-on-surface-variant">
                {formatEventTime(nextEvent)}
                {nextEvent.location ? ` · ${nextEvent.location}` : ""}
              </span>
            </button>
          ) : (
            <p className="text-body-small text-on-surface-variant">Open schedule — click any time slot to plan.</p>
          )}
        </section>
      </div>
    );
  }

  // Deterministic current-time bar at 10:30 AM on the anchor "today" column
  const nowTop = ((10.5 - START_HOUR) / 1) * HOUR_HEIGHT;

  // Shared hourly grid renderer for Week (7 columns) and Day (1 column) views
  function renderTimeGrid(days: string[]) {
    const isDay = days.length === 1;
    const anyAllDay = days.some((day) => (eventsByDate.get(day) ?? []).some((event) => event.allDay));

    return (
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <div className="min-h-0 flex-1 overflow-auto">
          <div className={cn("flex min-h-full flex-col", !isDay && "min-w-[44rem]")}>
            {/* Sticky day headers */}
            <div className="sticky top-0 z-20 border-b border-outline-variant/60 bg-surface">
              <div
                className="grid"
                style={{ gridTemplateColumns: `4rem repeat(${days.length}, minmax(0, 1fr))` }}
              >
                <div className="flex items-end justify-end pe-2.5 pb-2 text-label-small text-on-surface-variant">
                  GMT
                </div>
                {days.map((day) => {
                  const [, , dayNum] = parseIso(day);
                  const isToday = day === today;
                  const isSelected = day === selectedIso;
                  return (
                    <div
                      key={day}
                      className="flex flex-col items-center gap-1 border-s border-outline-variant/40 py-2.5"
                    >
                      <span
                        className={cn(
                          "text-label-medium",
                          isToday ? "font-semibold text-primary" : "text-on-surface-variant",
                        )}
                      >
                        {WEEKDAY_SHORT[dayOfWeek(day)]}
                      </span>
                      <button
                        type="button"
                        aria-label={fullDayFmt.format(utcDate(day))}
                        aria-pressed={isSelected}
                        onClick={() => {
                          selectDate(day);
                          if (!isDay && day === selectedIso) setView("day");
                        }}
                        className={cn(
                          "state-layer focus-ring grid size-9 cursor-pointer place-items-center rounded-shape-full text-title-medium tabular-nums transition-colors spring-effects-fast",
                          isToday
                            ? "bg-primary text-on-primary"
                            : isSelected
                              ? "bg-secondary-container text-on-secondary-container"
                              : "text-on-surface hover:bg-surface-container",
                        )}
                      >
                        {dayNum}
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* All-day row */}
              {anyAllDay && (
                <div
                  className="grid border-t border-outline-variant/40 bg-surface-container-lowest/60"
                  style={{ gridTemplateColumns: `4rem repeat(${days.length}, minmax(0, 1fr))` }}
                >
                  <div className="flex items-center justify-end pe-2.5 py-1.5 text-label-small text-on-surface-variant">
                    All day
                  </div>
                  {days.map((day) => {
                    const allDayEvents = (eventsByDate.get(day) ?? []).filter((event) => event.allDay);
                    return (
                      <div
                        key={day}
                        className="flex flex-col gap-1 border-s border-outline-variant/40 p-1.5"
                      >
                        {allDayEvents.map((event) => {
                          const style = toneStyles[toneFor(event.calendarId)];
                          return (
                            <button
                              key={event.id}
                              type="button"
                              onClick={() => setInspectedId(event.id)}
                              className={cn(
                                "focus-ring truncate rounded-shape-small px-2 py-1 text-start text-label-medium transition-colors spring-effects-fast",
                                style.pill,
                              )}
                            >
                              {event.title}
                            </button>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Hourly timeline body */}
            <div
              className="relative grid flex-1"
              style={{
                gridTemplateColumns: `4rem repeat(${days.length}, minmax(0, 1fr))`,
                height: HOURS.length * HOUR_HEIGHT,
              }}
            >
              {/* Hour gutter */}
              <div className="relative select-none">
                {HOURS.map((hour, index) => (
                  <div
                    key={hour}
                    style={{ top: index * HOUR_HEIGHT, height: HOUR_HEIGHT }}
                    className="absolute inset-x-0 flex justify-end pe-2.5 pt-1 text-label-small tabular-nums text-on-surface-variant"
                  >
                    {formatHourGutter(hour)}
                  </div>
                ))}
              </div>

              {/* Day columns */}
              {days.map((day) => {
                const dayEvents = eventsByDate.get(day) ?? [];
                const positioned = layoutDayEvents(dayEvents);
                const isToday = day === today;
                return (
                  <div
                    key={day}
                    className={cn(
                      "relative border-s border-outline-variant/40",
                      day === selectedIso && !isDay && "bg-primary-container/8",
                    )}
                  >
                    {/* Clickable hour slots */}
                    {HOURS.map((hour, index) => (
                      <button
                        key={hour}
                        type="button"
                        aria-label={`Create event on ${shortDayFmt.format(utcDate(day))} at ${formatMinutes(hour * 60)}`}
                        onClick={() => openCreateDialog(day, hour)}
                        style={{ top: index * HOUR_HEIGHT, height: HOUR_HEIGHT }}
                        className="focus-ring absolute inset-x-0 block border-b border-outline-variant/35 text-start transition-colors spring-effects-fast hover:bg-primary-container/20"
                      />
                    ))}

                    {/* Current-time indicator on today's column */}
                    {isToday && (
                      <div
                        aria-hidden="true"
                        style={{ top: nowTop }}
                        className="pointer-events-none absolute inset-x-0 z-20 flex items-center"
                      >
                        <span className="-ms-1.5 size-2.5 rounded-shape-full bg-primary" />
                        <span className="h-0.5 flex-1 bg-primary" />
                      </div>
                    )}

                    {/* Positioned timed events */}
                    {positioned.map(({ event, col, cols, top, height }) => {
                      const style = toneStyles[toneFor(event.calendarId)];
                      const widthPct = 100 / cols;
                      const leftPct = col * widthPct;
                      const compact = height < 46;
                      const multiLineTitle = !isDay && cols === 1 && height >= 60;
                      return (
                        <button
                          key={event.id}
                          type="button"
                          onClick={() => setInspectedId(event.id)}
                          style={{
                            top: top + 1,
                            height,
                            left: `calc(${leftPct}% + 3px)`,
                            width: `calc(${widthPct}% - 6px)`,
                          }}
                          className={cn(
                            "focus-ring absolute z-10 flex cursor-pointer flex-col overflow-hidden rounded-shape-medium border px-2 py-1 text-start transition-colors spring-effects-fast",
                            style.block,
                          )}
                        >
                          <span
                            className={cn(
                              "text-label-large font-semibold leading-tight",
                              multiLineTitle ? "line-clamp-2" : "truncate",
                            )}
                          >
                            {event.title}
                          </span>
                          {!compact && (
                            <span className="truncate text-label-small tabular-nums opacity-85">
                              {formatEventTime(event)}
                              {isDay && event.location ? ` · ${event.location}` : ""}
                            </span>
                          )}
                          {isDay && height >= 76 && event.description && (
                            <span className="mt-1 line-clamp-2 text-body-small opacity-80">
                              {event.description}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      data-slot="calendar-scheduler"
      className={cn(
        "@container/shell flex h-dvh w-full overflow-hidden bg-surface-container text-on-surface",
        className,
      )}
    >
      {/* Wide containers: docked sidebar with mini Calendar & calendar filters */}
      <aside
        aria-label="Calendar sidebar"
        className="hidden h-full w-[20.5rem] shrink-0 overflow-y-auto px-4 py-5 @4xl/shell:block"
      >
        {renderSidebarContent(false)}
      </aside>

      {/* Main workspace column */}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <main
          aria-label="Schedule"
          className="@container/main relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-surface @4xl/shell:my-3 @4xl/shell:me-3 @4xl/shell:rounded-shape-extra-large"
        >
          {/* Top toolbar */}
          <header className="flex shrink-0 flex-col gap-3 border-b border-outline-variant/60 px-3 pt-3.5 pb-3 @xl/main:px-5 @xl/main:pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              {/* Navigation controls + active range heading */}
              <div className="flex min-w-0 items-center gap-1.5 @xl/main:gap-2">
                <Button
                  size="icon-sm"
                  variant="standard"
                  aria-label="Open calendar sidebar"
                  onClick={() => setSidebarOpen(true)}
                  className="@4xl/shell:hidden"
                >
                  <Icon name="menu" />
                </Button>
                <Button
                  size="xs"
                  variant="outlined"
                  onClick={() => selectDate(today)}
                >
                  Today
                </Button>
                <div className="flex items-center">
                  <Button
                    size="icon-xs"
                    variant="standard"
                    aria-label={`Previous ${stepUnit}`}
                    onClick={() => stepPeriod(-1)}
                  >
                    <Icon name="chevronLeft" />
                  </Button>
                  <Button
                    size="icon-xs"
                    variant="standard"
                    aria-label={`Next ${stepUnit}`}
                    onClick={() => stepPeriod(1)}
                  >
                    <Icon name="chevronRight" />
                  </Button>
                </div>
                <h2 className="ms-1 truncate font-brand text-title-large font-bold tracking-tight text-on-surface @xl/main:text-headline-small">
                  {periodHeading}
                </h2>
              </div>

              {/* Search + view switcher */}
              <div className="flex w-full flex-col gap-2 @lg/main:flex-row @lg/main:items-center @lg/main:justify-between @2xl/main:w-auto @2xl/main:justify-end">
                <TextField
                  label="Search events"
                  variant="pill"
                  size="sm"
                  value={query}
                  onValueChange={(value) => setQuery(String(value))}
                  leadingIcon={<Icon name="search" />}
                  clearable
                  onClear={() => setQuery("")}
                  className="min-w-0 flex-1 @2xl/main:w-56 @2xl/main:flex-none"
                />

                <ConnectedButtonGroup
                  aria-label="Calendar view"
                  size="xs"
                  value={[view]}
                  onValueChange={(next) => {
                    const picked = next[0] as CalendarViewMode | undefined;
                    if (picked) setView(picked);
                  }}
                  className="self-start @lg/main:self-auto"
                >
                  <ConnectedButton value="month">Month</ConnectedButton>
                  <ConnectedButton value="week">Week</ConnectedButton>
                  <ConnectedButton value="day">Day</ConnectedButton>
                  <ConnectedButton value="agenda">Agenda</ConnectedButton>
                </ConnectedButtonGroup>
              </div>
            </div>

            {/* Compact calendar filter chips (visible when sidebar is tucked away) */}
            <div className="flex items-center justify-between gap-2 @4xl/shell:hidden">
              <div
                role="group"
                aria-label="Filter calendars"
                className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto pb-0.5"
              >
                {calendars.map((calendar) => (
                  <FilterChip
                    key={calendar.id}
                    pressed={enabledCalendars.has(calendar.id)}
                    onPressedChange={(pressed) => toggleCalendar(calendar.id, pressed)}
                    icon={<span className={cn("size-2 rounded-shape-full", toneStyles[calendar.tone].dot)} />}
                  >
                    {calendar.label}
                  </FilterChip>
                ))}
              </div>
              <Button
                size="xs"
                variant="tonal"
                icon={<Icon name="plus" className="size-4" />}
                onClick={() => openCreateDialog(selectedIso)}
                className="shrink-0"
              >
                Event
              </Button>
            </div>
          </header>

          {/* Status feedback banner */}
          {statusMessage && (
            <div
              role="status"
              aria-live="polite"
              className="mx-3 mt-3 flex shrink-0 items-center justify-between gap-2 rounded-shape-large bg-inverse-surface px-4 py-2 text-body-medium text-inverse-on-surface @xl/main:mx-5"
            >
              <span>{statusMessage}</span>
              <Button
                size="icon-xs"
                variant="standard"
                aria-label="Dismiss notification"
                className="text-inverse-on-surface"
                onClick={() => setStatusMessage(null)}
              >
                <Icon name="close" className="size-4" />
              </Button>
            </div>
          )}

          {/* Active view canvas */}
          {view === "week" && renderTimeGrid(activeWeek)}

          {view === "day" && (
            <div className="flex min-h-0 flex-1 flex-col @3xl/main:flex-row">
              {renderTimeGrid([selectedIso])}
              <aside
                aria-label="Day overview"
                className="hidden w-72 shrink-0 flex-col gap-4 border-s border-outline-variant/60 bg-surface-container-lowest/60 p-4 overflow-y-auto @3xl/main:flex"
              >
                <div className="flex flex-col gap-1">
                  <span className="text-label-medium text-primary">Selected day</span>
                  <h3 className="font-brand text-title-large font-semibold text-on-surface">
                    {shortDayFmt.format(utcDate(selectedIso))}
                  </h3>
                  <p className="text-body-small text-on-surface-variant">
                    {selectedDayEvents.length === 0
                      ? "No events scheduled"
                      : `${selectedDayEvents.length} scheduled ${selectedDayEvents.length === 1 ? "event" : "events"}`}
                  </p>
                </div>

                {selectedDayEvents.length === 0 ? (
                  <div className="flex flex-col items-center gap-2 rounded-shape-large bg-surface-container-low p-5 text-center">
                    <Shape name="sunny" className="size-12 text-secondary-container" />
                    <p className="text-body-small text-on-surface-variant">
                      Wide open day. Block focus time or schedule a session.
                    </p>
                    <Button size="xs" variant="tonal" onClick={() => openCreateDialog(selectedIso, 10)}>
                      Schedule event
                    </Button>
                  </div>
                ) : (
                  <ul className="flex flex-col gap-2">
                    {selectedDayEvents.map((event) => {
                      const style = toneStyles[toneFor(event.calendarId)];
                      return (
                        <li key={event.id}>
                          <button
                            type="button"
                            onClick={() => setInspectedId(event.id)}
                            className="state-layer focus-ring flex w-full flex-col gap-1 rounded-shape-large border border-outline-variant/60 bg-surface p-3 text-start transition-colors spring-effects-fast hover:bg-surface-container-low"
                          >
                            <div className="flex items-center gap-2">
                              <span className={cn("size-2 shrink-0 rounded-shape-full", style.dot)} />
                              <span className="truncate text-title-small text-on-surface">{event.title}</span>
                            </div>
                            <span className="text-body-small tabular-nums text-on-surface-variant">
                              {formatEventTime(event)}
                            </span>
                            {event.location && (
                              <span className="truncate text-label-small text-on-surface-variant">
                                {event.location}
                              </span>
                            )}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </aside>
            </div>
          )}

          {view === "month" && (
            <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
              <div className="grid shrink-0 grid-cols-7 border-b border-outline-variant/60 bg-surface-container-lowest/60">
                {WEEKDAY_SHORT.map((dayName) => (
                  <div
                    key={dayName}
                    className="py-2 text-center text-label-medium text-on-surface-variant"
                  >
                    {dayName}
                  </div>
                ))}
              </div>
              <div className="grid min-h-0 flex-1 auto-rows-fr grid-cols-7 overflow-y-auto">
                {activeMonthDays.map((day) => {
                  const [y, m, d] = parseIso(day);
                  const outside = y !== selectedYear || m !== selectedMonth;
                  const isToday = day === today;
                  const isSelected = day === selectedIso;
                  const dayList = eventsByDate.get(day) ?? [];
                  const shown = dayList.slice(0, 3);
                  const overflowCount = dayList.length - shown.length;
                  return (
                    <div
                      key={day}
                      className={cn(
                        "group flex min-h-24 flex-col gap-1 border-e border-b border-outline-variant/40 p-1.5 @xl/main:min-h-28 @xl/main:p-2",
                        outside && "bg-surface-container-lowest/50",
                        isSelected && "bg-primary-container/15",
                      )}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <button
                          type="button"
                          aria-label={fullDayFmt.format(utcDate(day))}
                          aria-pressed={isSelected}
                          onClick={() => selectDate(day)}
                          className={cn(
                            "state-layer focus-ring grid size-7 cursor-pointer place-items-center rounded-shape-full text-label-large tabular-nums transition-colors spring-effects-fast",
                            isToday
                              ? "bg-primary text-on-primary"
                              : isSelected
                                ? "bg-secondary-container text-on-secondary-container"
                                : outside
                                  ? "text-on-surface-variant/65 hover:bg-surface-container"
                                  : "text-on-surface hover:bg-surface-container",
                          )}
                        >
                          {d}
                        </button>
                        <Button
                          size="icon-xs"
                          variant="standard"
                          aria-label={`Add event on ${shortDayFmt.format(utcDate(day))}`}
                          onClick={() => openCreateDialog(day)}
                          className="size-6 opacity-0 transition-opacity spring-effects-fast group-hover:opacity-100 focus-visible:opacity-100"
                        >
                          <Icon name="plus" className="size-3.5" />
                        </Button>
                      </div>

                      <div className="flex flex-col gap-1">
                        {shown.map((event) => {
                          const style = toneStyles[toneFor(event.calendarId)];
                          return (
                            <button
                              key={event.id}
                              type="button"
                              onClick={() => setInspectedId(event.id)}
                              className={cn(
                                "focus-ring flex w-full items-center gap-1.5 truncate rounded-shape-extra-small px-1.5 py-0.5 text-start text-label-small transition-colors spring-effects-fast",
                                style.pill,
                              )}
                            >
                              <span className={cn("hidden size-1.5 shrink-0 rounded-shape-full @lg/main:inline-block", style.dot)} />
                              <span className="truncate">{event.title}</span>
                            </button>
                          );
                        })}
                        {overflowCount > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              selectDate(day);
                              setView("day");
                            }}
                            className="focus-ring rounded-shape-extra-small px-1.5 text-start text-label-small text-primary hover:underline"
                          >
                            +{overflowCount} more
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {view === "agenda" && (
            <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 py-5 @xl/main:px-6">
              {agendaGroups.length === 0 ? (
                <div className="my-auto flex flex-col items-center justify-center gap-3 py-14 text-center">
                  <span className="relative grid size-20 place-items-center text-secondary-container">
                    <Shape name={hasActiveFilters ? "ghostish" : "sunny"} className="size-20" />
                    <Icon
                      name={hasActiveFilters ? "search" : "calendar"}
                      className="absolute size-8 text-on-secondary-container"
                    />
                  </span>
                  <div className="flex max-w-sm flex-col gap-1">
                    <h3 className="font-brand text-title-large font-semibold text-on-surface">
                      {hasActiveFilters ? "No matching events" : "Your schedule is clear"}
                    </h3>
                    <p className="text-body-medium text-on-surface-variant">
                      {hasActiveFilters
                        ? "Try a different search query or re-enable hidden calendars."
                        : "Nothing scheduled in the next 30 days. Create an event to start planning."}
                    </p>
                  </div>
                  <div className="mt-1 flex flex-wrap justify-center gap-2">
                    {hasActiveFilters ? (
                      <Button size="sm" variant="tonal" onClick={resetFilters}>
                        Clear filters
                      </Button>
                    ) : (
                      <Button size="sm" variant="filled" icon={<Icon name="plus" />} onClick={() => openCreateDialog(selectedIso)}>
                        New event
                      </Button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="mx-auto flex w-full max-w-3xl flex-col gap-5">
                  {agendaGroups.map((group) => {
                    const [, , dayNum] = parseIso(group.date);
                    const isToday = group.date === today;
                    return (
                      <section
                        key={group.date}
                        aria-label={fullDayFmt.format(utcDate(group.date))}
                        className="grid gap-3 @lg/main:grid-cols-[5.5rem_minmax(0,1fr)]"
                      >
                        <div className="flex items-center gap-2.5 @lg/main:flex-col @lg/main:items-start @lg/main:gap-0.5 @lg/main:pt-1">
                          <span
                            className={cn(
                              "text-label-medium uppercase tracking-wide",
                              isToday ? "font-semibold text-primary" : "text-on-surface-variant",
                            )}
                          >
                            {WEEKDAY_SHORT[dayOfWeek(group.date)]}
                          </span>
                          <span
                            className={cn(
                              "grid size-9 place-items-center rounded-shape-full font-brand text-title-large font-bold tabular-nums",
                              isToday ? "bg-primary text-on-primary" : "text-on-surface",
                            )}
                          >
                            {dayNum}
                          </span>
                          <span className="text-body-small text-on-surface-variant @lg/main:hidden">
                            {shortMonthDayFmt.format(utcDate(group.date))}
                          </span>
                        </div>

                        <ul className="flex flex-col gap-2">
                          {group.events.map((event) => {
                            const cal = calendarMap.get(event.calendarId);
                            const style = toneStyles[cal?.tone ?? "primary"];
                            return (
                              <li key={event.id}>
                                <button
                                  type="button"
                                  onClick={() => setInspectedId(event.id)}
                                  className="state-layer focus-ring flex w-full flex-col gap-2 rounded-shape-large border border-outline-variant/60 bg-surface-container-low p-4 text-start transition-colors spring-effects-fast hover:border-outline-variant hover:bg-surface-container @xl/main:flex-row @xl/main:items-center @xl/main:justify-between"
                                >
                                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span className={cn("size-2.5 shrink-0 rounded-shape-full", style.dot)} />
                                      <span className="truncate text-title-medium text-on-surface">{event.title}</span>
                                      {cal && (
                                        <span className={cn("rounded-shape-small px-2 py-0.5 text-label-small", style.badge)}>
                                          {cal.label}
                                        </span>
                                      )}
                                    </div>
                                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-body-small text-on-surface-variant">
                                      <span className="tabular-nums">{formatEventTime(event)}</span>
                                      {event.location && <span>· {event.location}</span>}
                                    </div>
                                  </div>
                                  {event.attendees && event.attendees.length > 0 && (
                                    <AvatarGroup size="xs" max={3} className="shrink-0">
                                      {event.attendees.map((person) => (
                                        <Avatar key={person.name} alt={person.name} src={person.avatarSrc} size="xs" />
                                      ))}
                                    </AvatarGroup>
                                  )}
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      </section>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </main>
      </div>

      {/* Left SideSheet sidebar on compact / medium containers */}
      <SideSheet side="left" open={sidebarOpen} onOpenChange={setSidebarOpen}>
        <SideSheetContent>
          <SideSheetHeader
            action={
              <SideSheetClose render={<Button size="icon" variant="standard" aria-label="Close calendar sidebar" />}>
                <Icon name="close" />
              </SideSheetClose>
            }
          >
            <SideSheetTitle>{brandName}</SideSheetTitle>
            <SideSheetDescription>Jump to a date or toggle calendars</SideSheetDescription>
          </SideSheetHeader>
          <SideSheetBody className="pb-6">{renderSidebarContent(true)}</SideSheetBody>
        </SideSheetContent>
      </SideSheet>

      {/* Right SideSheet: event details inspector */}
      <SideSheet open={inspectedEvent !== null} onOpenChange={(open) => !open && setInspectedId(null)}>
        <SideSheetContent>
          {inspectedEvent && (
            <>
              <SideSheetHeader
                action={
                  <SideSheetClose render={<Button size="icon" variant="standard" aria-label="Close event details" />}>
                    <Icon name="close" />
                  </SideSheetClose>
                }
              >
                <div className="mb-1 flex items-center gap-2">
                  <span
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-shape-small px-2 py-0.5 text-label-small",
                      toneStyles[toneFor(inspectedEvent.calendarId)].badge,
                    )}
                  >
                    <span className={cn("size-2 rounded-shape-full", toneStyles[toneFor(inspectedEvent.calendarId)].dot)} />
                    {calendarMap.get(inspectedEvent.calendarId)?.label ?? "Calendar"}
                  </span>
                </div>
                <SideSheetTitle>{inspectedEvent.title}</SideSheetTitle>
                <SideSheetDescription>
                  {fullDayFmt.format(utcDate(inspectedEvent.date))}
                </SideSheetDescription>
              </SideSheetHeader>

              <SideSheetBody className="flex flex-col gap-4">
                <div className="flex flex-col gap-3 rounded-shape-large bg-surface p-4">
                  <div className="flex items-start gap-3 text-body-medium">
                    <Icon name="clock" className="mt-0.5 size-5 shrink-0 text-on-surface-variant" />
                    <div className="flex flex-col">
                      <span className="tabular-nums text-on-surface">{formatEventTime(inspectedEvent)}</span>
                      <span className="text-body-small text-on-surface-variant">
                        {shortDayFmt.format(utcDate(inspectedEvent.date))}
                      </span>
                    </div>
                  </div>
                  {inspectedEvent.location && (
                    <div className="flex items-start gap-3 text-body-medium">
                      <Icon name="pin" className="mt-0.5 size-5 shrink-0 text-on-surface-variant" />
                      <span className="text-on-surface">{inspectedEvent.location}</span>
                    </div>
                  )}
                  {inspectedEvent.description && (
                    <div className="flex items-start gap-3 text-body-medium">
                      <Icon name="notes" className="mt-0.5 size-5 shrink-0 text-on-surface-variant" />
                      <p className="text-pretty text-on-surface-variant">{inspectedEvent.description}</p>
                    </div>
                  )}
                </div>

                {inspectedEvent.attendees && inspectedEvent.attendees.length > 0 && (
                  <>
                    <Divider />
                    <div className="flex flex-col gap-2.5">
                      <h4 className="flex items-center gap-2 text-title-small text-on-surface">
                        <Icon name="users" className="size-4.5 text-on-surface-variant" />
                        Guests ({inspectedEvent.attendees.length})
                      </h4>
                      <ul className="flex flex-col gap-2">
                        {inspectedEvent.attendees.map((guest) => (
                          <li key={guest.name} className="flex items-center justify-between gap-2">
                            <div className="flex min-w-0 items-center gap-2.5">
                              <Avatar alt={guest.name} src={guest.avatarSrc} size="sm" />
                              <span className="truncate text-body-medium text-on-surface">{guest.name}</span>
                            </div>
                            {guest.status && (
                              <span className="text-label-medium text-on-surface-variant">{guest.status}</span>
                            )}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </>
                )}
              </SideSheetBody>

              <SideSheetActions className="flex-wrap justify-between">
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="filled"
                    icon={<Icon name="edit" />}
                    onClick={() => openEditDialog(inspectedEvent)}
                  >
                    Edit event
                  </Button>
                  <Button
                    size="sm"
                    variant="tonal"
                    icon={<Icon name="copy" />}
                    onClick={() => void duplicateEvent(inspectedEvent)}
                  >
                    Duplicate
                  </Button>
                </div>
                <Button
                  size="icon-sm"
                  variant="standard"
                  aria-label={`Delete ${inspectedEvent.title}`}
                  className="text-error"
                  onClick={() => setDeleteTargetId(inspectedEvent.id)}
                >
                  <Icon name="trash" />
                </Button>
              </SideSheetActions>
            </>
          )}
        </SideSheetContent>
      </SideSheet>

      {/* Create / Edit event Dialog */}
      <Dialog open={editorOpen} onOpenChange={(open) => !saving && setEditorOpen(open)}>
        <DialogContent className="max-w-lg">
          <DialogTitle>{draft.id ? "Edit event" : "New event"}</DialogTitle>
          <DialogDescription>
            {draft.id ? "Update event timing, calendar, or details." : "Add an event to your schedule."}
          </DialogDescription>
          <form onSubmit={handleSave} className="flex flex-col gap-4">
            <fieldset disabled={saving} className="flex flex-col gap-3.5">
              <TextField
                label="Event title"
                variant="outlined"
                value={draft.title}
                onValueChange={(value) => {
                  setDraft((prev) => ({ ...prev, title: String(value) }));
                  setTitleError(null);
                  setSaveError(null);
                }}
                invalid={Boolean(titleError)}
                errorText={titleError}
                autoFocus
              />

              <div className="grid gap-3 sm:grid-cols-2">
                <DatePicker
                  label="Date"
                  variant="outlined"
                  labelBackground="var(--ex-color-surface-container-high)"
                  value={draft.date}
                  onValueChange={(picked) => setDraft((prev) => ({ ...prev, date: picked ?? prev.date }))}
                />
                <Select
                  label="Calendar"
                  variant="outlined"
                  items={calendarOptions}
                  value={draft.calendarId}
                  onValueChange={(value) => {
                    if (value) setDraft((prev) => ({ ...prev, calendarId: value }));
                  }}
                />
              </div>

              <label className="flex cursor-pointer items-center justify-between gap-3 rounded-shape-medium bg-surface px-3.5 py-2.5">
                <span className="text-body-medium text-on-surface">All-day event</span>
                <Switch
                  icons
                  aria-label="All-day event"
                  checked={draft.allDay}
                  onCheckedChange={(checked) => {
                    setDraft((prev) => ({ ...prev, allDay: checked }));
                    setTimeError(null);
                  }}
                />
              </label>

              {!draft.allDay && (
                <div className="flex flex-col gap-1.5">
                  <div className="grid grid-cols-2 gap-3">
                    <Select
                      label="Start time"
                      variant="outlined"
                      items={TIME_OPTIONS}
                      value={draft.startMinutes}
                      onValueChange={(value) => {
                        if (typeof value !== "number") return;
                        setDraft((prev) => ({
                          ...prev,
                          startMinutes: value,
                          endMinutes: prev.endMinutes <= value ? Math.min(21 * 60, value + 60) : prev.endMinutes,
                        }));
                        setTimeError(null);
                      }}
                    />
                    <Select
                      label="End time"
                      variant="outlined"
                      items={TIME_OPTIONS}
                      value={draft.endMinutes}
                      invalid={Boolean(timeError)}
                      onValueChange={(value) => {
                        if (typeof value !== "number") return;
                        setDraft((prev) => ({ ...prev, endMinutes: value }));
                        setTimeError(null);
                      }}
                    />
                  </div>
                  {timeError && (
                    <p role="alert" className="px-1 text-body-small text-error">
                      {timeError}
                    </p>
                  )}
                </div>
              )}

              <TextField
                label="Location or link"
                variant="outlined"
                value={draft.location}
                onValueChange={(value) => setDraft((prev) => ({ ...prev, location: String(value) }))}
                placeholder="Room 4B or meeting link…"
              />

              <TextField
                label="Notes"
                variant="outlined"
                multiline
                rows={2}
                value={draft.description}
                onValueChange={(value) => setDraft((prev) => ({ ...prev, description: String(value) }))}
              />

              {saveError && (
                <p role="alert" className="rounded-shape-medium bg-error-container px-3.5 py-2 text-body-small text-on-error-container">
                  {saveError}
                </p>
              )}
            </fieldset>

            <DialogActions>
              <DialogClose render={<Button type="button" variant="text" disabled={saving} />}>Cancel</DialogClose>
              <Button type="submit" variant="filled" disabled={saving}>
                {saving ? "Saving…" : draft.id ? "Save changes" : "Create event"}
              </Button>
            </DialogActions>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete confirmation AlertDialog */}
      <AlertDialog open={deleteTarget !== null} onOpenChange={(open) => !open && setDeleteTargetId(null)}>
        <AlertDialogContent>
          <AlertDialogIcon>
            <Icon name="trash" />
          </AlertDialogIcon>
          <AlertDialogTitle>Delete event?</AlertDialogTitle>
          <AlertDialogDescription>
            {deleteTarget
              ? `"${deleteTarget.title}" will be removed from your schedule.`
              : "This event will be removed from your schedule."}
          </AlertDialogDescription>
          <AlertDialogActions>
            <AlertDialogClose render={<Button variant="text" />}>Cancel</AlertDialogClose>
            <Button variant="filled" className="bg-error text-on-error" onClick={() => void confirmDelete()}>
              Delete event
            </Button>
          </AlertDialogActions>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
