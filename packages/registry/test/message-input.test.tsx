import * as React from "react";
import axe from "axe-core";
import { createPortal } from "react-dom";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MentionButton, type MentionSource } from "@/registry/components/mentions";
import { MenuItem } from "@/registry/components/menu";
import { MessageInput, type MessageInputProps, type OutgoingMessage, useMessageInput } from "@/registry/components/message-input";
import { extension, fitsAccept, formatSize } from "@/registry/lib/files";

async function expectNoAxeViolations(container: Element) {
  const result = await axe.run(container, { rules: { "color-contrast": { enabled: false }, region: { enabled: false } } });
  expect(result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(", ")}`)).toEqual([]);
}

const mentions: MentionSource[] = [
  { trigger: "@", label: "People", items: [{ value: "maya", label: "Maya Chen" }, { value: "jonas", label: "Jonas Weber" }] },
  { trigger: "#", label: "Channels", items: [{ value: "garden", label: "garden" }] },
];
const photo = (name = "porch.png") => new File(["x"], name, { type: "image/png" });
const pdf = (name = "tickets.pdf", size = 1) => new File([new Uint8Array(size)], name, { type: "application/pdf" });

function setup(props: Partial<MessageInputProps> = {}) {
  const onSend = vi.fn<(message: OutgoingMessage) => void>();
  const view = render(<MessageInput onSend={onSend} {...props} />);
  const input = screen.getByRole<HTMLTextAreaElement>("textbox");
  const picker = view.container.querySelector<HTMLInputElement>("input[type=file]")!;
  return { user: userEvent.setup({ applyAccept: false }), input, picker, onSend, ...view };
}
const files = () => screen.queryAllByRole("button", { name: /^Remove / }).map((button) => button.getAttribute("aria-label")!.slice(7));
const send = () => screen.getByRole("button", { name: "Send" });

/** A device people touch, or one with a mouse. */
function onTouchScreen() {
  const real = window.matchMedia;
  window.matchMedia = ((query: string) => ({ matches: query.includes("coarse"), addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia;
  return () => void (window.matchMedia = real);
}

describe("writing", () => {
  it("sends with Enter, starts a new line with Shift+Enter, and is empty again", async () => {
    const { user, input, onSend, container } = setup();
    expect(input).toHaveAccessibleName("Message");
    expect(send()).toBeDisabled();
    await user.type(input, "First{Shift>}{Enter}{/Shift}second  ");
    expect(input).toHaveValue("First\nsecond  ");
    await expectNoAxeViolations(container);
    await user.keyboard("{Enter}");
    expect(onSend).toHaveBeenCalledExactlyOnceWith({ text: "First\nsecond", files: [], mentions: [] });
    expect(input).toHaveValue("");
    expect(input).toHaveFocus();
  });

  it("doesn't send nothing, nor in the middle of composing a word", async () => {
    const { user, input, onSend } = setup();
    await user.type(input, "  {Enter}");
    fireEvent.keyDown(input, { key: "Enter", isComposing: true });
    fireEvent.change(input, { target: { value: "にほん" } });
    fireEvent.keyDown(input, { key: "Enter", isComposing: true });
    fireEvent.keyDown(input, { key: "Enter", keyCode: 229 });
    expect(onSend).not.toHaveBeenCalled();
    await user.keyboard("{Enter}");
    expect(onSend).toHaveBeenCalledOnce();
  });

  it("starts a new line with Enter on a touch screen, where the button or Ctrl+Enter sends", async () => {
    const restore = onTouchScreen();
    const { user, input, onSend } = setup();
    await user.type(input, "One{Enter}two");
    expect(input).toHaveValue("One\ntwo");
    expect(input).toHaveAttribute("enterkeyhint", "enter");
    await user.click(send());
    expect(onSend).toHaveBeenLastCalledWith(expect.objectContaining({ text: "One\ntwo" }));
    await user.type(input, "three{Control>}{Enter}{/Control}");
    expect(onSend).toHaveBeenCalledTimes(2);
    restore();
  });

  it("lets `enterSends` decide", async () => {
    const { user, input, onSend } = setup({ enterSends: false });
    await user.type(input, "One{Enter}");
    expect(onSend).not.toHaveBeenCalled();
    await user.keyboard("{Meta>}{Enter}{/Meta}");
    expect(onSend).toHaveBeenCalledOnce();
  });

  it("can be controlled, and empties through onValueChange", async () => {
    function Draft() {
      const [draft, setDraft] = React.useState("Hello");
      return (
        <>
          <MessageInput value={draft} onValueChange={setDraft} onSend={() => {}} />
          <output>{draft}</output>
        </>
      );
    }
    render(<Draft />);
    await userEvent.type(screen.getByRole("textbox"), "!");
    expect(screen.getByText("Hello!", { selector: "output" })).toBeInTheDocument();
    await userEvent.keyboard("{Enter}");
    expect(screen.getByRole("textbox")).toHaveValue("");
  });

  it("gives other props and the ref to the textarea", () => {
    const ref = React.createRef<HTMLTextAreaElement>();
    const { input } = setup({ ref, maxLength: 200, label: "Comment", placeholder: "Add a comment", id: "comment" });
    expect(ref.current).toBe(input);
    expect(input).toHaveAttribute("maxlength", "200");
    expect(input).toHaveAttribute("placeholder", "Add a comment");
    expect(input).toHaveAccessibleName("Comment");
  });

  it("does nothing while disabled", async () => {
    const { user, input, onSend } = setup({ disabled: true, defaultValue: "Hello", voice: true });
    expect(input).toBeDisabled();
    for (const button of screen.getAllByRole("button")) expect(button).toBeDisabled();
    fireEvent.submit(input.form!);
    await user.click(input);
    expect(onSend).not.toHaveBeenCalled();
  });

  it("ignores a form inside a popup of yours", () => {
    const { input, onSend } = setup({
      defaultValue: "Hello",
      tools: <Portal />,
    });
    fireEvent.submit(screen.getByRole("form", { name: "Search emoji" }));
    expect(onSend).not.toHaveBeenCalled();
    expect(input).toHaveValue("Hello");
  });
});

function Portal() {
  const [ready, setReady] = React.useState(false);
  React.useEffect(() => setReady(true), []);
  return ready ? createPortal(<form aria-label="Search emoji" />, document.body) : null;
}

describe("mentions", () => {
  it("lists people, and says who is in the message and where", async () => {
    const { user, input, onSend } = setup({ mentions, defaultValue: "  Thanks " });
    await user.click(input);
    await user.keyboard("{End}@ma");
    await waitFor(() => expect(screen.queryAllByRole("option").map((option) => option.textContent)).toEqual(["Maya Chen"]));
    await user.keyboard("{Enter}");
    expect(onSend).not.toHaveBeenCalled();
    await user.keyboard("for #garden{Enter}");
    const { text, mentions: found } = onSend.mock.lastCall![0];
    expect(text).toBe("Thanks @Maya Chen for #garden");
    // Counted in the text that is sent, without the spaces before it.
    expect(found.map(({ item, start, end }) => [item.value, text.slice(start, end)])).toEqual([["maya", "@Maya Chen"], ["garden", "#garden"]]);
  });

  it("works with a MentionButton among the tools", async () => {
    const { user, input } = setup({ mentions, tools: <MentionButton trigger="@" label="Mention someone" /> });
    await user.click(screen.getByRole("button", { name: "Mention someone" }));
    expect(input).toHaveValue("@");
    expect(await screen.findAllByRole("option")).toHaveLength(2);
  });
});

describe("files", () => {
  it("offers photos and files apart, and sends what was chosen without any text", async () => {
    const { user, picker, onSend, container } = setup();
    const opened = vi.spyOn(picker, "click");
    await user.click(screen.getByRole("button", { name: "Attach" }));
    await user.click(await screen.findByRole("menuitem", { name: "Photos and videos" }));
    expect(opened).toHaveBeenCalledOnce();
    expect(picker.accept).toBe("image/*,video/*");
    await user.click(screen.getByRole("button", { name: "Attach" }));
    await user.click(await screen.findByRole("menuitem", { name: "File" }));
    expect(picker.accept).toBe("");

    await user.upload(picker, [photo(), pdf()]);
    const list = screen.getByRole("list", { name: "Attachments" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(2);
    expect(within(list).getByRole("img", { name: "porch.png" })).toBeInTheDocument();
    expect(within(list).getByText("PDF")).toBeInTheDocument();
    expect(screen.getByText("2 files added")).toHaveAttribute("role", "status");
    await expectNoAxeViolations(container);

    await user.click(send());
    const message = onSend.mock.lastCall![0];
    expect(message.text).toBe("");
    expect(message.files.map(({ name }) => name)).toEqual(["porch.png", "tickets.pdf"]);
    expect(files()).toEqual([]);
  });

  it("goes straight to the picker when there is only one kind", async () => {
    const { user, picker } = setup({ accept: "image/*,.heic" });
    const opened = vi.spyOn(picker, "click");
    await user.click(screen.getByRole("button", { name: "Attach" }));
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(opened).toHaveBeenCalledOnce();
    expect(picker.accept).toBe("image/*,.heic");
  });

  it("splits a list of types between the two", async () => {
    const { user, picker } = setup({ accept: "image/*, .mp4, .pdf, text/plain" });
    vi.spyOn(picker, "click");
    await user.click(screen.getByRole("button", { name: "Attach" }));
    await user.click(await screen.findByRole("menuitem", { name: "Photos and videos" }));
    expect(picker.accept).toBe("image/*,.mp4");
    await user.click(screen.getByRole("button", { name: "Attach" }));
    await user.click(await screen.findByRole("menuitem", { name: "File" }));
    expect(picker.accept).toBe(".pdf,text/plain");
  });

  it("refuses by name what doesn't fit", async () => {
    const { user, picker } = setup({ accept: "image/*,.pdf", maxSize: 1000, maxFiles: 2 });
    await user.upload(picker, [pdf("scan.pdf", 2000), new File(["x"], "notes.md", { type: "text/markdown" }), photo("a.png"), photo("b.png"), photo("c.png")]);
    expect(files()).toEqual(["a.png", "b.png"]);
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("scan.pdf is larger than 1 kB.");
    expect(alert).toHaveTextContent("notes.md can’t be sent here.");
    expect(alert).toHaveTextContent("Only 2 files fit in a message.");
    await user.click(screen.getByRole("button", { name: "Remove a.png" }));
    await waitFor(() => expect(alert).toBeEmptyDOMElement());
  });

  it("swaps the file when only one fits", async () => {
    const { user, picker } = setup({ maxFiles: 1 });
    await user.upload(picker, photo("first.png"));
    await user.upload(picker, photo("second.png"));
    expect(picker.multiple).toBe(false);
    await waitFor(() => expect(files()).toEqual(["second.png"]));
  });

  it("moves the focus on when a file is removed, and to the text after the last", async () => {
    const onFilesChange = vi.fn<(files: File[]) => void>();
    const { user, input, picker } = setup({ onFilesChange });
    await user.upload(picker, [photo("a.png"), photo("b.png"), photo("c.png")]);
    await user.click(screen.getByRole("button", { name: "Remove b.png" }));
    expect(screen.getByRole("button", { name: "Remove c.png" })).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(screen.getByRole("button", { name: "Remove a.png" })).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(input).toHaveFocus();
    expect(onFilesChange.mock.calls.map(([list]) => list.length)).toEqual([3, 2, 1, 0]);
    await waitFor(() => expect(screen.queryByRole("list")).not.toBeInTheDocument());
  });

  it("takes pasted files, but leaves text that brings a picture of itself alone", () => {
    const { input } = setup();
    const paste = (list: File[], text = "") => !fireEvent.paste(input, { clipboardData: { files: list, getData: () => text } });
    expect(paste([photo("image.png")])).toBe(true);
    expect(paste([pdf("plan.pdf")], "/home/maya/plan.pdf")).toBe(true);
    expect(paste([photo("image.png")], "From a document")).toBe(false);
    expect(paste([], "Just text")).toBe(false);
    expect(files()).toEqual(["image.png", "plan.pdf"]);
  });

  it("takes files dropped anywhere in `dropTarget`, and doesn't let the page open them", () => {
    function Chat() {
      const chat = React.useRef<HTMLDivElement>(null);
      return (
        <div>
          <div ref={chat} data-testid="chat">
            <p>Hello</p>
            <MessageInput dropTarget={chat} onSend={() => {}} />
          </div>
          <aside>Elsewhere</aside>
        </div>
      );
    }
    const { container } = render(<Chat />);
    const form = container.querySelector("form")!;
    const dataTransfer = { types: ["Files"], files: [photo()], dropEffect: "" };
    fireEvent.dragEnter(screen.getByText("Hello"), { dataTransfer });
    expect(form).toHaveAttribute("data-dragging");
    fireEvent.dragLeave(screen.getByText("Hello"), { dataTransfer });
    expect(form).not.toHaveAttribute("data-dragging");
    expect(fireEvent.dragOver(screen.getByText("Elsewhere"), { dataTransfer })).toBe(false);
    expect(dataTransfer.dropEffect).toBe("none");
    // Words being dragged are none of its business.
    expect(fireEvent.dragOver(screen.getByText("Hello"), { dataTransfer: { types: ["text/plain"] } })).toBe(true);
    fireEvent.dragEnter(screen.getByText("Hello"), { dataTransfer });
    expect(fireEvent.drop(screen.getByText("Hello"), { dataTransfer })).toBe(false);
    expect(files()).toEqual(["porch.png"]);
    expect(form).not.toHaveAttribute("data-dragging");
  });

  it("leaves attachments out with accept={false}", () => {
    const { container, input } = setup({ accept: false });
    expect(screen.queryByRole("button", { name: "Attach" })).not.toBeInTheDocument();
    expect(container.querySelector("input[type=file]")).toBeNull();
    expect(fireEvent.paste(input, { clipboardData: { files: [photo()], getData: () => "" } })).toBe(true);
  });
});

describe("replying", () => {
  it("shows the message, takes the focus, and Escape or the button stops it", async () => {
    const dismiss = vi.fn();
    const outside = vi.fn();
    function Chat() {
      const [reply, setReply] = React.useState<MessageInputProps["reply"]>(null);
      return (
        <div onKeyDown={outside}>
          <button onClick={() => setReply({ name: "Maya Chen", text: "Who’s cooking?" })}>Reply</button>
          <MessageInput onSend={() => {}} reply={reply} onReplyDismiss={() => (dismiss(), setReply(null))} />
        </div>
      );
    }
    render(<Chat />);
    const user = userEvent.setup();
    expect(screen.getByRole("textbox")).not.toHaveFocus();
    await user.click(screen.getByRole("button", { name: "Reply" }));
    expect(screen.getByText("Who’s cooking?")).toBeInTheDocument();
    expect(screen.getByRole("textbox")).toHaveFocus();
    await user.keyboard("{Escape}");
    expect(dismiss).toHaveBeenCalledOnce();
    // A dialog around it would have closed.
    expect(outside).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByText("Who’s cooking?")).not.toBeInTheDocument());
    await user.keyboard("{Escape}");
    expect(outside).toHaveBeenCalledOnce();
    await user.click(screen.getByRole("button", { name: "Reply" }));
    await user.click(screen.getByRole("button", { name: "Stop replying" }));
    expect(dismiss).toHaveBeenCalledTimes(2);
    expect(screen.getByRole("textbox")).toHaveFocus();
  });

  it("shows the photo that is being answered", async () => {
    const { container } = setup({ reply: { name: "Maya Chen", text: "From the porch.", media: <img src="porch.jpg" alt="Photo" /> } });
    expect(screen.getByRole("img", { name: "Photo" })).toHaveAttribute("src", "porch.jpg");
    await expectNoAxeViolations(container);
  });
});

describe("your own buttons", () => {
  it("reach the text and the files, from the tools and the menu", async () => {
    function Emoji() {
      const { insert } = useMessageInput();
      return <button type="button" onClick={() => insert("🍅")}>Tomato</button>;
    }
    function Camera() {
      const { addFiles } = useMessageInput();
      return <MenuItem onClick={() => addFiles([photo("camera.png")])}>Camera</MenuItem>;
    }
    const { user, input } = setup({ defaultValue: "Look: ", tools: <Emoji />, menu: <Camera /> });
    await user.click(screen.getByRole("button", { name: "Tomato" }));
    expect(input).toHaveValue("Look: 🍅");
    input.setSelectionRange(0, 4);
    await user.click(screen.getByRole("button", { name: "Tomato" }));
    expect(input).toHaveValue("🍅: 🍅");
    await user.click(screen.getByRole("button", { name: "Attach" }));
    await user.click(await screen.findByRole("menuitem", { name: "Camera" }));
    expect(files()).toEqual(["camera.png"]);
  });

  it("need a MessageInput around them", () => {
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    function Lost() {
      useMessageInput();
      return null;
    }
    expect(() => render(<Lost />)).toThrow("inside <MessageInput>");
    quiet.mockRestore();
  });
});

describe("voice messages", () => {
  const stopped = vi.fn();
  const stream = { getTracks: () => [{ stop: stopped }] };
  const getUserMedia = vi.fn();
  class Recorder {
    state = "inactive";
    mimeType = "audio/webm;codecs=opus";
    ondataavailable?: (event: { data: Blob }) => void;
    onstop?: (() => void) | null;
    start() {
      this.state = "recording";
    }
    stop() {
      this.state = "inactive";
      this.ondataavailable?.({ data: new Blob(["sound"]) });
      this.onstop?.();
    }
  }
  beforeEach(() => {
    vi.clearAllMocks();
    getUserMedia.mockResolvedValue(stream);
    vi.stubGlobal("MediaRecorder", Recorder);
    vi.stubGlobal("AudioContext", class {
      createAnalyser = () => ({ fftSize: 0, getByteTimeDomainData: (samples: Uint8Array) => samples.fill(200) });
      createMediaStreamSource = () => ({ connect() {} });
      close = async () => {};
    });
    Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: { getUserMedia } });
  });
  afterEach(() => vi.unstubAllGlobals());
  const wait = (ms: number) => act(() => new Promise((resolve) => setTimeout(resolve, ms)));
  const microphone = () => screen.getByRole("button", { name: "Record a voice message" });

  it("records and sends, with the length and the waveform", async () => {
    const { user, onSend, container } = setup({ voice: true });
    await user.click(microphone());
    expect(await screen.findByRole("timer")).toHaveTextContent("0:00");
    expect(screen.getByText("Recording")).toHaveAttribute("role", "status");
    expect(send()).toHaveFocus();
    await expectNoAxeViolations(container);
    await wait(750);
    await user.keyboard("{Enter}");
    const { voice, ...rest } = onSend.mock.lastCall![0];
    expect(rest).toEqual({ text: "", files: [], mentions: [] });
    expect(voice!.file).toMatchObject({ name: "voice-message.webm", type: "audio/webm", size: 5 });
    expect(voice!.duration).toBeGreaterThan(0.7);
    expect(voice!.levels.length).toBeGreaterThan(4);
    expect(Math.max(...voice!.levels)).toBeGreaterThan(0.5);
    expect(stopped).toHaveBeenCalled();
    expect(microphone()).toHaveFocus();
  });

  it("throws a recording away with Escape, the bin or a double press", async () => {
    const { user, onSend } = setup({ voice: true });
    await user.click(microphone());
    await screen.findByRole("timer");
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("timer")).not.toBeInTheDocument();
    expect(microphone()).toHaveFocus();
    await user.click(microphone());
    await user.click(await screen.findByRole("button", { name: "Discard the recording" }));
    await user.click(microphone());
    await screen.findByRole("timer");
    await user.click(send());
    expect(stopped).toHaveBeenCalledTimes(3);
    expect(onSend).not.toHaveBeenCalled();
  });

  it("gives the button to the text as soon as there is some", async () => {
    const { user, input, onSend } = setup({ voice: true });
    await user.type(input, "Hi");
    await user.click(send());
    expect(onSend).toHaveBeenCalledWith({ text: "Hi", files: [], mentions: [] });
    expect(getUserMedia).not.toHaveBeenCalled();
  });

  it("says so when there is no microphone", async () => {
    getUserMedia.mockRejectedValue(new DOMException("", "NotAllowedError"));
    const { user } = setup({ voice: true });
    await user.click(microphone());
    expect(await screen.findByText(/microphone can’t be used/)).toBeInTheDocument();
    expect(screen.queryByRole("timer")).not.toBeInTheDocument();
  });

  it("lets go of the microphone when the chat is closed", async () => {
    const { user, unmount } = setup({ voice: true });
    await user.click(microphone());
    await screen.findByRole("timer");
    unmount();
    expect(stopped).toHaveBeenCalled();
  });
});

describe("file helpers", () => {
  it("read an accept list", () => {
    expect(fitsAccept(undefined, "video/mp4", "a.mp4")).toBe(true);
    expect(fitsAccept("*", "", "a")).toBe(true);
    expect(fitsAccept("image/*, .PDF", "application/pdf", "Scan.pdf")).toBe(true);
    expect(fitsAccept("image/*,.pdf", "text/plain", "notes.txt")).toBe(false);
    // Still being dragged: the name isn't known yet.
    expect(fitsAccept(".pdf", "application/pdf")).toBe(true);
  });

  it("describe a file", () => {
    expect(formatSize(0)).toBe("0 byte");
    expect(formatSize(2_440_000)).toBe("2.4 MB");
    expect(extension("trip.final.JPeg")).toBe("JPEG");
    expect(extension("README")).toBe("FILE");
  });
});
