import axe from "axe-core";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { TimeDial, type TimeDialProps, TimePicker, type TimePickerProps } from "../src/components/time-picker";

const hour = () => screen.getByRole("spinbutton", { name: "Hour" });
const minute = () => screen.getByRole("spinbutton", { name: "Minute" });
const clock = () => document.querySelector('[data-slot="time-dial-clock"]')!;
const part = (name: string) => document.querySelector(`[data-slot="time-dial-${name}"]`);

/** A dial that keeps its own time and reports it. */
function setup(props: TimeDialProps = {}) {
  const onValueChange = vi.fn();
  const view = render(<TimeDial aria-label="Alarm" locale="en-US" motion="none" onValueChange={onValueChange} {...props} />);
  return { ...view, onValueChange, user: userEvent.setup() };
}

// jsdom gives every box a zero rect, so the dial's center is at 0, 0.
const toward = (degrees: number) => ({
  button: 0,
  pointerId: 1,
  clientX: 100 * Math.sin((degrees * Math.PI) / 180),
  clientY: -100 * Math.cos((degrees * Math.PI) / 180),
});
function press(degrees: number) {
  fireEvent.pointerDown(clock(), toward(degrees));
  fireEvent.pointerUp(clock(), toward(degrees));
}

async function expectNoAxeViolations(container: Element) {
  const results = await axe.run(container, { rules: { "color-contrast": { enabled: false }, region: { enabled: false } } });
  expect(results.violations.map((v) => v.id)).toEqual([]);
}

