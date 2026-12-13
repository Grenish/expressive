import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import { FileTree, type FileTreeNode } from "@/registry/components/file-tree";

const items: FileTreeNode[] = [
  {
    id: "src",
    name: "src",
    children: [
      { id: "ui", name: "ui", children: [{ id: "button", name: "Button.tsx", trailing: "3 KB" }] },
      { id: "app", name: "App.tsx" },
    ],
  },
  { id: "assets", name: "Assets", children: [{ id: "logo", name: "logo.svg" }] },
  { id: "empty", name: "Empty", children: [] },
  { id: "docs", name: "README.md" },
];

const row = (name: string) => screen.getByRole("treeitem", { name });
function expectActive(name: string) {
  const tree = screen.getByRole("tree");
  expect(tree).toHaveFocus();
  expect(tree).toHaveAttribute("aria-activedescendant", row(name).id);
}

describe("FileTree", () => {
  it("uses a single tab stop and separates keyboard navigation, selection and activation", async () => {
    const user = userEvent.setup();
    const open = vi.fn();
    const select = vi.fn();
    const { container } = render(
      <>
        <FileTree items={items} onFileOpen={open} onSelectedIdChange={select} aria-label="Project" />
        <button>Next</button>
      </>,
    );
    expect(screen.getByRole("tree", { name: "Project" })).toBeInTheDocument();
    await user.tab();
    expectActive("src");
    await user.keyboard("{ArrowRight}{ArrowRight}{ArrowRight}{ArrowRight}");
    expectActive("Button.tsx");
    expect(row("Button.tsx")).toHaveAttribute("aria-level", "3");
    expect(row("Button.tsx")).toHaveAccessibleDescription("3 KB");
    expect(row("ui")).toHaveAttribute("aria-setsize", "2");
    expect(select).not.toHaveBeenCalled();
    await user.keyboard(" ");
    expect(row("Button.tsx")).toHaveAttribute("aria-selected", "true");
    expect(open).not.toHaveBeenCalled();
    await user.keyboard("{Enter}");
    expect(open).toHaveBeenCalledWith(expect.objectContaining({ id: "button" }));
    expect(select).toHaveBeenCalledTimes(1);
    const result = await axe.run(container, { rules: { "color-contrast": { enabled: false } } });
    expect(result.violations.map((violation) => violation.id)).toEqual([]);
    await user.keyboard("{ArrowLeft}{ArrowLeft}");
    expectActive("ui");
    expect(row("ui")).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByText("Button.tsx")).toBeNull();
    await user.keyboard("{ArrowDown}");
    expectActive("App.tsx");
    await user.tab();
    expect(screen.getByText("Next")).toHaveFocus();
  });

  it("keeps nested expansion and selection when a parent is folded with its chevron", async () => {
    const user = userEvent.setup();
    const change = vi.fn();
    render(
      <FileTree items={items} defaultExpandedIds={["src", "ui"]} defaultSelectedId="button" onExpandedIdsChange={change} />,
    );
    await user.tab();
    expectActive("Button.tsx");
    await user.click(row("src").querySelector('[data-slot="file-tree-toggle"]')!);
    expectActive("src");
    expect(change).toHaveBeenLastCalledWith(["ui"]);
    expect(screen.queryByText("ui")).toBeNull();
    await user.click(row("src").querySelector('[data-slot="file-tree-toggle"]')!);
    expect(row("Button.tsx")).toHaveAttribute("aria-selected", "true");
    await user.click(row("App.tsx"));
    expect(row("App.tsx")).toHaveAttribute("aria-selected", "true");
    expect(row("Button.tsx")).toHaveAttribute("aria-selected", "false");
  });

  it("respects controlled state, including null selection and an externally collapsed branch", async () => {
    const user = userEvent.setup();
    const onExpandedIdsChange = vi.fn();
    const onSelectedIdChange = vi.fn();
    const props = { items, onExpandedIdsChange, onSelectedIdChange };
    const { rerender } = render(<FileTree {...props} expandedIds={[]} selectedId={null} />);
    await user.click(row("src"));
    expect(onExpandedIdsChange).toHaveBeenCalledWith(["src"]);
    expect(onSelectedIdChange).toHaveBeenCalledWith("src", items[0]);
    expect(row("src")).toHaveAttribute("aria-selected", "false");
    expect(row("src")).toHaveAttribute("aria-expanded", "false");
    rerender(<FileTree {...props} expandedIds={["src"]} selectedId="src" />);
    await user.keyboard("{ArrowDown}");
    expectActive("ui");
    rerender(<FileTree {...props} expandedIds={[]} selectedId="src" />);
    expectActive("src");
  });

  it("navigates visible siblings, jumps by prefix and supports empty folders", async () => {
    const user = userEvent.setup();
    const open = vi.fn();
    render(<FileTree items={items} onFileOpen={open} />);
    await user.tab();
    await user.keyboard("*");
    expect(row("src")).toHaveAttribute("aria-expanded", "true");
    expect(row("Assets")).toHaveAttribute("aria-expanded", "true");
    expect(row("ui")).toHaveAttribute("aria-expanded", "false");
    await user.keyboard("{End}{ArrowUp}{Enter}");
    expectActive("Empty");
    expect(row("Empty")).not.toHaveAttribute("aria-expanded");
    expect(open).not.toHaveBeenCalled();
    await user.keyboard("{Home}as");
    expectActive("Assets");
    await user.keyboard("{ArrowDown}");
    expectActive("logo.svg");
  });

  it("supports an empty root and reverses horizontal navigation in RTL", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<FileTree items={[]} empty="Nothing here" />);
    expect(screen.getByRole("status")).toHaveTextContent("Nothing here");
    rerender(<FileTree items={items} style={{ direction: "rtl" }} />);
    await user.tab();
    await user.keyboard("{ArrowLeft}{ArrowLeft}");
    expectActive("ui");
    await user.keyboard("{ArrowRight}{ArrowRight}");
    expectActive("src");
    expect(row("src")).toHaveAttribute("aria-expanded", "false");
  });
});
