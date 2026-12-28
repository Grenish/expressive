import * as React from "react";
import axe from "axe-core";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PromptInput, PromptInputSubmit, PromptInputTextarea } from "@/registry/components/prompt-input";
import { type QueuedTask, TaskQueue, type TaskQueueProps } from "@/registry/components/task-queue";

const three: QueuedTask[] = [
  { id: "a", text: "Write the tests" },
  { id: "b", text: "Update the changelog", detail: "2 files" },
  { id: "c", text: "Open a pull request" },
];
const change = vi.fn();
function Queue({ start = three, ...props }: { start?: QueuedTask[] } & Partial<TaskQueueProps>) {
  const [items, setItems] = React.useState(start);
  return (
    <TaskQueue
      items={items}
      onItemsChange={(next) => {
        change(next.map((item) => item.text));
        setItems(next);
      }}
      {...props}
    />
  );
}
const frame = () => act(() => new Promise((done) => requestAnimationFrame(() => done(undefined))));
beforeEach(() => change.mockClear());

describe("TaskQueue", () => {
  it("lists what's waiting and takes no room when nothing is", async () => {
    const { container, rerender } = render(<TaskQueue items={three} onItemsChange={() => {}} />);
    expect(screen.getByRole("region", { name: "3 queued" })).toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
    expect(screen.getAllByRole("listitem")[1]).toHaveTextContent("2 files");
    expect((await axe.run(container, { rules: { "color-contrast": { enabled: false }, "heading-order": { enabled: false } } })).violations).toEqual([]);
    rerender(<TaskQueue items={[]} onItemsChange={() => {}} />);
    await waitFor(() => expect(container).toBeEmptyDOMElement());
  });

  it("edits in place: Enter saves, Escape doesn't, and an emptied one goes", async () => {
    const user = userEvent.setup();
    const onEditingChange = vi.fn();
    render(<Queue onEditingChange={onEditingChange} />);
    await user.click(screen.getByRole("button", { name: "Edit Write the tests" }));
    expect(onEditingChange).toHaveBeenLastCalledWith("a");
    expect(screen.getByRole("textbox")).toHaveFocus();
    await user.keyboard(" first{Enter}");
    expect(change).toHaveBeenLastCalledWith(["Write the tests first", "Update the changelog", "Open a pull request"]);
    expect(onEditingChange).toHaveBeenLastCalledWith(null);
    await frame();
    expect(screen.getByRole("button", { name: "Edit Write the tests first" })).toHaveFocus();
    await user.keyboard("{Enter} never mind{Escape}");
    expect(change).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole("button", { name: "Edit Open a pull request" }));
    await user.clear(screen.getByRole("textbox"));
    await user.keyboard("{Enter}");
    expect(change).toHaveBeenLastCalledWith(["Write the tests first", "Update the changelog"]);
  });

  it("moves with the arrow keys and keeps the focus", async () => {
    const user = userEvent.setup();
    render(<Queue />);
    screen.getByRole("button", { name: "Reorder Write the tests" }).focus();
    await user.keyboard("{ArrowUp}");
    expect(change).not.toHaveBeenCalled();
    await user.keyboard("{ArrowDown}");
    expect(change).toHaveBeenLastCalledWith(["Update the changelog", "Write the tests", "Open a pull request"]);
    expect(screen.getByRole("status")).toHaveTextContent("Moved to 2 of 3");
    await frame();
    expect(screen.getByRole("button", { name: "Reorder Write the tests" })).toHaveFocus();
  });

  it("moves by dragging, and Escape puts it back", () => {
    render(<Queue />);
    const place = () => screen.getAllByRole("listitem").forEach((row, i) => (row.getBoundingClientRect = () => ({ top: i * 40, bottom: i * 40 + 40, height: 40 }) as DOMRect));
    place();
    const drag = (name: string, by: number) => {
      fireEvent.pointerDown(screen.getByRole("button", { name }), { button: 0, clientY: 100, pointerId: 1 });
      fireEvent.pointerMove(window, { clientY: 100 + by, pointerId: 1 });
    };
    drag("Reorder Open a pull request", -75);
    fireEvent.pointerUp(window, { pointerId: 1 });
    expect(change).toHaveBeenLastCalledWith(["Open a pull request", "Write the tests", "Update the changelog"]);
    place();
    drag("Reorder Open a pull request", 60);
    fireEvent.keyDown(window, { key: "Escape" });
    fireEvent.pointerUp(window, { pointerId: 1 });
    expect(change).toHaveBeenCalledTimes(1);
  });

  it("sends one now, removes one and clears the rest", async () => {
    const user = userEvent.setup();
    const onSendNow = vi.fn();
    render(<Queue onSendNow={onSendNow} />);
    await user.click(screen.getByRole("button", { name: "Send now: Update the changelog" }));
    expect(onSendNow).toHaveBeenCalledWith(three[1]);
    expect(change).toHaveBeenLastCalledWith(["Write the tests", "Open a pull request"]);
    await user.click(screen.getByRole("button", { name: "Remove Write the tests" }));
    await frame();
    expect(screen.getByRole("button", { name: "Remove Open a pull request" })).toHaveFocus();
    expect(screen.queryByRole("button", { name: "Clear the queue" })).toBeNull();
  });

  it("pauses and folds", async () => {
    const user = userEvent.setup();
    const onPausedChange = vi.fn();
    const { rerender } = render(<Queue onPausedChange={onPausedChange} />);
    await user.click(screen.getByRole("button", { name: "Pause the queue" }));
    expect(onPausedChange).toHaveBeenCalledWith(true);
    rerender(<Queue paused onPausedChange={onPausedChange} />);
    expect(screen.getByText("Paused")).toBeInTheDocument();
    const toggle = screen.getByRole("button", { name: "Hide the queue" });
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    await user.click(toggle);
    expect(screen.getByRole("button", { name: "Show the queue" })).toHaveAttribute("aria-expanded", "false");
  });
});

describe("PromptInput with a queue", () => {
  const prompt = (props: object, submit: () => void) => (
    <PromptInput status="streaming" onStop={() => {}} onSubmit={submit} {...props}>
      <PromptInputTextarea />
      <PromptInputSubmit />
    </PromptInput>
  );
  it("keeps sending while a reply is on its way, only when asked to", async () => {
    const user = userEvent.setup();
    const submit = vi.fn();
    const { unmount } = render(prompt({}, submit));
    await user.type(screen.getByRole("textbox"), "Hello{Enter}");
    expect(submit).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Stop" })).toBeInTheDocument();
    unmount();
    render(prompt({ queue: true }, submit));
    expect(screen.getByRole("button", { name: "Stop" })).toBeEnabled();
    await user.type(screen.getByRole("textbox"), "Hello");
    expect(screen.getByRole("button", { name: "Queue" })).toBeEnabled();
    await user.keyboard("{Enter}");
    expect(submit).toHaveBeenCalledWith({ text: "Hello", files: [] }, expect.anything());
    expect(screen.getByRole("button", { name: "Stop" })).toBeInTheDocument();
  });
});
