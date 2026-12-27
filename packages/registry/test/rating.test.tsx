import axe from "axe-core";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Rating } from "@/registry/components/rating";

async function expectNoAxeViolations(container: Element) {
  const result = await axe.run(container, { rules: { "color-contrast": { enabled: false } } });
  expect(result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(", ")}`)).toEqual([]);
}

/** jsdom has no layout: make the row 100px wide, so a mark of five is 20px. */
function row() {
  const element = screen.getByRole("radiogroup");
  element.getBoundingClientRect = () => ({ left: 0, right: 100, width: 100, top: 0, bottom: 20, height: 20, x: 0, y: 0, toJSON: () => ({}) });
  return element;
}
const at = (clientX: number) => ({ clientX, button: 0, pointerId: 1, pointerType: "mouse" });
const fills = (container: Element) => [...container.querySelectorAll("[data-slot=rating-mark]")].map((mark) => mark.getAttribute("data-fill"));

describe("Rating", () => {
  it("rates with a press, follows a drag and submits the value", () => {
    const onValueChange = vi.fn();
    const { container } = render(<form><Rating label="Rate it" name="stars" onValueChange={onValueChange} /></form>);
    fireEvent.pointerDown(row(), at(50));
    expect(onValueChange).toHaveBeenLastCalledWith(3);
    fireEvent.pointerMove(row(), at(95));
    fireEvent.pointerUp(row(), at(95));
    expect(onValueChange).toHaveBeenLastCalledWith(5);
    expect(new FormData(container.querySelector("form")!).get("stars")).toBe("5");
    expect(fills(container)).toEqual(["1", "1", "1", "1", "1"]);
  });

  it("clears when the current rating is pressed again, unless told not to", () => {
    const onValueChange = vi.fn();
    const { rerender } = render(<Rating key="a" label="Rate it" defaultValue={3} onValueChange={onValueChange} />);
    fireEvent.pointerDown(row(), at(50));
    fireEvent.pointerUp(row(), at(50));
    expect(onValueChange.mock.calls).toEqual([[0]]);
    rerender(<Rating key="b" label="Rate it" defaultValue={3} clearable={false} onValueChange={onValueChange} />);
    fireEvent.pointerDown(row(), at(50));
    fireEvent.pointerUp(row(), at(50));
    expect(onValueChange).toHaveBeenCalledTimes(1);
  });

  it("puts the rating back when a press turns into scrolling", () => {
    const onValueChange = vi.fn();
    render(<Rating label="Rate it" defaultValue={2} onValueChange={onValueChange} />);
    fireEvent.pointerDown(row(), at(90));
    fireEvent.pointerCancel(row(), at(90));
    expect(onValueChange.mock.calls).toEqual([[5], [2]]);
  });

  it("works from the keyboard: arrows, numbers and clearing", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    const { container } = render(<Rating label="Rate it" defaultValue={2} labels={["Bad", "Fine", "Good", "Great", "Loved it"]} onValueChange={onValueChange} />);
    await expectNoAxeViolations(container);
    await user.tab();
    expect(screen.getByRole("radio", { name: "2 out of 5, Fine" })).toHaveFocus();
    await user.keyboard("{ArrowRight}");
    expect(onValueChange).toHaveBeenLastCalledWith(3);
    await user.keyboard("5");
    expect(onValueChange).toHaveBeenLastCalledWith(5);
    await user.keyboard("{Backspace}");
    expect(onValueChange).toHaveBeenLastCalledWith(0);
    expect(screen.queryAllByRole("radio", { checked: true })).toEqual([]);
  });

  it("shows a ring for keyboard focus only", async () => {
    const user = userEvent.setup();
    render(<Rating label="Rate it" />);
    const ring = () => row().className.includes("has-focus-visible:[outline");
    fireEvent.pointerDown(row(), at(50));
    fireEvent.pointerUp(row(), at(50));
    expect(ring()).toBe(false);
    await user.keyboard("{ArrowRight}");
    expect(ring()).toBe(true);
  });

  it("offers half steps", () => {
    const onValueChange = vi.fn();
    const { container } = render(<Rating label="Rate it" step={0.5} onValueChange={onValueChange} />);
    expect(screen.getAllByRole("radio")).toHaveLength(10);
    fireEvent.pointerDown(row(), at(45));
    expect(onValueChange).toHaveBeenLastCalledWith(2.5);
    expect(fills(container)).toEqual(["1", "1", "0.5", "0", "0"]);
  });

  it("is one image when read-only, with any fraction, and never out of range", async () => {
    const { container, rerender } = render(<Rating label="Average rating" value={4.3} readOnly />);
    expect(screen.getByRole("img", { name: "Average rating: 4.3 out of 5" })).toBeInTheDocument();
    expect(screen.queryByRole("radiogroup")).toBeNull();
    expect(fills(container)).toEqual(["1", "1", "1", "1", "0.3"]);
    await expectNoAxeViolations(container);
    rerender(<Rating label="Average rating" value={9} readOnly />);
    expect(screen.getByRole("img", { name: "Average rating: 5 out of 5" })).toBeInTheDocument();
  });

  it("previews under the mouse without changing anything, and ignores it when disabled", () => {
    const onValueChange = vi.fn();
    const { container, rerender } = render(<Rating label="Rate it" onValueChange={onValueChange} />);
    fireEvent.pointerMove(row(), at(70));
    expect(fills(container)).toEqual(["1", "1", "1", "1", "0"]);
    fireEvent.pointerLeave(row());
    expect(fills(container)).toEqual(["0", "0", "0", "0", "0"]);
    rerender(<Rating label="Rate it" onValueChange={onValueChange} disabled />);
    fireEvent.pointerDown(row(), at(70));
    expect(onValueChange).not.toHaveBeenCalled();
  });
});
