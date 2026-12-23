import * as React from "react";
import axe from "axe-core";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Combobox, type ComboboxItemData } from "@/registry/components/combobox";

async function expectNoAxeViolations(container: Element) {
  const result = await axe.run(container, { rules: { "color-contrast": { enabled: false } } });
  expect(result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(", ")}`)).toEqual([]);
}

const countries = [
  { value: "np", label: "Nepal" },
  { value: "nl", label: "Netherlands" },
  { value: "eg", label: "Egypt" },
  { value: "aq", label: "Antarctica", disabled: true },
];

const options = () => screen.queryAllByRole("option").map((item) => item.textContent);

describe("Combobox", () => {
  it("filters while typing, picks the first match with Enter and submits its value", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    const { container } = render(<form><Combobox label="Country" name="country" items={countries} onValueChange={onValueChange} /></form>);
    const input = screen.getByRole("combobox", { name: "Country" });
    await user.type(input, "ne");
    await waitFor(() => expect(options()).toEqual(["Nepal", "Netherlands"]));
    await expectNoAxeViolations(container);
    await user.keyboard("{Enter}");
    expect(onValueChange).toHaveBeenLastCalledWith("np", expect.anything());
    expect(input).toHaveValue("Nepal");
    expect(new FormData(container.querySelector("form")!).get("country")).toBe("np");
    // Reopening lists everything again, not only matches for the chosen label.
    await user.click(screen.getByRole("button", { name: "Country" }));
    await waitFor(() => expect(options()).toHaveLength(4));
    expect(screen.getByRole("option", { name: "Nepal" })).toHaveAttribute("aria-selected", "true");
  });

  it("announces when nothing matches and restores the selection on blur", async () => {
    const user = userEvent.setup();
    render(<><Combobox label="Country" items={countries} defaultValue="eg" emptyText="No countries" /><button type="button">Next</button></>);
    const input = screen.getByRole("combobox", { name: "Country" });
    expect(input).toHaveValue("Egypt");
    await user.type(input, "zzz");
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("No countries"));
    await user.tab();
    await waitFor(() => expect(input).toHaveValue("Egypt"));
  });

  it("skips disabled options and clears with the button", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<Combobox label="Country" items={countries} defaultValue="np" clearable onValueChange={onValueChange} />);
    await user.click(screen.getByRole("button", { name: "Country" }));
    await user.click(await screen.findByRole("option", { name: "Antarctica" }));
    expect(onValueChange).not.toHaveBeenCalled();
    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("button", { name: "Clear Country" }));
    expect(onValueChange).toHaveBeenCalledWith(null, expect.anything());
    expect(screen.getByRole("combobox")).toHaveValue("");
  });

  it("keeps several selections as removable chips", async () => {
    const user = userEvent.setup();
    const { container } = render(
      <form><Combobox label="Countries" name="countries" multiple defaultValue={["np"]} items={countries} labelPlacement="outside" /></form>,
    );
    const values = () => new FormData(container.querySelector("form")!).getAll("countries");
    const input = screen.getByRole("combobox", { name: "Countries" });
    await user.type(input, "egy{Enter}");
    expect(values()).toEqual(["np", "eg"]);
    expect(input).toHaveValue("");
    await user.click(screen.getByRole("button", { name: "Remove Nepal" }));
    expect(values()).toEqual(["eg"]);
    await user.click(input);
    await user.keyboard("{Backspace}");
    expect(values()).toEqual([]);
    await user.keyboard("{Escape}");
    await expectNoAxeViolations(container);
  });

  it("lists groups and drops the ones without a match", async () => {
    const user = userEvent.setup();
    render(
      <Combobox label="Country" items={[
        { label: "Asia", items: [{ value: "np", label: "Nepal" }] },
        { label: "Africa", items: [{ value: "eg", label: "Egypt" }] },
      ]} />,
    );
    await user.click(screen.getByRole("combobox"));
    expect(within(await screen.findByRole("group", { name: "Asia" })).getByRole("option", { name: "Nepal" })).toBeInTheDocument();
    await user.keyboard("egy");
    await waitFor(() => expect(screen.queryByRole("group", { name: "Asia" })).toBeNull());
    expect(screen.getByRole("group", { name: "Africa" })).toBeInTheDocument();
  });

  it("shows loading, then resolves the label of a preset value once items arrive", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<Combobox label="Country" defaultValue="np" loading />);
    const input = screen.getByRole("combobox");
    await user.click(input);
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Loading…"));
    rerender(<Combobox label="Country" defaultValue="np" items={countries} />);
    await waitFor(() => expect(options()).toHaveLength(4));
    await waitFor(() => expect(input).toHaveValue("Nepal"));
  });

  it("leaves filtering to the server and remembers labels that are no longer listed", async () => {
    const user = userEvent.setup();
    function Remote() {
      const [items, setItems] = React.useState<ComboboxItemData<number>[]>([{ value: 1, label: "Maya Chen" }]);
      return (
        <Combobox label="People" multiple filter={null} items={items}
          onInputValueChange={(query) => { if (query === "x") setItems([{ value: 2, label: "Sana Rai" }]); }} />
      );
    }
    render(<Remote />);
    const input = screen.getByRole("combobox");
    await user.click(input);
    await user.click(await screen.findByRole("option", { name: "Maya Chen" }));
    await user.type(input, "x");
    // "x" isn't in the label: the server's answer is shown as is.
    await waitFor(() => expect(options()).toEqual(["Sana Rai"]));
    expect(screen.getByRole("button", { name: "Remove Maya Chen" })).toBeInTheDocument();
  });

  it("keeps the typed query and the chosen label while a server search replaces items", async () => {
    const user = userEvent.setup();
    const props = { label: "Person", filter: null, defaultValue: 1 };
    const next = <button type="button">Next</button>;
    const { rerender } = render(<><Combobox {...props} items={[{ value: 1, label: "Maya Chen" }]} />{next}</>);
    const input = screen.getByRole("combobox");
    await user.type(input, "z");
    rerender(<><Combobox {...props} loading items={[{ value: 2, label: "Zed" }]} />{next}</>);
    expect(input).toHaveValue("Maya Chenz");
    await user.tab();
    await waitFor(() => expect(input).toHaveValue("Maya Chen"));
  });

  it("works as a controlled field with plain state and inline items", async () => {
    const user = userEvent.setup();
    function Controlled() {
      const [value, setValue] = React.useState<string | null>("np");
      return (
        <>
          <Combobox label="Country" value={value} onValueChange={setValue} items={[{ value: "np", label: "Nepal" }, { value: "eg", label: "Egypt" }]} />
          <output>{value}</output>
        </>
      );
    }
    render(<Controlled />);
    const input = screen.getByRole("combobox");
    expect(input).toHaveValue("Nepal");
    await user.clear(input);
    await user.type(input, "eg{Enter}");
    expect(input).toHaveValue("Egypt");
    expect(screen.getByText("eg")).toBeInTheDocument();
  });

  it("associates help and errors with the input and respects readOnly and disabled", async () => {
    const props = { label: "Country", items: countries, supportingText: "Pick one", errorText: "Required" };
    const { rerender } = render(<Combobox {...props} />);
    const input = screen.getByRole("combobox");
    expect(input).toHaveAccessibleDescription("Pick one");
    rerender(<Combobox {...props} invalid />);
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAccessibleDescription("Required");
    rerender(<Combobox {...props} readOnly />);
    expect(input).toHaveAttribute("readonly");
    rerender(<Combobox {...props} disabled />);
    expect(input).toBeDisabled();
  });
});
