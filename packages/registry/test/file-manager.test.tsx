import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import { FileManagerBlock } from "@/registry/components/blocks/file-manager";

async function expectNoAxeViolations(container: Element) {
  const result = await axe.run(container, { rules: { "color-contrast": { enabled: false } } });
  expect(result.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
}

describe("FileManagerBlock", () => {
  it("navigates nested folders with breadcrumbs and passes axe checks", async () => {
    const { container } = render(<FileManagerBlock />);

    expect(screen.getByRole("heading", { level: 2, name: "My files" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Design System" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Q4 Launch Plan.pdf" })).toBeInTheDocument();

    // Open level 1 folder -> Design System
    await userEvent.click(screen.getByRole("button", { name: "Design System" }));
    expect(screen.getByRole("heading", { level: 2, name: "Design System" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Expressive Tokens" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Q4 Launch Plan.pdf" })).not.toBeInTheDocument();

    // Open level 2 folder -> Expressive Tokens
    await userEvent.click(screen.getByRole("button", { name: "Expressive Tokens" }));
    expect(screen.getByRole("heading", { level: 2, name: "Expressive Tokens" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "color-roles.json" })).toBeInTheDocument();

    // Breadcrumb trail has My files > Design System > Expressive Tokens
    const nav = screen.getByRole("navigation", { name: "Folder path" });
    expect(within(nav).getByText("Expressive Tokens")).toHaveAttribute("aria-current", "page");

    // Jump back via breadcrumb to Design System, then root
    await userEvent.click(within(nav).getByRole("button", { name: "Design System" }));
    expect(screen.getByRole("heading", { level: 2, name: "Design System" })).toBeInTheDocument();

    await userEvent.click(within(nav).getByRole("button", { name: "My files" }));
    expect(screen.getByRole("heading", { level: 2, name: "My files" })).toBeInTheDocument();

    await expectNoAxeViolations(container);
  });

  it("switches between grid and sortable list view with select-all", async () => {
    const { container } = render(<FileManagerBlock />);

    await userEvent.click(screen.getByRole("button", { name: "List view" }));
    const table = screen.getByRole("table", { name: "My files list" });
    expect(table).toBeInTheDocument();

    // Sort by Size
    await userEvent.click(within(table).getByRole("button", { name: "Size" }));
    expect(within(table).getByRole("columnheader", { name: "Size" })).toHaveAttribute("aria-sort", "descending");

    // Select one row -> header select-all becomes indeterminate
    await userEvent.click(screen.getByRole("checkbox", { name: "Select Q4 Launch Plan.pdf" }));
    expect(screen.getByRole("checkbox", { name: "Select all visible items" })).toHaveAttribute("aria-checked", "mixed");

    // Click select-all -> selects all 7 visible root items
    await userEvent.click(screen.getByRole("checkbox", { name: "Select all visible items" }));
    expect(screen.getByText("7 selected")).toBeInTheDocument();

    await expectNoAxeViolations(container);

    // Switch back to Grid view
    await userEvent.click(screen.getByRole("button", { name: "Grid view" }));
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("handles multi-selection bulk star, move, trash, and undo", async () => {
    const onMove = vi.fn();
    const onTrash = vi.fn();
    const onRestore = vi.fn();
    const onToggleStar = vi.fn();
    render(
      <FileManagerBlock
        onMove={onMove}
        onTrash={onTrash}
        onRestore={onRestore}
        onToggleStar={onToggleStar}
      />,
    );

    await userEvent.click(screen.getByRole("checkbox", { name: "Select Token Architecture.md" }));
    await userEvent.click(screen.getByRole("checkbox", { name: "Select Adoption Metrics.csv" }));

    const toolbar = screen.getByRole("toolbar", { name: "Selection actions" });
    expect(within(toolbar).getByText("2 selected")).toBeInTheDocument();

    // Bulk star
    await userEvent.click(within(toolbar).getByRole("button", { name: "Star selected" }));
    expect(onToggleStar).toHaveBeenCalledWith(expect.arrayContaining(["file-token-arch", "file-metrics"]), true);

    // Bulk move into Engineering folder
    await userEvent.click(within(toolbar).getByRole("button", { name: "Move selected" }));
    const moveDialog = await screen.findByRole("dialog", { name: "Move 2 items" });
    await userEvent.click(within(moveDialog).getByRole("radio", { name: /Engineering/i }));
    await userEvent.click(within(moveDialog).getByRole("button", { name: "Move here" }));
    await waitFor(() => expect(onMove).toHaveBeenCalledWith(expect.arrayContaining(["file-token-arch", "file-metrics"]), "fld-eng"));
    expect(screen.queryByRole("button", { name: "Token Architecture.md" })).not.toBeInTheDocument();

    // Open Engineering and verify moved files are there, then bulk trash + Undo
    await userEvent.click(screen.getByRole("button", { name: "Engineering" }));
    expect(screen.getByRole("button", { name: "Token Architecture.md" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("checkbox", { name: "Select Token Architecture.md" }));
    await userEvent.click(screen.getByRole("button", { name: "Move selected to trash" }));
    await waitFor(() => expect(onTrash).toHaveBeenCalledWith(["file-token-arch"]));
    expect(screen.queryByRole("button", { name: "Token Architecture.md" })).not.toBeInTheDocument();

    // Undo restores the item into Engineering
    await userEvent.click(screen.getByRole("button", { name: "Undo" }));
    await waitFor(() => expect(onRestore).toHaveBeenCalledWith(["file-token-arch"]));
    expect(screen.getByRole("button", { name: "Token Architecture.md" })).toBeInTheDocument();
  });

  it("uploads files, surfaces upload errors, and retries cleanly", async () => {
    const onUpload = vi
      .fn()
      .mockRejectedValueOnce(new Error("Storage quota check failed"))
      .mockResolvedValue(undefined);
    const { container } = render(<FileManagerBlock onUpload={onUpload} />);

    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    const file = new File(["hello expressive"], "sprint-notes.md", { type: "text/markdown" });
    fireEvent.change(input, { target: { files: [file] } });

    expect(await screen.findByRole("alert")).toHaveTextContent("Storage quota check failed");
    expect(screen.queryByRole("button", { name: "sprint-notes.md" })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Retry" }));
    await waitFor(() => expect(onUpload).toHaveBeenCalledTimes(2));
    expect(await screen.findByRole("button", { name: "sprint-notes.md" })).toBeInTheDocument();
  });

  it("validates new folder names, filters empty states, inspects details, and empties trash", async () => {
    const onCreateFolder = vi.fn();
    const onRename = vi.fn();
    const onDelete = vi.fn();
    render(<FileManagerBlock onCreateFolder={onCreateFolder} onRename={onRename} onDelete={onDelete} />);

    // Open New folder dialog (first button matching New folder)
    await userEvent.click(screen.getAllByRole("button", { name: "New folder" })[0]!);
    const createDialog = await screen.findByRole("dialog", { name: "New folder" });

    // Empty validation
    await userEvent.click(within(createDialog).getByRole("button", { name: "Create folder" }));
    expect(within(createDialog).getByText("Enter a folder name.")).toBeInTheDocument();

    // Duplicate validation
    await userEvent.type(within(createDialog).getByLabelText("Folder name"), "Design System");
    await userEvent.click(within(createDialog).getByRole("button", { name: "Create folder" }));
    expect(within(createDialog).getByText(/already exists here/i)).toBeInTheDocument();

    // Valid creation
    await userEvent.clear(within(createDialog).getByLabelText("Folder name"));
    await userEvent.type(within(createDialog).getByLabelText("Folder name"), "Q1 Prototypes");
    await userEvent.click(within(createDialog).getByRole("button", { name: "Create folder" }));
    await waitFor(() => expect(onCreateFolder).toHaveBeenCalledWith(expect.objectContaining({ name: "Q1 Prototypes" })));
    expect(screen.getByRole("button", { name: "Q1 Prototypes" })).toBeInTheDocument();

    // Inspect a file and rename it from the SideSheet
    await userEvent.click(screen.getByRole("button", { name: "Q4 Launch Plan.pdf" }));
    const sheet = await screen.findByRole("dialog", { name: "Q4 Launch Plan.pdf" });
    expect(within(sheet).getByText("People with access")).toBeInTheDocument();
    await userEvent.click(within(sheet).getByRole("button", { name: "Rename" }));
    const renameDialog = await screen.findByRole("dialog", { name: "Rename" });
    const nameInput = within(renameDialog).getByLabelText("New name");
    await userEvent.clear(nameInput);
    await userEvent.type(nameInput, "Q4 Launch Brief.pdf");
    await userEvent.click(within(renameDialog).getByRole("button", { name: "Save name" }));
    await waitFor(() => expect(onRename).toHaveBeenCalledWith(expect.objectContaining({ id: "file-launch-plan" }), "Q4 Launch Brief.pdf"));
    await userEvent.click(screen.getByRole("button", { name: "Close details" }));

    // Search empty state & reset
    const search = screen.getByLabelText("Search files");
    await userEvent.type(search, "nonexistent-asset-xyz");
    expect(screen.getByRole("heading", { name: "No matching items" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(screen.getByRole("button", { name: "Q4 Launch Brief.pdf" })).toBeInTheDocument();

    // Trash -> Empty trash confirmation -> Trash empty state
    const sidebar = screen.getByRole("navigation", { name: "Workspace sidebar navigation" });
    await userEvent.click(within(sidebar).getByRole("button", { name: "Trash" }));
    expect(screen.getByRole("button", { name: "Old Wireframes v1.fig" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Empty trash" }));
    const confirmDialog = await screen.findByRole("alertdialog", { name: "Delete 2 items permanently?" });
    await userEvent.click(within(confirmDialog).getByRole("button", { name: "Delete permanently" }));
    await waitFor(() => expect(onDelete).toHaveBeenCalledWith(expect.arrayContaining(["file-old-wireframes", "file-draft-copy"])));
    expect(screen.getByRole("heading", { name: "Trash is empty" })).toBeInTheDocument();
  });
});
