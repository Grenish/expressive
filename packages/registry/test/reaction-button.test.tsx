import axe from "axe-core";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ReactionButton, ReactionIcon, type ReactionButtonProps, reactions } from "@/registry/components/reaction-button";
import { type Face, type Stance, drawFace, faces, moves, reactionPath } from "@/registry/lib/reaction";

async function expectNoAxeViolations(container: Element) {
  const result = await axe.run(container, { rules: { "color-contrast": { enabled: false }, region: { enabled: false } } });
  expect(result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(", ")}`)).toEqual([]);
}

/** Without motion, so there is nothing to wait for. */
const setUp = (props: Partial<ReactionButtonProps> = {}) => {
  const onValueChange = vi.fn();
  const view = render(<ReactionButton motion="none" onValueChange={onValueChange} {...props} />);
  return { ...view, onValueChange, user: userEvent.setup() };
};
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const tray = () => screen.queryByRole("dialog", { name: "Choose a reaction" });

describe("ReactionButton", () => {
  it("likes with a press and takes it back with another, without opening the tray", async () => {
    const { user, onValueChange } = setUp();
    expect(button("Like")).toHaveAttribute("aria-pressed", "false");
    await user.click(button("Like"));
    expect(button("Like")).toHaveAttribute("aria-pressed", "true");
    await user.click(button("Like"));
    expect(button("Like")).toHaveAttribute("aria-pressed", "false");
    expect(onValueChange.mock.calls).toEqual([["like"], [null]]);
    expect(tray()).not.toBeInTheDocument();
  });

  it("opens from the keyboard, goes along the tray and comes back with a reaction", async () => {
    const { user, onValueChange } = setUp();
    act(() => button("Like").focus());
    await user.keyboard("{ArrowUp}");
    await waitFor(() => expect(tray()).toBeInTheDocument());
    await waitFor(() => expect(tray()!.querySelector("[data-name=like]")).toHaveFocus());
    await expectNoAxeViolations(document.body);
    await user.keyboard("{ArrowRight}{ArrowRight}{Enter}");
    expect(onValueChange.mock.calls).toEqual([["laugh"]]);
    await waitFor(() => expect(tray()).not.toBeInTheDocument());
    expect(button("Haha")).toHaveFocus();
    expect(button("Haha")).toHaveAttribute("aria-pressed", "true");
  });

  it("starts at the chosen one, which takes itself back", async () => {
    const { user, onValueChange } = setUp({ defaultValue: "sad" });
    act(() => button("Sad").focus());
    await user.keyboard("{ArrowDown}");
    await waitFor(() => expect(tray()?.querySelector("[data-name=sad]")).toHaveFocus());
    expect(tray()!.querySelector("[data-name=sad]")).toHaveAttribute("aria-pressed", "true");
    await user.keyboard("{Enter}");
    expect(onValueChange.mock.calls).toEqual([[null]]);
    expect(button("Like")).toHaveAttribute("aria-pressed", "false");
  });

  it("has a button of its own for the tray, and closes with Escape", async () => {
    const { user, onValueChange } = setUp();
    await user.tab();
    await user.tab();
    expect(button("Choose a reaction")).toHaveFocus();
    await user.keyboard("{Enter}");
    await waitFor(() => expect(tray()).toBeInTheDocument());
    expect(button("Choose a reaction")).toHaveAttribute("aria-expanded", "true");
    await user.keyboard("{Escape}");
    await waitFor(() => expect(tray()).not.toBeInTheDocument());
    expect(button("Like")).toHaveFocus();
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("opens when a finger holds it, and letting go isn't a like", async () => {
    vi.useFakeTimers();
    try {
      const { onValueChange } = setUp();
      const like = button("Like");
      fireEvent.pointerDown(like, { pointerType: "touch", pointerId: 1 });
      act(() => void vi.advanceTimersByTime(200));
      expect(tray()).not.toBeInTheDocument();
      act(() => void vi.advanceTimersByTime(200));
      expect(tray()).toBeInTheDocument();
      fireEvent.pointerUp(like, { pointerType: "touch", pointerId: 1 });
      fireEvent.click(like);
      expect(onValueChange).not.toHaveBeenCalled();
      expect(tray()).toBeInTheDocument();
      fireEvent.click(tray()!.querySelector("[data-name=love]")!);
      expect(onValueChange.mock.calls).toEqual([["love"]]);
    } finally {
      vi.useRealTimers();
    }
  });

  it("likes when a finger only taps", () => {
    const { onValueChange } = setUp();
    fireEvent.pointerDown(button("Like"), { pointerType: "touch", pointerId: 1 });
    fireEvent.pointerUp(button("Like"), { pointerType: "touch", pointerId: 1 });
    fireEvent.click(button("Like"));
    expect(onValueChange.mock.calls).toEqual([["like"]]);
  });

  it("leaves a controlled value alone", async () => {
    const { user, onValueChange } = setUp({ value: null });
    await user.click(button("Like"));
    expect(onValueChange).toHaveBeenCalledWith("like");
    expect(button("Like")).toHaveAttribute("aria-pressed", "false");
  });

  it("takes your own reactions, and says the word and the count when it only shows an icon", async () => {
    const yum = { name: "yum", label: "Yum", shape: "cookie-7", face: "smile", color: "tertiary" } as const;
    const { user, onValueChange, container } = setUp({ reactions: [yum, "love"], showLabel: false, count: 1204 });
    await expectNoAxeViolations(container);
    await user.click(button("Yum 1,204"));
    expect(onValueChange).toHaveBeenCalledWith("yum");
  });

  it("does nothing while it's disabled", async () => {
    const { user, onValueChange } = setUp({ disabled: true });
    await user.click(button("Like"));
    fireEvent.keyDown(button("Like"), { key: "ArrowUp" });
    expect(tray()).not.toBeInTheDocument();
    expect(onValueChange).not.toHaveBeenCalled();
  });
});

describe("ReactionIcon", () => {
  const part = (container: Element, name: string) => container.querySelector(`[data-part=${name}]`)!;

  it("becomes another reaction at once without motion", () => {
    const { container, rerender } = render(<ReactionIcon reaction="like" outlined motion="none" />);
    expect(part(container, "body")).toHaveAttribute("d", reactionPath("thumb"));
    expect(part(container, "body")).toHaveAttribute("fill-opacity", "0");
    rerender(<ReactionIcon reaction="laugh" motion="none" />);
    expect(part(container, "body")).toHaveAttribute("d", reactionPath(reactions.laugh.shape));
    expect(part(container, "body")).toHaveAttribute("fill-opacity", "1");
    expect(part(container, "mouth")).toHaveAttribute("d", drawFace(faces.laugh).mouth.d);
  });

  it("gets there with motion too", async () => {
    const { container, rerender } = render(<ReactionIcon reaction="like" />);
    rerender(<ReactionIcon reaction="sad" />);
    expect(part(container, "mouth")).toHaveAttribute("d", drawFace(faces.cuff).mouth.d);
    await waitFor(() => expect(part(container, "mouth")).toHaveAttribute("d", drawFace(faces.sad).mouth.d), { timeout: 4500 });
  });
});

describe("moves", () => {
  // A round starts and ends at rest, or the reaction would jump when it stops.
  it.each(Object.entries(moves))("%s starts and ends where the face is", (_, move) => {
    for (const t of [0, 0.99999]) {
      for (const [key, amount] of Object.entries(move.at(t) as Partial<Face & Stance>)) {
        expect(Math.abs(amount), `${key} at ${t}`).toBeLessThan(0.02);
      }
    }
  });
});
