"use client";

import * as React from "react";
import { AlarmIcon, BellIcon, CalendarCheckIcon, MoonStarsIcon } from "@phosphor-icons/react/ssr";
import { ConnectedButton, ConnectedButtonGroup } from "@/registry/components/button-group";
import { DatePicker } from "@/registry/components/date-picker";
import { Switch } from "@/registry/components/switch";
import { TimeDial, TimePicker } from "@/registry/components/time-picker";

/* The same clock as a form field, an alarm, a booking and a night shift. */

const minutesOf = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
const until = (from: number, to: number) => (to - from + 1440) % 1440 || 1440;
const inWords = (minutes: number) => [Math.floor(minutes / 60) && `${Math.floor(minutes / 60)} h`, minutes % 60 && `${minutes % 60} min`].filter(Boolean).join(" ");

/** Fields that sit next to DatePicker in a form. */
function Reminder() {
  const [date, setDate] = React.useState<Date>();
  const [time, setTime] = React.useState<string>();
  return (
    <div className="grid w-full max-w-xl gap-4 sm:grid-cols-2">
      <DatePicker label="Day" value={date ?? null} onValueChange={setDate} />
      <TimePicker label="Time" value={time ?? null} onValueChange={setTime} supportingText="Press a, then type 730" />
      <TimePicker
        label="Quiet from"
        variant="outlined"
        labelBackground="var(--ex-color-surface-container-low)"
        defaultValue="22:00"
        minuteStep={15}
      />
      <TimePicker
        label="Quiet until"
        variant="outlined"
        labelBackground="var(--ex-color-surface-container-low)"
        defaultValue="07:00"
        minuteStep={15}
      />
    </div>
  );
}

const panel = "flex flex-col items-center gap-5 rounded-shape-extra-large bg-surface-container-high p-5";

/** The dial on its own, always open. */
function Alarm() {
  const [time, setTime] = React.useState<string | undefined>("06:45");
  const [on, setOn] = React.useState(true);
  const [now, setNow] = React.useState<number>();

  React.useEffect(() => {
    const tick = () => setNow(new Date().getHours() * 60 + new Date().getMinutes());
    tick();
    const id = setInterval(tick, 10_000);
    return () => clearInterval(id);
  }, []);

  return (
    <div className={panel}>
      <TimeDial aria-label="Alarm" value={time ?? null} onValueChange={setTime} />
      <label className="flex w-full items-center justify-between gap-3 text-body-large">
        <span aria-live="polite">{!time ? "Pick a time" : on ? `Rings in ${now === undefined ? "…" : inWords(until(now, minutesOf(time)))}` : "Alarm off"}</span>
        <Switch checked={on} onCheckedChange={setOn} aria-label="Alarm" />
      </label>
    </div>
  );
}

/** Opening hours and quarter hours: closed times dim, and the face has four lobes. */
function Booking() {
  const [time, setTime] = React.useState<string | undefined>("10:15");
  return (
    <div className={panel}>
      <TimeDial aria-label="Appointment" value={time ?? null} onValueChange={setTime} min="09:00" max="17:30" minuteStep={15} />
      <p className="text-body-medium text-on-surface-variant">Open 9:00 AM to 5:30 PM, every quarter hour</p>
    </div>
  );
}

/** Twenty-four hours, and a window that runs past midnight. */
function NightShift() {
  const [time, setTime] = React.useState<string | undefined>("23:30");
  return (
    <div className={panel}>
      <TimeDial aria-label="Break" value={time ?? null} onValueChange={setTime} hourCycle={24} min="22:00" max="06:00" minuteStep={5} />
      <p className="text-body-medium text-on-surface-variant">On shift from 22:00 to 06:00</p>
    </div>
  );
}

const uses = [
  { value: "reminder", label: "Fields", icon: <BellIcon weight="bold" />, Example: Reminder },
  { value: "alarm", label: "Alarm", icon: <AlarmIcon weight="bold" />, Example: Alarm },
  { value: "booking", label: "Booking", icon: <CalendarCheckIcon weight="bold" />, Example: Booking },
  { value: "night", label: "Night shift", icon: <MoonStarsIcon weight="bold" />, Example: NightShift },
];

export function TimePickerDemo() {
  const [current, setCurrent] = React.useState("alarm");
  const { Example } = uses.find((use) => use.value === current)!;
  return (
    <div className="@container mx-auto flex w-full max-w-2xl flex-col items-center gap-8">
      <ConnectedButtonGroup value={[current]} onValueChange={([next]) => next && setCurrent(next)} aria-label="Example">
        {uses.map(({ value, label, icon }) => (
          <ConnectedButton key={value} value={value} aria-label={label}>
            {icon}
            <span className="hidden @lg:inline">{label}</span>
          </ConnectedButton>
        ))}
      </ConnectedButtonGroup>
      <div className="flex min-h-125 w-full flex-col items-center justify-center">
        <Example key={current} />
      </div>
    </div>
  );
}
