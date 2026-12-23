import * as React from "react";
import axe from "axe-core";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Button } from "@/registry/components/button";

const shape = () => document.querySelector("[data-slot=button-status]");
const audit = async (container: HTMLElement) =>
  (await axe.run(container, { rules: { "color-contrast": { enabled: false } } })).violations;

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
    expect(await audit(container)).toEqual([]);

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

  it("covers the icon of an icon button once, with or without statusText", () => {
    render(
      <Button size="icon" aria-label="Download" loading statusText={{ loading: "Downloading" }}><svg data-testid="icon" /></Button>,
    );
    expect(screen.getByRole("button", { name: "Download" })).toBeInTheDocument();
    expect(screen.getByTestId("icon").parentElement).toHaveClass("opacity-0");
    expect(document.querySelectorAll("[data-slot=button-status]")).toHaveLength(1);
  });

  it("stays really disabled when both are set", () => {
    const onClick = vi.fn();
    render(<Button disabled loading onClick={onClick}>Save</Button>);
    expect(screen.getByRole("button")).toBeDisabled();
    fireEvent.click(screen.getByRole("button"));
    expect(onClick).not.toHaveBeenCalled();
  });
});

describe("Button status", () => {
  const statusText = { loading: "Sending", success: "Sent", error: "Try again" };

  it.each([["success", "Sent"], ["error", "Try again"]] as const)("goes from loading to %s and can be pressed again", async (result, name) => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    const { container, rerender } = render(<Button status="idle" statusText={statusText} onClick={onClick}>Send</Button>);
    const button = screen.getByRole("button", { name: "Send" });
    expect(shape()).toBeNull();
    await user.tab();

    rerender(<Button status="loading" statusText={statusText} onClick={onClick}>Send</Button>);
    expect(button).toHaveAccessibleName("Sending");
    const loading = shape();
    expect(loading!.querySelector("mask path[stroke]")).toBeNull();

    rerender(<Button status={result} statusText={statusText} onClick={onClick}>Send</Button>);
    expect(button).toHaveAccessibleName(name);
    expect(button).toHaveAttribute("data-status", result);
    expect(button).not.toHaveAttribute("aria-busy");
    expect(button).not.toHaveAttribute("aria-disabled");
    expect(button).toHaveFocus();
    // The shape that was loading turns into the mark, instead of a new one appearing.
    expect(shape()).toBe(loading);
    expect(loading!.querySelector("mask path[stroke]")).not.toBeNull();
    expect(await audit(container)).toEqual([]);
    await user.keyboard("{Enter}");
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("keeps the button's own label for a status without text", () => {
    render(<Button status="success" statusText={{ loading: "Sending" }}>Send</Button>);
    expect(screen.getByRole("button")).toHaveAccessibleName("Send");
  });

  it("keeps its name when there is no statusText", () => {
    render(<Button status="error">Save</Button>);
    expect(screen.getByRole("button")).toHaveAccessibleName("Save");
    expect(screen.getByText("Save")).toHaveClass("opacity-0");
  });

  it("lets loading win over status while it is on", () => {
    const { rerender } = render(<Button loading status="error">Save</Button>);
    expect(screen.getByRole("button")).toHaveAttribute("data-status", "loading");
    rerender(<Button loading={false} status="error">Save</Button>);
    expect(screen.getByRole("button")).toHaveAttribute("data-status", "error");
  });

  it("swaps round and square corners on success", () => {
    const { rerender } = render(<Button status="success">Save</Button>);
    expect(screen.getByRole("button")).toHaveClass("rounded-shape-medium");
    expect(screen.getByRole("button")).not.toHaveClass("rounded-pill");
    rerender(<Button status="success" shape="square">Save</Button>);
    expect(screen.getByRole("button")).toHaveClass("rounded-pill");
    expect(screen.getByRole("button")).not.toHaveClass("rounded-shape-medium");
  });

  it("gives every button's mark its own mask", () => {
    render(<><Button status="success">One</Button><Button status="error">Two</Button></>);
    const ids = [...document.querySelectorAll("mask")].map((mask) => mask.id);
    expect(new Set(ids).size).toBe(2);
  });
});