describe("TimeDial", () => {
  it("shows a time as named spinbuttons, with the half of the day read out", async () => {
    const { container } = setup({ defaultValue: "21:05" });
    expect(hour()).toHaveValue("09");
    expect(hour()).toHaveAttribute("aria-valuenow", "9");
    expect(hour()).toHaveAttribute("aria-valuetext", "9 PM");
    expect(minute()).toHaveValue("05");
    expect(screen.getByRole("button", { name: "PM" })).toHaveAttribute("aria-pressed", "true");
    await expectNoAxeViolations(container);
  });

  it("types straight through from the hour to the minute", async () => {
    const { user, onValueChange } = setup({ defaultValue: "21:05" });
    await user.click(hour());
    await user.keyboard("0730");
    expect(onValueChange).toHaveBeenLastCalledWith("19:30");
    expect(minute()).toHaveFocus();
    // Typing again starts the minute over.
    await user.keyboard("45");
    expect(onValueChange).toHaveBeenLastCalledWith("19:45");
  });

  it("moves on after one digit when a second can't follow, and waits when it can", async () => {
    const { user, onValueChange } = setup({ defaultValue: "08:00" });
    await user.click(hour());
    await user.keyboard("1");
    expect(hour()).toHaveFocus();
    expect(onValueChange).not.toHaveBeenCalled();
    await user.keyboard("1");
    expect(onValueChange).toHaveBeenLastCalledWith("11:00");
    await user.click(hour());
    await user.keyboard("9");
    expect(minute()).toHaveFocus();
    expect(onValueChange).toHaveBeenLastCalledWith("09:00");
  });

  it("takes a half-typed number when focus leaves", async () => {
    const { user, onValueChange } = setup({ defaultValue: "08:00" });
    await user.click(hour());
    await user.keyboard("1");
    await user.tab();
    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(onValueChange).toHaveBeenLastCalledWith("01:00");
  });

  it("reads 13 to 23 and 00 as 24-hour time on a 12-hour clock", async () => {
    const { user, onValueChange } = setup({ defaultValue: "08:15" });
    await user.click(hour());
    await user.keyboard("17");
    expect(onValueChange).toHaveBeenLastCalledWith("17:15");
    await user.click(hour());
    await user.keyboard("00");
    expect(onValueChange).toHaveBeenLastCalledWith("00:15");
    expect(hour()).toHaveValue("12");
  });

  it("steps with the arrow keys, staying in the same half of the day", async () => {
    const { user, onValueChange } = setup({ defaultValue: "11:59" });
    await user.click(hour());
    await user.keyboard("{ArrowUp}");
    expect(onValueChange).toHaveBeenLastCalledWith("00:59");
    await user.keyboard("{ArrowDown}{ArrowDown}");
    expect(onValueChange).toHaveBeenLastCalledWith("10:59");
    await user.keyboard("{ArrowRight}{ArrowUp}");
    expect(onValueChange).toHaveBeenLastCalledWith("10:00");
    await user.keyboard("{End}");
    expect(onValueChange).toHaveBeenLastCalledWith("10:59");
    await user.keyboard("{ArrowLeft}{Home}");
    expect(onValueChange).toHaveBeenLastCalledWith("00:59");
  });

  it("switches between AM and PM with the buttons, A and P, and the sun or moon", async () => {
    const { user, onValueChange } = setup({ defaultValue: "09:30" });
    await user.click(screen.getByRole("button", { name: "PM" }));
    expect(onValueChange).toHaveBeenLastCalledWith("21:30");
    // Pressing the selected one again doesn't leave the time without a half.
    await user.click(screen.getByRole("button", { name: "PM" }));
    expect(onValueChange).toHaveBeenCalledTimes(1);
    await user.click(hour());
    await user.keyboard("a");
    expect(onValueChange).toHaveBeenLastCalledWith("09:30");
    await user.click(clock().querySelector("button")!);
    expect(onValueChange).toHaveBeenLastCalledWith("21:30");
  });

  it("picks the hour on the dial, then the minute", () => {
    const { onValueChange } = setup({ defaultValue: "18:45" });
    expect(clock()).toHaveAttribute("data-stage", "hour");
    press(93);
    expect(onValueChange).toHaveBeenLastCalledWith("15:45");
    expect(clock()).toHaveAttribute("data-stage", "minute");
    expect(minute()).toHaveFocus();
    press(103);
    expect(onValueChange).toHaveBeenLastCalledWith("15:17");
    expect(clock()).toHaveAttribute("data-stage", "minute");
  });

  it("follows a drag, and only moves on when it ends", () => {
    const { onValueChange } = setup({ defaultValue: "00:00" });
    fireEvent.pointerDown(clock(), toward(30));
    for (const degrees of [60, 90, 120]) fireEvent.pointerMove(clock(), toward(degrees));
    expect(onValueChange.mock.calls.map(([time]) => time)).toEqual(["01:00", "02:00", "03:00", "04:00"]);
    expect(clock()).toHaveAttribute("data-stage", "hour");
    fireEvent.pointerUp(clock(), toward(120));
    expect(clock()).toHaveAttribute("data-stage", "minute");
    // A pointer that only passes over does nothing.
    fireEvent.pointerMove(clock(), toward(200));
    expect(onValueChange).toHaveBeenCalledTimes(4);
  });

  it("reads the first hour as daytime when nothing is picked", () => {
    const { onValueChange, unmount } = setup();
    expect(hour()).toHaveValue("");
    expect(hour()).not.toHaveAttribute("aria-valuenow");
    press(270);
    expect(onValueChange).toHaveBeenLastCalledWith("09:00");
    unmount();
    const second = setup();
    press(90);
    expect(second.onValueChange).toHaveBeenLastCalledWith("15:00");
  });

  it("keeps an AM or PM chosen before the hour", async () => {
    const { user, onValueChange } = setup();
    await user.click(screen.getByRole("button", { name: "AM" }));
    expect(onValueChange).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "AM" })).toHaveAttribute("aria-pressed", "true");
    press(90);
    expect(onValueChange).toHaveBeenLastCalledWith("03:00");
  });

  it("ignores letters, and keeps the time that's there", async () => {
    const { user, onValueChange } = setup({ defaultValue: "08:00" });
    await user.click(hour());
    await user.keyboard("x");
    expect(hour()).toHaveValue("08");
    expect(onValueChange).not.toHaveBeenCalled();
    // The next digit still starts the hour over.
    await user.keyboard("9");
    expect(onValueChange).toHaveBeenLastCalledWith("09:00");
  });

  it("clears with Backspace, but only drops the digit while typing", async () => {
    const { user, onValueChange } = setup({ defaultValue: "08:15" });
    await user.click(hour());
    await user.keyboard("1{Backspace}");
    expect(onValueChange).not.toHaveBeenCalled();
    expect(hour()).toHaveValue("08");
    await user.keyboard("{Backspace}");
    expect(onValueChange).toHaveBeenLastCalledWith(undefined);
    expect(hour()).toHaveValue("");
  });

  it("keeps to min, max and the minute step", async () => {
    const { user, onValueChange } = setup({ defaultValue: "10:15", min: "09:30", max: "17:30", minuteStep: 15 });
    const dimmed = [...document.querySelectorAll('[data-slot="time-dial-numbers"] text[data-disabled]')].map((text) => text.textContent);
    expect(dimmed).toEqual(["12", "1", "2", "3", "4", "5", "6", "7", "8"]);
    press(270); // 9:15 isn't open yet
    expect(onValueChange).toHaveBeenLastCalledWith("09:30");
    press(150); // 25 minutes past: the closest quarter hour that is open
    expect(onValueChange).toHaveBeenLastCalledWith("09:30");
    await user.click(minute());
    await user.keyboard("40");
    expect(onValueChange).toHaveBeenLastCalledWith("09:45");
    await user.click(screen.getByRole("button", { name: "PM" }));
    expect(onValueChange).toHaveBeenLastCalledWith("17:30");
    await user.click(hour());
    await user.keyboard("{ArrowUp}");
    expect(onValueChange).toHaveBeenLastCalledWith("12:30");
  });

  it("disables a half of the day that has nothing in it", () => {
    setup({ defaultValue: "14:00", min: "13:00", max: "17:00" });
    expect(screen.getByRole("button", { name: "AM" })).toBeDisabled();
    expect(clock().querySelector("button")).toBeNull();
  });

  it("runs a window past midnight when min is after max", async () => {
    const { user, onValueChange } = setup({ defaultValue: "23:30", hourCycle: 24, min: "22:00", max: "06:00" });
    expect(screen.queryByRole("button", { name: "PM" })).not.toBeInTheDocument();
    await user.click(hour());
    await user.keyboard("{ArrowUp}");
    expect(onValueChange).toHaveBeenLastCalledWith("00:30");
    await user.keyboard("12");
    expect(onValueChange).toHaveBeenLastCalledWith("06:00");
  });

  it("follows the locale's clock and numerals", () => {
    const { unmount } = setup({ defaultValue: "17:05", locale: "de-DE" });
    expect(hour()).toHaveValue("17");
    expect(hour()).toHaveAttribute("aria-valuemax", "23");
    unmount();
    setup({ defaultValue: "17:05", locale: "ar-EG" });
    expect(part("value")).toHaveTextContent("٥");
    expect(screen.getByRole("button", { name: "م" })).toHaveAttribute("aria-pressed", "true");
  });

  it("shows a time off the step as it is", () => {
    setup({ value: "09:07", minuteStep: 15 });
    expect(minute()).toHaveValue("07");
    fireEvent.focus(minute());
    expect(part("value")).toHaveTextContent("07");
  });

  it("ignores values that aren't times", () => {
    const { container } = setup({ value: "25:00" });
    expect(hour()).toHaveValue("");
    expect(container.innerHTML).not.toContain("NaN");
  });

  it("swaps the dial for typing and brings up the on-screen keyboard", async () => {
    const { user } = setup({ defaultValue: "08:15" });
    expect(hour()).toHaveAttribute("inputmode", "none");
    await user.click(screen.getByRole("button", { name: "Type the time" }));
    expect(hour()).toHaveAttribute("inputmode", "numeric");
    expect(hour()).toHaveFocus();
    await user.click(screen.getByRole("button", { name: "Use the clock" }));
    expect(hour()).toHaveAttribute("inputmode", "none");
  });

  it("does nothing while disabled", async () => {
    const { user, onValueChange } = setup({ defaultValue: "08:15", disabled: true });
    expect(hour()).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "PM" }));
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("stays put when a controlled value doesn't change", () => {
    const { onValueChange } = setup({ value: "08:15" });
    press(90);
    expect(onValueChange).toHaveBeenLastCalledWith("03:15");
    expect(hour()).toHaveValue("08");
  });

  it("swings the hands on a spring, takes the short way, and then stops", () => {
    let now = 0;
    let queue = new Map<number, FrameRequestCallback>();
    let id = 0;
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => (queue.set(++id, callback), id));
    vi.stubGlobal("cancelAnimationFrame", (key: number) => queue.delete(key));
    const run = (frames: number) => {
      for (let i = 0; i < frames; i++) {
        now += 16;
        const due = queue;
        queue = new Map();
        act(() => due.forEach((callback) => callback(now)));
      }
    };
    /** Where the handle is, left (< 0) or right of the center. */
    const side = () => Number(/translate\((-?[\d.]+)/.exec(part("value")!.getAttribute("transform")!)![1]) - 140;
    try {
      const { rerender } = render(<TimeDial aria-label="Alarm" locale="en-US" value="11:00" />);
      run(2);
      expect(queue.size).toBe(0);
      expect(side()).toBeLessThan(-40);
      rerender(<TimeDial aria-label="Alarm" locale="en-US" value="13:00" />);
      const seen: number[] = [];
      for (let i = 0; i < 200; i++) {
        run(1);
        seen.push(Number(/translate\([^ ]+ (-?[\d.]+)/.exec(part("value")!.getAttribute("transform")!)![1]) - 140);
      }
      expect(side()).toBeGreaterThan(40);
      expect(Math.max(...seen)).toBeLessThan(0); // over the top, never around the bottom
      expect(queue.size).toBe(0);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe("TimePicker", () => {
  const field = () => screen.getByRole("button", { name: /^Start/ });
  function setupPicker(props: Partial<TimePickerProps> = {}) {
    const onValueChange = vi.fn();
    const view = render(<TimePicker label="Start" locale="en-US" motion="none" onValueChange={onValueChange} {...props} />);
    return { ...view, onValueChange, user: userEvent.setup() };
  }

  it("is a button named by its label and time", async () => {
    const { container } = setupPicker({ defaultValue: "09:30", supportingText: "Local time" });
    expect(screen.getByRole("button", { name: "Start 9:30 AM" })).toHaveAccessibleDescription("Local time");
    await expectNoAxeViolations(container);
  });

  it("opens a dialog on the hour, takes a typed time, and saves it on Enter", async () => {
    const { user, onValueChange } = setupPicker();
    field().focus();
    await user.keyboard("{Enter}");
    const dialog = await screen.findByRole("dialog", { name: "Start" });
    await waitFor(() => expect(hour()).toHaveFocus());
    await expectNoAxeViolations(dialog);
    // The minute is still half typed when Enter comes.
    await user.keyboard("093{Enter}");
    expect(onValueChange.mock.calls).toEqual([["09:03"]]);
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(field()).toHaveFocus();
    expect(field()).toHaveAccessibleName("Start 9:03 AM");
  });

  it("keeps the field as it was until OK", async () => {
    const { user, onValueChange } = setupPicker({ defaultValue: "09:30" });
    const open = async () => {
      await user.click(field());
      await screen.findByRole("dialog");
      expect(hour()).toHaveAttribute("aria-valuenow", "9");
      press(90);
      expect(hour()).toHaveAttribute("aria-valuenow", "3");
    };
    const closed = () => waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    for (const leave of [
      () => user.click(screen.getByRole("button", { name: "Cancel" })),
      () => user.keyboard("1{Escape}"),
      () => user.click(document.querySelector("[data-slot=picker-backdrop]")!),
    ]) {
      await open();
      await leave();
      await closed();
      expect(field()).toHaveAccessibleName("Start 9:30 AM");
    }
    expect(onValueChange).not.toHaveBeenCalled();

    await open();
    await user.click(screen.getByRole("button", { name: "OK" }));
    await closed();
    expect(onValueChange.mock.calls).toEqual([["03:30"]]);
    expect(field()).toHaveAccessibleName("Start 3:30 AM");
  });

  it("says nothing on OK when the time is the same, and can clear it", async () => {
    const { user, onValueChange } = setupPicker({ defaultValue: "09:30", labels: { done: "Fertig" } });
    await user.click(field());
    await user.click(await screen.findByRole("button", { name: "Fertig" }));
    expect(onValueChange).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    await user.click(field());
    await waitFor(() => expect(hour()).toHaveFocus());
    await user.keyboard("{Backspace}{Enter}");
    expect(onValueChange.mock.calls).toEqual([[undefined]]);
  });

  it("submits HH:MM with a form", () => {
    render(
      <form data-testid="form">
        <TimePicker label="Start" name="start" defaultValue="17:05" locale="en-US" />
        <TimePicker label="End" name="end" locale="en-US" />
        <TimeDial aria-label="Alarm" name="alarm" defaultValue="06:45" locale="en-US" />
      </form>,
    );
    const data = new FormData(screen.getByTestId<HTMLFormElement>("form"));
    expect([...data.entries()]).toEqual([
      ["start", "17:05"],
      ["end", ""],
      ["alarm", "06:45"],
    ]);
  });

  it("can be controlled, formatted, and marked invalid", () => {
    setupPicker({ value: "17:05", format: (time) => `at ${time}`, invalid: true, errorText: "Too late" });
    expect(field()).toHaveAccessibleName("Start at 17:05");
    expect(field()).toHaveAttribute("aria-invalid", "true");
    expect(field()).toHaveAccessibleDescription("Too late");
  });

  it("reports opening when open is controlled", async () => {
    const onOpenChange = vi.fn();
    const { user } = setupPicker({ open: false, onOpenChange });
    await user.click(field());
    expect(onOpenChange).toHaveBeenCalledWith(true);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
