import axe from "axe-core";
import { act, createEvent, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { type SwipeAction, SwipeActions, SwipeActionsGroup, type SwipeActionsProps } from "@/registry/components/swipe-actions";

const icon = <svg aria-hidden="true" />;
const wait = (ms: number) => act(() => new Promise((done) => setTimeout(done, ms)));

function setup(props: Partial<SwipeActionsProps> = {}) {
  const press = vi.fn();
  const archive = vi.fn();
  const remove = vi.fn();
  const end: SwipeAction[] = [
    { label: "Delete", icon, color: "error", onAction: remove },
    { label: "Archive", icon, onAction: archive },
  ];
  const view = render(
    <SwipeActionsGroup aria-label="Inbox">
      {["One", "Two", "Three"].map((name) => (
        <SwipeActions key={name} motion="none" end={end} data-testid={name} {...props}>
          <button type="button" onClick={press}>
            {name}
          </button>
        </SwipeActions>
      ))}
    </SwipeActionsGroup>,
  );
  for (const row of screen.getAllByRole("listitem")) Object.defineProperty(row, "offsetWidth", { value: 400 });
  return { ...view, press, archive, remove };
}

let time = 0;
const pointer = (x: number, y = 0) => ({ clientX: x, clientY: y, button: 0, pointerId: 1, pointerType: "touch", timeStamp: (time += 100) });
function swipe(element: Element, by: number, y = 0) {
  fireEvent.pointerDown(element, pointer(300));
  for (let i = 1; i <= 5; i++) fireEvent.pointerMove(element, pointer(300 + (by * i) / 5, (y * i) / 5));
}
const content = (name: string) => screen.getByTestId(name).querySelector<HTMLElement>("[data-slot=swipe-actions-content]")!;
const at = (name: string) => Number(/translate3d\((-?[\d.]+)px/.exec(content(name).style.transform)?.[1] ?? 0);

describe("SwipeActions", () => {
  it("is a list of rows with buttons behind them", async () => {
    const { container } = setup();
    expect(screen.getByRole("list", { name: "Inbox" })).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Delete" })).toHaveLength(3);
    expect((await axe.run(container, { rules: { "color-contrast": { enabled: false } } })).violations).toEqual([]);
  });

  it("uncovers the actions, and pressing the row closes them again", () => {
    const { press, archive } = setup();
    const row = screen.getByTestId("Two");
    swipe(row, -110);
    fireEvent.pointerUp(row, pointer(190));
    expect(at("Two")).toBe(-156);
    // The press that ends the swipe isn't one on the row.
    fireEvent.click(screen.getByRole("button", { name: "Two" }));
    expect(press).not.toHaveBeenCalled();
    fireEvent.pointerDown(row, pointer(20));
    fireEvent.pointerUp(row, pointer(20));
    fireEvent.click(screen.getByRole("button", { name: "Two" }));
    expect(press).not.toHaveBeenCalled();
    expect(at("Two")).toBe(0);
    fireEvent.pointerDown(row, pointer(20));
    fireEvent.click(screen.getByRole("button", { name: "Two" }));
    expect(press).toHaveBeenCalledTimes(1);
    expect(archive).not.toHaveBeenCalled();
  });

  it("goes by the finger when the row is still catching up", async () => {
    setup({ motion: undefined });
    const row = screen.getByTestId("Two");
    swipe(row, -110);
    // Let go at rest, so it's not a throw.
    const up = createEvent.pointerUp(row, pointer(190));
    Object.defineProperty(up, "timeStamp", { value: performance.now() + 1000 });
    fireEvent(row, up);
    await waitFor(() => expect(at("Two")).toBe(-156), { timeout: 3000 });
  });

  it("does the first action on a full swipe, unless that's off", () => {
    const { remove, archive, unmount } = setup();
    const row = screen.getByTestId("One");
    swipe(row, -300);
    expect(screen.getAllByRole("button", { name: "Delete" })[0]).toHaveAttribute("data-picked");
    expect(remove).not.toHaveBeenCalled();
    fireEvent.pointerUp(row, pointer(0));
    expect(remove).toHaveBeenCalledTimes(1);
    expect(archive).not.toHaveBeenCalled();
    expect(at("One")).toBe(0);
    unmount();
    const other = setup({ fullSwipe: false });
    swipe(screen.getByTestId("One"), -300);
    fireEvent.pointerUp(screen.getByTestId("One"), pointer(0));
    expect(other.remove).not.toHaveBeenCalled();
    expect(at("One")).toBe(-156);
  });

  it("leaves scrolling, and the side without actions, alone", () => {
    setup();
    const row = screen.getByTestId("One");
    swipe(row, -20, 200);
    expect(at("One")).toBe(0);
    fireEvent.pointerUp(row, pointer(280, 200));
    swipe(row, 200);
    expect(at("One")).toBeGreaterThan(0);
    expect(at("One")).toBeLessThan(23);
    fireEvent.pointerUp(row, pointer(500));
    expect(at("One")).toBe(0);
  });

  it("takes its neighbors along until it snaps free, and only one stays open", () => {
    setup();
    swipe(screen.getByTestId("One"), -60);
    expect(at("Two")).toBeLessThan(0);
    expect(at("Three")).toBeLessThan(0);
    expect(at("Three")).toBeGreaterThan(at("Two"));
    fireEvent.pointerMove(screen.getByTestId("One"), pointer(180));
    expect(at("Two")).toBe(0);
    fireEvent.pointerUp(screen.getByTestId("One"), pointer(180));
    expect(at("One")).toBe(-156);
    swipe(screen.getByTestId("Three"), -110);
    fireEvent.pointerUp(screen.getByTestId("Three"), pointer(180));
    expect([at("One"), at("Three")]).toEqual([0, -156]);
    fireEvent.pointerDown(document.body);
    expect(at("Three")).toBe(0);
  });

  it("works with the keyboard", async () => {
    const user = userEvent.setup();
    const { archive } = setup();
    await user.tab();
    expect(screen.getByRole("button", { name: "One" })).toHaveFocus();
    await user.tab();
    expect(screen.getAllByRole("button", { name: "Delete" })[0]).toHaveFocus();
    expect(at("One")).toBe(-156);
    await user.tab();
    await user.keyboard("{Enter}");
    expect(archive).toHaveBeenCalledTimes(1);
    await user.tab({ shift: true });
    await user.keyboard("{Escape}");
    expect(at("One")).toBe(0);
  });

  it("slides out before a dismissing action, and comes back when that returns false", async () => {
    const onAction = vi.fn(() => false);
    setup({ start: { label: "Archive it", icon, dismiss: true, onAction } });
    const row = screen.getByTestId("Two");
    swipe(row, 300);
    fireEvent.pointerUp(row, pointer(600));
    await waitFor(() => expect(onAction).toHaveBeenCalledTimes(1));
    await wait(50);
    expect(at("Two")).toBe(0);
  });

  it("still does a dismissing action when the row is taken away early", () => {
    const onAction = vi.fn();
    const { unmount } = setup({ motion: undefined, start: { label: "Archive it", icon, dismiss: true, onAction } });
    fireEvent.click(screen.getAllByRole("button", { name: "Archive it" })[0]!);
    expect(onAction).not.toHaveBeenCalled();
    unmount();
    expect(onAction).toHaveBeenCalledTimes(1);
  });
});
