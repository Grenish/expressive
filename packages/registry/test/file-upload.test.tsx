import axe from "axe-core";
import { act, createEvent, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FileUpload, type UploadFunction } from "@/registry/components/file-upload";

const file = (name: string, type = "image/png", size = 1000) => Object.defineProperty(new File(["x"], name, { type }), "size", { value: size });
const input = (container: Element) => container.querySelector<HTMLInputElement>("input[type=file]")!;
const choose = (container: Element, ...files: File[]) => fireEvent.change(input(container), { target: { files } });
const rows = () => screen.queryAllByRole("listitem").filter((row) => !row.hasAttribute("data-leaving"));

/** Uploads that go on when told to. */
function controlled() {
  const calls: Array<{ file: File; progress: (value: number) => void; finish: (result?: unknown) => void; fail: (message: string) => void; signal: AbortSignal }> = [];
  const upload: UploadFunction = (file, { onProgress, signal }) =>
    new Promise((resolve, reject) => calls.push({ file, progress: (value) => act(() => onProgress(value)), finish: resolve, fail: (message) => reject(new Error(message)), signal }));
  return { calls, upload };
}

describe("FileUpload", () => {
  it("uploads, shows progress and says when it's done", async () => {
    const { calls, upload } = controlled();
    const onItemsChange = vi.fn();
    const { container } = render(<FileUpload label="Photos" description="PNG" upload={upload} onItemsChange={onItemsChange} multiple />);
    expect(screen.getByRole("button", { name: /Photos/ })).toHaveAccessibleDescription("PNG");
    choose(container, file("sea.png"));
    expect(rows()[0]).toHaveTextContent("Uploading");
    calls[0]!.progress(0.42);
    expect(rows()[0]).toHaveTextContent("42%");
    await act(async () => calls[0]!.finish("id-1"));
    expect(rows()[0]).toHaveAttribute("data-status", "done");
    expect(screen.getByRole("status")).toHaveTextContent("sea.png: Uploaded");
    expect(onItemsChange).toHaveBeenLastCalledWith([expect.objectContaining({ status: "done", progress: 1, result: "id-1" })]);
    expect((await axe.run(container, { rules: { "color-contrast": { enabled: false } } })).violations).toEqual([]);
  });

  it("only sends a few at once", async () => {
    const { calls, upload } = controlled();
    const { container } = render(<FileUpload label="Photos" upload={upload} parallel={2} multiple />);
    choose(container, file("a.png"), file("b.png"), file("c.png"));
    expect(calls.map(({ file }) => file.name)).toEqual(["a.png", "b.png"]);
    expect(rows()[2]).toHaveTextContent("Waiting");
    await act(async () => calls[0]!.finish());
    expect(calls).toHaveLength(3);
  });

  it("shows why one failed and tries it again", async () => {
    const user = userEvent.setup();
    const { calls, upload } = controlled();
    const { container } = render(<FileUpload label="Photos" upload={upload} />);
    choose(container, file("a.png"));
    await act(async () => calls[0]!.fail("The connection was lost"));
    expect(rows()[0]).toHaveTextContent("The connection was lost");
    await user.click(screen.getByRole("button", { name: "Retry a.png" }));
    expect(calls).toHaveLength(2);
    expect(rows()[0]).toHaveAttribute("data-status", "uploading");
  });

  it("cancels, removes and passes the focus on", async () => {
    const user = userEvent.setup();
    const { calls, upload } = controlled();
    const { container } = render(<FileUpload label="Photos" upload={upload} multiple />);
    choose(container, file("a.png"), file("b.png"));
    await user.click(screen.getByRole("button", { name: "Cancel a.png" }));
    expect(calls[0]!.signal.aborted).toBe(true);
    expect(screen.getByRole("button", { name: "Cancel b.png" })).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(screen.getByRole("button", { name: /Photos/ })).toHaveFocus();
    await waitFor(() => expect(screen.queryAllByRole("listitem")).toHaveLength(0));
  });

  it("refuses what doesn't fit and says why", () => {
    const { container } = render(<FileUpload label="Files" accept="image/*,.pdf" maxSize={5e6} maxFiles={2} multiple />);
    choose(container, file("a.png"), file("notes.txt", "text/plain"), file("huge.pdf", "application/pdf", 9e6), file("b.pdf", "application/pdf"), file("c.png"));
    expect(rows().map((row) => row.querySelector("[title]")!.getAttribute("title"))).toEqual(["a.png", "b.pdf"]);
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("notes.txt isn’t the right kind of file.");
    expect(alert).toHaveTextContent("huge.pdf is larger than 5 MB.");
    expect(alert).toHaveTextContent("Only 2 files fit here.");
    expect(screen.getByRole("button", { name: /Files/ })).toBeDisabled();
  });

  it("replaces the file when there is room for one", () => {
    const onItemsChange = vi.fn();
    const { container } = render(<FileUpload label="Résumé" onItemsChange={onItemsChange} />);
    choose(container, file("old.pdf"));
    choose(container, file("new.pdf"));
    expect(onItemsChange.mock.lastCall![0].map((item: { file: File; status: string }) => [item.file.name, item.status])).toEqual([["new.pdf", "ready"]]);
  });

  it("takes dropped and pasted files, and keeps a missed drop from leaving the page", () => {
    const { container } = render(<FileUpload label="Photos" accept="image/*" multiple />);
    const zone = screen.getByRole("button", { name: /Photos/ });
    const transfer = { types: ["Files"], files: [file("a.png")], items: [{ kind: "file", type: "image/png" }], dropEffect: "" };
    fireEvent.dragEnter(document.body, { dataTransfer: transfer });
    expect(container.firstElementChild).toHaveAttribute("data-dragging", "near");
    const missed = createEvent.dragOver(document.body, { dataTransfer: transfer });
    fireEvent(document.body, missed);
    expect(missed.defaultPrevented).toBe(true);
    expect(transfer.dropEffect).toBe("none");
    fireEvent.dragOver(zone, { dataTransfer: transfer });
    expect(container.firstElementChild).toHaveAttribute("data-dragging", "over");
    fireEvent.drop(zone, { dataTransfer: transfer });
    expect(container.firstElementChild).not.toHaveAttribute("data-dragging");
    fireEvent.paste(zone, { clipboardData: { files: [file("b.png")] } });
    expect(rows()).toHaveLength(2);
  });

  it("says when what is held doesn't fit", () => {
    render(<FileUpload label="Photos" accept="image/*" />);
    fireEvent.dragEnter(document.body, { dataTransfer: { types: ["Files"], items: [{ kind: "file", type: "text/plain" }] } });
    expect(screen.getByRole("button", { name: /This kind of file doesn’t go here/ })).toBeInTheDocument();
  });

  it("shows tiles in a grid", () => {
    const { container } = render(<FileUpload label="Photos" layout="grid" multiple />);
    choose(container, file("a.zip", "application/zip"));
    expect(within(rows()[0]!).getByRole("button", { name: "Remove a.zip" })).toBeInTheDocument();
  });
});
