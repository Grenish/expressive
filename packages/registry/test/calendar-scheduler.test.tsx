import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import { CalendarSchedulerBlock } from "@/registry/components/blocks/calendar-scheduler";

async function expectNoAxeViolations(container: Element) {
  const result = await axe.run(container, { rules: { "color-contrast": { enabled: false } } });
  expect(result.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
}

describe("CalendarSchedulerBlock", () => {
  it("switches between week, month, day and agenda views, steps periods, and passes axe", async () => {
    const { container } = render(<CalendarSchedulerBlock />);

    // Defaults to Week view anchored at Dec 13–19, 2026
    expect(screen.getByRole("heading", { level: 2, name: "Dec 13 – 19, 2026" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Design systems sync/i })).toBeInTheDocument();
    await expectNoAxeViolations(container);

    // Step forward a week and jump back with Today
    await userEvent.click(screen.getByRole("button", { name: "Next week" }));
    expect(screen.getByRole("heading", { level: 2, name: "Dec 20 – 26, 2026" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Voice assistant prototype kickoff/i })).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Today" }));
    expect(screen.getByRole("heading", { level: 2, name: "Dec 13 – 19, 2026" })).toBeInTheDocument();

    // Month view
    await userEvent.click(screen.getByRole("button", { name: "Month" }));
    expect(screen.getByRole("heading", { level: 2, name: "December 2026" })).toBeInTheDocument();

    // Pick Dec 15 in the month grid and switch to Day view
    await userEvent.click(screen.getByRole("button", { name: "Tuesday, December 15, 2026" }));
    await userEvent.click(screen.getByRole("button", { name: "Day" }));
    expect(screen.getByRole("heading", { level: 2, name: "Tuesday, December 15, 2026" })).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /CLI v0\.2 architecture review/i }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole("button", { name: /Screen reader audit/i }).length).toBeGreaterThan(0);

    // Agenda view
    await userEvent.click(screen.getByRole("button", { name: "Agenda" }));
    expect(screen.getByRole("heading", { level: 2, name: /Agenda · Dec 15/i })).toBeInTheDocument();
  });

  it("creates an event from a time slot with validation and save error recovery", async () => {
    const onSaveEvent = vi
      .fn()
      .mockRejectedValueOnce(new Error("Calendar sync unavailable"))
      .mockResolvedValue(undefined);
    render(<CalendarSchedulerBlock onSaveEvent={onSaveEvent} />);

    // Click Mon, Dec 14 at 11:00 AM slot
    await userEvent.click(screen.getByRole("button", { name: "Create event on Mon, Dec 14 at 11:00 AM" }));
    const dialog = await screen.findByRole("dialog", { name: "New event" });

    // Empty title validation
    await userEvent.click(within(dialog).getByRole("button", { name: "Create event" }));
    expect(within(dialog).getByText("Enter an event title.")).toBeInTheDocument();
    expect(onSaveEvent).not.toHaveBeenCalled();

    // Enter title and invalid time range (end <= start)
    await userEvent.type(within(dialog).getByLabelText("Event title"), "Design token workshop");
    await userEvent.click(within(dialog).getByRole("combobox", { name: "End time" }));
    await userEvent.click(await screen.findByRole("option", { name: "10:00 AM" }));
    await userEvent.click(within(dialog).getByRole("button", { name: "Create event" }));
    expect(within(dialog).getByText("End time must be after start time.")).toBeInTheDocument();

    // Fix end time -> first save fails with error banner, retaining draft
    await userEvent.click(within(dialog).getByRole("combobox", { name: "End time" }));
    await userEvent.click(await screen.findByRole("option", { name: "12:30 PM" }));
    await userEvent.click(within(dialog).getByRole("button", { name: "Create event" }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent("Calendar sync unavailable");

    // Retry succeeds and shows the event in the schedule
    await userEvent.click(within(dialog).getByRole("button", { name: "Create event" }));
    await waitFor(() =>
      expect(onSaveEvent).toHaveBeenLastCalledWith(
        expect.objectContaining({
          title: "Design token workshop",
          date: "2026-12-14",
          startMinutes: 11 * 60,
          endMinutes: 12 * 60 + 30,
        }),
        "create",
      ),
    );
    expect(screen.getByRole("button", { name: /Design token workshop/i })).toBeInTheDocument();
  });

  it("inspects, edits, and deletes an existing event", async () => {
    const onSaveEvent = vi.fn();
    const onDeleteEvent = vi.fn();
    render(<CalendarSchedulerBlock onSaveEvent={onSaveEvent} onDeleteEvent={onDeleteEvent} />);

    // Click an existing event -> details SideSheet
    await userEvent.click(screen.getByRole("button", { name: /Q4 launch readiness/i }));
    const sheet = await screen.findByRole("dialog", { name: "Q4 launch readiness" });
    expect(within(sheet).getByText(/Guests \(4\)/)).toBeInTheDocument();

    // Edit title and mark all-day
    await userEvent.click(within(sheet).getByRole("button", { name: "Edit event" }));
    const editDialog = await screen.findByRole("dialog", { name: "Edit event" });
    const titleInput = within(editDialog).getByLabelText("Event title");
    await userEvent.clear(titleInput);
    await userEvent.type(titleInput, "Q4 launch ship day");
    await userEvent.click(within(editDialog).getByRole("switch", { name: "All-day event" }));
    await userEvent.click(within(editDialog).getByRole("button", { name: "Save changes" }));

    await waitFor(() =>
      expect(onSaveEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          id: "evt-launch-wed",
          title: "Q4 launch ship day",
          allDay: true,
        }),
        "edit",
      ),
    );

    // Delete from the details sheet via AlertDialog confirmation
    await userEvent.click(screen.getByRole("button", { name: "Delete Q4 launch ship day" }));
    const alertDialog = await screen.findByRole("alertdialog", { name: "Delete event?" });
    await userEvent.click(within(alertDialog).getByRole("button", { name: "Delete event" }));
    await waitFor(() => expect(onDeleteEvent).toHaveBeenCalledWith("evt-launch-wed"));
    expect(screen.queryByRole("button", { name: /Q4 launch ship day/i })).not.toBeInTheDocument();
  });

  it("filters calendars and shows an actionable empty state in agenda view", async () => {
    const { container } = render(<CalendarSchedulerBlock defaultView="agenda" />);

    expect(screen.getByRole("button", { name: /Design systems sync/i })).toBeInTheDocument();
    await expectNoAxeViolations(container);

    // Search for something that doesn't exist -> empty state + clear filters
    await userEvent.type(screen.getByLabelText("Search events"), "nonexistent-meeting-999");
    expect(screen.getByRole("heading", { name: "No matching events" })).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(screen.getByRole("button", { name: /Design systems sync/i })).toBeInTheDocument();

    // Uncheck Product calendar in the sidebar -> hides Product events
    const sidebar = screen.getByRole("complementary", { name: "Calendar sidebar" });
    await userEvent.click(within(sidebar).getByRole("checkbox", { name: "Product" }));
    expect(screen.queryByRole("button", { name: /Design systems sync/i })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /CLI v0\.2 architecture review/i })).toBeInTheDocument();
  });
});
