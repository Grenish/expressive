import { type BlockDoc, className } from "./types";

export const messenger: BlockDoc = {
  overview:
    "Messenger is a whole messaging app: chats, groups, calls and contacts. Every chat wears a color scheme of its own, made from one color, and an avatar opens from a circle into its Material shape while that person is online. Use it for people writing to each other. For a team with channels and threads there's [Team chat](/blocks/team-chat), and for talking to an assistant [AI chatbox](/blocks/ai-chatbox).",
  features: [
    "Pinned chats, an unread filter, groups and an archive. Swipe a row for its actions, or open its menu.",
    "Photos, videos, files, voice messages, polls and contact cards, with replies, reactions, mentions and forwarding.",
    "One search for chats, people and everything that was ever said.",
    "A color for every chat, from swatches or a color wheel.",
    "Voice and video calls that keep going while you read other chats.",
    "New contacts and new groups, with a shape for each.",
    "Undo after archiving or deleting, and drafts that wait in the list.",
  ],
  usage: `import { MessengerBlock } from "@/components/expressive/blocks/messenger";
import { api } from "@/lib/api";

export function Messages({ me, people, chats }) {
  return (
    <MessengerBlock
      className="h-dvh"
      me={me}
      people={people}
      chats={chats}
      onSend={(chatId, message, { files, voice }) => api.send(chatId, message, files, voice)}
      onChatChange={(chat, change) => api.updateChat(chat.id, change)}
    />
  );
}`,
  guides: [
    {
      title: "Receive messages",
      intro: [
        "`connect` runs once and gets functions for everything that can come in: messages, typing, delivery, reactions and who is online. Return a function that disconnects.",
      ],
      code: `<MessengerBlock
  chats={chats}
  connect={(live) => {
    const socket = new WebSocket("wss://chat.example.com");
    socket.onmessage = ({ data }) => {
      const event = JSON.parse(data);
      if (event.type === "message") live.message(event.chatId, event.message);
      if (event.type === "typing") live.typing(event.chatId, event.personId, event.on);
      if (event.type === "status") live.status(event.chatId, event.messageId, event.status);
      if (event.type === "presence") live.person(event.personId, { presence: event.presence });
    };
    return () => socket.close();
  }}
/>`,
      tips: [
        "A message with an `id` the chat already has replaces the old one, so you can send edits the same way.",
        "`live.status` never goes back: a late \"delivered\" doesn't undo \"seen\".",
      ],
    },
    {
      title: "Place real calls",
      intro: [
        "Without `onCall`, calls are a sample that connects to nobody. Give it a function that starts the call with your provider. The screen says \"Calling\" until the promise resolves, and plays the stream you return.",
      ],
      code: `<MessengerBlock
  chats={chats}
  onCall={async (chat, { kind, signal }) => {
    const room = await provider.join(chat.id, { video: kind === "video" });
    signal.addEventListener("abort", () => room.leave());
    return room.remoteStream;
  }}
  onCallToggle={(device, on) => provider.setDevice(device, on)}
  onCallEnd={(chatId, entry) => api.saveMessage(chatId, entry)}
/>`,
      tips: ["If the promise rejects, the call ends and the chat notes that nobody answered."],
    },
  ],
  props: {
    MessengerBlock: [
      { name: "me", type: "Person", description: "The person using the app." },
      { name: "people", type: "Person[]", description: "Everyone they know." },
      { name: "chats", type: "Chat[]", description: "The chats to start with. Without them the block shows a sample whose people write back." },
      { name: "defaultChatId", type: "string", default: "the first read chat", description: "The chat that's open first on larger screens. Phones start with the list." },
      { name: "onSend", type: "(chatId, message, { files, voice }) => void | Promise", description: "Send a message. It counts as sent once the promise resolves. If it rejects, the message says so and offers to try again. `files` and `voice` are what to upload." },
      { name: "connect", type: "(live: MessengerLive) => void | (() => void)", description: "Called once, with functions for what comes in. Return a function that disconnects." },
      { name: "onCall", type: "(chat, { kind, signal }) => Promise<MediaStream | void>", description: "Place a call. `signal` aborts when the person hangs up." },
      { name: "onCallEnd", type: "(chatId, message) => void", description: "A call is over. `message` is what the chat remembers of it." },
      { name: "onCallToggle", type: '(device: "microphone" | "camera", on: boolean) => void', description: "The microphone or camera was turned on or off during a call." },
      { name: "onChatChange", type: "(chat: Chat, change: Partial<Chat>) => void", description: "A chat was started, read, pinned, muted, archived or recolored. `change` holds only what's new." },
      { name: "onChatDelete", type: "(chatId: string) => void", description: "A chat was deleted, or a group left. Called once Undo is no longer offered." },
      { name: "onMessageChange", type: "(chatId, message) => void", description: "The person reacted or voted." },
      { name: "onMessageDelete", type: "(chatId, messageId) => void", description: "A message was deleted. Called once Undo is no longer offered." },
      { name: "onPersonAdd", type: "(person: Person) => void", description: "A contact was added." },
      { name: "onPresenceChange", type: "(presence) => void", description: "The person chose to be online, away or, with `undefined`, invisible." },
      className,
    ],
    Chat: [
      { name: "id", type: "string", description: "Unique among the chats." },
      { name: "people", type: "string[]", description: "The ids of everyone in it but you." },
      { name: "name", type: "string", description: "A name makes it a group." },
      { name: "icon", type: "string", description: "A group's emoji or initials." },
      { name: "shape", type: "MaterialShapeName", description: "A group's [shape](/docs/shape)." },
      { name: "color", type: "string", description: "The color this chat wears. Otherwise it's the person's." },
      { name: "messages", type: "ChatMessage[]", description: "From the oldest to the newest." },
      { name: "unread", type: "number", description: "How many messages are new." },
      { name: "pinned / muted / archived", type: "boolean", description: "Where the chat is, and whether it makes itself heard." },
      { name: "draft", type: "string", description: "What was typed and not sent." },
    ],
    ChatMessage: [
      { name: "id", type: "string", description: "Unique within the chat." },
      { name: "from", type: "string", description: "The id of who wrote it." },
      { name: "at", type: "number", description: "When, in milliseconds since 1970." },
      { name: "text", type: "string", description: "Links and mentions in it are recognized." },
      { name: "mentions", type: "string[]", description: "The ids of everyone the text mentions." },
      { name: "media", type: "{ src, alt, type?, thumbnail? }[]", description: "Photos and videos." },
      { name: "files", type: "{ name, size, url? }[]", description: "Other files, with their size in bytes." },
      { name: "voice", type: "{ src, duration, levels }", description: "A recording. `src` can be a function that fetches its address when it's played." },
      { name: "poll", type: "{ question, options, multiple? }", description: "Each option has `id`, `label` and the ids of who voted for it in `votes`." },
      { name: "contact", type: "string", description: "The id of a person, passed on as a card." },
      { name: "call", type: "{ kind, seconds? }", description: "A call. Without `seconds` nobody picked up." },
      { name: "note", type: "string", description: "Something that happened, such as someone joining. Shown between the messages." },
      { name: "answers", type: "string[]", description: "Answers to press while this is the last message." },
      { name: "replyTo", type: "string", description: "The id of the message it answers." },
      { name: "forwarded", type: "boolean", description: "Says so above the text." },
      { name: "reactions", type: "Record<string, string>", description: "Who reacted, and with what: `{ maya: \"love\" }`." },
      { name: "status", type: '"sending" | "sent" | "delivered" | "seen" | "failed"', description: "For your own messages." },
    ],
    Person: [
      { name: "id", type: "string", description: "Used in chats and messages." },
      { name: "name", type: "string", description: "Their initials are shown when there's no photo." },
      { name: "color", type: "string", description: "Any color. Their avatar and the chat with them get a whole scheme from it." },
      { name: "shape", type: "MaterialShapeName", description: "The shape their avatar opens into while they're online." },
      { name: "photo", type: "string", description: "The address of a picture." },
      { name: "about / phone", type: "string", description: "Shown in their details." },
      { name: "presence", type: '"online" | "away" | number', description: "A number is when they were last seen, in milliseconds since 1970." },
    ],
    MessengerLive: [
      { name: "message", type: "(chatId, message) => void", description: "A new message, or a new version of one. Without `at` it's from now." },
      { name: "typing", type: "(chatId, personId, on) => void", description: "Someone started or stopped typing. Their message replaces the dots." },
      { name: "status", type: "(chatId, messageId, status) => void", description: "One of your messages was delivered or seen." },
      { name: "reaction", type: "(chatId, messageId, personId, reaction | null) => void", description: "Someone reacted, or took it back." },
      { name: "person", type: "(id, change) => void", description: "Someone came online or changed their name. An unknown id with a name adds them." },
      { name: "chat", type: "(chat: Chat) => void", description: "A chat someone else started or changed." },
    ],
  },
  accessibility: [
    "The lists are lists and every chat is a button, so arrow through them with a screen reader or Tab. Everything behind a swipe is also in the chat's menu.",
    "New messages are read out in the open chat. Who is typing, sent and failed messages have words, not only icons.",
    "A call moves the focus to Hang up and gives it back afterwards. Escape goes back to the chats without hanging up.",
    "The people in a group are named above their messages, so color never says it alone.",
    "With reduced motion, shapes change at once and nothing travels.",
  ],
  notes: [
    "The block keeps its own copy of the chats and tells you what changed. Changing `chats` later doesn't update it: use `connect`.",
    "The sample people live in `messenger-demo.ts`. Once you pass your own data, delete that file and the lines that import it.",
    "Give it a height, such as `h-dvh`. It picks its layout from its own width, so it also fits in a panel.",
  ],
};
