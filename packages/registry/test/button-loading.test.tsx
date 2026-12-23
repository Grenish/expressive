import * as React from "react";
import axe from "axe-core";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Button } from "@/registry/components/button";

const shape = () => document.querySelector("[data-slot=button-loading]");

describe("Button loading", () => {
  it("ignores presses, says it is busy and keeps keyboard focus", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    const { container, rerender } = render(<Button onClick={onClick}>Save</Button>);
    const button = screen.getByRole("button", { name: "Save" });
    await user.tab();
    rerender(<Button loading onClick={onClick}>Save</Button>);
    expect(button).toHaveFocus();
    expect(button).toHaveAttribute("aria-busy", "true");
    expect(button).toHaveAttribute("aria-disabled", "true");
    expect(button).not.toHaveAttribute("disabled");
    await user.click(button);
    await user.keyboard("{Enter} ");
    expect(onClick).not.toHaveBeenCalled();
    // The label is covered, not removed, so the button still has its name.
    expect(screen.getByRole("button", { name: "Save" })).toBe(button);
    const result = await axe.run(container, { rules: { "color-contrast": { enabled: false } } });
    expect(result.violations).toEqual([]);

    rerender(<Button onClick={onClick}>Save</Button>);
    expect(button).not.toHaveAttribute("aria-busy");
    expect(shape()).toBeNull();
    await user.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("does not submit its form while loading", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn((event: React.FormEvent) => event.preventDefault());
    render(<form onSubmit={onSubmit}><input aria-label="Name" /><Button type="submit" loading>Send</Button></form>);
    await user.click(screen.getByRole("button", { name: "Send" }));
    await user.type(screen.getByRole("textbox"), "Ada{Enter}");
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("puts the shape where the icon was", () => {
    const icon = <svg data-testid="icon" />;
    const { rerender } = render(<Button icon={icon}>Send</Button>);
    expect(screen.getByTestId("icon")).toBeInTheDocument();
    rerender(<Button icon={icon} loading>Send</Button>);
    expect(screen.queryByTestId("icon")).toBeNull();
    expect(shape()!.parentElement).toBe(screen.getByRole("button"));
  });

  it("swaps the label for loadingText", () => {
    const { rerender } = render(<Button loadingText="Sending">Send</Button>);
    expect(screen.getByRole("button")).toHaveAccessibleName("Send");
    rerender(<Button loading loadingText="Sending">Send</Button>);
    expect(screen.getByRole("button")).toHaveAccessibleName("Sending");
  });

  it("covers the icon of an icon button once, with or without loadingText", () => {
    render(<Button size="icon" aria-label="Download" loading loadingText="Downloading"><svg data-testid="icon" /></Button>);
    expect(screen.getByRole("button", { name: "Download" })).toBeInTheDocument();
    expect(screen.getByTestId("icon").parentElement).toHaveClass("opacity-0");
    expect(document.querySelectorAll("[data-slot=button-loading]")).toHaveLength(1);
  });

  it("stays really disabled when both are set", () => {
    const onClick = vi.fn();
    render(<Button disabled loading onClick={onClick}>Save</Button>);
    expect(screen.getByRole("button")).toBeDisabled();
    fireEvent.click(screen.getByRole("button"));
    expect(onClick).not.toHaveBeenCalled();
  });
});
