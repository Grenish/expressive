import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import * as React from "react";
import { TextField } from "@/registry/components/text-field";
import { ScrollArea } from "@/registry/components/scroll-area";
import { Popover, PopoverContent, PopoverDescription, PopoverTitle, PopoverTrigger } from "@/registry/components/popover";
import { Conversation, ConversationContent, ConversationScrollButton, type ChatStatus } from "@/registry/components/conversation";
import { Message, MessageActions, MessageAvatar, MessageContent, MessageCopyAction } from "@/registry/components/message";
import {
  PromptInput,
  PromptInputAttachButton,
  PromptInputAttachments,
  PromptInputSubmit,
  PromptInputTextarea,
  PromptInputToolbar,
  PromptInputTools,
  PromptSuggestion,
  PromptSuggestions,
} from "@/registry/components/prompt-input";
import { ModelSelector } from "@/registry/components/model-selector";
import { VoiceInput } from "@/registry/components/voice-input";
import { useCopy } from "@/registry/lib/use-copy";

async function expectNoAxeViolations(container: Element) {
  const result = await axe.run(container, { rules: { "color-contrast": { enabled: false } } });
  expect(result.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
}

function mockClipboard() {
  const writeText = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
  return writeText;
}

describe("useCopy", () => {
  it("copies and resets after the timeout", async () => {
    vi.useFakeTimers();
    const writeText = mockClipboard();
    let api: ReturnType<typeof useCopy> | undefined;
    function Probe() {
      api = useCopy({ timeout: 1000 });
      return null;
    }
    render(<Probe />);
    await act(async () => {
      expect(await api!.copy("hello")).toBe(true);
    });
    expect(writeText).toHaveBeenCalledWith("hello");
    expect(api!.copied).toBe(true);
    act(() => vi.advanceTimersByTime(1000));
    expect(api!.copied).toBe(false);
    vi.useRealTimers();
  });
});

describe("TextField multiline", () => {
  it("renders a labelled textarea that accepts new lines", async () => {
    const { container } = render(<TextField label="Notes" multiline rows={2} />);
    const field = screen.getByRole("textbox", { name: "Notes" });
    expect(field.tagName).toBe("TEXTAREA");
    expect(field).toHaveAttribute("rows", "2");
    await userEvent.type(field, "one{Enter}two");
    expect(field).toHaveValue("one\ntwo");
    await expectNoAxeViolations(container);
  });

  it("still renders an input by default", () => {
    render(<TextField label="Name" />);
    expect(screen.getByRole("textbox", { name: "Name" }).tagName).toBe("INPUT");
  });
});

describe("ScrollArea", () => {
  it("renders its content in a viewport", async () => {
    const viewportRef = React.createRef<HTMLDivElement>();
    const { container } = render(
      <ScrollArea className="h-20" viewportRef={viewportRef}>
        <p>Long content</p>
      </ScrollArea>,
    );
    expect(screen.getByText("Long content")).toBeInTheDocument();
    expect(viewportRef.current).toHaveAttribute("data-slot", "scroll-area-viewport");
    await expectNoAxeViolations(container);
  });

  describe("sideways, with more to scroll to", () => {
    // jsdom has no layout, so give the viewport 100px of a 400px row.
    beforeEach(() => {
      const size = (name: "clientWidth" | "scrollWidth" | "clientHeight" | "scrollHeight", px: number) =>
        vi.spyOn(Element.prototype, name, "get").mockReturnValue(px);
      size("clientWidth", 100);
      size("scrollWidth", 400);
      size("clientHeight", 50);
      size("scrollHeight", 50);
    });
    afterEach(() => vi.restoreAllMocks());

    const Row = (props: React.ComponentProps<typeof ScrollArea>) => (
      <ScrollArea orientation="horizontal" fade {...props}>
        <p>Row</p>
      </ScrollArea>
    );
    // jsdom doesn't work out the direction from `dir`, so say it in CSS too.
    const rtl = { dir: "rtl", style: { direction: "rtl" } } as const;
    const viewport = () => document.querySelector<HTMLElement>("[data-slot=scroll-area-viewport]")!;
    const hidden = () => ["start", "end"].map((edge) => viewport().style.getPropertyValue(`--scroll-area-overflow-x-${edge}`));

    it("measures and fades from the right in right-to-left", async () => {
      render(<Row {...rtl} />);
      await waitFor(() => expect(hidden()).toEqual(["0px", "300px"]));
      expect(viewport().className).toContain("to_left");
      viewport().scrollLeft = -300;
      fireEvent.scroll(viewport());
      expect(hidden()).toEqual(["300px", "0px"]);
    });

    it("follows `dir` when it changes", async () => {
      const { rerender } = render(<Row dir="ltr" />);
      expect(viewport().className).toContain("to_right");
      rerender(<Row {...rtl} />);
      await waitFor(() => expect(viewport().className).toContain("to_left"));
    });

    it("leaves the scrollbar out when asked, and still knows what's hidden", async () => {
      const { rerender } = render(<Row />);
      await waitFor(() => expect(document.querySelector("[data-slot=scroll-bar]")).toBeInTheDocument());
      rerender(<Row scrollbar={false} />);
      expect(document.querySelector("[data-slot=scroll-bar]")).not.toBeInTheDocument();
      viewport().scrollLeft = 120;
      fireEvent.scroll(viewport());
      expect(hidden()).toEqual(["120px", "180px"]);
      expect(viewport()).toHaveAttribute("tabindex", "0");
    });

    it("hands its element to the caller's ref", () => {
      const ref = React.createRef<HTMLDivElement>();
      render(<Row ref={ref} />);
      expect(ref.current).toHaveAttribute("data-slot", "scroll-area");
    });
  });
});

describe("Popover", () => {
  it("opens a labelled dialog and closes with Escape", async () => {
    render(
      <Popover>
        <PopoverTrigger>Share</PopoverTrigger>
        <PopoverContent>
          <PopoverTitle>Share link</PopoverTitle>
          <PopoverDescription>Anyone with the link can view.</PopoverDescription>
        </PopoverContent>
      </Popover>,
    );
    const trigger = screen.getByRole("button", { name: "Share" });
    await userEvent.click(trigger);
    const dialog = await screen.findByRole("dialog", { name: "Share link" });
    expect(dialog).toHaveAccessibleDescription("Anyone with the link can view.");
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(trigger).toHaveFocus();
  });
});

describe("Conversation", () => {
  function Chat({ status }: { status: ChatStatus }) {
    return (
      <Conversation status={status}>
        <ConversationContent>
          <Message from="user">
            <MessageContent>Hi</MessageContent>
          </Message>
        </ConversationContent>
        <ConversationScrollButton />
      </Conversation>
    );
  }

  it("is a quiet log that announces status changes once", async () => {
    const { container, rerender } = render(<Chat status="ready" />);
    const log = screen.getByRole("log", { name: "Conversation" });
    expect(log).toHaveAttribute("aria-live", "off");
    const status = container.querySelector('[aria-live="polite"]')!;
    expect(status).toHaveTextContent("");
    rerender(<Chat status="streaming" />);
    expect(status).toHaveTextContent("Responding");
    rerender(<Chat status="ready" />);
    expect(status).toHaveTextContent("Response ready");
    await expectNoAxeViolations(container);
  });

  it("hides the scroll button while at the latest message", () => {
    render(<Chat status="ready" />);
    const wrapper = document.querySelector('[data-slot="conversation-scroll-button"]')!;
    expect(wrapper).toHaveAttribute("inert");
  });

  it("lets go when someone jumps to an older message, however slowly they press", () => {
    vi.useFakeTimers();
    const resized: (() => void)[] = [];
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(callback: () => void) {
          resized.push(callback);
        }
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    // Base UI's scroll area asks for them when it's resized, and jsdom has none.
    Element.prototype.getAnimations = () => [];
    try {
      render(<Chat status="ready" />);
      const log = screen.getByRole("log");
      Object.defineProperties(log, { scrollHeight: { value: 1000 }, clientHeight: { value: 200 } });
      const jump = () => {
        log.scrollTop = 100;
        fireEvent.scroll(log);
        act(() => resized.forEach((callback) => callback()));
        return log.scrollTop;
      };
      vi.advanceTimersByTime(1000);
      expect(jump()).toBe(1000);
      fireEvent.pointerDown(screen.getByText("Hi"));
      vi.advanceTimersByTime(400);
      fireEvent.click(screen.getByText("Hi"));
      expect(jump()).toBe(100);
    } finally {
      vi.unstubAllGlobals();
      vi.useRealTimers();
      delete (Element.prototype as Partial<Element>).getAnimations;
    }
  });
});

describe("Message", () => {
  it("marks a streaming reply busy and names the assistant avatar", async () => {
    const { container } = render(
      <Message from="assistant" streaming>
        <MessageAvatar />
        <MessageContent>
          <p>Thinking about it</p>
        </MessageContent>
      </Message>,
    );
    const message = container.querySelector('[data-slot="message"]')!;
    expect(message).toHaveAttribute("aria-busy", "true");
    expect(message).toHaveAttribute("data-variant", "flat");
    expect(container.querySelector('[data-slot="message-avatar"]')).toHaveAttribute("data-shape", "soft-burst");
    await expectNoAxeViolations(container);
  });

  it("uses a bubble for the user and copies text", async () => {
    const writeText = mockClipboard();
    const { container } = render(
      <Message from="user">
        <MessageContent>Hello</MessageContent>
        <MessageActions>
          <MessageCopyAction text="Hello" tooltip={false} />
        </MessageActions>
      </Message>,
    );
    expect(container.querySelector('[data-slot="message"]')).toHaveAttribute("data-variant", "bubble");
    await userEvent.click(screen.getByRole("button", { name: "Copy" }));
    expect(writeText).toHaveBeenCalledWith("Hello");
    expect(await screen.findByRole("button", { name: "Copied" })).toBeInTheDocument();
    await expectNoAxeViolations(container);
  });
});

describe("PromptInput", () => {
  function Prompt(props: Partial<React.ComponentProps<typeof PromptInput>>) {
    return (
      <PromptInput onSubmit={() => {}} {...props}>
        <PromptInputAttachments />
        <PromptInputTextarea />
        <PromptInputToolbar>
          <PromptInputTools>
            <PromptInputAttachButton />
          </PromptInputTools>
          <PromptInputSubmit />
        </PromptInputToolbar>
      </PromptInput>
    );
  }

  it("sends on Enter, keeps Shift+Enter for new lines, and clears", async () => {
    const onSubmit = vi.fn();
    const { container } = render(<Prompt onSubmit={onSubmit} />);
    const textarea = screen.getByRole("textbox", { name: "Message" });
    expect(screen.getByRole("button", { name: "Send" })).toBeDisabled();
    await userEvent.type(textarea, "Hello{Shift>}{Enter}{/Shift}there");
    expect(textarea).toHaveValue("Hello\nthere");
    await userEvent.keyboard("{Enter}");
    expect(onSubmit).toHaveBeenCalledWith({ text: "Hello\nthere", files: [] }, expect.anything());
    expect(textarea).toHaveValue("");
    await expectNoAxeViolations(container);
  });

  it("doesn't send while an input method is composing", () => {
    const onSubmit = vi.fn();
    render(<Prompt onSubmit={onSubmit} defaultValue="こんにちは" />);
    fireEvent.keyDown(screen.getByRole("textbox", { name: "Message" }), { key: "Enter", isComposing: true });
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("turns the send button into stop while busy", async () => {
    const onStop = vi.fn();
    const onSubmit = vi.fn();
    render(<Prompt status="streaming" onStop={onStop} onSubmit={onSubmit} defaultValue="More" />);
    await userEvent.type(screen.getByRole("textbox", { name: "Message" }), "{Enter}");
    expect(onSubmit).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Stop" }));
    expect(onStop).toHaveBeenCalledOnce();
  });

  it("attaches accepted files and removes them", async () => {
    const onSubmit = vi.fn();
    const { container } = render(<Prompt accept="image/*" onSubmit={onSubmit} />);
    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    const image = new File(["x"], "cat.png", { type: "image/png" });
    const pdf = new File(["x"], "doc.pdf", { type: "application/pdf" });
    await userEvent.upload(input, [image, pdf], { applyAccept: false });
    const attachments = screen.getByRole("group", { name: "Attachments" });
    expect(within(attachments).getByText("cat.png")).toBeInTheDocument();
    expect(within(attachments).queryByText("doc.pdf")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(onSubmit).toHaveBeenCalledWith({ text: "", files: [image] }, expect.anything());
    expect(screen.queryByRole("group", { name: "Attachments" })).not.toBeInTheDocument();
  });

  it("disables attaching without `accept`", () => {
    render(<Prompt />);
    expect(screen.getByRole("button", { name: "Attach files" })).toBeDisabled();
  });

  it("puts a picked suggestion in the textarea", async () => {
    render(
      <PromptInput onSubmit={() => {}}>
        <PromptSuggestions wrap>
          <PromptSuggestion suggestion="Plan a trip" />
        </PromptSuggestions>
        <PromptInputTextarea />
      </PromptInput>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Plan a trip" }));
    const textarea = screen.getByRole("textbox", { name: "Message" });
    expect(textarea).toHaveValue("Plan a trip");
    expect(textarea).toHaveFocus();
  });
});

describe("ModelSelector", () => {
  const models = [
    { id: "gemini-4-neon", name: "Gemini 4 Neon", description: "Fast multimodal coding", capabilities: ["tools" as const] },
    { id: "claude-opus-5-5", name: "Claude Opus 5.5", group: "Anthropic", capabilities: ["reasoning" as const, "vision" as const] },
  ];

  it("shows the chosen model and lists models by group", async () => {
    const onValueChange = vi.fn();
    const { container } = render(<ModelSelector showDetails models={models} defaultValue="gemini-4-neon" onValueChange={onValueChange} />);
    const trigger = screen.getByRole("combobox", { name: "Model" });
    expect(trigger).toHaveTextContent("Gemini 4 Neon");
    await userEvent.click(trigger);
    const listbox = await screen.findByRole("listbox");
    expect(within(listbox).getByRole("group", { name: "Anthropic" })).toBeInTheDocument();
    const opus = within(listbox).getByRole("option", { name: /Claude Opus 5\.5/ });
    expect(opus).toHaveTextContent("Reasoning, Vision");
    await userEvent.click(opus);
    expect(onValueChange).toHaveBeenCalledWith("claude-opus-5-5", expect.anything());
    await waitFor(() => expect(trigger).toHaveTextContent("Claude Opus 5.5"));
    await expectNoAxeViolations(container);
  });

  it("searches across providers, labels, descriptions and IDs without changing the submitted value", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    const { container } = render(
      <form>
        <ModelSelector showDetails models={models} name="model" defaultValue={models[0]!.id} onValueChange={onValueChange}
          capabilityLabels={{ vision: "Images" }} searchPlaceholder="Find an assistant" />
      </form>,
    );
    const form = container.querySelector("form")!;
    const trigger = screen.getByRole("combobox", { name: "Model" });
    await user.click(trigger);
    const input = await screen.findByRole("combobox", { name: "Find an assistant" });
    await user.type(input, "ANTHROPIC  images");
    expect(screen.getAllByRole("option")).toHaveLength(1);
    expect(screen.getByRole("option")).toHaveTextContent("Claude Opus");
    expect(new FormData(form).get("model")).toBe("gemini-4-neon");
    await user.clear(input);
    await user.type(input, "multimodal gemini-4");
    expect(screen.getByRole("option")).toHaveTextContent("Gemini");
    expect(screen.queryByRole("group", { name: "Anthropic" })).toBeNull();
    expect(onValueChange).not.toHaveBeenCalled();
    await user.clear(input);
    await user.type(input, "opus");
    await user.keyboard("{Enter}");
    await waitFor(() => expect(trigger).toHaveTextContent("Claude Opus"));
    expect(new FormData(form).get("model")).toBe("claude-opus-5-5");
    expect(onValueChange).toHaveBeenCalledOnce();
    await waitFor(() => expect(trigger).toHaveFocus());
  });

  it("combines capability filters with search and clears only transient filters", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<ModelSelector showDetails models={[...models, { id: "shared", name: "Shared", capabilities: ["vision", "tools"] }]}
      value="gemini-4-neon" onValueChange={onValueChange} />);
    const trigger = screen.getByRole("combobox", { name: "Model" });
    await user.click(trigger);
    await user.click(await screen.findByRole("button", { name: "Filter by capability" }));
    const tools = screen.getByRole("button", { name: "Tools" });
    await user.click(tools);
    expect(tools).toHaveAttribute("aria-pressed", "true");
    expect(screen.getAllByRole("option")).toHaveLength(2);
    await user.click(screen.getByRole("button", { name: "Vision" }));
    expect(screen.getByRole("option")).toHaveTextContent("Shared");
    const input = screen.getByRole("combobox", { name: /Search models/ });
    await user.type(input, "wrong");
    expect(screen.getByText("No matching models")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Clear" }));
    expect(input).toHaveFocus();
    expect(input).toHaveValue("");
    expect(screen.getAllByRole("option")).toHaveLength(3);
    await user.click(tools);
    await user.click(input);
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    expect(trigger).toHaveTextContent("Gemini");
    expect(onValueChange).not.toHaveBeenCalled();
    await user.click(trigger);
    expect(await screen.findAllByRole("option")).toHaveLength(3);
    expect(screen.getByRole("button", { name: "Filter by capability" })).toHaveAttribute("aria-expanded", "false");
  });

  it("explains unavailable models and prevents selection by keyboard or pointer", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<ModelSelector models={[...models, { id: "offline", name: "Local", badge: "Private", disabled: true, disabledReason: "Server offline" }]}
      placeholder="Pick one" onValueChange={onValueChange} />);
    const trigger = screen.getByRole("combobox", { name: "Model" });
    trigger.focus();
    await user.keyboard("L");
    expect(onValueChange).not.toHaveBeenCalled();
    expect(trigger).toHaveTextContent("Pick one");
    await user.click(trigger);
    const input = await screen.findByRole("combobox", { name: /Search models/ });
    await user.type(input, "Private");
    const option = screen.getByRole("option");
    expect(option).toHaveAttribute("aria-disabled", "true");
    expect(option).toHaveTextContent("Server offline");
    await user.keyboard("{Enter}");
    await user.click(option);
    expect(onValueChange).not.toHaveBeenCalled();
    expect(trigger).toHaveTextContent("Pick one");
  });

  it("handles an empty catalog and a controlled selection that changes while open", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<ModelSelector models={[]} value={null} emptyMessage="No models configured" />);
    const trigger = screen.getByRole("combobox", { name: "Model" });
    await user.click(trigger);
    expect(await screen.findByText("No models configured")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Filter by capability" })).toBeNull();
    rerender(<ModelSelector models={models} value="claude-opus-5-5" />);
    expect(trigger).toHaveTextContent("Claude Opus");
    expect(screen.getByRole("option", { name: /Claude/ })).toHaveAttribute("aria-selected", "true");
    await expectNoAxeViolations(screen.getByRole("dialog"));
  });

  it("keeps details and filters out of the compact menu by default", async () => {
    render(<ModelSelector models={models} defaultValue={models[0]!.id} />);
    await userEvent.click(screen.getByRole("combobox", { name: "Model" }));
    expect(await screen.findByRole("option", { name: "Gemini 4 Neon" })).toHaveTextContent(/^Gemini 4 Neon$/);
    expect(screen.queryByText("Fast multimodal coding")).toBeNull();
    expect(screen.queryByRole("button", { name: "Filter by capability" })).toBeNull();
  });

  it("submits the supported effort and restores the preference after switching models", async () => {
    const user = userEvent.setup();
    const onEffortChange = vi.fn();
    const { container } = render(
      <form>
        <ModelSelector models={[
          { id: "a", name: "Alpha", efforts: ["low", "high", "max"], defaultEffort: "high" },
          { id: "b", name: "Beta", efforts: ["low", "high"] },
          { id: "c", name: "Gamma" },
        ]} defaultValue="a" name="model" effortName="reasoning" onEffortChange={onEffortChange} />
      </form>,
    );
    const values = () => Object.fromEntries(new FormData(container.querySelector("form")!));
    const effort = () => screen.queryByRole("combobox", { name: "Reasoning effort" });
    const switchTo = async (name: string) => {
      await user.click(screen.getByRole("combobox", { name: "Model" }));
      await user.click(await screen.findByRole("option", { name }));
      await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    };
    expect(effort()).toHaveTextContent("High");
    await user.click(effort()!);
    await user.click(await screen.findByRole("option", { name: "Max" }));
    await waitFor(() => expect(values()).toEqual({ model: "a", reasoning: "max" }));
    await switchTo("Beta");
    expect(effort()).toHaveTextContent("Low");
    expect(values()).toEqual({ model: "b", reasoning: "low" });
    await switchTo("Gamma");
    expect(effort()).toBeNull();
    expect(values()).toEqual({ model: "c" });
    await switchTo("Alpha");
    expect(effort()).toHaveTextContent("Max");
    expect(onEffortChange).toHaveBeenCalledExactlyOnceWith("max");
    await expectNoAxeViolations(container);
  });

  it("supports controlled effort with custom labels and a model-specific fallback", async () => {
    const user = userEvent.setup();
    const onEffortChange = vi.fn();
    const props = {
      models: [{ id: "a", name: "Alpha", efforts: ["low", "high"], defaultEffort: "high" }],
      value: "a", effortLabels: { low: "Light" }, onEffortChange,
    };
    const { rerender } = render(<ModelSelector {...props} effort="max" />);
    const trigger = screen.getByRole("combobox", { name: "Reasoning effort" });
    expect(trigger).toHaveTextContent("High");
    await user.click(trigger);
    await user.click(await screen.findByRole("option", { name: "Light" }));
    expect(onEffortChange).toHaveBeenCalledWith("low");
    expect(trigger).toHaveTextContent("High");
    rerender(<ModelSelector {...props} effort="low" disabled />);
    expect(trigger).toHaveTextContent("Light");
    expect(trigger).toHaveAttribute("data-disabled");
  });
});

describe("VoiceInput", () => {
  it("toggles listening and announces it", async () => {
    const onStart = vi.fn();
    const onStop = vi.fn();
    const { container, rerender } = render(<VoiceInput onStart={onStart} onStop={onStop} />);
    const button = screen.getByRole("button", { name: "Voice input" });
    expect(button).toHaveAttribute("aria-pressed", "false");
    await userEvent.click(button);
    expect(onStart).toHaveBeenCalledOnce();

    rerender(<VoiceInput state="listening" level={0.8} onStart={onStart} onStop={onStop} />);
    expect(button).toHaveAttribute("aria-pressed", "true");
    expect(container).toHaveTextContent("Listening");
    await userEvent.click(button);
    expect(onStop).toHaveBeenCalledOnce();

    rerender(<VoiceInput state="processing" onStart={onStart} onStop={onStop} />);
    expect(button).toHaveAttribute("aria-busy", "true");
    await userEvent.click(button);
    expect(onStart).toHaveBeenCalledOnce();
    await expectNoAxeViolations(container);
  });
});
