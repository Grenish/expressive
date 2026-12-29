import { type BlockDoc, className } from "./types";

export const calendarScheduler: BlockDoc = {
  overview:
    "Calendar & scheduler is an adaptive planning app with Month, Week, Day and Agenda views, a synced mini calendar and multiple filterable calendars. On wide widths the mini calendar and filters dock in a sidebar; on narrower widths they move into a left side sheet with quick filter chips. Use it for scheduling events, meetings and bookings. For tracking metrics use [Analytics dashboard](/blocks/analytics-dashboard), and for organizing assets use [File manager](/blocks/file-manager).",
  features: [
    "Switch between Month, Week, Day and Agenda views and step backward, forward or back to Today.",
    "Jump to any date using the synced mini calendar, or click a day number in Week view to open it in Day view.",
    "Filter events by calendar category and search across event titles, locations and notes.",
    "View overlapping timed events side by side inside Week and Day columns, with all-day events grouped in their own row.",
    "Click any hour slot, the `+` button on a month cell or the New event button to open the event dialog with validation.",
    "Inspect, edit, duplicate or delete events from the details side sheet, with inline error recovery when saving fails.",
  ],
  usage: `import {
  CalendarSchedulerBlock,
  type CalendarCategory,
  type CalendarEvent,
} from "@/components/expressive/blocks/calendar-scheduler";

const calendars: CalendarCategory[] = [
  { id: "team", label: "Team", tone: "primary" },
  { id: "focus", label: "Focus", tone: "secondary" },
];

export function Schedule({ events }: { events: CalendarEvent[] }) {
  const today = new Date().toISOString().slice(0, 10);

  return (
    <CalendarSchedulerBlock
      className="h-dvh"
      calendars={calendars}
      initialEvents={events}
      defaultDate={today}
      today={today}
      onSaveEvent={async (event, mode) => {
        const res = await fetch(mode === "edit" ? \`/api/events/\${event.id}\` : "/api/events", {
          method: mode === "edit" ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(event),
        });
        if (!res.ok) throw new Error("Could not save event.");
      }}
      onDeleteEvent={async (eventId) => {
        await fetch(\`/api/events/\${eventId}\`, { method: "DELETE" });
      }}
    />
  );
}`,
  guides: [
    {
      title: "Save and edit events with retry",
      intro: [
        "`onSaveEvent` receives the event object and `mode` (`\"create\"` or `\"edit\"`). If the promise rejects in the create/edit dialog, the dialog stays open, shows the error message and keeps the user's draft.",
      ],
      code: `<CalendarSchedulerBlock
  initialEvents={events}
  onSaveEvent={async (event, mode) => {
    const saved = await api.saveEvent(event, mode);
    if (!saved) throw new Error("Calendar sync unavailable.");
  }}
  onDeleteEvent={(eventId) => api.deleteEvent(eventId)}
/>`,
      tips: [
        "Pass both `defaultDate` and `today` so the calendar does not default to the sample date of December 13, 2026.",
        "If the user saves an event to a currently unchecked calendar, the block re-enables that calendar automatically.",
      ],
    },
  ],
  props: {
    CalendarSchedulerBlock: [
      { name: "brandName", type: "string", default: '"Calendar"', description: "Shown in the sidebar and compact drawer header." },
      { name: "brandMark", type: "ReactNode", description: "Replaces the default `cookie-9` shape mark." },
      { name: "calendars", type: "CalendarCategory[]", default: "4 sample calendars", description: "Filterable calendars and their theme tones." },
      { name: "initialEvents", type: "CalendarEvent[]", default: "built-in sample events", description: "Initial list of scheduled events." },
      { name: "defaultView", type: '"month" | "week" | "day" | "agenda"', default: '"week"', description: "Starting schedule view." },
      { name: "defaultDate", type: "string", default: '"2026-12-13"', description: "Initially focused ISO date (`YYYY-MM-DD`)." },
      { name: "today", type: "string", default: '"2026-12-13"', description: "Highlighted current ISO date (`YYYY-MM-DD`)." },
      { name: "onSaveEvent", type: '(event: CalendarEvent, mode: "create" | "edit") => void | Promise<void>', description: "Called on create, edit and duplicate. Throw inside the dialog flow to show an inline error and keep the draft." },
      { name: "onDeleteEvent", type: "(eventId: string) => void | Promise<void>", description: "Called after deletion is confirmed." },
      className,
    ],
    CalendarEvent: [
      { name: "id / title", type: "string", description: "Unique event id and display title." },
      { name: "date", type: "string", description: "ISO calendar date (`YYYY-MM-DD`)." },
      { name: "startMinutes / endMinutes", type: "number", description: "Start and end time in minutes from midnight. Ignored when `allDay` is `true`." },
      { name: "allDay", type: "boolean", description: "Shows the event in the all-day row instead of the hourly grid." },
      { name: "calendarId", type: "string", description: "Matches an id in `calendars`." },
      { name: "location / description", type: "string", description: "Optional place, meeting link and notes. Both are searchable." },
      { name: "attendees", type: "CalendarAttendee[]", description: "Optional guest list shown in Agenda avatars and the details sheet." },
    ],
    CalendarCategory: [
      { name: "id / label", type: "string", description: "Calendar identifier and display label." },
      { name: "tone", type: '"primary" | "secondary" | "tertiary" | "error"', description: "Theme color family for pills, event blocks and filter dots." },
    ],
    CalendarAttendee: [
      { name: "name", type: "string", description: "Guest name." },
      { name: "status", type: '"Accepted" | "Pending" | "Organizer"', description: "Optional RSVP label in the details sheet." },
      { name: "avatarSrc", type: "string", description: "Optional avatar image URL." },
    ],
  },
  accessibility: [
    "Every hour slot button carries an accessible label with its date and time (for example `Create event on Mon, Dec 14 at 11:00 AM`).",
    "Day header buttons expose their full formatted date and set `aria-pressed` when selected.",
    "Time validation and save failures render with `role=\"alert\"`, and action confirmations render in a `role=\"status\"` live region.",
    "Event deletion uses an `AlertDialog` confirmation, and compact sidebar controls open inside a `SideSheet`.",
  ],
  notes: [
    "Give the block a height such as `h-dvh`; the sidebar docks automatically when the container reaches the `@4xl/shell` breakpoint.",
    "The sample anchor date and default `today` are both `\"2026-12-13\"`. Pass the real date in production.",
    "The current-time indicator line is fixed at `10:30 AM` and the time-grid gutter label is fixed to `GMT`.",
    "The hourly grid displays `8:00 AM` to `7:00 PM`, and the event dialog time pickers offer 30-minute options from `7:00 AM` to `9:00 PM`. Events outside the grid hours are clamped to the top or bottom edge.",
    "Duplicating and deleting events await `onSaveEvent` and `onDeleteEvent` without a `try/catch`, so handle or surface errors from those paths yourself.",
    "The event dialog does not have fields to add or edit `attendees`; existing guests are preserved when editing.",
    "Agenda view lists the next 30 days from the selected date, or all matching dates while a search query is active.",
    "`initialEvents` and `calendars` seed state once on mount. Updating them later does not reset the block.",
  ],
};
