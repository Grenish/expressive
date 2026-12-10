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
    { id: "fast", name: "Fast", description: "Quick answers", capabilities: ["tools" as const] },
    { id: "deep", name: "Deep", group: "Pro models", capabilities: ["reasoning" as const, "vision" as const] },
  ];

  it("shows the chosen model and lists models by group", async () => {
    const onValueChange = vi.fn();
    render(<ModelSelector models={models} defaultValue="fast" onValueChange={onValueChange} />);
    const trigger = screen.getByRole("combobox", { name: "Model" });
    expect(trigger).toHaveTextContent("Fast");
    await userEvent.click(trigger);
    const listbox = await screen.findByRole("listbox");
    expect(within(listbox).getByRole("group", { name: "Pro models" })).toBeInTheDocument();
    const deep = within(listbox).getByRole("option", { name: /Deep/ });
    expect(deep).toHaveTextContent("Reasoning, Vision");
    await userEvent.click(deep);
    expect(onValueChange).toHaveBeenCalledWith("deep", expect.anything());
    await waitFor(() => expect(trigger).toHaveTextContent("Deep"));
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
