import axe from "axe-core";
import { Form } from "@base-ui/react/form";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NumberField } from "@/registry/components/number-field";

async function expectNoAxeViolations(container: Element) {
  const result = await axe.run(container, { rules: { "color-contrast": { enabled: false } } });
  expect(result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(", ")}`)).toEqual([]);
}

const field = (name = "Quantity") => screen.getByRole("textbox", { name });

describe("NumberField", () => {
  it("steps with the buttons, stops at both limits and submits the number", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    const { container } = render(
      <form><NumberField label="Quantity" name="quantity" defaultValue={2} min={1} max={3} onValueChange={onValueChange} /></form>,
    );
    const less = screen.getByRole("button", { name: "Decrease Quantity" });
    const more = screen.getByRole("button", { name: "Increase Quantity" });
    await user.click(more);
    expect(field()).toHaveValue("3");
    expect(onValueChange).toHaveBeenLastCalledWith(3, expect.anything());
    expect(more).toBeDisabled();
    await user.click(less);
    await user.click(less);
    expect(field()).toHaveValue("1");
    expect(less).toBeDisabled();
    expect(new FormData(container.querySelector("form")!).get("quantity")).toBe("1");
    await expectNoAxeViolations(container);
  });

  it("starts empty as null and takes typed values, pulled into range on blur", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<NumberField label="Quantity" min={0} max={50} onValueChange={onValueChange} />);
    expect(field()).toHaveValue("");
    await user.type(field(), "99");
    await user.tab();
    expect(field()).toHaveValue("50");
    await user.clear(field());
    expect(onValueChange).toHaveBeenLastCalledWith(null, expect.anything());
  });

  it("steps from the keyboard in three sizes and jumps to the limits", async () => {
    const user = userEvent.setup();
    render(<NumberField label="Quantity" defaultValue={20} min={0} max={100} largeStep={25} />);
    await user.click(field());
    await user.keyboard("{ArrowUp}");
    expect(field()).toHaveValue("21");
    await user.keyboard("{Shift>}{ArrowDown}{/Shift}");
    expect(field()).toHaveValue("0");
    await user.keyboard("{End}");
    expect(field()).toHaveValue("100");
  });

  it("shows a currency but submits and accepts a plain number", async () => {
    const user = userEvent.setup();
    const { container } = render(
      <form>
        <NumberField label="Budget" name="budget" locale="en-US" defaultValue={1200} format={{ style: "currency", currency: "EUR", maximumFractionDigits: 0 }} />
      </form>,
    );
    expect(field("Budget")).toHaveValue("€1,200");
    expect(new FormData(container.querySelector("form")!).get("budget")).toBe("1200");
    await user.clear(field("Budget"));
    await user.type(field("Budget"), "1250");
    await user.tab();
    expect(field("Budget")).toHaveValue("€1,250");
  });

  it("is controlled by value", async () => {
    const user = userEvent.setup();
    render(<NumberField label="Quantity" value={5} />);
    await user.click(screen.getByRole("button", { name: "Increase Quantity" }));
    expect(field()).toHaveValue("5");
  });

  it("lays the buttons out by `controls`, and hides them when read-only", () => {
    const { container, rerender } = render(<NumberField label="Quantity" controls="split" />);
    const order = () => Array.from(container.querySelectorAll("[data-slot=number-field-container] :is(button, input)")).map((el) => el.getAttribute("data-slot"));
    expect(order()).toEqual(["number-field-decrement", "number-field-input", "number-field-increment"]);
    rerender(<NumberField label="Quantity" />);
    expect(order()).toEqual(["number-field-input", "number-field-decrement", "number-field-increment"]);
    rerender(<NumberField label="Quantity" controls="none" />);
    expect(order()).toEqual(["number-field-input"]);
    rerender(<NumberField label="Quantity" readOnly />);
    expect(order()).toEqual(["number-field-input"]);
    expect(field()).toHaveAttribute("readonly");
  });

  it("describes the field with its helper or error text, and shows a form's own errors", async () => {
    const { container, rerender } = render(<NumberField label="Quantity" supportingText="In boxes" errorText="Too many" required />);
    expect(field()).toHaveAccessibleDescription("In boxes");
    rerender(<NumberField label="Quantity" supportingText="In boxes" errorText="Too many" required invalid />);
    expect(field()).toHaveAccessibleDescription("Too many");
    expect(field()).toHaveAttribute("aria-invalid", "true");
    await expectNoAxeViolations(container);

    rerender(<Form errors={{ quantity: "Out of stock" }}><NumberField label="Quantity" name="quantity" /></Form>);
    expect(field()).toHaveAttribute("aria-invalid", "true");
  });

  it("names the buttons in another language", () => {
    render(<NumberField label="Menge" decreaseLabel="Menge verringern" increaseLabel="Menge erhöhen" />);
    expect(screen.getByRole("button", { name: "Menge verringern" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Menge erhöhen" })).toBeInTheDocument();
  });

  it.each(["filled", "outlined", "soft", "pill", "underlined"] as const)("has no accessibility violations as %s", async (variant) => {
    const { container } = render(
      <>
        <NumberField label="Inside" variant={variant} leadingIcon={<svg />} defaultValue={4} />
        <NumberField label="Outside" variant={variant} labelPlacement="outside" controls="split" size="lg" />
      </>,
    );
    await expectNoAxeViolations(container);
  });
});
