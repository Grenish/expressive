import { type BlockDoc, className } from "./types";

export const teamChat: BlockDoc = {
  overview:
    "Team chat organizes a team or community into spaces with channels, threads, direct messages and voice rooms. Use it when a conversation belongs to a shared project and people need to catch up across channels. For a personal inbox with contacts and calls, use [Messenger](/blocks/messenger).",
  features: [
    "Switch spaces and return to the last channel you had open in each.",
    "Create channels, mute them and find mentions, replies, reactions or saved messages in Activity.",
    "Jump to people, channels and rooms. Type three characters to search messages and replies too.",
    "Mention teammates, attach files and keep a separate draft for each channel and thread.",
    "Reply in a thread and optionally share the reply with the channel.",
    "React, change a vote, pin a message, edit your own posts or undo a deletion.",
    "Join a voice room and stay in it while reading other channels.",
  ],
  usage: `"use client";

import { TeamChatBlock, type TeamMember, type TeamSpace } from "@/components/expressive/blocks/team-chat";
import { api } from "@/lib/api";

export function Team({ me, spaces }: { me: TeamMember; spaces: TeamSpace[] }) {
  return (
    <TeamChatBlock
      user={me}
      initialSpaces={spaces}
      onSend={(message, place) => api.postMessage(place, message)}
      onReact={(id, reaction, on) => api.react(id, reaction, on)}
      onVote={(id, option) => api.vote(id, option)}
      onCreateChannel={(channel, space) => api.createChannel(space, channel)}
    />
  );
}`,
  guides: [
    {
      title: "Deliver a reply with attachments",
      intro: [
        "The message appears straight away. Return a promise that resolves after delivery. Reject it to show Not sent and offer Try again on the same row.",
      ],
      code: `<TeamChatBlock
  user={me}
  initialSpaces={spaces}
  onSend={async ({ text, files, mentions }, place) => {
    const body = new FormData();
    body.set("place", JSON.stringify(place));
    body.set("text", text);
    body.set("mentions", JSON.stringify(mentions.map(({ item }) => item.value)));
    for (const file of files) body.append("files", file);
    const response = await fetch("/api/messages", { method: "POST", body });
    if (!response.ok) throw new Error("Delivery failed");
  }}
/>`,
      tips: [
        "`place.thread` is the parent message id. Also send to the channel makes a second call without it.",
        "A retry in this session keeps the original files. A failed message loaded from `initialSpaces` can only retry its text and mentions.",
      ],
    },
    {
      title: "Connect a voice room",
      intro: ["Your call provider handles audio. Use both ids to join a room, since two spaces can have rooms with the same id. Pass a fresh set of levels a few times a second."],
      code: `<TeamChatBlock
  user={me}
  initialSpaces={spaces}
  onJoinRoom={(room, space) => calls.join(space, room)}
  onLeaveRoom={(room, space) => calls.leave(space, room)}
  onMicrophoneChange={(on) => calls.setMicrophone(on)}
  voiceLevels={levels}
/>`,
      tips: ["For example, `{ maya: 0.7, lee: 0 }` lights up Maya's tile. Muted members stay quiet in the display."],
    },
  ],
  props: {
    TeamChatBlock: [
      { name: "user", type: "TeamMember", default: "built-in sample user", description: "The current person. Their id identifies their messages." },
      { name: "initialSpaces", type: "TeamSpace[]", description: "Starting data. Omit for the interactive sample or pass `[]` for No spaces yet." },
      { name: "defaultSpace", type: "string", description: "First space to open. Falls back to the first in the list." },
      { name: "defaultChannel", type: "string", description: "Channel to open on first visit. Falls back to the first channel, then Activity." },
      { name: "onSend", type: "(message: OutgoingMessage, place: TeamPlace) => void | Promise<void>", description: "Deliver a post or a reply." },
      { name: "onReact", type: "(messageId, reaction: ReactionName, on: boolean) => void", description: "A reaction was added or removed." },
      { name: "onEdit", type: "(messageId, text: string) => void", description: "Save the revised text." },
      { name: "onDelete", type: "(messageId: string) => void", description: "Runs once Undo expires or the block unmounts with the deletion pending." },
      { name: "onVote", type: "(messageId, option: number | null) => void", description: "Zero-based choice, or `null` to take a vote back." },
      { name: "onCreateChannel", type: "({ id, name, topic?, private? }, space: string) => void", description: "A channel was created with a local id." },
      { name: "onJoinRoom / onLeaveRoom", type: "(room: string, space: string) => void", description: "Connect or disconnect audio for these ids." },
      { name: "onMicrophoneChange", type: "(on: boolean) => void", description: "The local microphone setting changed." },
      { name: "onPresenceChange", type: "(presence: TeamPresence) => void", description: "The person changed their availability." },
      { name: "voiceLevels", type: "Record<string, number>", description: "Volume from 0 to 1 by member id." },
      { name: "shortcut", type: "string | null", default: "mod+k", description: "Opens Jump to. Pass `null` if your app uses the shortcut." },
      { name: "locale", type: "string", default: "en-GB", description: "Formats dates and times." },
      className,
    ],
    TeamSpace: [
      { name: "id / name", type: "string", description: "Unique space id and name. The rail uses its initials." },
      { name: "shape", type: "MaterialShapeName", default: "cookie-9", description: "[Shape](/docs/shape) of the active space." },
      { name: "members", type: "TeamMember[]", description: "People and apps in this space." },
      { name: "channels", type: "TeamChannel[]", description: "Channels and direct conversations in display order." },
      { name: "rooms", type: "TeamRoom[]", description: "Voice rooms in this space." },
    ],
    TeamMember: [
      { name: "id / name", type: "string", description: "Member id and display name." },
      { name: "avatarSrc", type: "string", description: "Picture address." },
      { name: "role / status", type: "string", description: "Job or team and a personal status line." },
      { name: "color", type: "AvatarProps[\"color\"]", description: "Avatar color. Also colors the name when a role is present." },
      { name: "presence", type: "\"online\" | \"away\" | \"busy\" | \"offline\"", description: "Availability. Defaults to online for you and offline for others." },
      { name: "timeZone", type: "string", description: "IANA name such as `Europe/Lisbon` for the profile clock." },
      { name: "app", type: "boolean", description: "Show this account under Apps." },
    ],
    TeamChannel: [
      { name: "id / name", type: "string", description: "Id within the space and name without the hash." },
      { name: "section", type: "string", default: "Channels", description: "Heading in the channel list." },
      { name: "topic", type: "string", description: "Description under the channel name." },
      { name: "private", type: "boolean", description: "Show a lock beside the name." },
      { name: "direct", type: "string", description: "The other member's id makes this a direct conversation." },
      { name: "messages", type: "TeamMessage[]", description: "Oldest first." },
      { name: "unread", type: "number", description: "How many of the latest messages are new." },
      { name: "muted", type: "boolean", description: "Suppress unread and mention indicators." },
    ],
    TeamMessage: [
      { name: "id", type: "string", description: "Use distinct ids for messages and replies." },
      { name: "from", type: "string", description: "Author's member id." },
      { name: "at", type: "Date | string", description: "Time sent, as a Date or a date string such as an ISO timestamp." },
      { name: "text", type: "string", description: "Supports links, mentions, inline code and bold text." },
      { name: "media", type: "{ src, alt, type?, thumbnail? }[]", description: "Gallery items. Set `type` to `\"video\"` for a clip." },
      { name: "files", type: "{ name, size, url? }[]", description: "Downloads with sizes in bytes." },
      { name: "code", type: "{ code, title?, language? }", description: "A separate code block." },
      { name: "poll", type: "TeamPoll", description: "A question with one vote per member." },
      { name: "content", type: "ReactNode", description: "Extra content such as an app card." },
      { name: "reactions", type: "Partial<Record<ReactionName, string[]>>", description: "Member ids grouped by reaction." },
      { name: "replies", type: "TeamMessage[]", description: "One level of thread replies." },
      { name: "edited / pinned / saved", type: "boolean", description: "Mark an edit, pin to the channel or keep in Saved." },
      { name: "notice", type: "boolean", description: "Show an event as the author's name followed by the text." },
      { name: "status", type: "\"sending\" | \"failed\"", description: "Omit for delivered messages." },
    ],
    TeamPoll: [
      { name: "question", type: "string", description: "Shown above the choices." },
      { name: "options", type: "{ label: string; votes: string[] }[]", description: "Each choice and the ids of members who chose it." },
    ],
    TeamRoom: [
      { name: "id / name", type: "string", description: "Room id within the space and visible name." },
      { name: "people / muted", type: "string[]", description: "Member ids in the room and the subset with microphones off." },
      { name: "live", type: "boolean", description: "Show Live while the room has people in it." },
    ],
    TeamPlace: [
      { name: "space / channel", type: "string", description: "Ids of the destination space and channel." },
      { name: "thread", type: "string", description: "Parent message id for a reply." },
    ],
    OutgoingMessage: [
      { name: "text", type: "string", description: "Message with the outer whitespace removed." },
      { name: "files", type: "File[]", description: "Original files to upload." },
      { name: "mentions", type: "Mention[]", description: "Matches in the text, including each trigger, item and position." },
    ],
  },
  accessibility: [
    "Spaces and channels have named navigation regions. Unread indicators include text.",
    "Alt with Up or Down changes channels. Up and Down on a focused message move between messages.",
    "Shift+F10 opens message actions. On touch, hold the message.",
    "Escape inside a thread closes it and returns focus to the opener when it is still present.",
    "Poll choices and reactions report their pressed state. Failed delivery appears as an alert.",
  ],
  notes: [
    "The block starts with a copy of your data. There is no incoming message subscription. Drafts, pins, saved messages, mute settings and Mark all as read stay in memory.",
    "Supply both `user` and `initialSpaces` to replace the sample. Check membership and access on your server before sending private channels to the browser.",
    "The block starts at `h-dvh`. Give it a smaller height in a panel. Its own width determines how many columns fit.",
  ],
};
