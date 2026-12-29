import { type BlockDoc, className } from "./types";

export const voiceAssistant: BlockDoc = {
  overview:
    "Voice assistant lets someone speak or type a question, read the answer and hear it aloud. Use it when people need to switch between listening and reading in the same conversation. For file attachments and cited answers, use [AI chatbox](/blocks/ai-chatbox).",
  features: [
    "Start with a suggestion, type a message or turn on the microphone.",
    "Read live captions while speaking and tap to finish.",
    "Stop a request or interrupt a spoken answer.",
    "Turn spoken replies off and replay an earlier answer when someone wants to hear it.",
    "Copy the transcript or clear it after confirming.",
    "Edit and retry a question if the request fails.",
  ],
  usage: `"use client";

import { VoiceAssistantBlock } from "@/components/expressive/blocks/voice-assistant";

export function Guide() {
  return (
    <VoiceAssistantBlock
      name="Guide"
      suggestions={["What's on today?", "Where is the entrance?"]}
      onRequest={async (messages, signal) => {
        const response = await fetch("/api/guide", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(messages),
          signal,
        });
        if (!response.ok) throw new Error("Request failed");
        return response.text();
      }}
    />
  );
}`,
  guides: [
    {
      title: "Play your own recording",
      intro: ["Return the words along with an audio address. The words stay available for captions and copying even if playback fails."],
      code: `<VoiceAssistantBlock
  onRequest={async (messages, signal) => {
    const reply = await api.narrate(messages, { signal });
    return { text: reply.transcript, audioUrl: reply.url };
  }}
/>`,
      tips: ["Use a recording the browser can decode. A different origin must allow CORS. Keep the URL available for Replay. If loading or decoding fails, playback falls back to device speech."],
    },
    {
      title: "Cancel a request",
      intro: ["Pass the signal to your client as in the example above. Stop, switching to text during a request and unmounting abort it. The block ignores late answers."],
      tips: ["A rejected request or an empty answer puts the question back in the text field for another try."],
    },
  ],
  props: {
    VoiceAssistantBlock: [
      { name: "name", type: "string", default: "Sona", description: "Heading and speaker name in the transcript." },
      { name: "lang", type: "string", default: "en-US", description: "Language for recognition and device speech." },
      { name: "defaultMessages", type: "readonly VoiceTurn[]", default: "[]", description: "Conversation to start with, oldest first." },
      { name: "suggestions", type: "readonly string[]", default: "Plan my day, Tell me a story, Surprise me", description: "Questions to send from the greeting." },
      { name: "defaultSpeak", type: "boolean", default: "true", description: "Play incoming answers aloud to start with." },
      { name: "demoVoiceUrl", type: "string | null", default: "https://expressive.grenishrai.pro/sona", description: "Folder of sample recordings. Pass `null` for device speech in the demo." },
      { name: "onRequest", type: "(messages: readonly VoiceTurn[], signal: AbortSignal) => string | VoiceReply | Promise<string | VoiceReply>", description: "The history includes the new question. Return a string for device speech or a VoiceReply." },
      className,
    ],
    VoiceTurn: [
      { name: "role", type: "\"user\" | \"assistant\"", description: "Who spoke." },
      { name: "text", type: "string", description: "Words shown and copied." },
      { name: "audioUrl", type: "string", description: "Optional recording for replay." },
    ],
    VoiceReply: [
      { name: "text", type: "string", description: "Required even with a recording." },
      { name: "audioUrl", type: "string", description: "Optional address of the spoken answer." },
    ],
  },
  accessibility: [
    "The microphone waits for a button press. If access is denied or recognition is unavailable, the text field opens and takes focus.",
    "The caption is a polite status region. Live announcements turn off during playback.",
    "Escape stops the current activity first. When idle it closes the transcript, then leaves typing mode.",
    "Transcript and Spoken replies expose their pressed state. Errors use `role=\"alert\"`.",
  ],
  notes: [
    "Without `onRequest` the block uses sample answers and recordings. Only final speech results go into a request.",
    "The transcript lives in memory. `defaultMessages` is read once.",
    "The minimum height is 40rem. On narrow panels the transcript takes the place of the orb.",
  ],
};
