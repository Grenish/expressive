import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import { PhotoGalleryBlock } from "@/registry/components/blocks/photo-gallery";

async function expectNoAxeViolations(container: Element) {
  const result = await axe.run(container, { rules: { "color-contrast": { enabled: false } } });
  expect(result.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
}

describe("PhotoGalleryBlock", () => {
  it("browses the adaptive grid, toggles density, filters tags, handles search empty state, and passes axe", async () => {
    const { container } = render(<PhotoGalleryBlock />);

    expect(screen.getByRole("heading", { level: 2, name: "Library" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Memories and highlights" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "View Naoshima Horizon" })).toBeInTheDocument();
    await expectNoAxeViolations(container);

    // Filter by Night tag
    await userEvent.click(screen.getByRole("button", { name: "Night" }));
    expect(screen.getByRole("button", { name: "View Tromsø Aurora Ribbon" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "View Naoshima Horizon" })).not.toBeInTheDocument();

    // Switch density to Compact grid
    await userEvent.click(screen.getByRole("button", { name: "Compact grid" }));
    expect(screen.getByRole("button", { name: "Compact grid" })).toHaveAttribute("aria-pressed", "true");

    // Search non-matching query -> actionable empty state
    await userEvent.type(screen.getByLabelText("Search photos"), "nonexistent-trip-xyz");
    expect(screen.getByRole("heading", { name: "No matching photos" })).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(screen.getByRole("button", { name: "View Naoshima Horizon" })).toBeInTheDocument();
  });

  it("opens the fullscreen viewer, steps with keyboard and controls, zooms, rotates, plays slideshow, and edits EXIF caption & tags", async () => {
    const onToggleFavorite = vi.fn();
    const onUpdatePhoto = vi.fn();
    render(<PhotoGalleryBlock onToggleFavorite={onToggleFavorite} onUpdatePhoto={onUpdatePhoto} />);

    await userEvent.click(screen.getByRole("button", { name: "View Naoshima Horizon" }));
    const dialog = await screen.findByRole("dialog", { name: "Naoshima Horizon" });
    expect(within(dialog).getByText(/1 \/ 11/)).toBeInTheDocument();

    // Step to next photo via button, then back via keyboard ArrowLeft
    await userEvent.click(within(dialog).getByRole("button", { name: "Next photo" }));
    expect(within(dialog).getByRole("heading", { name: "Pavilion Archway" })).toBeInTheDocument();

    fireEvent.keyDown(window, { key: "ArrowLeft" });
    expect(within(dialog).getByRole("heading", { name: "Naoshima Horizon" })).toBeInTheDocument();

    // Toggle slideshow playback & rotate
    await userEvent.click(within(dialog).getByRole("button", { name: "Play slideshow" }));
    expect(within(dialog).getByText("Playing")).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole("button", { name: "Pause slideshow" }));
    await userEvent.click(within(dialog).getByRole("button", { name: "Rotate photo" }));

    // Zoom in and toggle EXIF info drawer
    await userEvent.click(within(dialog).getByRole("button", { name: "Zoom in" }));
    expect(within(dialog).getByText("125%")).toBeInTheDocument();

    await userEvent.click(within(dialog).getByRole("button", { name: "Photo details" }));
    expect(within(dialog).getByText("Fujifilm X-T5 · 23mm f/2")).toBeInTheDocument();
    expect(within(dialog).getByText("Aperture")).toBeInTheDocument();

    // Edit caption and add a custom tag live
    const infoPanel = within(dialog).getByLabelText("Photo information");
    await userEvent.click(within(infoPanel).getAllByRole("button", { name: "Edit" })[0]!);
    const captionInput = within(infoPanel).getByLabelText("Photo caption");
    await userEvent.clear(captionInput);
    await userEvent.type(captionInput, "Golden hour tide across Naoshima.");
    await userEvent.click(within(infoPanel).getByRole("button", { name: "Save" }));
    expect(onUpdatePhoto).toHaveBeenCalledWith("ph-1", { caption: "Golden hour tide across Naoshima." });

    await userEvent.type(within(infoPanel).getByLabelText("Add tag"), "Sunset");
    await userEvent.click(within(infoPanel).getByRole("button", { name: "Add" }));
    expect(onUpdatePhoto).toHaveBeenCalledWith("ph-1", { tags: ["Coastal", "Landscapes", "Sunset"] });

    // Toggle favorite from viewer
    await userEvent.click(within(dialog).getByRole("button", { name: "Remove from favorites" }));
    expect(onToggleFavorite).toHaveBeenCalledWith(["ph-1"], false);

    await userEvent.click(within(dialog).getByRole("button", { name: "Close fullscreen viewer" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("organizes multiple selected photos into a new album and archives with undo", async () => {
    const onAssignAlbum = vi.fn();
    const onArchive = vi.fn();
    render(<PhotoGalleryBlock onAssignAlbum={onAssignAlbum} onArchive={onArchive} />);

    await userEvent.click(screen.getByRole("checkbox", { name: "Select Sunlit Colonnade" }));
    await userEvent.click(screen.getByRole("checkbox", { name: "Select Lighthouse Point" }));

    const toolbar = screen.getByRole("toolbar", { name: "Photo selection actions" });
    expect(within(toolbar).getByText("2 selected")).toBeInTheDocument();

    // Open Add to album dialog and create + assign to a brand new album
    await userEvent.click(within(toolbar).getByRole("button", { name: "Add selected to album" }));
    const albumDialog = await screen.findByRole("dialog", { name: "Add 2 photos to album" });
    await userEvent.type(within(albumDialog).getByLabelText("Or create a new album"), "Winter Edit");
    await userEvent.click(within(albumDialog).getByRole("button", { name: "Create & add" }));
    expect(onAssignAlbum).toHaveBeenCalledWith(expect.arrayContaining(["ph-3", "ph-4"]), expect.any(String), "add");
    await userEvent.click(within(albumDialog).getByRole("button", { name: "Done" }));

    // Archive both selected photos, then Undo
    await userEvent.click(within(toolbar).getByRole("button", { name: "Archive selected" }));
    expect(onArchive).toHaveBeenCalledWith(expect.arrayContaining(["ph-3", "ph-4"]), true);
    expect(screen.queryByRole("button", { name: "View Sunlit Colonnade" })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(onArchive).toHaveBeenLastCalledWith(expect.arrayContaining(["ph-3", "ph-4"]), false);
    expect(screen.getByRole("button", { name: "View Sunlit Colonnade" })).toBeInTheDocument();

    // Visit Albums view and open the newly created Winter Edit album
    const sidebar = screen.getByRole("navigation", { name: "Gallery sidebar navigation" });
    await userEvent.click(within(sidebar).getByRole("button", { name: "Albums" }));
    const main = screen.getByRole("main", { name: "Albums" });
    await userEvent.click(within(main).getByRole("button", { name: "Winter Edit" }));
    expect(screen.getByRole("heading", { level: 2, name: "Winter Edit" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "View Sunlit Colonnade" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "View Lighthouse Point" })).toBeInTheDocument();
  });

  it("validates uploads and albums, deletes permanently from archive, and passes axe in albums view", async () => {
    const onUpload = vi.fn();
    const onDelete = vi.fn();
    const { container } = render(<PhotoGalleryBlock onUpload={onUpload} onDelete={onDelete} />);

    // Reject non-image upload cleanly with an alert
    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    const badFile = new File(["plain text"], "notes.txt", { type: "text/plain" });
    fireEvent.change(input, { target: { files: [badFile] } });
    expect(await screen.findByRole("alert")).toHaveTextContent(/Only image files/i);
    expect(onUpload).not.toHaveBeenCalled();

    // Valid image upload adds photo to Library
    const goodFile = new File(["img"], "harbor-dawn.png", { type: "image/png" });
    fireEvent.change(input, { target: { files: [goodFile] } });
    await waitFor(() => expect(onUpload).toHaveBeenCalledWith([goodFile], null));
    expect(await screen.findByRole("button", { name: "View harbor dawn" })).toBeInTheDocument();

    // Switch to Albums and verify axe cleanliness + duplicate album validation
    const sidebar = screen.getByRole("navigation", { name: "Gallery sidebar navigation" });
    await userEvent.click(within(sidebar).getByRole("button", { name: "Albums" }));
    await expectNoAxeViolations(container);

    await userEvent.click(screen.getAllByRole("button", { name: "New album" })[0]!);
    const createDialog = await screen.findByRole("dialog", { name: "New album" });
    await userEvent.type(within(createDialog).getByLabelText("Album name"), "Coastal Japan");
    await userEvent.click(within(createDialog).getByRole("button", { name: "Create album" }));
    expect(within(createDialog).getByText(/already exists/i)).toBeInTheDocument();
    await userEvent.click(within(createDialog).getByRole("button", { name: "Cancel" }));

    // Switch to Archive and permanently delete the pre-archived photo
    await userEvent.click(within(sidebar).getByRole("button", { name: "Archive" }));
    expect(screen.getByRole("button", { name: "View Terraced Morning" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("checkbox", { name: "Select Terraced Morning" }));
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    const confirmDialog = await screen.findByRole("alertdialog", { name: "Delete photo permanently?" });
    await userEvent.click(within(confirmDialog).getByRole("button", { name: "Delete permanently" }));
    await waitFor(() => expect(onDelete).toHaveBeenCalledWith(["ph-12"]));
    expect(screen.getByRole("heading", { name: "Archive is empty" })).toBeInTheDocument();
  });
});
