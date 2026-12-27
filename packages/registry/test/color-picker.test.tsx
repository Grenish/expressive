import axe from "axe-core";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ColorDial, ColorPicker } from "@/registry/components/color-picker";

const code = () => screen.getByRole("textbox", { name: "Color code" });

describe("ColorDial", () => {
  it.each(["#000000", "#ffffff", "#808080", "#ff0000", "#ffff00", "#00ff00", "#00ffff", "#0000ff", "#ff00ff", "#3f6ea5", "#010203", "#fefdfc", "#e8833a", "#7a4fd6"])("shows %s exactly", (hex) => {
    render(<ColorDial value={hex} />);
    expect(code()).toHaveValue(hex.toUpperCase());
  });

  it("takes a typed code and leaves nonsense", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    const onValueCommitted = vi.fn();
    const { container, rerender } = render(<ColorDial defaultValue="#3f6ea5" onValueChange={onValueChange} name="brand" />);
    await user.clear(code());
    await user.type(code(), "0f8{Enter}");
    expect(onValueChange).toHaveBeenLastCalledWith("#00ff88");
    expect(container.querySelector<HTMLInputElement>("input[name=brand]")!.value).toBe("#00ff88");
    rerender(<ColorDial defaultValue="#3f6ea5" onValueChange={onValueChange} onValueCommitted={onValueCommitted} name="brand" />);
    await user.clear(code());
    await user.type(code(), "hello");
    await user.tab();
    expect(code()).toHaveValue("#00FF88");
    expect(onValueCommitted).not.toHaveBeenCalled();
    expect((await axe.run(container, { rules: { "color-contrast": { enabled: false } } })).violations).toEqual([]);
  });

  it("picks from the wheel, and commits when let go", () => {
    const onValueChange = vi.fn();
    const onValueCommitted = vi.fn();
    const { container } = render(<ColorDial defaultValue="#ffffff" onValueChange={onValueChange} onValueCommitted={onValueCommitted} />);
    const wheel = container.querySelector<HTMLElement>("[data-slot=color-dial-wheel]")!;
    wheel.getBoundingClientRect = () => ({ x: 0, y: 0, width: 280, height: 280 }) as DOMRect;
    // Straight up is red, and past the edge is as far as it goes.
    fireEvent.pointerDown(wheel, { button: 0, clientX: 140, clientY: -40, pointerId: 1 });
    expect(onValueChange).toHaveBeenLastCalledWith("#ff0000");
    expect(onValueCommitted).not.toHaveBeenCalled();
    fireEvent.pointerMove(wheel, { clientX: 140, clientY: 140, pointerId: 1 });
    expect(onValueChange).toHaveBeenLastCalledWith("#ffffff");
    fireEvent.pointerUp(wheel, { pointerId: 1 });
    expect(onValueCommitted).toHaveBeenCalledWith("#ffffff");
  });

  it("has a slider for every part, and keeps the hue through gray and black", () => {
    const onValueChange = vi.fn();
    render(<ColorDial defaultValue="#ff0000" alpha onValueChange={onValueChange} />);
    const slider = (name: string) => screen.getByRole("slider", { name });
    expect(slider("Hue")).toHaveAttribute("aria-valuetext", "0°, Red");
    fireEvent.change(slider("Hue"), { target: { value: "256" } });
    expect(onValueChange).toHaveBeenLastCalledWith("#0000ffff");
    expect(slider("Hue")).toHaveAttribute("aria-valuetext", "256°, Blue");
    fireEvent.change(slider("Brightness"), { target: { value: "0" } });
    expect(onValueChange).toHaveBeenLastCalledWith("#000000ff");
    fireEvent.change(slider("Saturation"), { target: { value: "0" } });
    fireEvent.change(slider("Brightness"), { target: { value: "100" } });
    fireEvent.change(slider("Saturation"), { target: { value: "100" } });
    expect(onValueChange).toHaveBeenLastCalledWith("#0000ffff");
    fireEvent.change(slider("Opacity"), { target: { value: "50" } });
    expect(onValueChange).toHaveBeenLastCalledWith("#0000ff80");
  });

  it("keeps the hue in a controlled dial, too", () => {
    const { rerender } = render(<ColorDial value="#0000ff" />);
    rerender(<ColorDial value="#00ff00" />);
    expect(screen.getByRole("slider", { name: "Hue" })).toHaveAttribute("aria-valuetext", "138°, Green");
  });

  it("offers swatches by name", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<ColorDial defaultValue="#ffffff" swatches={["#e8833a", "#7a4fd6", "#808080"]} onValueChange={onValueChange} />);
    expect(screen.getByRole("button", { name: "Gray #808080" })).toBeInTheDocument();
    const orange = screen.getByRole("button", { name: "Orange #e8833a" });
    expect(orange).toHaveAttribute("aria-pressed", "false");
    await user.click(orange);
    expect(orange).toHaveAttribute("aria-pressed", "true");
    expect(onValueChange).toHaveBeenLastCalledWith("#e8833a");
  });
});

describe("ColorPicker", () => {
  it("changes the field on OK, not on Cancel", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    const { container } = render(<ColorPicker label="Brand color" name="brand" defaultValue="#3f6ea5" onValueChange={onValueChange} swatches={["#e8833a"]} motion="none" />);
    const field = screen.getByRole("button", { name: /Brand color/ });
    expect(field).toHaveTextContent("#3F6EA5");
    await user.click(field);
    expect(screen.getByRole("dialog", { name: "Brand color" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Orange #e8833a" }));
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(field).toHaveTextContent("#3F6EA5");
    await user.click(field);
    await user.click(screen.getByRole("button", { name: "Orange #e8833a" }));
    await user.click(screen.getByRole("button", { name: "OK" }));
    expect(onValueChange.mock.calls).toEqual([["#e8833a"]]);
    expect(field).toHaveTextContent("#E8833A");
    expect(container.querySelector<HTMLInputElement>("input[name=brand]")!.value).toBe("#e8833a");
  });
});
