import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import { TeamChatBlock } from "@/registry/components/blocks/team-chat";

async function expectNoAxeViolations(container: Element) {
  const result = await axe.run(container, { rules: { "color-contrast": { enabled: false } } });
  expect(result.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
}

const button = (name: string | RegExp) => screen.getByRole("button", { name });
const field = (name = "Message #morning-show") => screen.getByRole("textbox", { name });
const place = { space: "harbor", channel: "morning-show" };
const outgoing = (text: string) => ({ text, files: [], mentions: [] });

async function remove(user: ReturnType<typeof userEvent.setup>) {
  const row = screen.getByRole("article", { name: /Robin Hale/ });
  await user.hover(row);
  await user.click(within(row).getByRole("button", { name: "More" }));
  await user.click(await screen.findByRole("menuitem", { name: "Delete" }));
  expect(screen.queryByText(/Put me down/)).not.toBeInTheDocument();
}

const desk = { id: "desk", name: "desk", messages: [] };
const lab = { id: "lab", name: "Lab", members: [{ id: "lee", name: "Lee Bell" }], channels: [desk] };
const note = { id: "note", from: "robin", text: "Bring the cable", at: new Date() };

describe("TeamChatBlock", () => {
  it("opens the morning show beside the members and marks the last three messages as new", async () => {
    const { container } = render(<TeamChatBlock />);
    const main = within(screen.getByRole("main", { name: "morning-show" }));
    expect(main.getByText(/the tide did come in twice/)).toBeInTheDocument();
    expect(within(screen.getByRole("region", { name: "Members" })).getByText("Inés Duarte")).toBeInTheDocument();
    const line = main.getByRole("separator", { name: "New" });
    const unread = main.getAllByRole("article").filter((row) => line.compareDocumentPosition(row) & Node.DOCUMENT_POSITION_FOLLOWING);
    expect(unread).toHaveLength(3);
    expect(unread[0]).toHaveTextContent("First shift");
    await expectNoAxeViolations(container);
  });

  it("clears unread channels and moves between neighbours with Alt and the arrows", async () => {
    const user = userEvent.setup();
    render(<TeamChatBlock />);
    await user.click(button(/^newsroom.*unread/));
    expect(button("newsroom")).toBeInTheDocument();
    expect(screen.getByText(/old pier is open/)).toBeInTheDocument();
    await user.keyboard("{Alt>}{ArrowDown}{/Alt}");
    expect(field("Message #schedule")).toBeInTheDocument();
    await user.keyboard("{Alt>}{ArrowUp}{/Alt}");
    expect(field("Message #newsroom")).toBeInTheDocument();
  });

  it("posts as Robin on Enter and clears the draft", async () => {
    const onSend = vi.fn();
    render(<TeamChatBlock onSend={onSend} />);
    await userEvent.type(field(), "All clear{Enter}");
    expect(screen.getByRole("article", { name: /Robin Hale/ })).toHaveTextContent("All clear");
    expect(field()).toHaveValue("");
    expect(onSend).toHaveBeenCalledWith(outgoing("All clear"), place);
  });

  it("retries a failed delivery without duplicating the message", async () => {
    const onSend = vi.fn().mockRejectedValueOnce(new Error("Offline"));
    render(<TeamChatBlock onSend={onSend} />);
    await userEvent.type(field(), "Stand by{Enter}");
    expect(await screen.findByText("Not sent.")).toBeInTheDocument();
    await userEvent.click(button("Try again"));
    expect(onSend).toHaveBeenCalledTimes(2);
    expect(onSend).toHaveBeenLastCalledWith(outgoing("Stand by"), place);
    expect(screen.queryByText("Not sent.")).not.toBeInTheDocument();
    expect(screen.getAllByText("Stand by")).toHaveLength(1);
  });

  it("shares a thread reply with the channel and closes the thread on Escape", async () => {
    const user = userEvent.setup();
    const onSend = vi.fn();
    render(<TeamChatBlock onSend={onSend} />);
    await user.click(button(/4 replies/));
    await user.click(screen.getByRole("checkbox", { name: "Also send to #morning-show" }));
    await user.type(field("Reply"), "I’ll help{Enter}");
    expect(onSend).toHaveBeenCalledWith(outgoing("I’ll help"), { ...place, thread: "steps" });
    expect(onSend).toHaveBeenCalledWith(outgoing("I’ll help"), place);
    expect(screen.getAllByText("I’ll help")).toHaveLength(2);
    expect(button(/5 replies/)).toBeInTheDocument();
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("textbox", { name: "Reply" })).not.toBeInTheDocument());
  });

  it("adds and removes a heart on a message", async () => {
    const onReact = vi.fn();
    render(<TeamChatBlock onReact={onReact} />);
    await userEvent.click(button("Love, 2"));
    expect(onReact).toHaveBeenCalledWith("steps", "love", true);
    expect(button("Love, 3")).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(button("Love, 3"));
    expect(onReact).toHaveBeenLastCalledWith("steps", "love", false);
    expect(button("Love, 2")).toHaveAttribute("aria-pressed", "false");
  });

  it("picks a new reaction from the message toolbar", async () => {
    const user = userEvent.setup();
    const onReact = vi.fn();
    render(<TeamChatBlock onReact={onReact} />);
    const row = screen.getByRole("article", { name: /Kofi Mensah/ });
    await user.hover(row);
    await user.click(within(row).getByRole("button", { name: "Add a reaction" }));
    await user.click(await screen.findByRole("button", { name: "Wow" }));
    expect(onReact).toHaveBeenCalledWith("scouting", "wow", true);
    expect(button("Wow, 1")).toBeInTheDocument();
  });

  it("edits the last message with ArrowUp in an empty draft", async () => {
    const user = userEvent.setup();
    const onEdit = vi.fn();
    render(<TeamChatBlock onEdit={onEdit} />);
    await user.type(field(), "Pier{Enter}{ArrowUp}");
    expect(field("Edit message")).toHaveValue("Pier");
    await user.type(field("Edit message"), " two{Enter}");
    expect(screen.getByText("Pier two")).toBeInTheDocument();
    expect(screen.getByText("(edited)")).toBeInTheDocument();
    expect(onEdit).toHaveBeenCalledWith(expect.any(String), "Pier two");
  });

  it("delays deletion until Undo expires and honours a restored message", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      const onDelete = vi.fn();
      render(<TeamChatBlock defaultChannel="schedule" onDelete={onDelete} />);
      await remove(user);
      await user.click(await screen.findByRole("button", { name: "Undo" }));
      expect(screen.getByText(/Put me down/)).toBeInTheDocument();
      act(() => vi.advanceTimersByTime(8100));
      expect(onDelete).not.toHaveBeenCalled();
      await remove(user);
      expect(onDelete).not.toHaveBeenCalled();
      act(() => vi.advanceTimersByTime(8100));
      expect(onDelete).toHaveBeenCalledExactlyOnceWith("friday");
    } finally {
      vi.useRealTimers();
    }
  });

  it("moves a vote and takes it back on a second press", async () => {
    const onVote = vi.fn();
    render(<TeamChatBlock onVote={onVote} />);
    const first = button(/The foghorn recording/);
    const last = button(/Dead air, with dignity/);
    await userEvent.click(first);
    expect(first).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(last);
    expect(first).toHaveAttribute("aria-pressed", "false");
    expect(last).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(last);
    expect(last).toHaveAttribute("aria-pressed", "false");
    expect(onVote.mock.calls).toEqual([["poll", 0], ["poll", 2], ["poll", null]]);
  });

  it("joins Studio B, mutes the microphone and leaves from the dock", async () => {
    const onJoinRoom = vi.fn(), onLeaveRoom = vi.fn(), onMicrophoneChange = vi.fn();
    render(<TeamChatBlock {...{ onJoinRoom, onLeaveRoom, onMicrophoneChange }} />);
    await userEvent.click(button(/^Studio B/));
    await userEvent.click(button("Join Studio B"));
    expect(onJoinRoom).toHaveBeenCalledWith("studio-b", "harbor");
    const main = within(screen.getByRole("main", { name: "Studio B" }));
    expect(main.getByRole("list", { name: "In Studio B" })).toHaveTextContent("Robin Hale");
    expect(button(/Studio B.*open the room/)).toHaveTextContent(/\d+:\d\d/);
    await userEvent.click(main.getByRole("button", { name: "Mute microphone" }));
    expect(onMicrophoneChange).toHaveBeenCalledWith(false);
    await userEvent.click(button("Leave Studio B"));
    expect(onLeaveRoom).toHaveBeenCalledWith("studio-b", "harbor");
    expect(button("Join Studio B")).toBeInTheDocument();
  });

  it("filters activity and follows a reply into its thread", async () => {
    render(<TeamChatBlock />);
    await userEvent.click(button(/^Activity/));
    expect(button(/the ferry sentence/)).toBeInTheDocument();
    expect(button(/out of breath/)).toBeInTheDocument();
    await userEvent.click(button("Threads"));
    expect(screen.queryByText(/the ferry sentence/)).not.toBeInTheDocument();
    await userEvent.click(button(/out of breath/));
    expect(field("Reply")).toBeInTheDocument();
    expect(screen.getByText("Up.")).toBeInTheDocument();
  });

  it("jumps straight to a person’s direct conversation", async () => {
    const user = userEvent.setup();
    render(<TeamChatBlock />);
    await user.click(button("Jump to…"));
    await user.type(await screen.findByPlaceholderText("Channel, person or message"), "Lena");
    await user.click(await screen.findByRole("option", { name: /Lena Vogt/ }));
    expect(field("Message Lena Vogt")).toBeInTheDocument();
    expect(screen.getByText(/blue mug/)).toBeInTheDocument();
  });

  it("leaves Ctrl+K alone when the shortcut is disabled", () => {
    render(<TeamChatBlock shortcut={null} />);
    expect(fireEvent.keyDown(field(), { key: "k", ctrlKey: true })).toBe(true);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("refuses a taken name and opens the newly named channel", async () => {
    const user = userEvent.setup();
    const onCreateChannel = vi.fn();
    render(<TeamChatBlock onCreateChannel={onCreateChannel} />);
    await user.click(button("New channel in Station"));
    const name = await screen.findByRole("textbox", { name: "Name" });
    await user.type(name, "gear");
    expect(button("Create")).toBeDisabled();
    // A trailing space becomes a hyphen, which is stripped again on submit.
    await user.type(name, " ");
    expect(button("Create")).toBeDisabled();
    await user.clear(name);
    await user.type(name, "Night Shift");
    expect(name).toHaveValue("night-shift");
    await user.click(button("Create"));
    expect(onCreateChannel).toHaveBeenCalledWith(expect.objectContaining({ name: "night-shift" }), "harbor");
    expect(field("Message #night-shift")).toBeInTheDocument();
  });

  it("remembers the open channel in each space", async () => {
    render(<TeamChatBlock />);
    await userEvent.click(button("front-desk"));
    await userEvent.click(button(/^Crag Club/));
    expect(field("Message #weekend")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "front-desk" })).not.toBeInTheDocument();
    await userEvent.click(button(/^Harbor Radio/));
    expect(field("Message #front-desk")).toBeInTheDocument();
  });

  it("uses the supplied identity and space without simulating replies", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      const me = { id: "eve", name: "Eve Ford" };
      const members = [me, { id: "lee", name: "Lee Bell", presence: "online" as const }];
      const spaces = ["Lab", "Office"].map((name) => ({
        id: name.toLowerCase(),
        name,
        members,
        channels: [{ id: "desk", name: "desk", messages: [] }],
      }));
      render(<TeamChatBlock user={me} initialSpaces={spaces} />);
      await user.type(field("Message #desk"), "Hello{Enter}");
      expect(screen.getByRole("article", { name: /Eve Ford/ })).toHaveTextContent("Hello");
      act(() => vi.advanceTimersByTime(2100));
      expect(screen.queryByText(/is typing/)).not.toBeInTheDocument();
      act(() => vi.advanceTimersByTime(2500));
      expect(screen.getAllByRole("article")).toHaveLength(1);
      // A channel with the same ID in another space should have its own history.
      await user.click(button(/^Office/));
      expect(screen.getByRole("navigation", { name: "Office channels" })).toBeInTheDocument();
      expect(screen.queryByText("Hello")).not.toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it("changes presence from the profile menu", async () => {
    const onPresenceChange = vi.fn();
    render(<TeamChatBlock onPresenceChange={onPresenceChange} />);
    await userEvent.click(button(/Robin Hale Active/));
    await userEvent.click(await screen.findByRole("menuitemradio", { name: "Away" }));
    expect(onPresenceChange).toHaveBeenCalledWith("away");
  });
  it("opens Activity without channels and explains when there are no spaces", () => {
    const view = render(<TeamChatBlock initialSpaces={[{ ...lab, channels: [] }]} />);
    expect(screen.getByRole("main", { name: "Activity" })).toBeInTheDocument();
    view.unmount();
    render(<TeamChatBlock initialSpaces={[]} />);
    expect(screen.getByText("No spaces yet")).toBeInTheDocument();
  });

  it.each(["room list", "slash command"])("leaves the previous room once when switching via the %s", async (via) => {
    const user = userEvent.setup();
    const onLeaveRoom = vi.fn(), onJoinRoom = vi.fn();
    render(<TeamChatBlock onLeaveRoom={onLeaveRoom} onJoinRoom={onJoinRoom} />);
    await user.click(button(/^Studio B/));
    await user.click(button("Join Studio B"));
    if (via === "room list") {
      await user.click(button("Green room"));
      await user.click(button("Join Green room"));
    } else {
      await user.click(button(/^morning-show/));
      await user.type(field(), "/join");
      await user.click(await screen.findByRole("option", { name: /Green room/ }));
    }
    expect(onLeaveRoom).toHaveBeenCalledExactlyOnceWith("studio-b", "harbor");
    expect(onJoinRoom.mock.calls).toEqual([["studio-b", "harbor"], ["green-room", "harbor"]]);
  });

  it("keeps rooms with the same ID in different spaces separate", async () => {
    const spaces = ["East", "West"].map((name) => ({ ...lab, id: name, name, rooms: [{ id: "hall", name: name + " hall", people: [] }] }));
    render(<TeamChatBlock initialSpaces={spaces} />);
    await userEvent.click(button("East hall"));
    await userEvent.click(button("Join East hall"));
    await userEvent.click(button("West"));
    await userEvent.click(button("West hall"));
    expect(button("Join West hall")).toBeInTheDocument();
    expect(button("Leave East hall")).toBeInTheDocument();
  });

  it("retries the text of a failed message supplied at startup", async () => {
    const onSend = vi.fn();
    render(<TeamChatBlock onSend={onSend} initialSpaces={[{ ...lab, channels: [{ ...desk, messages: [{ ...note, status: "failed" }] }] }]} />);
    await userEvent.click(button("Try again"));
    expect(onSend).toHaveBeenCalledWith(outgoing(note.text), { space: "lab", channel: "desk" });
  });

  it("restores the prior microphone setting when sound returns", async () => {
    const onMicrophoneChange = vi.fn();
    render(<TeamChatBlock onMicrophoneChange={onMicrophoneChange} />);
    const sound = button("Turn off sound");
    await userEvent.click(sound);
    expect(onMicrophoneChange).toHaveBeenLastCalledWith(false);
    await userEvent.click(sound);
    await userEvent.click(button("Mute microphone"));
    await userEvent.click(sound);
    await userEvent.click(sound);
    expect(onMicrophoneChange.mock.calls).toEqual([[false], [true], [false]]);
  });

  it("keeps attachments when mentioning someone from a profile", async () => {
    const user = userEvent.setup();
    const { container } = render(<TeamChatBlock />);
    await user.upload(container.querySelector<HTMLInputElement>("input[type=file]")!, new File(["x"], "notes.pdf", { type: "application/pdf" }));
    await user.click(button("Kofi Mensah, profile"));
    await user.click(await screen.findByRole("button", { name: "Mention" }));
    expect(field()).toHaveValue("@Kofi Mensah ");
    expect(screen.getByText("notes.pdf")).toBeInTheDocument();
  });

  it("puts mentions from a thread into the reply field", async () => {
    render(<TeamChatBlock />);
    await userEvent.click(button(/4 replies/));
    const thread = within(screen.getByRole("region", { name: "Thread" }));
    await userEvent.click(thread.getAllByRole("button", { name: "Kofi Mensah, profile" })[0]!);
    await userEvent.click(await screen.findByRole("button", { name: "Mention" }));
    expect(field("Reply")).toHaveValue("@Kofi Mensah ");
    expect(field()).toHaveValue("");
  });

  it("counts you in both the header and member list when omitted from the data", () => {
    render(<TeamChatBlock initialSpaces={[lab]} />);
    expect(button("2 members")).toBeInTheDocument();
    const panel = within(screen.getByRole("region", { name: "Members" }));
    expect(panel.getAllByRole("listitem")).toHaveLength(2);
    expect(panel.getByText("Robin Hale")).toBeInTheDocument();
  });

  it("marks the first available message when unread history is longer than the page", () => {
    render(<TeamChatBlock initialSpaces={[{ ...lab, channels: [{ ...desk, unread: 10, messages: [note] }] }]} />);
    const line = screen.getByRole("separator", { name: "New" });
    expect(line.compareDocumentPosition(screen.getByRole("article")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("answers quick sample messages independently in each channel", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<TeamChatBlock />);
      await user.type(field(), "First{Enter}");
      await user.click(button("front-desk"));
      await user.type(field("Message #front-desk"), "Second{Enter}");
      act(() => vi.advanceTimersByTime(4500));
      expect(screen.getByText("I’ll bring the long cable.")).toBeInTheDocument();
      await user.click(button(/^morning-show/));
      expect(screen.getByText("Noted, and underlined.")).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it.each([true, false])("settles a deletion on unmount with Undo set to %s", async (undo) => {
    const user = userEvent.setup();
    const onDelete = vi.fn();
    const view = render(<TeamChatBlock defaultChannel="schedule" onDelete={onDelete} />);
    await remove(user);
    if (undo) await user.click(await screen.findByRole("button", { name: "Undo" }));
    view.unmount();
    expect(onDelete.mock.calls).toEqual(undo ? [] : [["friday"]]);
  });

  it("returns focus and restores the members panel after Escape", async () => {
    const user = userEvent.setup();
    render(<TeamChatBlock />);
    const opener = button(/4 replies/);
    await user.click(opener);
    expect(field("Reply")).toBeInTheDocument();
    await user.keyboard("{Escape}");
    await waitFor(() => expect(opener).toHaveFocus());
    expect(screen.getByRole("region", { name: "Members" })).toBeInTheDocument();
  });

  it("opens message actions with Shift+F10", async () => {
    const user = userEvent.setup();
    render(<TeamChatBlock />);
    act(() => screen.getByRole("article", { name: /Kofi Mensah/ }).focus());
    await user.keyboard("{Shift>}{F10}{/Shift}");
    const sheet = await screen.findByRole("dialog", { name: "Message actions" });
    expect(within(sheet).getByRole("button", { name: "Reply in thread" })).toBeInTheDocument();
  });

  it("keeps element IDs unique when a message also appears in its thread", async () => {
    render(<TeamChatBlock />);
    await userEvent.click(button(/4 replies/));
    expect(field("Reply")).toBeInTheDocument();
    const ids = Array.from(document.querySelectorAll("[id]"), (element) => element.id);
    expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([]);
  });

  it("marks the channel with a draft and restores it on return", async () => {
    const user = userEvent.setup();
    render(<TeamChatBlock />);
    await user.type(field(), "Check the tide");
    await user.click(button("front-desk"));
    const channel = button(/^morning-show/);
    expect(within(channel).getByRole("img", { name: "Draft" })).toBeInTheDocument();
    await user.click(channel);
    expect(field()).toHaveValue("Check the tide");
  });
});
