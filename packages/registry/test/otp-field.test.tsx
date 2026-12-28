import * as React from "react";
import axe from "axe-core";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { OTPField, type OTPFieldStatus } from "@/registry/components/otp-field";

async function expectNoAxeViolations(container: Element) {
  const result = await axe.run(container, { rules: { "color-contrast": { enabled: false } } });
  expect(result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(", ")}`)).toEqual([]);
}
const slots = () => screen.getAllByRole("textbox") as HTMLInputElement[];

describe("OTPField", () => {
  it("moves on while typing, drops what isn't allowed and reports the whole code", async () => {
    const user = userEvent.setup();
    const [onValueChange, onValueComplete] = [vi.fn(), vi.fn()];
    const { container } = render(
      <form><OTPField label="Code" name="code" length={4} groupSize={2} onValueChange={onValueChange} onValueComplete={onValueComplete} supportingText="Sent to your phone" /></form>,
    );
    await expectNoAxeViolations(container);
    expect(slots()[0]).toHaveAccessibleName("Code");
    expect(slots()[1]).toHaveAccessibleName("Digit 2 of 4");
    await user.click(slots()[0]!);
    await user.keyboard("1x2");
    expect(onValueChange).toHaveBeenLastCalledWith("12", expect.anything());
    expect(slots()[2]).toHaveFocus();
    await user.keyboard("34");
    expect(onValueComplete).toHaveBeenCalledWith("1234", expect.anything());
    expect(new FormData(container.querySelector("form")!).get("code")).toBe("1234");
    expect(container.querySelectorAll("[data-slot=otp-field-separator]")).toHaveLength(1);
  });

  it("takes a pasted code with a dash in it", async () => {
    const user = userEvent.setup();
    const onValueComplete = vi.fn();
    render(<OTPField label="Code" onValueComplete={onValueComplete} />);
    await user.click(slots()[0]!);
    await user.paste("123-456");
    expect(onValueComplete).toHaveBeenCalledWith("123456", expect.anything());
  });

  it("can't be changed while checking, and shows what came of it", async () => {
    const user = userEvent.setup();
    function Verify() {
      const [status, setStatus] = React.useState<OTPFieldStatus>("idle");
      return (
        <>
          <OTPField label="Code" length={2} status={status} onValueComplete={() => setStatus("loading")} supportingText={status === "loading" ? "Checking…" : "Two digits"} errorText="Wrong code" />
          <button type="button" onClick={() => setStatus("error")}>Fail</button>
          <button type="button" onClick={() => setStatus("success")}>Pass</button>
        </>
      );
    }
    const { container } = render(<Verify />);
    await user.click(slots()[0]!);
    await user.keyboard("12");
    expect(await screen.findByText("Checking…")).toBeInTheDocument();
    expect(slots()[0]).toHaveAttribute("readonly");
    await user.click(screen.getByRole("button", { name: "Fail" }));
    expect(await screen.findByText("Wrong code")).toBeInTheDocument();
    expect(screen.queryByText("Two digits")).toBeNull();
    expect(slots()[0]).toHaveAttribute("aria-invalid", "true");
    expect(slots()[0]).not.toHaveAttribute("readonly");
    await expectNoAxeViolations(container);
    await user.click(screen.getByRole("button", { name: "Pass" }));
    await waitFor(() => expect(container.querySelector("[data-slot=otp-field]")).toHaveAttribute("data-status", "success"));
  });

  it("hides a PIN and changes characters as they come in", async () => {
    const user = userEvent.setup();
    const { container, rerender } = render(<OTPField key="pin" label="PIN" length={4} mask />);
    // Password inputs have no role.
    await user.click(container.querySelector("input")!);
    await user.keyboard("7");
    const drawn = () => container.querySelector("[data-slot=otp-field-slot] > span")!.textContent;
    expect(drawn()).toBe("");
    rerender(<OTPField key="invite" label="Invite" length={4} validationType="alphanumeric" normalizeValue={(value) => value.toUpperCase()} />);
    await user.click(slots()[0]!);
    await user.keyboard("a");
    expect(drawn()).toBe("A");
    act(() => slots()[0]!.focus());
    expect(slots()[1]).toHaveAccessibleName("Character 2 of 4");
  });
});
