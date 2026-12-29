import { type BlockDoc, className } from "./types";

export const aiChatbox: BlockDoc = {
  overview:
    "AI chatbox gives a conversation its own panel, from the first suggested question to answers with sources. Use it when your app supplies the messages and streams replies. For a sidebar with file context, plans and tool approvals, see [AI copilot](/blocks/ai-copilot).",
  features: [
    "Start a new chat from a prompt card or write a question.",
    "Pick a model and, where available, its reasoning effort.",
    "Attach images, PDFs, text, Markdown or JSON files.",
    "Expand the reasoning and read the sources behind an answer.",
    "Stop a reply, copy it, rate it or ask for another version.",
  ],
  usage: `"use client";

import { AiChatboxBlock } from "@/components/expressive/blocks/ai-chatbox";
import { useSupportChat } from "@/lib/support-chat";

export function Support() {
  const chat = useSupportChat();
  return (
    <AiChatboxBlock
      models={[{ id: "support", name: "Support" }]}
      defaultModel="support"
      messages={chat.messages}
      status={chat.status}
      onSend={chat.send}
      onStop={chat.stop}
      onNewChat={chat.clear}
      onRegenerate={chat.retry}
      starters={[{ title: "Orders", description: "Track a delivery", prompt: "Where is my order?" }]}
      suggestions={[]}
    />
  );
}`,
  guides: [
    {
      title: "Stream an answer",
      intro: [
        "With `onSend`, your app adds both messages. Give the answer one id and update its text as chunks arrive. Here `api.stream` yields text and handles uploading the files.",
      ],
      code: `async function send(prompt: { text: string; files: File[]; model: string; effort?: string }) {
  const id = crypto.randomUUID();
  const files = prompt.files.map((file) => file.name);
  setMessages((list) => [
    ...list,
    { id: crypto.randomUUID(), from: "user", text: prompt.text || "See attachments", files },
    { id, from: "assistant", text: "", streaming: true },
  ]);
  setStatus("submitted");
  try {
    for await (const chunk of api.stream(prompt)) {
      setStatus("streaming");
      setMessages((list) => list.map((m) => m.id === id ? { ...m, text: m.text + chunk } : m));
    }
    setStatus("ready");
  } catch {
    setStatus("error");
  } finally {
    setMessages((list) => list.map((m) => m.id === id ? { ...m, streaming: false } : m));
  }
}`,
      tips: ["Use `onStop` to cancel your request and return to `ready`. New chat calls Stop before `onNewChat`."],
    },
    {
      title: "Cite an answer",
      intro: ["Put sources on the answer. Each index appears after the text and again in the list below."],
      code: `const answer: ChatboxMessage = {
  id: "delivery",
  from: "assistant",
  text: "Orders leave the warehouse on weekdays.",
  sources: [{ index: 1, title: "Delivery times", href: "/help/delivery" }],
};`,
    },
  ],
  props: {
    AiChatboxBlock: [
      { name: "title", type: "string", default: "AI Assistant", description: "Panel heading and accessible name." },
      { name: "models", type: "ModelOption[]", default: "DEFAULT_CHATBOX_MODELS", description: "Choices in the prompt bar." },
      { name: "defaultModel", type: "string", default: "gemini-4-carbon", description: "Initial model id. Match it to your list." },
      { name: "model", type: "string", description: "Selected id when controlled." },
      { name: "onModelChange", type: "(modelId: string) => void", description: "A model was picked." },
      { name: "messages", type: "ChatboxMessage[]", description: "The conversation your app renders." },
      { name: "defaultMessages", type: "ChatboxMessage[]", default: "1 sample exchange", description: "Starting conversation when uncontrolled. Pass `[]` for the greeting." },
      { name: "status", type: "\"submitted\" | \"streaming\" | \"ready\" | \"error\"", description: "Controls the conversation and prompt bar. Internal status starts ready." },
      { name: "onSend", type: "({ text, files, model, effort? }) => void", description: "Receives trimmed text, a `File[]`, the model id and optional effort in place of the demo." },
      { name: "onStop", type: "() => void", description: "Cancel the current reply." },
      { name: "onNewChat", type: "() => void", description: "Clear your conversation." },
      { name: "onRegenerate", type: "(messageId: string) => void", description: "Request a replacement for this assistant message." },
      { name: "starters", type: "ChatboxStarter[]", default: "4 sample cards", description: "Cards in an empty chat." },
      { name: "suggestions", type: "string[]", default: "3 sample prompts", description: "Follow-up prompts shown when ready with messages." },
      { name: "placeholder", type: "string", default: "Ask anything, paste an image or drop a file…", description: "Hint in the composer." },
      className,
    ],
    ChatboxMessage: [
      { name: "id", type: "string", description: "Unique across messages." },
      { name: "from", type: "\"user\" | \"assistant\"", description: "Who wrote it." },
      { name: "text", type: "string", description: "Plain text so far." },
      { name: "files", type: "string[]", description: "Attachment names." },
      { name: "reasoning", type: "{ text, streaming?, duration? }", description: "Expandable explanation with time in seconds." },
      { name: "sources", type: "ChatboxSource[]", description: "Citations for the answer." },
      { name: "streaming", type: "boolean", description: "Keep the answer in progress until the last chunk arrives." },
    ],
    ChatboxSource: [
      { name: "index", type: "number", description: "Citation number, unique within the message." },
      { name: "title / href", type: "string", description: "Source name and address." },
      { name: "excerpt", type: "string", description: "A short passage from the source." },
    ],
    ChatboxStarter: [
      { name: "title / description", type: "string", description: "Heading and supporting line on the card." },
      { name: "prompt", type: "string", description: "Sent immediately when the card is picked." },
    ],
    ModelOption: [
      { name: "id / name", type: "string", description: "The id sent with a prompt and the name in the menu." },
      { name: "group / description / badge", type: "string", description: "Group heading, short explanation and extra label." },
      { name: "icon", type: "ReactNode", description: "Mark beside the name." },
      { name: "capabilities", type: "readonly ModelCapability[]", description: "Choose from vision, tools, reasoning, web, files and audio." },
      { name: "efforts", type: "readonly string[]", description: "Available effort levels, lowest first." },
      { name: "defaultEffort", type: "string", description: "Starting level for this model." },
      { name: "disabled", type: "boolean", description: "Keep this model visible but unavailable." },
      { name: "disabledReason", type: "string", description: "Explanation in place of the description." },
    ],
  },
  accessibility: [
    "The title names the chat region.",
    "The conversation uses a log. A separate polite region announces status changes so each word does not need to be read as it arrives.",
    "Helpful and Unhelpful are named toggles that expose their pressed state.",
  ],
  notes: [
    "Models, starters, suggestions and the initial conversation are samples. Without `onSend`, replies come from a timer.",
    "The microphone simulates dictation. Ratings stay in memory. For speech recognition see [Voice assistant](/blocks/voice-assistant).",
    "The panel starts at 38rem tall. Use `className` to fit your layout.",
    "Clicking a card in the Sources list prevents navigation, so links there do not open. Inline citation numbers still open in a new tab.",
  ],
};
