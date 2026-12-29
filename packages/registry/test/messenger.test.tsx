import axe from "axe-core";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { type Chat, type MessengerLive, MessengerBlock, type Person } from "@/registry/components/blocks/messenger";

async function expectNoAxeViolations(container: Element) {
  const result = await axe.run(container, { rules: { "color-contrast": { enabled: false } } });
  expect(result.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
}

function deferred<T = void>() {
  let resolve!: (value: T | PromiseLike<T>) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

const now = Date.UTC(2026, 11, 29, 12, 0);
const me: Person = { id: "me", name: "Robin Aldana", presence: "online" };

function fixture() {
  const people: Person[] = [
    { id: "maya", name: "Maya Chen", phone: "+44 7700 900111", about: "Coffee first", color: "#7a5cf0", shape: "flower", presence: "online" },
    { id: "jonas", name: "Jonas Weber", phone: "+49 30 0000 2222", about: "On the bike", color: "#2f7de1", shape: "gem", presence: "away" },
  ];
  const chats: Chat[] = [
    {
      id: "maya",
      people: ["maya"],
      pinned: true,
      unread: 1,
      messages: [
        { id: "m1", from: "maya", at: now - 30 * 60_000, text: "Meet at nine?" },
        { id: "m2", from: "me", at: now - 25 * 60_000, text: "Nine works.", status: "delivered" },
        { id: "m3", from: "maya", at: now - 10 * 60_000, call: { kind: "video" } },
      ],
    },
    {
      id: "picnic",
      name: "Park picnic",
      icon: "🧺",
      shape: "clover-4",
      color: "#1f9d5b",
      people: ["maya", "jonas"],
      messages: [
        { id: "p1", from: "jonas", at: now - 60 * 60_000, text: "Bringing the blanket." },
        {
          id: "p2",
          from: "maya",
          at: now - 40 * 60_000,
          poll: {
            question: "Which snack?",
            options: [
              { id: "fruit", label: "Fruit", votes: ["jonas"] },
              { id: "cheese", label: "Cheese", votes: ["maya"] },
            ],
          },
        },
        { id: "p3", from: "me", at: now - 20 * 60_000, call: { kind: "voice", seconds: 95 } },
      ],
    },
  ];
  return { me, people, chats };
}

function rail() {
  return screen.getByRole("navigation", { name: "Messenger sidebar" });
}

function openDetails() {
  return screen.getByRole("button", { name: /, details$/ });
}

function chatList(name: "Chats" | "Archive" = "Chats") {
  return screen.getByRole("list", { name });
}

function chatPane(title: string) {
  return screen.getByRole("region", { name: title });
}

describe("MessengerBlock", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  // Duplicate <nav aria-label="Messenger"> landmarks: NavigationRail (line 2304) and NavigationBar (line 2334) are both mounted.
  it("renders the sample with pinned chats, chat list, Lake weekend open, and passes axe", async () => {
    const { container } = render(<MessengerBlock />);

    expect(screen.getByRole("heading", { level: 2, name: "Chats" })).toBeInTheDocument();
    const pinned = screen.getByRole("list", { name: "Pinned" });
    expect(within(pinned).getByRole("button", { name: "Lake weekend" })).toBeInTheDocument();
    expect(within(pinned).getByRole("button", { name: "Amara Okoye, 2 unread" })).toBeInTheDocument();
    expect(within(pinned).getByRole("button", { name: "Mum" })).toBeInTheDocument();

    expect(within(chatList()).getByRole("button", { name: /^Tuesday Brass/ })).toBeInTheDocument();
    const open = chatPane("Lake weekend");
    expect(within(open).getByRole("log", { name: "Lake weekend" })).toBeInTheDocument();
    expect(within(open).getByText("Wasps.")).toBeInTheDocument();

    await expectNoAxeViolations(container);
  });

  it("opens another chat, clears its unread count, and calls onChatChange", async () => {
    const user = userEvent.setup();
    const onChatChange = vi.fn();
    render(<MessengerBlock onChatChange={onChatChange} />);

    const pinned = screen.getByRole("list", { name: "Pinned" });
    await user.click(within(pinned).getByRole("button", { name: "Amara Okoye, 2 unread" }));

    expect(within(chatPane("Amara Okoye")).getByText("Mind the bike.")).toBeInTheDocument();
    expect(onChatChange).toHaveBeenCalledWith(expect.objectContaining({ id: "amara", unread: 0 }), { unread: 0 });
    expect(within(pinned).getByRole("button", { name: "Amara Okoye" })).toBeInTheDocument();
    expect(within(pinned).queryByRole("button", { name: "Amara Okoye, 2 unread" })).not.toBeInTheDocument();
  });

  it("filters chats by Unread, Groups, and Archive", async () => {
    const user = userEvent.setup();
    render(<MessengerBlock />);

    const filters = screen.getByRole("group", { name: "Show" });
    await user.click(within(filters).getByRole("button", { name: /^Unread/ }));
    expect(within(chatList()).getByRole("button", { name: /^Amara Okoye/ })).toBeInTheDocument();
    expect(within(chatList()).getByRole("button", { name: /^Tuesday Brass/ })).toBeInTheDocument();
    expect(within(chatList()).queryByRole("button", { name: /^Oskar Lind/ })).not.toBeInTheDocument();

    await user.click(within(filters).getByRole("button", { name: "Groups" }));
    expect(within(chatList()).getByRole("button", { name: /^Lake weekend/ })).toBeInTheDocument();
    expect(within(chatList()).getByRole("button", { name: /^Tuesday Brass/ })).toBeInTheDocument();
    expect(within(chatList()).queryByRole("button", { name: /^Amara Okoye/ })).not.toBeInTheDocument();

    await user.click(within(filters).getByRole("button", { name: "All" }));
    await user.click(screen.getByRole("button", { name: /^Archive\s*1$/ }));
    expect(screen.getByRole("heading", { level: 2, name: "Archive" })).toBeInTheDocument();
    expect(within(chatList("Archive")).getByRole("button", { name: /^Bea Castellano/ })).toBeInTheDocument();
    expect(within(chatList("Archive")).queryByRole("button", { name: /^Lake weekend/ })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Back to your chats" }));
    expect(screen.getByRole("heading", { level: 2, name: "Chats" })).toBeInTheDocument();
  });

  it("sends a message as Sending and turns to Sent when onSend resolves", async () => {
    const user = userEvent.setup();
    const pending = deferred();
    const onSend = vi.fn(() => pending.promise);
    const data = fixture();
    render(<MessengerBlock {...data} defaultChatId="picnic" onSend={onSend} />);

    const input = screen.getByRole("textbox", { name: "Message" });
    await user.type(input, "See you at noon{Enter}");

    expect(onSend).toHaveBeenCalledOnce();
    expect(onSend).toHaveBeenCalledWith("picnic", expect.objectContaining({ from: "me", text: "See you at noon" }), { files: [] });
    const pane = chatPane("Park picnic");
    expect(within(pane).getByText("See you at noon")).toBeInTheDocument();
    expect(within(pane).getByText("Sending")).toBeInTheDocument();

    await act(async () => {
      pending.resolve();
      await pending.promise;
    });
    expect(await within(pane).findByText("Sent")).toBeInTheDocument();
  });

  it("shows Not sent when onSend rejects and retries on Try again", async () => {
    const user = userEvent.setup();
    const onSend = vi.fn().mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce(undefined);
    const data = fixture();
    render(<MessengerBlock {...data} defaultChatId="picnic" onSend={onSend} />);

    const input = screen.getByRole("textbox", { name: "Message" });
    await user.type(input, "Still coming?{Enter}");

    const pane = chatPane("Park picnic");
    expect(await within(pane).findByText("Not sent")).toBeInTheDocument();

    await user.click(within(pane).getByRole("button", { name: "Try again" }));
    expect(onSend).toHaveBeenCalledTimes(2);
    expect(await within(pane).findByText("Sent")).toBeInTheDocument();
  });

  it("applies live events, preserves status order, and disconnects on unmount", async () => {
    const user = userEvent.setup();
    let live!: MessengerLive;
    const disconnect = vi.fn();
    const data = fixture();
    const { unmount } = render(
      <MessengerBlock
        {...data}
        defaultChatId="picnic"
        connect={(api) => {
          live = api;
          return disconnect;
        }}
      />,
    );

    const pinned = screen.getByRole("list", { name: "Pinned" });
    expect(within(pinned).getByRole("button", { name: "Maya Chen, 1 unread" })).toBeInTheDocument();

    // Incoming message in another chat raises its unread badge.
    act(() => {
      live.message("maya", { id: "m-live", from: "maya", text: "On my way!" });
    });
    expect(within(pinned).getByRole("button", { name: "Maya Chen, 2 unread" })).toBeInTheDocument();

    // Typing shows typing, then a message from the same person replaces it.
    act(() => {
      live.typing("picnic", "jonas", true);
    });
    const pane = chatPane("Park picnic");
    expect(within(pane).getByText("Jonas is typing")).toBeInTheDocument();
    expect(within(pane).getByText("Jonas Weber is typing")).toBeInTheDocument();

    act(() => {
      live.message("picnic", { id: "p-live", from: "jonas", text: "Found a sunny spot." });
    });
    expect(within(pane).getByText("Found a sunny spot.")).toBeInTheDocument();
    expect(within(pane).queryByText("Jonas is typing")).not.toBeInTheDocument();
    expect(within(pane).queryByText("Jonas Weber is typing")).not.toBeInTheDocument();

    // Reactions and person updates reflect live.
    act(() => {
      live.reaction("picnic", "p1", "maya", "love");
      live.person("jonas", { name: "Jonas K." });
    });
    expect(within(pane).getByRole("button", { name: /^Love/ })).toBeInTheDocument();
    expect(within(pane).getAllByText("Jonas K.").length).toBeGreaterThan(0);
    expect(within(pane).queryByText("Jonas Weber")).not.toBeInTheDocument();

    // Status moves forward (delivered -> seen) but never back (seen -> sent).
    await user.click(within(pinned).getByRole("button", { name: /Maya Chen/ }));
    const mayaPane = chatPane("Maya Chen");
    expect(within(mayaPane).getByText("Delivered")).toBeInTheDocument();
    act(() => {
      live.status("maya", "m2", "seen");
    });
    expect(await within(mayaPane).findByText("Seen")).toBeInTheDocument();
    act(() => {
      live.status("maya", "m2", "sent");
      live.status("maya", "m2", "delivered");
    });
    expect(within(mayaPane).getByText("Seen")).toBeInTheDocument();
    expect(within(mayaPane).queryByText("Delivered")).not.toBeInTheDocument();

    unmount();
    expect(disconnect).toHaveBeenCalledOnce();
  });

  it("replies to a message via hover actions and includes replyTo when sending", async () => {
    const user = userEvent.setup();
    const onSend = vi.fn().mockResolvedValue(undefined);
    const data = fixture();
    render(<MessengerBlock {...data} defaultChatId="picnic" onSend={onSend} />);

    const pane = chatPane("Park picnic");
    const bubble = within(pane).getByText("Bringing the blanket.").closest("[data-slot=bubble]")!;
    await user.click(within(bubble as HTMLElement).getByRole("button", { name: "Reply" }));

    expect(screen.getByRole("button", { name: "Stop replying" })).toBeInTheDocument();
    await user.type(screen.getByRole("textbox", { name: "Message" }), "Thanks, I'll bring cups{Enter}");

    expect(onSend).toHaveBeenCalledWith(
      "picnic",
      expect.objectContaining({ replyTo: "p1", text: "Thanks, I'll bring cups" }),
      { files: [] },
    );
  });

  it("moves your vote in a single-choice poll and calls onMessageChange", async () => {
    const user = userEvent.setup();
    const onMessageChange = vi.fn();
    const data = fixture();
    render(<MessengerBlock {...data} defaultChatId="picnic" onMessageChange={onMessageChange} />);

    const poll = screen.getByRole("group", { name: "Which snack?" });
    const fruit = within(poll).getByRole("button", { name: /Fruit/ });
    const cheese = within(poll).getByRole("button", { name: /Cheese/ });

    await user.click(fruit);
    expect(fruit).toHaveAttribute("aria-pressed", "true");
    expect(cheese).toHaveAttribute("aria-pressed", "false");
    expect(onMessageChange).toHaveBeenLastCalledWith(
      "picnic",
      expect.objectContaining({
        id: "p2",
        poll: expect.objectContaining({
          options: [
            { id: "fruit", label: "Fruit", votes: ["jonas", "me"] },
            { id: "cheese", label: "Cheese", votes: ["maya"] },
          ],
        }),
      }),
    );

    await user.click(cheese);
    expect(fruit).toHaveAttribute("aria-pressed", "false");
    expect(cheese).toHaveAttribute("aria-pressed", "true");
    expect(onMessageChange).toHaveBeenLastCalledWith(
      "picnic",
      expect.objectContaining({
        id: "p2",
        poll: expect.objectContaining({
          options: [
            { id: "fruit", label: "Fruit", votes: ["jonas"] },
            { id: "cheese", label: "Cheese", votes: ["maya", "me"] },
          ],
        }),
      }),
    );
  });

  it("validates and creates a poll through the attach menu", async () => {
    const user = userEvent.setup();
    const onSend = vi.fn().mockResolvedValue(undefined);
    const data = fixture();
    render(<MessengerBlock {...data} defaultChatId="picnic" onSend={onSend} />);

    await user.click(screen.getByRole("button", { name: "Attach" }));
    await user.click(await screen.findByRole("menuitem", { name: "Poll" }));

    const dialog = await screen.findByRole("dialog", { name: "New poll" });
    await user.click(within(dialog).getByRole("button", { name: "Send" }));
    expect(within(dialog).getByText("Ask something")).toBeInTheDocument();
    expect(within(dialog).getAllByText("Two answers, at least")).toHaveLength(2);
    expect(onSend).not.toHaveBeenCalled();

    await user.type(within(dialog).getByLabelText("Question"), "What time?");
    await user.type(within(dialog).getByLabelText("Answer 1"), "Noon");
    await user.click(within(dialog).getByRole("button", { name: "Send" }));
    expect(within(dialog).getByText("Two answers, at least")).toBeInTheDocument();
    expect(onSend).not.toHaveBeenCalled();

    await user.type(within(dialog).getByLabelText("Answer 2"), "One");
    await user.click(within(dialog).getByRole("button", { name: "Send" }));

    await waitFor(() => expect(screen.queryByRole("dialog", { name: "New poll" })).not.toBeInTheDocument());
    expect(onSend).toHaveBeenCalledWith(
      "picnic",
      expect.objectContaining({
        poll: {
          question: "What time?",
          multiple: false,
          options: [
            { id: "0", label: "Noon", votes: [] },
            { id: "1", label: "One", votes: [] },
          ],
        },
      }),
      { files: [] },
    );
    expect(screen.getByRole("group", { name: "What time?" })).toBeInTheDocument();
  });

  it("deletes a message with Undo and only calls onMessageDelete after 10 s", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const onMessageDelete = vi.fn();
    const data = fixture();
    render(<MessengerBlock {...data} defaultChatId="picnic" onMessageDelete={onMessageDelete} />);

    const pane = chatPane("Park picnic");
    const deleteViaMenu = async () => {
      const bubble = within(pane).getByText("Bringing the blanket.").closest("[data-slot=bubble]")!;
      await user.click(within(bubble as HTMLElement).getByRole("button", { name: "More" }));
      await user.click(await screen.findByRole("menuitem", { name: "Delete" }));
    };

    // Undo cancels deletion.
    await deleteViaMenu();
    expect(within(pane).queryByText("Bringing the blanket.")).not.toBeInTheDocument();
    await user.click(await screen.findByRole("button", { name: "Undo" }));
    expect(within(pane).getByText("Bringing the blanket.")).toBeInTheDocument();
    act(() => {
      vi.advanceTimersByTime(10_000);
    });
    expect(onMessageDelete).not.toHaveBeenCalled();

    // Without Undo, onMessageDelete fires once 10 s elapse.
    await deleteViaMenu();
    expect(within(pane).queryByText("Bringing the blanket.")).not.toBeInTheDocument();
    act(() => {
      vi.advanceTimersByTime(9_000);
    });
    expect(onMessageDelete).not.toHaveBeenCalled();
    act(() => {
      vi.advanceTimersByTime(1_000);
    });
    expect(onMessageDelete).toHaveBeenCalledExactlyOnceWith("picnic", "p1");
  });

  it("archives a chat from its menu and restores it with Undo", async () => {
    const user = userEvent.setup();
    const data = fixture();
    render(<MessengerBlock {...data} defaultChatId="picnic" />);

    await user.click(screen.getByRole("button", { name: "More for Park picnic" }));
    await user.click(await screen.findByRole("menuitem", { name: "Archive" }));

    expect(screen.queryByRole("list", { name: "Chats" })).not.toBeInTheDocument();
    await user.click(await screen.findByRole("button", { name: "Undo" }));
    expect(within(chatList()).getByRole("button", { name: /^Park picnic/ })).toBeInTheDocument();
  });

  it("validates a new contact including duplicate phone numbers", async () => {
    const user = userEvent.setup();
    const onPersonAdd = vi.fn();
    const data = fixture();
    render(<MessengerBlock {...data} defaultChatId="picnic" onPersonAdd={onPersonAdd} />);

    await user.click(within(rail()).getByRole("button", { name: "Contacts" }));
    await user.click(within(rail()).getByRole("button", { name: "New contact" }));

    const dialog = await screen.findByRole("dialog", { name: "New contact" });
    await user.click(within(dialog).getByRole("button", { name: "Save" }));
    expect(within(dialog).getByText("Enter a name")).toBeInTheDocument();
    expect(within(dialog).getByText("Enter a phone number")).toBeInTheDocument();

    await user.type(within(dialog).getByLabelText("Name"), "Samira Patel");
    await user.type(within(dialog).getByLabelText("Phone"), "+44 7700 900111");
    await user.click(within(dialog).getByRole("button", { name: "Save" }));
    expect(within(dialog).getByText("That’s Maya Chen’s number")).toBeInTheDocument();
    expect(onPersonAdd).not.toHaveBeenCalled();

    const phone = within(dialog).getByLabelText("Phone");
    await user.clear(phone);
    await user.type(phone, "+44 7700 900555");
    await user.click(within(dialog).getByRole("button", { name: "Save" }));

    expect(onPersonAdd).toHaveBeenCalledWith(expect.objectContaining({ name: "Samira Patel", phone: "+44 7700 900555" }));
    expect(await screen.findByRole("heading", { level: 3, name: "Samira Patel" })).toBeInTheDocument();
  });

  it("validates and creates a new group and opens it", async () => {
    const user = userEvent.setup();
    const onChatChange = vi.fn();
    const data = fixture();
    render(<MessengerBlock {...data} defaultChatId="picnic" onChatChange={onChatChange} />);

    await user.click(within(rail()).getByRole("button", { name: "New chat" }));
    const palette = await screen.findByRole("dialog", { name: "New chat" });
    await user.click(within(palette).getByRole("option", { name: "New group" }));

    const dialog = await screen.findByRole("dialog", { name: "New group" });
    await user.click(within(dialog).getByRole("button", { name: "Create" }));
    expect(within(dialog).getByText("Give it a name")).toBeInTheDocument();
    expect(within(dialog).getByText("Choose at least one person")).toBeInTheDocument();

    await user.type(within(dialog).getByLabelText("Name"), "Book club");
    await user.click(within(dialog).getByRole("button", { name: "Create" }));
    expect(within(dialog).getByText("Choose at least one person")).toBeInTheDocument();
    expect(onChatChange).not.toHaveBeenCalled();

    await user.click(within(dialog).getByRole("checkbox", { name: "Maya Chen" }));
    await user.click(within(dialog).getByRole("button", { name: "Create" }));

    await waitFor(() => expect(screen.queryByRole("dialog", { name: "New group" })).not.toBeInTheDocument());
    expect(onChatChange).toHaveBeenCalledWith(expect.objectContaining({ name: "Book club", people: ["maya"] }), expect.objectContaining({ name: "Book club" }));
    expect(within(chatPane("Book club")).getByText("Book club is ready")).toBeInTheDocument();
  });

  it("places a voice call, turns live, aborts on hang up, and leaves a call entry", async () => {
    const user = userEvent.setup();
    const connectCall = deferred<void>();
    let signal!: AbortSignal;
    const onCall = vi.fn((_chat, call: { kind: "voice" | "video"; signal: AbortSignal }) => {
      signal = call.signal;
      return connectCall.promise;
    });
    const data = fixture();
    render(<MessengerBlock {...data} defaultChatId="picnic" onCall={onCall} />);

    const callsBefore = within(chatPane("Park picnic")).getAllByRole("button", { name: /^Call, \d+:\d{2}.*Call back$/ }).length;
    await user.click(screen.getByRole("button", { name: "Voice call" }));
    const dialog = await screen.findByRole("dialog", { name: "Call with Park picnic" });
    expect(within(dialog).getByRole("status")).toHaveTextContent("Calling…");
    expect(onCall).toHaveBeenCalledWith(expect.objectContaining({ id: "picnic" }), expect.objectContaining({ kind: "voice" }));

    await act(async () => {
      connectCall.resolve();
      await connectCall.promise;
    });
    // The timer is there to see, but not read out every second.
    expect(within(dialog).getByText(/^\d+:\d{2}$/)).toBeInTheDocument();
    expect(within(dialog).queryByRole("status")).not.toBeInTheDocument();

    await user.click(within(dialog).getByRole("button", { name: "Hang up" }));
    expect(signal.aborted).toBe(true);
    expect(within(dialog).getByRole("status")).toHaveTextContent("Call ended");
    expect(within(chatPane("Park picnic")).getAllByRole("button", { name: /^Call, \d+:\d{2}.*Call back$/ })).toHaveLength(callsBefore + 1);
  });

  it("keeps an active call as a strip when going back to the chats", async () => {
    const user = userEvent.setup();
    const onCall = vi.fn(() => deferred<void>().promise);
    const data = fixture();
    render(<MessengerBlock {...data} defaultChatId="picnic" onCall={onCall} />);

    await user.click(screen.getByRole("button", { name: "Voice call" }));
    const dialog = await screen.findByRole("dialog", { name: "Call with Park picnic" });
    await user.click(within(dialog).getByRole("button", { name: "Back to the chats" }));

    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Call with Park picnic" })).not.toBeInTheDocument());
    expect(screen.getByRole("button", { name: /Park picnic, Calling…/ })).toBeInTheDocument();
  });

  it("navigates Contacts and Calls sections and filters missed calls", async () => {
    const user = userEvent.setup();
    const data = fixture();
    render(<MessengerBlock {...data} defaultChatId="picnic" />);

    await user.click(within(rail()).getByRole("button", { name: "Contacts" }));
    expect(screen.getByRole("heading", { level: 2, name: "Contacts" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Maya Chen/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Jonas Weber/ })).toBeInTheDocument();

    await user.click(within(rail()).getByRole("button", { name: "Calls" }));
    expect(screen.getByRole("heading", { level: 2, name: "Calls" })).toBeInTheDocument();
    const list = screen.getByRole("list", { name: "Calls" });
    expect(within(list).getByRole("button", { name: /Maya Chen.*Missed/ })).toBeInTheDocument();
    expect(within(list).getByRole("button", { name: /Park picnic.*Outgoing/ })).toBeInTheDocument();

    await user.click(within(screen.getByRole("group", { name: "Show" })).getByRole("button", { name: "Missed" }));
    expect(within(list).getByRole("button", { name: /Maya Chen.*Missed/ })).toBeInTheDocument();
    expect(within(list).queryByRole("button", { name: /Park picnic/ })).not.toBeInTheDocument();
  });

  it("updates chat color, pin, and mute from Details", async () => {
    const user = userEvent.setup();
    const onChatChange = vi.fn();
    const data = fixture();
    render(<MessengerBlock {...data} defaultChatId="picnic" onChatChange={onChatChange} />);

    await user.click(openDetails());
    const sheet = await screen.findByRole("dialog", { name: "Details" });

    await user.click(within(sheet).getByRole("radio", { name: "Coral" }));
    expect(onChatChange).toHaveBeenCalledWith(expect.objectContaining({ id: "picnic", color: "#e8604c" }), { color: "#e8604c" });

    const pin = within(sheet).getByRole("switch", { name: "Pin to the top" });
    await user.click(pin);
    expect(onChatChange).toHaveBeenCalledWith(expect.objectContaining({ id: "picnic", pinned: true }), { pinned: true });
    expect(pin).toBeChecked();

    const mute = within(sheet).getByRole("switch", { name: "Mute" });
    await user.click(mute);
    expect(onChatChange).toHaveBeenCalledWith(expect.objectContaining({ id: "picnic", muted: true }), { muted: true });
    expect(mute).toBeChecked();
  });

  it("shows a typed draft in the list after opening another chat", async () => {
    const user = userEvent.setup();
    const data = fixture();
    render(<MessengerBlock {...data} defaultChatId="picnic" />);

    await user.type(screen.getByRole("textbox", { name: "Message" }), "Bring extra napkins");
    await user.click(within(screen.getByRole("list", { name: "Pinned" })).getByRole("button", { name: /Maya Chen/ }));

    expect(screen.getByRole("button", { name: /Park picnic.*Draft: Bring extra napkins/ })).toBeInTheDocument();
  });

  it("aborts a minimized call, removes the strip, and allows another call when its chat is deleted", async () => {
    const user = userEvent.setup();
    const signals: AbortSignal[] = [];
    const onCall = vi.fn((_chat: Chat, call: { kind: "voice" | "video"; signal: AbortSignal }) => {
      signals.push(call.signal);
      return deferred<void>().promise;
    });
    const data = fixture();
    render(<MessengerBlock {...data} defaultChatId="picnic" onCall={onCall} />);

    await user.click(screen.getByRole("button", { name: "Voice call" }));
    const dialog = await screen.findByRole("dialog", { name: "Call with Park picnic" });
    await user.click(within(dialog).getByRole("button", { name: "Back to the chats" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Call with Park picnic" })).not.toBeInTheDocument());
    expect(screen.getByRole("button", { name: /Park picnic, Calling…/ })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "More for Park picnic" }));
    await user.click(await screen.findByRole("menuitem", { name: "Leave group" }));
    const confirm = await screen.findByRole("alertdialog", { name: "Leave Park picnic?" });
    await user.click(within(confirm).getByRole("button", { name: "Leave" }));

    await waitFor(() => expect(screen.queryByRole("button", { name: /Park picnic, Calling…/ })).not.toBeInTheDocument());
    expect(signals[0]!.aborted).toBe(true);

    await user.click(within(screen.getByRole("list", { name: "Pinned" })).getByRole("button", { name: /Maya Chen/ }));
    await user.click(screen.getByRole("button", { name: "Voice call" }));
    expect(await screen.findByRole("dialog", { name: "Call with Maya Chen" })).toBeInTheDocument();
    expect(onCall).toHaveBeenCalledTimes(2);
    expect(signals[1]!.aborted).toBe(false);
  });

  it("keeps mute and camera choices across minimizing and returning to a call", async () => {
    const user = userEvent.setup();
    const onCall = vi.fn(() => deferred<void>().promise);
    const onCallToggle = vi.fn();
    const data = fixture();
    render(<MessengerBlock {...data} defaultChatId="picnic" onCall={onCall} onCallToggle={onCallToggle} />);

    await user.click(screen.getByRole("button", { name: "Voice call" }));
    const dialog = await screen.findByRole("dialog", { name: "Call with Park picnic" });

    await user.click(within(dialog).getByRole("button", { name: "Mute" }));
    expect(onCallToggle).toHaveBeenNthCalledWith(1, "microphone", false);
    await user.click(within(dialog).getByRole("button", { name: "Camera" }));
    expect(onCallToggle).toHaveBeenNthCalledWith(2, "camera", true);

    await user.click(within(dialog).getByRole("button", { name: "Back to the chats" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Call with Park picnic" })).not.toBeInTheDocument());

    await user.click(screen.getByRole("button", { name: /Park picnic, Calling…/ }));
    const reopened = await screen.findByRole("dialog", { name: "Call with Park picnic" });
    expect(within(reopened).getByRole("button", { name: "Mute" })).toHaveAttribute("aria-pressed", "true");
    expect(within(reopened).getByRole("button", { name: "Camera" })).toHaveAttribute("aria-pressed", "true");
  });

  it("keeps Seen after a late rejection, and retries with status sending without calling onMessageChange", async () => {
    const user = userEvent.setup();
    let live!: MessengerLive;
    const first = deferred<void>();
    const second = deferred<void>();
    const onSend = vi.fn().mockImplementationOnce(() => first.promise).mockImplementationOnce(() => second.promise).mockResolvedValueOnce(undefined);
    const onMessageChange = vi.fn();
    const data = fixture();
    render(
      <MessengerBlock
        {...data}
        defaultChatId="picnic"
        onSend={onSend}
        onMessageChange={onMessageChange}
        connect={(api) => {
          live = api;
        }}
      />,
    );

    const input = screen.getByRole("textbox", { name: "Message" });
    await user.type(input, "Already read{Enter}");
    const firstId = onSend.mock.calls[0]![1].id;
    const pane = chatPane("Park picnic");

    act(() => {
      live.status("picnic", firstId, "seen");
    });
    expect(await within(pane).findByText("Seen")).toBeInTheDocument();

    await act(async () => {
      first.reject(new Error("late timeout"));
      await first.promise.catch(() => {});
    });
    expect(within(pane).getByText("Seen")).toBeInTheDocument();
    expect(within(pane).queryByText("Not sent")).not.toBeInTheDocument();

    // A rejected send before any progress shows Try again and retries without onMessageChange.
    await user.type(input, "Retry me{Enter}");
    const secondId = onSend.mock.calls[1]![1].id;
    await act(async () => {
      second.reject(new Error("offline"));
      await second.promise.catch(() => {});
    });
    expect(await within(pane).findByText("Not sent")).toBeInTheDocument();

    await user.click(within(pane).getByRole("button", { name: "Try again" }));
    expect(onSend).toHaveBeenCalledTimes(3);
    expect(onSend).toHaveBeenLastCalledWith("picnic", expect.objectContaining({ id: secondId, status: "sending" }), { files: [] });
    expect(onMessageChange).not.toHaveBeenCalled();
    expect(await within(pane).findByText("Sent")).toBeInTheDocument();
  });

  it("reports archived and unpinned when archiving a pinned chat commits", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const onChatChange = vi.fn();
    const data = fixture();
    data.chats[0]!.unread = 0;
    render(<MessengerBlock {...data} defaultChatId="maya" onChatChange={onChatChange} />);

    const pane = chatPane("Maya Chen");
    await user.click(within(pane.querySelector("header")!).getByRole("button", { name: "More" }));
    await user.click(await screen.findByRole("menuitem", { name: "Archive" }));
    expect(onChatChange).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(10_000);
    });
    expect(onChatChange).toHaveBeenCalledWith(expect.objectContaining({ id: "maya", archived: true, pinned: false }), { archived: true, pinned: false });
  });

  it("keeps suggested answers visible while someone is typing", () => {
    let live!: MessengerLive;
    const data = fixture();
    data.chats[0]!.messages.push({ id: "m4", from: "maya", at: now - 5 * 60_000, text: "Still on?", answers: ["Yes", "Not today"] });
    render(
      <MessengerBlock
        {...data}
        defaultChatId="maya"
        connect={(api) => {
          live = api;
        }}
      />,
    );

    const pane = chatPane("Maya Chen");
    expect(within(pane).getByRole("button", { name: "Yes" })).toBeInTheDocument();
    expect(within(pane).getByRole("button", { name: "Not today" })).toBeInTheDocument();

    act(() => {
      live.typing("maya", "maya", true);
    });
    expect(within(pane).getByText("Maya is typing")).toBeInTheDocument();
    expect(within(pane).getByRole("button", { name: "Yes" })).toBeInTheDocument();
    expect(within(pane).getByRole("button", { name: "Not today" })).toBeInTheDocument();
  });

  it("keeps the same DOM node on repeated live.typing calls", () => {
    let live!: MessengerLive;
    const data = fixture();
    render(
      <MessengerBlock
        {...data}
        defaultChatId="picnic"
        connect={(api) => {
          live = api;
        }}
      />,
    );

    act(() => {
      live.typing("picnic", "jonas", true);
    });
    const pane = chatPane("Park picnic");
    const first = within(pane).getByText("Jonas Weber is typing").closest("[data-slot=bubble]");
    expect(first).not.toBeNull();

    act(() => {
      live.typing("picnic", "jonas", true);
    });
    const second = within(pane).getByText("Jonas Weber is typing").closest("[data-slot=bubble]");
    expect(second).toBe(first);
  });

  it("sends mentioned person ids when choosing a group mention after @", async () => {
    const user = userEvent.setup();
    const onSend = vi.fn().mockResolvedValue(undefined);
    const data = fixture();
    render(<MessengerBlock {...data} defaultChatId="picnic" onSend={onSend} />);

    const input = screen.getByRole("textbox", { name: "Message" });
    await user.type(input, "Hey @ma");
    const [option] = await screen.findAllByRole("option");
    expect(option).toHaveTextContent(/Maya Chen/);
    await user.click(option!);
    await user.type(input, "ready?{Enter}");

    expect(onSend).toHaveBeenCalledWith(
      "picnic",
      expect.objectContaining({ text: "Hey @Maya Chen ready?", mentions: ["maya"] }),
      { files: [] },
    );
  });

  it("calls onCallEnd with seconds after hanging up a live call, and without seconds when unanswered", async () => {
    const user = userEvent.setup();
    const onCallEnd = vi.fn();
    const data = fixture();

    // Answered call -> seconds is a number.
    const { unmount } = render(<MessengerBlock {...data} defaultChatId="picnic" onCall={async () => {}} onCallEnd={onCallEnd} />);
    await user.click(screen.getByRole("button", { name: "Voice call" }));
    const liveDialog = await screen.findByRole("dialog", { name: "Call with Park picnic" });
    expect(await within(liveDialog).findByText(/^\d+:\d{2}$/)).toBeInTheDocument();
    await user.click(within(liveDialog).getByRole("button", { name: "Hang up" }));

    expect(onCallEnd).toHaveBeenCalledExactlyOnceWith(
      "picnic",
      expect.objectContaining({
        from: "me",
        call: expect.objectContaining({ kind: "voice", seconds: expect.any(Number) }),
      }),
    );
    unmount();

    // Unanswered call -> no seconds.
    onCallEnd.mockClear();
    render(<MessengerBlock {...data} defaultChatId="picnic" onCall={() => deferred<void>().promise} onCallEnd={onCallEnd} />);
    await user.click(screen.getByRole("button", { name: "Voice call" }));
    const ringingDialog = await screen.findByRole("dialog", { name: "Call with Park picnic" });
    expect(within(ringingDialog).getByRole("status")).toHaveTextContent("Calling…");
    await user.click(within(ringingDialog).getByRole("button", { name: "Hang up" }));

    expect(onCallEnd).toHaveBeenCalledExactlyOnceWith(
      "picnic",
      expect.objectContaining({ from: "me", call: { kind: "voice" } }),
    );
    expect(onCallEnd.mock.calls[0]![1].call.seconds).toBeUndefined();
  });

  it("starts a chat and places the call when clicking Call on a contact without a chat", async () => {
    const user = userEvent.setup();
    const onChatChange = vi.fn();
    const onCall = vi.fn(() => deferred<void>().promise);
    const data = fixture();
    data.people.push({ id: "sam", name: "Samira Patel", phone: "+44 7700 900555" });
    render(<MessengerBlock {...data} defaultChatId="picnic" onChatChange={onChatChange} onCall={onCall} />);

    await user.click(within(rail()).getByRole("button", { name: "Contacts" }));
    await user.click(screen.getByRole("button", { name: /Samira Patel/ }));
    await user.click(screen.getByRole("button", { name: "Call" }));

    expect(onChatChange).toHaveBeenCalledWith(expect.objectContaining({ people: ["sam"] }), expect.objectContaining({ people: ["sam"] }));
    expect(onCall).toHaveBeenCalledWith(expect.objectContaining({ people: ["sam"] }), expect.objectContaining({ kind: "voice" }));
    expect(await screen.findByRole("dialog", { name: "Call with Samira Patel" })).toBeInTheDocument();
  });

  it("reports Away and Invisible through onPresenceChange from your own menu", async () => {
    const user = userEvent.setup();
    const onPresenceChange = vi.fn();
    const data = fixture();
    render(<MessengerBlock {...data} defaultChatId="picnic" onPresenceChange={onPresenceChange} />);

    await user.click(screen.getByRole("button", { name: "You, Robin Aldana" }));
    await user.click(await screen.findByRole("menuitemradio", { name: "Away" }));
    expect(onPresenceChange).toHaveBeenLastCalledWith("away");

    // Radio items keep the menu open; choose Invisible from the same menu.
    await user.click(screen.getByRole("menuitemradio", { name: /Invisible/ }));
    expect(onPresenceChange).toHaveBeenLastCalledWith(undefined);
  });

  it("does not match contacts without a phone when searching for 'undefined'", async () => {
    const user = userEvent.setup();
    const data = fixture();
    data.people.push({ id: "nophone", name: "Alex Rivera" });
    render(<MessengerBlock {...data} defaultChatId="picnic" />);

    await user.click(within(rail()).getByRole("button", { name: "Contacts" }));
    expect(screen.getByRole("button", { name: /Alex Rivera/ })).toBeInTheDocument();

    await user.type(screen.getByLabelText("Search contacts"), "undefined");
    expect(screen.queryByRole("button", { name: /Alex Rivera/ })).not.toBeInTheDocument();
    expect(screen.getByText("Nobody by that name")).toBeInTheDocument();
  });
});
