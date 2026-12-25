import axe from "axe-core";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DatePicker, type DatePickerProps, type DateRange, DateRangePicker, type DateRangePickerProps } from "@/registry/components/date-picker";

/** A fixed Thursday, so nothing depends on when the tests run. */
const today = new Date(2026, 9, 1);
const at = (year: number, month: number, day: number) => new Date(year, month - 1, day);
const iso = (date: Date | undefined | null) => date && `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;

const dialog = () => screen.queryByRole("dialog");
const spin = (name: string) => screen.getByRole("spinbutton", { name });
const day = (name: string) => screen.getByRole("button", { name: new RegExp(name) });
const button = (name: string) => within(screen.getByRole("dialog")).getByRole("button", { name });
const ring = () => document.querySelector<HTMLElement>('[data-slot="date-picker-ring"]')!;
const days = () => document.querySelector<HTMLElement>('[data-slot="date-picker-days"]')!;
const closed = () => waitFor(() => expect(dialog()).toBeNull());

/** What the numbers on top say, in the order they're shown. */
const shown = () => screen.getAllByRole("spinbutton").map((part) => (part as HTMLInputElement).value);

async function open(props: Partial<DatePickerProps> = {}) {
  const onValueChange = vi.fn();
  const user = userEvent.setup();
  const view = render(<DatePicker label="Departure" name="departure" locale="en-US" motion="none" onValueChange={onValueChange} {...props} calendarProps={{ today, ...props.calendarProps }} />);
  const field = screen.getByRole("button", { name: /Departure/ });
  await user.click(field);
  await screen.findByRole("dialog");
  const saved = () => iso(onValueChange.mock.lastCall?.[0] as Date | undefined);
  return { ...view, field, user, onValueChange, saved };
}

async function openRange(props: Partial<DateRangePickerProps> = {}) {
  const onValueChange = vi.fn();
  const user = userEvent.setup();
  const view = render(<DateRangePicker label="Stay" name="stay" locale="en-US" motion="none" onValueChange={onValueChange} {...props} calendarProps={{ today, ...props.calendarProps }} />);
  const field = screen.getByRole("button", { name: /Stay/ });
  await user.click(field);
  await screen.findByRole("dialog");
  const saved = () => {
    const range = onValueChange.mock.lastCall?.[0] as DateRange | undefined;
    return range && [iso(range.from), iso(range.to)];
  };
  return { ...view, field, user, onValueChange, saved };
}

/** jsdom has no layout, so say which day is under the pointer. */
function drag(...path: string[]) {
  const over = vi.fn();
  document.elementFromPoint = over;
  const cell = (date: string) => days().querySelector(`[data-day="${date}"] button`);
  const pointer = { button: 0, buttons: 1, pointerId: 1 };
  over.mockReturnValue(cell(path[0]!));
  fireEvent.pointerDown(cell(path[0]!)!, pointer);
  for (const date of path.slice(1)) {
    over.mockReturnValue(cell(date));
    fireEvent.pointerMove(days(), pointer);
  }
  fireEvent.pointerUp(days(), { ...pointer, buttons: 0 });
  // Browsers send the click of a captured pointer to whatever captured it.
  fireEvent.click(days());
  Reflect.deleteProperty(document, "elementFromPoint");
}

async function expectNoAxeViolations() {
  const results = await axe.run(document.body, { rules: { "color-contrast": { enabled: false }, region: { enabled: false } } });
  expect(results.violations.map((v) => `${v.id}: ${v.nodes[0]?.html}`)).toEqual([]);
}

describe("DatePicker", () => {
  it("picks a date, and puts it in the field and the form on OK", async () => {
    const { field, user, onValueChange, saved } = await open({ defaultValue: at(2026, 10, 2) });
    expect(field).toHaveAccessibleName("Departure Oct 2, 2026");
    expect(shown()).toEqual(["Oct", "2", "2026"]);
    await user.click(day("October 20th, 2026"));
    expect(shown()).toEqual(["Oct", "20", "2026"]);
    expect(screen.getByText("Tue, in 3 weeks")).toBeInTheDocument();
    expect(onValueChange).not.toHaveBeenCalled();
    await user.click(button("OK"));
    await closed();
    expect(onValueChange).toHaveBeenCalledOnce();
    expect(saved()).toBe("2026-10-20");
    expect(field).toHaveAccessibleName("Departure Oct 20, 2026");
    expect(field).toHaveFocus();
    expect(document.querySelector('input[name="departure"]')).toHaveValue("2026-10-20");
  });

  it("leaves the field alone on Cancel, Escape and a press outside", async () => {
    const { field, user, onValueChange } = await open({ defaultValue: at(2026, 10, 2) });
    const leave = [
      () => user.click(button("Cancel")),
      () => user.keyboard("{Escape}"),
      () => user.click(document.querySelector('[data-slot="picker-backdrop"]')!),
    ];
    for (const out of leave) {
      if (!dialog()) await user.click(field);
      await user.click(await screen.findByRole("button", { name: /October 20th, 2026/ }));
      await out();
      await closed();
      expect(field).toHaveAccessibleName("Departure Oct 2, 2026");
    }
    expect(onValueChange).not.toHaveBeenCalled();
    // What was left behind is gone the next time.
    await user.click(field);
    expect(shown()).toEqual(["Oct", "2", "2026"]);
  });

  it("takes a second press on the picked day for OK", async () => {
    const { user, saved } = await open();
    await user.click(day("October 20th, 2026"));
    expect(dialog()).toBeInTheDocument();
    await user.click(day("October 20th, 2026"));
    await closed();
    expect(saved()).toBe("2026-10-20");
  });

  it("doesn't report a date that didn't change", async () => {
    const { user, onValueChange } = await open({ defaultValue: at(2026, 10, 2) });
    await user.click(button("OK"));
    await closed();
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("stays controlled", async () => {
    const { field, user, saved } = await open({ value: null });
    await user.click(day("October 20th, 2026"));
    await user.click(button("OK"));
    await closed();
    expect(saved()).toBe("2026-10-20");
    expect(field).toHaveAccessibleName("Departure");
  });

  it("opens on calendarProps.defaultMonth when nothing is picked yet", async () => {
    await open({ calendarProps: { defaultMonth: at(2020, 1, 1) } });
    expect(day("January 15th, 2020")).toBeInTheDocument();
  });

  it("goes to today", async () => {
    const { user } = await open({ defaultValue: at(2020, 1, 15) });
    await user.click(button("Today"));
    expect(shown()).toEqual(["Oct", "1", "2026"]);
    expect(day("October 1st, 2026")).toBeInTheDocument();
  });

  it("has no accessibility violations, on the days or on the ring", async () => {
    const { user } = await open({ defaultValue: at(2026, 10, 20) });
    expect(dialog()).toHaveAccessibleName("Departure");
    expect(spin("Day")).toHaveAttribute("aria-valuetext", "Tuesday, October 20, 2026");
    await expectNoAxeViolations();
    await user.click(button("October 2026"));
    await expectNoAxeViolations();
  });
});

describe("DatePicker outline", () => {
  it("leaves a gap for the label instead of painting behind it", () => {
    const { container } = render(<DatePicker label="Departure" variant="outlined" locale="en-US" defaultValue={at(2026, 10, 20)} />);
    expect(container.querySelector("fieldset[aria-hidden] > legend")).toHaveTextContent("Departure");
    expect(container.querySelector('[id$="-label"]')!.className).not.toMatch(/\bbg-/);
    // The outline repeats the label for its width only.
    expect(screen.getByRole("button", { name: "Departure Oct 20, 2026" })).toBeInTheDocument();
    expect(screen.queryByRole("group")).toBeNull();
  });
});

describe("DatePicker typing", () => {
  it("types straight through, starting from anywhere", async () => {
    const { user, saved } = await open();
    await user.keyboard("1031");
    expect(spin("Year")).toHaveFocus();
    await user.keyboard("1987");
    expect(shown()).toEqual(["Oct", "31", "1987"]);
    expect(day("October 31st, 1987")).toBeInTheDocument();
    await user.keyboard("{Enter}");
    await closed();
    expect(saved()).toBe("1987-10-31");
  });

  it("takes a month by name, and moves on once it's clear which", async () => {
    const { user } = await open({ defaultValue: at(2026, 10, 20) });
    await user.click(spin("Month"));
    await user.keyboard("ju");
    expect(spin("Month")).toHaveFocus();
    await user.keyboard("l");
    expect(spin("Day")).toHaveFocus();
    expect(shown()).toEqual(["Jul", "20", "2026"]);
  });

  it("ignores the rest of a name that was clear already", async () => {
    const { user } = await open({ defaultValue: at(2026, 10, 20) });
    await user.click(spin("Month"));
    // "f" is enough for February. "eb" lands on the day, where it isn't a number, and must not clear it.
    await user.keyboard("feb");
    expect(shown()).toEqual(["Feb", "20", "2026"]);
    await user.keyboard("9");
    expect(shown()).toEqual(["Feb", "9", "2026"]);
  });

  it("reads two digits as a year close by", async () => {
    const { user } = await open({ defaultValue: at(2026, 10, 20) });
    for (const [typed, year] of [["31", "2031"], ["87", "1987"]] as const) {
      await user.click(spin("Year"));
      await user.keyboard(typed);
      await user.tab();
      expect(spin("Year")).toHaveValue(year);
    }
  });

  it("steps with the arrows, and carries days into the next month", async () => {
    const { user } = await open({ defaultValue: at(2026, 10, 31) });
    await user.click(spin("Day"));
    await user.keyboard("{ArrowUp}");
    expect(shown()).toEqual(["Nov", "1", "2026"]);
    await user.keyboard("{ArrowDown}{Home}");
    expect(shown()).toEqual(["Oct", "1", "2026"]);
    await user.keyboard("{End}{ArrowRight}{ArrowUp}");
    expect(shown()).toEqual(["Oct", "31", "2027"]);
    await user.keyboard("{ArrowLeft}{ArrowLeft}");
    expect(spin("Month")).toHaveFocus();
  });

  it("remembers the 31st on the way through shorter months", async () => {
    const { user } = await open({ defaultValue: at(2027, 1, 31) });
    await user.click(spin("Month"));
    await user.keyboard("{ArrowUp}");
    expect(shown()).toEqual(["Feb", "28", "2027"]);
    await user.keyboard("{ArrowUp}");
    expect(shown()).toEqual(["Mar", "31", "2027"]);
  });

  it("clears the date with Backspace", async () => {
    const { field, user, onValueChange } = await open({ defaultValue: at(2026, 10, 20) });
    await user.click(spin("Day"));
    await user.keyboard("{Backspace}");
    expect(spin("Day")).toHaveValue("");
    await user.click(button("OK"));
    await closed();
    expect(onValueChange).toHaveBeenLastCalledWith(undefined);
    expect(field).toHaveAccessibleName("Departure");
    expect(document.querySelector('input[name="departure"]')).toHaveValue("");
  });

  it("drops a half-typed number on Escape", async () => {
    const { user, onValueChange } = await open({ defaultValue: at(2026, 10, 20) });
    await user.click(spin("Day"));
    await user.keyboard("1{Escape}");
    await closed();
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("puts the calendar away for the keyboard, and back", async () => {
    const { user } = await open();
    expect(spin("Month")).toHaveAttribute("inputmode", "none");
    await user.click(button("Type the date"));
    expect(spin("Month")).toHaveFocus();
    expect(spin("Month")).toHaveAttribute("inputmode", "numeric");
    expect(ring().closest("[inert]")).not.toBeNull();
    await user.click(button("Use the calendar"));
    expect(days().closest("[inert]")).toBeNull();
  });
});

describe("DatePicker limits", () => {
  it("lands on the closest day that can be picked", async () => {
    const { user } = await open({ defaultValue: at(2026, 10, 20), calendarProps: { disabled: { dayOfWeek: [0, 6] } } });
    await user.click(spin("Day"));
    // Saturday
    await user.keyboard("24");
    expect(shown()).toEqual(["Oct", "23", "2026"]);
    // And the arrows step over the weekend.
    await user.click(spin("Day"));
    await user.keyboard("{ArrowUp}");
    expect(shown()).toEqual(["Oct", "26", "2026"]);
  });

  it("doesn't go to months with nothing to pick", async () => {
    const { user } = await open({ calendarProps: { disabled: { before: today, after: at(2026, 12, 24) } } });
    // Both at once is a stretch to leave out, not a limit.
    expect(button("Previous")).toBeEnabled();
    await user.keyboard("{Escape}");
    await closed();
  });

  it("turns disabled dates before and after into limits", async () => {
    const { user } = await open({ calendarProps: { disabled: [{ before: today }, { after: at(2026, 12, 24) }] } });
    expect(button("Previous")).toHaveAttribute("aria-disabled", "true");
    await user.click(button("Next"));
    await user.click(button("Next"));
    expect(day("December 24th, 2026")).toBeEnabled();
    expect(day("December 25th, 2026")).toBeDisabled();
    expect(button("Next")).toHaveAttribute("aria-disabled", "true");
    // It ran out under the pointer, and still has focus for the next key.
    expect(button("Next")).toHaveFocus();
    await user.keyboard("12312030");
    expect(shown()).toEqual(["Dec", "24", "2026"]);
  });

  it("keeps Today off when it can't be picked", async () => {
    await open({ calendarProps: { disabled: { before: at(2026, 11, 1) } } });
    expect(day("November 1st, 2026")).toBeInTheDocument();
    expect(button("Today")).toBeDisabled();
  });
});

describe("DatePicker ring", () => {
  it("opens from the month's name, and gives focus back to it", async () => {
    const { user } = await open({ defaultValue: at(2026, 10, 20) });
    const caption = button("October 2026");
    expect(ring().closest("[inert]")).not.toBeNull();
    await user.click(caption);
    expect(caption).toHaveAttribute("aria-expanded", "true");
    expect(ring()).toHaveFocus();
    expect(ring()).toHaveAttribute("aria-valuetext", "October 2026");
    await user.keyboard("{ArrowRight}{ArrowRight}{ArrowRight}");
    // Past December, the year goes with it.
    expect(ring()).toHaveAttribute("aria-valuetext", "January 2027");
    expect(shown()).toEqual(["Jan", "20", "2027"]);
    await user.keyboard("{PageDown}{End}");
    expect(shown()).toEqual(["Dec", "20", "2026"]);
    await user.keyboard("{Enter}");
    expect(caption).toHaveFocus();
    expect(caption).toHaveAttribute("aria-expanded", "false");
    expect(day("December 20th, 2026")).toBeInTheDocument();
  });

  it("goes back to the days on Escape, and closes on the next one", async () => {
    const { user } = await open({ defaultValue: at(2026, 10, 20) });
    await user.click(button("October 2026"));
    await user.keyboard("{Escape}");
    expect(dialog()).toBeInTheDocument();
    expect(button("October 2026")).toHaveFocus();
    await user.keyboard("{Escape}");
    await closed();
  });

  it("winds around from the press, with December on top", async () => {
    const { user } = await open({ defaultValue: at(2026, 10, 20) });
    const toward = (degrees: number) => ({ button: 0, pointerId: 1, clientX: 100 * Math.sin((degrees * Math.PI) / 180), clientY: -100 * Math.cos((degrees * Math.PI) / 180) });
    await user.click(spin("Month"));
    fireEvent.pointerDown(ring(), toward(330));
    expect(shown()).toEqual(["Nov", "20", "2026"]);
    for (const degrees of [0, 30, 60]) fireEvent.pointerMove(ring(), toward(degrees));
    expect(shown()).toEqual(["Feb", "20", "2027"]);
    fireEvent.pointerUp(ring(), toward(60));
    expect(ring()).toHaveAttribute("data-stage", "day");
    expect(day("February 20th, 2027")).toBeInTheDocument();
    // Focus went along, so the month opens the ring again.
    expect(spin("Day")).toHaveFocus();
    await user.click(spin("Month"));
    expect(ring()).toHaveAttribute("data-stage", "month");
  });

  it("opens again from the part that was typed last", async () => {
    const { user } = await open();
    await user.keyboard("10311987");
    expect(ring()).toHaveAttribute("data-stage", "day");
    expect(spin("Year")).toHaveFocus();
    // More digits start the year over, where they can be seen.
    await user.keyboard("19");
    expect(ring()).toHaveAttribute("data-stage", "year");
    expect(spin("Year")).toHaveValue("19");
    await user.keyboard("90");
    expect(shown()).toEqual(["Oct", "31", "1990"]);
    await user.click(spin("Year"));
    expect(ring()).toHaveAttribute("data-stage", "year");
  });

  it("switches between months and years on the sun", async () => {
    const { user } = await open({ defaultValue: at(2026, 10, 20) });
    await user.click(spin("Month"));
    await user.click(ring().parentElement!.querySelector("button")!);
    expect(ring()).toHaveAttribute("data-stage", "year");
    expect(spin("Year")).toHaveFocus();
  });

  it("goes from the year to the month to the day", async () => {
    const { user } = await open({ defaultValue: at(2026, 10, 20) });
    await user.click(spin("Year"));
    expect(ring()).toHaveAttribute("data-stage", "year");
    expect(ring()).toHaveAttribute("aria-valuenow", "2026");
    act(() => ring().focus());
    await user.keyboard("{ArrowRight}{Enter}");
    expect(ring()).toHaveAttribute("data-stage", "month");
    await user.keyboard("{Enter}");
    expect(ring()).toHaveAttribute("data-stage", "day");
    expect(shown()).toEqual(["Oct", "20", "2027"]);
  });
});

describe("DatePicker dragging", () => {
  it("moves the picked day along", async () => {
    const { user, saved } = await open({ defaultValue: at(2026, 10, 6) });
    drag("2026-10-06", "2026-10-07", "2026-10-14");
    expect(shown()).toEqual(["Oct", "14", "2026"]);
    expect(dialog()).toBeInTheDocument();
    await user.click(button("OK"));
    await closed();
    expect(saved()).toBe("2026-10-14");
  });

  it("passes over days that can't be picked", async () => {
    await open({ defaultValue: at(2026, 10, 9), calendarProps: { disabled: { dayOfWeek: [0, 6] } } });
    drag("2026-10-09", "2026-10-10");
    expect(shown()).toEqual(["Oct", "9", "2026"]);
  });
});

describe("DatePicker languages", () => {
  it("follows the locale's order, names and first weekday", async () => {
    const { field, user } = await open({ locale: "de-DE", defaultValue: at(2027, 3, 12), labels: { day: "Tag", month: "Monat", year: "Jahr", cancel: "Abbrechen" } });
    expect(field).toHaveAccessibleName("Departure 12.03.2027");
    expect(shown()).toEqual(["12", "Mär", "2027"]);
    expect(day("Freitag, 12. März 2027")).toBeInTheDocument();
    expect(screen.getAllByRole("columnheader", { hidden: true })[0]).toHaveAccessibleName("Montag");
    expect(button("Abbrechen")).toBeInTheDocument();
    // Accents are optional.
    await user.click(spin("Monat"));
    await user.keyboard("mar");
    expect(shown()).toEqual(["12", "Mär", "2027"]);
    await user.click(spin("Tag"));
    await user.keyboard("0910");
    expect(shown()).toEqual(["9", "Okt", "2027"]);
    expect(spin("Jahr")).toHaveFocus();
  });
});

describe("DateRangePicker", () => {
  const month = { defaultMonth: today };

  it("picks both ends, and saves them together on OK", async () => {
    const { field, user, onValueChange, saved } = await openRange({ calendarProps: month });
    expect(screen.getByRole("button", { name: "Start" })).toHaveAttribute("aria-pressed", "true");
    await user.click(day("October 20th, 2026"));
    expect(screen.getByRole("button", { name: "End" })).toHaveAttribute("aria-pressed", "true");
    await user.click(day("October 24th, 2026"));
    expect(screen.getByText("5 days")).toBeInTheDocument();
    expect(onValueChange).not.toHaveBeenCalled();
    await expectNoAxeViolations();
    await user.click(button("OK"));
    await closed();
    expect(onValueChange).toHaveBeenCalledOnce();
    expect(saved()).toEqual(["2026-10-20", "2026-10-24"]);
    expect(field).toHaveAccessibleName(/Stay Oct 20\s–\s24, 2026/);
    expect(document.querySelector('input[name="stay"]')).toHaveValue("2026-10-20/2026-10-24");
  });

  it("saves one day as a range that starts and ends on it", async () => {
    const { user, saved } = await openRange({ calendarProps: month });
    await user.click(day("October 20th, 2026"));
    await user.click(button("OK"));
    await closed();
    expect(saved()).toEqual(["2026-10-20", "2026-10-20"]);
  });

  it("turns the ends around when the second is earlier", async () => {
    const { user, saved } = await openRange({ calendarProps: month });
    await user.click(day("October 20th, 2026"));
    await user.click(day("October 5th, 2026"));
    await user.click(button("OK"));
    await closed();
    expect(saved()).toEqual(["2026-10-05", "2026-10-20"].map((date) => date.replace("-05", "-5")));
  });

  it("moves the end that's chosen on top", async () => {
    const { user, saved } = await openRange({ defaultValue: { from: at(2026, 10, 5), to: at(2026, 10, 9) } });
    await user.click(screen.getByRole("button", { name: /^End:/ }));
    await user.click(day("October 14th, 2026"));
    await user.click(button("OK"));
    await closed();
    expect(saved()).toEqual(["2026-10-5", "2026-10-14"]);
  });

  it("paints a range, then drags an end past the other", async () => {
    const { user, saved } = await openRange({ calendarProps: month });
    drag("2026-10-13", "2026-10-14", "2026-10-16");
    expect(screen.getByText("4 days")).toBeInTheDocument();
    drag("2026-10-16", "2026-10-14", "2026-10-08");
    expect(screen.getByText("6 days")).toBeInTheDocument();
    await user.click(button("OK"));
    await closed();
    expect(saved()).toEqual(["2026-10-8", "2026-10-13"]);
  });

  it("keeps to min and max nights", async () => {
    const { user, saved } = await openRange({ calendarProps: { ...month, min: 2, max: 5 } });
    await user.click(day("October 5th, 2026"));
    // One day alone is too short.
    expect(button("OK")).toBeDisabled();
    // Too long: that's a new start instead.
    await user.click(day("October 20th, 2026"));
    expect(screen.getByRole("button", { name: /^Start: .*October 20/ })).toBeInTheDocument();
    await user.click(day("October 23rd, 2026"));
    await user.click(button("OK"));
    await closed();
    expect(saved()).toEqual(["2026-10-20", "2026-10-23"]);
  });

  it("doesn't cover disabled days with excludeDisabled", async () => {
    const { user } = await openRange({ calendarProps: { ...month, excludeDisabled: true, disabled: at(2026, 10, 7) } });
    await user.click(day("October 5th, 2026"));
    await user.click(day("October 9th, 2026"));
    expect(screen.getByRole("button", { name: /^Start: .*October 9/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "End" })).toBeInTheDocument();
  });

  it("leaves the days around each month out when it shows several", async () => {
    await openRange({ calendarProps: { ...month, numberOfMonths: 2 } });
    expect(screen.getAllByRole("button", { name: /November 1st, 2026/ })).toHaveLength(1);
  });

  it("turns the page with the ring, and leaves the range alone", async () => {
    const { user } = await openRange({ defaultValue: { from: at(2026, 10, 5), to: at(2026, 10, 9) } });
    await user.click(button("October 2026"));
    await user.keyboard("{ArrowRight}{Enter}");
    expect(day("November 12th, 2026")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Start: .*October 5/ })).toBeInTheDocument();
  });
});
