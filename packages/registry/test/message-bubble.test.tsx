import * as React from "react";
import axe from "axe-core";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Avatar } from "@/registry/components/avatar";
import {
  Bubble,
  BubbleAction,
  BubbleActions,
  BubbleContent,
  BubbleGroup,
  BubbleMedia,
  BubbleNotice,
  BubbleReactions,
  BubbleReply,
  BubbleStatus,
  BubbleThread,
  goToBubble,
} from "@/registry/components/message-bubble";
import type { MotionAdapter } from "@/registry/lib/adapters/types";
import { MotionAdapterContext } from "@/registry/lib/use-motion";

async function expectNoAxeViolations(container: Element) {
  const result = await axe.run(container, { rules: { "color-contrast": { enabled: false }, region: { enabled: false } } });
  expect(result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(", ")}`)).toEqual([]);
}

const content = (text: string) => screen.getByText(text).closest<HTMLElement>("[data-slot=bubble-content]")!;

describe("a chat", () => {
  it("is a log of groups named after who wrote them", async () => {
    const { container } = render(
      <BubbleThread aria-label="Cabin weekend">
        <BubbleNotice>Friday</BubbleNotice>
        <BubbleGroup name="Maya Chen" time="17:48" avatar={<Avatar alt="Maya Chen" />}>
          <Bubble>
            <BubbleMedia>
              <img src="porch.jpg" alt="A tree on a hill" />
            </BubbleMedia>
            <BubbleContent>From the porch.</BubbleContent>
            <BubbleReactions others={{ love: 2 }} />
            <BubbleActions>
              <BubbleAction label="Reply">
                <svg />
              </BubbleAction>
            </BubbleActions>
          </Bubble>
        </BubbleGroup>
        <BubbleGroup align="end" name="You" footer={<BubbleStatus status="seen" motion="none" />}>
          <Bubble>
            <BubbleContent>
              <BubbleReply name="Maya Chen">From the porch.</BubbleReply>
              Leaving now.
            </BubbleContent>
          </Bubble>
        </BubbleGroup>
      </BubbleThread>,
    );
    const log = screen.getByRole("log", { name: "Cabin weekend" });
    expect(within(log).getByRole("group", { name: "Maya Chen 17:48" })).toHaveTextContent("From the porch.");
    expect(within(log).getByRole("group", { name: "You" })).toHaveTextContent("Leaving now.");
    // The name is there already.
    expect(screen.queryByRole("img", { name: "Maya Chen" })).not.toBeInTheDocument();
    await expectNoAxeViolations(container);
  });

  it("leaves the log to a scroller that has the name", () => {
    const { container } = render(<BubbleThread />);
    expect(screen.queryByRole("log")).not.toBeInTheDocument();
    expect(container.firstElementChild).toHaveAttribute("aria-live", "polite");
  });

  it("moves what arrives at the end, and nothing else", () => {
    const moved: string[] = [];
    const engine: MotionAdapter = {
      name: "test",
      animate: (element) => {
        moved.push(`${(element as HTMLElement).dataset.slot} ${element.textContent}`);
        return { finished: Promise.resolve(), cancel() {} };
      },
    };
    const Chat = ({ texts }: { texts: string[] }) => (
      <MotionAdapterContext value={engine}>
        <BubbleThread>
          <BubbleGroup>
            {texts.map((text) => (
              <Bubble key={text}>
                <BubbleContent>{text}</BubbleContent>
              </Bubble>
            ))}
          </BubbleGroup>
        </BubbleThread>
      </MotionAdapterContext>
    );
    const { rerender } = render(<Chat texts={["two", "three"]} />);
    rerender(<Chat texts={["one", "two", "three"]} />);
    expect(moved).toEqual([]);
    rerender(<Chat texts={["one", "two", "three", "four"]} />);
    expect(new Set(moved)).toEqual(new Set(["bubble four"]));
  });
});

describe("BubbleContent", () => {
  it("is busy while they type, and then says it", () => {
    const { rerender } = render(<BubbleContent typing typingLabel="Maya is typing" />);
    const bubble = content("Maya is typing");
    expect(bubble).toHaveAttribute("aria-busy", "true");
    rerender(
      <BubbleContent typing={false} typingLabel="Maya is typing">
        Bring a torch.
      </BubbleContent>,
    );
    expect(content("Bring a torch.")).toBe(bubble);
    expect(bubble).not.toHaveAttribute("aria-busy");
    expect(screen.queryByText("Maya is typing")).not.toBeInTheDocument();
  });

  it.each([
    ["🎉", true],
    ["👍🏽 👩‍👩‍👧 🇳🇵", true],
    ["❤️", true],
    ["🎉🎉🎉🎉", false],
    ["🎉 yes", false],
    ["2", false],
    ["", false],
  ])("shows %j large: %s", (text, large) => {
    const { container } = render(<BubbleContent>{text}</BubbleContent>);
    expect(container.firstElementChild!.hasAttribute("data-emoji")).toBe(large);
  });

  it("can be a suggested answer", async () => {
    const accept = vi.fn();
    render(<BubbleContent render={<button type="button" onClick={accept} />}>Yes, until Saturday</BubbleContent>);
    await userEvent.click(screen.getByRole("button", { name: "Yes, until Saturday" }));
    expect(accept).toHaveBeenCalledOnce();
  });
});

describe("BubbleReply", () => {
  it("is a button only when it leads somewhere", async () => {
    const go = vi.fn();
    const { rerender } = render(<BubbleReply name="You">Who’s cooking?</BubbleReply>);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    rerender(
      <BubbleReply name="You" onClick={go}>
        Who’s cooking?
      </BubbleReply>,
    );
    await userEvent.click(screen.getByRole("button", { name: "You Who’s cooking?" }));
    expect(go).toHaveBeenCalledOnce();
  });
});

describe("going to the answered message", () => {
  const scroll = vi.fn();
  beforeEach(() => {
    vi.useFakeTimers();
    Element.prototype.scrollIntoView = scroll;
  });
  afterEach(() => {
    vi.useRealTimers();
    scroll.mockReset();
    // jsdom has none.
    delete (Element.prototype as Partial<Element>).scrollIntoView;
  });
  const chat = (
    <BubbleThread>
      <Bubble id="question">
        <BubbleContent>Who’s cooking?</BubbleContent>
      </Bubble>
      <Bubble>
        <BubbleContent>
          <BubbleReply name="You" to="question">
            Who’s cooking?
          </BubbleReply>
          Not me.
        </BubbleContent>
      </Bubble>
    </BubbleThread>
  );

  it("scrolls there, moves focus and lights it up for a moment", () => {
    render(chat);
    const question = document.getElementById("question")!;
    fireEvent.click(screen.getByRole("button", { name: "You Who’s cooking?" }));
    expect(scroll.mock.contexts).toEqual([question]);
    expect(question).toHaveFocus();
    expect(question).toHaveAttribute("data-highlighted");
    // Pressing again keeps it lit for the full time.
    act(() => void vi.advanceTimersByTime(1500));
    fireEvent.click(screen.getByRole("button"));
    act(() => void vi.advanceTimersByTime(1500));
    expect(question).toHaveAttribute("data-highlighted");
    act(() => void vi.advanceTimersByTime(200));
    expect(question).not.toHaveAttribute("data-highlighted");
    act(() => question.blur());
    expect(question).not.toHaveAttribute("tabindex");
  });

  it("says when the message isn't there", () => {
    render(chat);
    expect(goToBubble("older")).toBe(false);
    act(() => void expect(goToBubble("question")).toBe(true));
  });
});

describe("BubbleReactions", () => {
  const tray = () => screen.queryByRole("dialog", { name: "Choose a reaction" });

  it("joins what most people chose", async () => {
    const react = vi.fn();
    render(
      <Bubble>
        <BubbleContent>Eggs.</BubbleContent>
        <BubbleReactions others={{ love: 1, laugh: 2 }} onValueChange={react} motion="none" />
      </Bubble>,
    );
    const button = screen.getByRole("button", { name: /^Haha/ });
    expect(button).toHaveAttribute("aria-pressed", "false");
    expect(button).toHaveAccessibleDescription("Haha 2, Love 1");
    expect(button).toHaveTextContent("3");
    await userEvent.click(button);
    expect(react).toHaveBeenCalledWith("laugh");
    expect(button).toHaveAttribute("aria-pressed", "true");
    expect(button).toHaveTextContent("4");
  });

  it("opens when a finger holds the message, without following a link in it", () => {
    vi.useFakeTimers();
    try {
      const follow = vi.fn((event: React.MouseEvent) => event.preventDefault());
      const react = vi.fn();
      render(
        <Bubble>
          <BubbleContent>
            <a href="#map" onClick={follow}>
              The map
            </a>
          </BubbleContent>
          <BubbleReactions onValueChange={react} motion="none" />
        </Bubble>,
      );
      const link = screen.getByRole("link");
      const press = (ms: number) => {
        fireEvent.pointerDown(link, { pointerType: "touch", pointerId: 1 });
        act(() => void vi.advanceTimersByTime(ms));
        fireEvent.pointerUp(link, { pointerType: "touch", pointerId: 1 });
        fireEvent.click(link);
      };
      press(100);
      expect(follow).toHaveBeenCalledOnce();
      expect(tray()).not.toBeInTheDocument();
      press(400);
      expect(follow).toHaveBeenCalledOnce();
      expect(tray()).toBeInTheDocument();
      fireEvent.click(tray()!.querySelector("[data-name=love]")!);
      expect(react.mock.calls).toEqual([["love"]]);
    } finally {
      vi.useRealTimers();
    }
  });

  it("reacts once when the finger holds the button itself", () => {
    vi.useFakeTimers();
    try {
      const react = vi.fn();
      render(
        <Bubble>
          <BubbleContent>Eggs.</BubbleContent>
          <BubbleReactions onValueChange={react} motion="none" />
        </Bubble>,
      );
      const button = screen.getByRole("button", { name: /^Like/ });
      fireEvent.pointerDown(button, { pointerType: "touch", pointerId: 1 });
      act(() => void vi.advanceTimersByTime(400));
      const items = [...tray()!.querySelectorAll<HTMLElement>("[data-name]")];
      const box = (left: number, width: number) => ({ left, right: left + width, width, top: 0, bottom: 56, height: 56, x: left, y: 0, toJSON() {} });
      tray()!.getBoundingClientRect = () => box(0, 300);
      items.forEach((item, i) => (item.getBoundingClientRect = () => box(i * 50, 50)));
      fireEvent.pointerMove(button, { pointerType: "touch", pointerId: 1, clientX: 75, clientY: 20 });
      fireEvent.pointerUp(button, { pointerType: "touch", pointerId: 1 });
      fireEvent.click(button);
      expect(react.mock.calls).toEqual([["love"]]);
    } finally {
      vi.useRealTimers();
    }
  });

  it("leaves the message alone when it can't be reacted to", () => {
    vi.useFakeTimers();
    try {
      const follow = vi.fn((event: React.MouseEvent) => event.preventDefault());
      render(
        <Bubble>
          <BubbleContent>
            <a href="#map" onClick={follow}>
              The map
            </a>
          </BubbleContent>
          <BubbleReactions disabled motion="none" />
        </Bubble>,
      );
      fireEvent.pointerDown(screen.getByRole("link"), { pointerType: "touch", pointerId: 1 });
      act(() => void vi.advanceTimersByTime(400));
      fireEvent.pointerUp(screen.getByRole("link"), { pointerType: "touch", pointerId: 1 });
      fireEvent.click(screen.getByRole("link"));
      expect(tray()).not.toBeInTheDocument();
      expect(follow).toHaveBeenCalledOnce();
    } finally {
      vi.useRealTimers();
    }
  });

  it("shows your own content instead", () => {
    render(<BubbleReactions aria-label="Fire, 2">🔥 2</BubbleReactions>);
    expect(screen.getByRole("img", { name: "Fire, 2" })).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});

describe("BubbleStatus", () => {
  it("offers to try again when it failed, and says so at once", async () => {
    const retry = vi.fn();
    const { container, rerender } = render(<BubbleStatus status="sending" onRetry={retry} motion="none" />);
    const status = container.firstElementChild!;
    expect(status).toHaveTextContent("Sending");
    expect(status).toHaveAttribute("aria-live", "off");
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    rerender(<BubbleStatus status="failed" onRetry={retry} motion="none" />);
    await waitFor(() => expect(status).toHaveTextContent("Not sent"));
    expect(status).toHaveAttribute("aria-live", "assertive");
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(retry).toHaveBeenCalledOnce();
  });

  it("keeps the word for screen readers when it only shows ticks", () => {
    render(<BubbleStatus status="seen" label="Seen at 18:24" showLabel={false} />);
    expect(screen.getByText("Seen at 18:24")).toBeInTheDocument();
  });
});
