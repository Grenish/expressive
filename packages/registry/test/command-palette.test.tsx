import * as React from "react";
import axe from "axe-core";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CommandPalette, type CommandGroup } from "@/registry/components/command-palette";

async function expectNoAxeViolations(container: Element) {
  const result = await axe.run(container, { rules: { "color-contrast": { enabled: false } } });
  expect(result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(", ")}`)).toEqual([]);
}

function setup(props: Partial<React.ComponentProps<typeof CommandPalette>> = {}) {
  const run = vi.fn();
  const items: CommandGroup[] = [
    {
      label: "Actions",
      items: [
        { value: "new", label: "New file", shortcut: "mod+n", onSelect: () => run("new") },
        { value: "zoom", label: "Zoom in", keepOpen: true, onSelect: () => run("zoom") },
        {
          value: "theme",
          label: "Change theme",
          placeholder: "Which theme?",
          items: [
            { value: "light", label: "Light", onSelect: () => run("light") },
            { value: "dark", label: "Dark", onSelect: () => run("dark") },
          ],
        },
      ],
    },
    { label: "Go to", items: [{ value: "home", label: "Home", href: "#home" }] },
  ];
  render(<CommandPalette items={items} trigger={<button type="button">Commands</button>} {...props} />);
  return { run, user: userEvent.setup() };
}
const options = () => screen.queryAllByRole("option").map((item) => item.textContent);
const field = () => screen.getByRole("combobox");
const active = () => screen.queryAllByRole("option").find((item) => item.hasAttribute("data-highlighted"))?.textContent;

describe("CommandPalette", () => {
  it("opens with the shortcut, runs the first command on Enter and gives the focus back", async () => {
    const { run, user } = setup();
    screen.getByRole("button", { name: "Commands" }).focus();
    await user.keyboard("{Control>}k{/Control}");
    const palette = await screen.findByRole("dialog", { name: "Command palette" });
    await waitFor(() => expect(field()).toHaveFocus());
    await waitFor(() => expect(active()).toBe("New fileCtrl N"));
    await expectNoAxeViolations(palette);
    await user.keyboard("{Enter}");
    expect(run).toHaveBeenCalledWith("new");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(screen.getByRole("button", { name: "Commands" })).toHaveFocus();
  });

  it("closes with the same shortcut, and `null` turns it off", async () => {
    const { user } = setup({ shortcut: null });
    await user.keyboard("{Control>}k{/Control}");
    expect(screen.queryByRole("dialog")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Commands" }));
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
  });

  it("toggles with its shortcut while the field has focus", async () => {
    const onOpenChange = vi.fn();
    const { user } = setup({ onOpenChange });
    await user.keyboard("{Control>}k{/Control}");
    await waitFor(() => expect(field()).toHaveFocus());
    await user.keyboard("{Control>}k{/Control}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(onOpenChange.mock.calls.map(([open]) => open)).toEqual([true, false]);
  });

  it("opens a page of nested commands and goes back with Backspace and Escape", async () => {
    const { run, user } = setup({ defaultOpen: true });
    await waitFor(() => expect(field()).toHaveFocus());
    await user.keyboard("change{Enter}");
    await waitFor(() => expect(options()).toEqual(["Light", "Dark"]));
    expect(field()).toHaveValue("");
    expect(field()).toHaveAttribute("placeholder", "Which theme?");
    await user.keyboard("{Backspace}");
    await waitFor(() => expect(options()).toHaveLength(4));
    await user.click(screen.getByRole("option", { name: "Change theme" }));
    await waitFor(() => expect(options()).toEqual(["Light", "Dark"]));
    expect(field()).toHaveFocus();
    await user.keyboard("{Escape}");
    await waitFor(() => expect(options()).toHaveLength(4));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    await user.click(screen.getByRole("option", { name: "Change theme" }));
    await user.keyboard("{ArrowDown}{Enter}");
    expect(run).toHaveBeenCalledWith("dark");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("finds nested commands from the first page", async () => {
    const { run, user } = setup({ defaultOpen: true });
    await waitFor(() => expect(field()).toHaveFocus());
    await user.keyboard("dark");
    await waitFor(() => expect(options()).toEqual(["Change theme › Dark"]));
    await user.keyboard("{Enter}");
    expect(run).toHaveBeenCalledWith("dark");
  });

  it("stays open for commands people repeat", async () => {
    const { run, user } = setup({ defaultOpen: true });
    await waitFor(() => expect(field()).toHaveFocus());
    await user.keyboard("zoom{Enter}{Enter}");
    expect(run.mock.calls).toEqual([["zoom"], ["zoom"]]);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(field()).toHaveValue("zoom");
  });

  it("links to pages, and starts over the next time", async () => {
    const { user } = setup({ defaultOpen: true });
    await waitFor(() => expect(field()).toHaveFocus());
    await user.keyboard("home");
    expect(await screen.findByRole("option", { name: "Home" })).toHaveAttribute("href", "#home");
    await user.keyboard("zz");
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("No commands found"));
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await user.click(screen.getByRole("button", { name: "Commands" }));
    await waitFor(() => expect(options()).toHaveLength(4));
    expect(field()).toHaveValue("");
  });
});
