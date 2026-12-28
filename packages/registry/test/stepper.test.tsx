import axe from "axe-core";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { type Step, Stepper } from "@/registry/components/stepper";

const steps: Step[] = [
  { label: "Cart", content: <input aria-label="Coupon" /> },
  { label: "Address", content: <input aria-label="Street" /> },
  { label: "Payment", optional: true, content: <p>Pay here</p> },
];
const items = () => screen.getAllByRole("listitem");

describe.each(["horizontal", "vertical"] as const)("Stepper, %s", (orientation) => {
  it("names the list, the current step and what's done", async () => {
    const { container } = render(<Stepper label="Checkout" orientation={orientation} steps={steps} value={1} onValueChange={() => {}} />);
    expect(screen.getByRole("list", { name: "Checkout" })).toBeInTheDocument();
    expect(items()[1]!.querySelector("[aria-current=step]")).toHaveTextContent("Address");
    expect(within(items()[0]!).getByRole("button")).toHaveAccessibleName(/Cart.*Step 1 of 3, Completed/);
    expect(items()[2]).toHaveTextContent("Optional");
    expect((await axe.run(container, { rules: { "color-contrast": { enabled: false } } })).violations).toEqual([]);
  });

  it("goes back to steps already seen and keeps what was typed", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    const { rerender } = render(<Stepper label="Checkout" orientation={orientation} steps={steps} value={0} onValueChange={onValueChange} />);
    await user.type(screen.getByRole("textbox", { name: "Coupon" }), "WINTER");
    // Not there yet.
    expect(within(items()[1]!).queryByRole("button")).toBeNull();
    rerender(<Stepper label="Checkout" orientation={orientation} steps={steps} value={1} onValueChange={onValueChange} />);
    expect(screen.getByRole("textbox", { name: "Street" })).toBeVisible();
    await user.click(within(items()[0]!).getByRole("button"));
    expect(onValueChange).toHaveBeenLastCalledWith(0);
    rerender(<Stepper label="Checkout" orientation={orientation} steps={steps} value={0} onValueChange={onValueChange} />);
    expect(screen.getByRole("textbox", { name: "Coupon" })).toHaveValue("WINTER");
    // Seen before, so it can be pressed again.
    expect(within(items()[1]!).getByRole("button")).toBeInTheDocument();
  });
});

describe("Stepper", () => {
  it("works on its own, and lets every step be pressed with navigation all", async () => {
    const user = userEvent.setup();
    render(<Stepper label="Setup" navigation="all" steps={[{ label: "One" }, { label: "Two" }, { label: "Three", disabled: true }]} />);
    expect(within(items()[2]!).queryByRole("button")).toBeNull();
    await user.click(within(items()[1]!).getByRole("button"));
    expect(items()[1]).toHaveAttribute("data-state", "current");
  });

  it("shows progress only, when nobody listens", () => {
    render(<Stepper label="Order" value={2} steps={steps} />);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("finishes when the value is the number of steps", () => {
    const { container } = render(<Stepper label="Checkout" steps={steps} value={3} />);
    expect(container.querySelector("[aria-current]")).toBeNull();
    expect(items().map((item) => item.dataset.state)).toEqual(["done", "done", "done"]);
    expect(container.firstElementChild).toHaveAttribute("data-complete");
  });

  it("says when a step needs attention or is busy", () => {
    render(<Stepper label="Checkout" value={1} steps={[{ label: "Cart", error: true }, { label: "Address", busy: true }]} />);
    expect(items()[0]).toHaveTextContent(/Needs attention/);
    expect(items()[1]).toHaveTextContent(/In progress/);
  });
});
