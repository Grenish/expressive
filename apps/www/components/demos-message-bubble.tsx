"use client";

import * as React from "react";
import { ArrowBendUpLeftIcon, ArrowUpIcon, ImageIcon, XIcon } from "@phosphor-icons/react/ssr";
import { Avatar, AvatarGroup, type AvatarProps } from "@/registry/components/avatar";
import { Button } from "@/registry/components/button";
import { Conversation, ConversationScrollButton } from "@/registry/components/conversation";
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
  type BubbleStatusProps,
  BubbleThread,
} from "@/registry/components/message-bubble";
import { Hedgerow } from "@/registry/components/shaders/hedgerow";
import { TextField } from "@/registry/components/text-field";

export function MessageBubbleDemo() {
  return (
    <div className="@container flex w-full max-w-3xl flex-col gap-10">
      <GroupChat />
      <div className="grid items-start gap-x-12 gap-y-10 @2xl:grid-cols-2">
        <Shop />
        <Train />
      </div>
    </div>
  );
}

const people = {
  maya: { name: "Maya Chen", color: "tertiary" },
  jonas: { name: "Jonas Weber", color: "primary" },
  me: { name: "You", color: "secondary" },
} satisfies Record<string, { name: string; color: AvatarProps["color"] }>;

interface Chat {
  id: number;
  from: keyof typeof people;
  time: string;
  text?: string;
  photo?: boolean;
  typing?: boolean;
  replyTo?: number;
  others?: Record<string, number>;
  mine?: string | null;
  status?: BubbleStatusProps["status"];
}

const history: Chat[] = [
  { id: 1, from: "maya", time: "17:48", text: "We have the cabin until Sunday." },
  { id: 2, from: "maya", time: "17:48", photo: true, text: "This is what you see from the porch.", others: { love: 2, wow: 1 } },
  { id: 3, from: "me", time: "17:52", text: "Leaving now." },
  { id: 4, from: "me", time: "17:52", text: "Who’s cooking tonight?", status: "seen" },
  { id: 5, from: "jonas", time: "17:55", text: "Not me. Remember the risotto.", replyTo: 4, others: { laugh: 1 }, mine: "laugh" },
];

/** What they write back, in turn, and what the other one thinks of yours. */
const answers: { from: "maya" | "jonas"; text: string; reaction?: string }[] = [
  { from: "maya", text: "Bring a torch. The light on the porch is out, and the path is steeper than it looks.", reaction: "like" },
  { from: "jonas", text: "👀" },
  { from: "jonas", text: "I’ll make breakfast instead. Nobody can ruin eggs.", reaction: "laugh" },
  { from: "maya", text: "Drive safely!", reaction: "love" },
];

/** What one person says in a row goes together. */
export const inRuns = <Message extends { from: string }>(chats: Message[]) =>
  chats.reduce<Message[][]>((runs, chat) => {
    const last = runs.at(-1);
    if (last?.[0]?.from === chat.from) last.push(chat);
    else runs.push([chat]);
    return runs;
  }, []);

function GroupChat() {
  const [chats, setChats] = React.useState(history);
  const [draft, setDraft] = React.useState("");
  const [answering, setAnswering] = React.useState<Chat | null>(null);
  const field = React.useRef<HTMLInputElement>(null);
  const turn = React.useRef(0);
  const timers = React.useRef(new Set<number>());
  React.useEffect(() => {
    const { current } = timers;
    return () => current.forEach(clearTimeout);
  }, []);

  const change = (id: number, next: Partial<Chat>) => setChats((now) => now.map((chat) => (chat.id === id ? { ...chat, ...next } : chat)));
  const later = (ms: number, run: () => void) => timers.current.add(window.setTimeout(run, ms));

  const send = (event: React.FormEvent) => {
    event.preventDefault();
    const text = draft.trim();
    if (!text) return;
    const id = Date.now();
    const answer = answers[turn.current++ % answers.length]!;
    setChats((now) => [...now, { id, from: "me", time: "Now", text, status: "sending", replyTo: answering?.id }]);
    setDraft("");
    setAnswering(null);
    later(700, () => change(id, { status: "sent" }));
    later(1500, () => change(id, { status: "delivered" }));
    later(2600, () => change(id, { status: "seen" }));
    if (answer.reaction) later(3400, () => change(id, { others: { [answer.reaction!]: 1 } }));
    later(3000, () => setChats((now) => [...now, { id: id + 1, from: answer.from, time: "Now", typing: true }]));
    later(5200, () => change(id + 1, { typing: false, text: answer.text }));
  };
  const textOf = (id: number) => chats.find((chat) => chat.id === id);
  const lastOfMine = chats.filter(({ from }) => from === "me").at(-1)?.id;

  return (
    <section aria-label="Cabin weekend" className="flex h-[38rem] min-w-0 flex-col overflow-hidden rounded-shape-extra-large border border-outline-variant bg-surface">
      <header className="flex items-center gap-3 border-b border-outline-variant px-4 py-3">
        <AvatarGroup size="sm" aria-hidden="true">
          <Avatar size="sm" alt={people.maya.name} color={people.maya.color} />
          <Avatar size="sm" alt={people.jonas.name} color={people.jonas.color} />
        </AvatarGroup>
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-title-medium">Cabin weekend</span>
          <span className="truncate text-body-small text-on-surface-variant">Maya, Jonas and you</span>
        </span>
      </header>

      <Conversation labels={{ log: "Cabin weekend" }}>
        <BubbleThread className="mt-auto p-4">
          <BubbleNotice>Friday</BubbleNotice>
          {inRuns(chats).map((run) => {
            const { id, from, time } = run[0]!;
            const mine = from === "me";
            const status = run.find((chat) => chat.id === lastOfMine)?.status;
            return (
              <BubbleGroup
                key={id}
                align={mine ? "end" : "start"}
                name={people[from].name}
                time={mine ? undefined : time}
                avatar={mine ? undefined : <Avatar size="sm" alt={people[from].name} color={people[from].color} />}
                footer={status && <BubbleStatus status={status} />}
              >
                {run.map((chat) => {
                  const answered = chat.replyTo === undefined ? undefined : textOf(chat.replyTo);
                  return (
                    <Bubble key={chat.id} id={`cabin-${chat.id}`}>
                      {chat.photo && (
                        <BubbleMedia role="img" aria-label="A tree over a hedge and yellow fields, under a wide blue sky" className="h-44">
                          <Hedgerow className="size-full" />
                        </BubbleMedia>
                      )}
                      <BubbleContent typing={mine ? undefined : !!chat.typing} typingLabel={`${people[from].name} is typing`}>
                        {answered && (
                          <BubbleReply name={people[answered.from].name} media={answered.photo && <ImageIcon weight="fill" />} to={`cabin-${answered.id}`}>
                            {answered.text}
                          </BubbleReply>
                        )}
                        {chat.text}
                      </BubbleContent>
                      {!chat.typing && (
                        <>
                          <BubbleReactions value={chat.mine ?? null} onValueChange={(next) => change(chat.id, { mine: next })} others={chat.others} />
                          <BubbleActions>
                            <BubbleAction
                              label="Reply"
                              onClick={() => {
                                setAnswering(chat);
                                field.current?.focus();
                              }}
                            >
                              <ArrowBendUpLeftIcon weight="bold" />
                            </BubbleAction>
                          </BubbleActions>
                        </>
                      )}
                    </Bubble>
                  );
                })}
              </BubbleGroup>
            );
          })}
        </BubbleThread>
        <ConversationScrollButton />
      </Conversation>

      <form onSubmit={send} className="flex flex-col gap-2 border-t border-outline-variant p-3">
        {answering && (
          <div className="flex animate-fade-in items-center gap-2 rounded-shape-large bg-surface-container-high py-2 ps-4 pe-2">
            <span className="min-w-0 flex-1">
              <span className="block truncate text-label-large">Replying to {people[answering.from].name}</span>
              <span className="flex items-center gap-1.5 text-body-medium text-on-surface-variant">
                {answering.photo && <ImageIcon weight="fill" className="size-4 shrink-0" />}
                <span className="truncate">{answering.text}</span>
              </span>
            </span>
            <Button size="icon-xs" variant="standard" aria-label="Stop replying" onClick={() => setAnswering(null)}>
              <XIcon weight="bold" />
            </Button>
          </div>
        )}
        <div className="flex items-center gap-2">
          <TextField ref={field} label="Message" labelPlacement="outside" placeholder="Write a message" variant="pill" size="sm" autoComplete="off" value={draft} onValueChange={setDraft} className="flex-1 [&_label]:sr-only" />
          <Button type="submit" size="icon" aria-label="Send" disabled={!draft.trim()}>
            <ArrowUpIcon weight="bold" />
          </Button>
        </div>
      </form>
    </section>
  );
}

const suggestions = ["Yes, until Saturday", "No, thank you"];

/** Suggested answers are bubbles you can press. */
function Shop() {
  const [answer, setAnswer] = React.useState<string | null>(null);
  return (
    <BubbleThread aria-label="Fern & Fold">
      <BubbleGroup name="Fern & Fold" avatar={<Avatar size="sm" alt="Fern & Fold" fallback="FF" shape="clover-4" color="secondary" />}>
        <Bubble>
          <BubbleContent>The blue vase is back.</BubbleContent>
        </Bubble>
        <Bubble>
          <BubbleContent>There&rsquo;s only one left. Shall we keep it for you?</BubbleContent>
        </Bubble>
      </BubbleGroup>
      {answer ? (
        <BubbleGroup key="answer" align="end" name="You" footer={<BubbleStatus status="delivered" />}>
          <Bubble>
            <BubbleContent>{answer}</BubbleContent>
          </Bubble>
        </BubbleGroup>
      ) : (
        <div role="group" aria-label="Suggested answers" className="flex flex-wrap justify-end gap-2">
          {suggestions.map((text) => (
            <Bubble key={text} align="end" variant="outlined">
              <BubbleContent render={<button type="button" onClick={() => setAnswer(text)} />}>{text}</BubbleContent>
            </Bubble>
          ))}
        </div>
      )}
    </BubbleThread>
  );
}

/** One that didn't get through, and one that says it all. */
function Train() {
  const [status, setStatus] = React.useState<BubbleStatusProps["status"]>("failed");
  const timers = React.useRef<number[]>([]);
  React.useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const retry = () => {
    setStatus("sending");
    timers.current = [window.setTimeout(() => setStatus("sent"), 1400), window.setTimeout(() => setStatus("delivered"), 2400)];
  };
  return (
    <BubbleThread aria-label="Priya">
      <BubbleGroup name="Priya Nair" avatar={<Avatar size="sm" alt="Priya Nair" color="primary" />}>
        <Bubble>
          <BubbleContent>Did you catch the early train?</BubbleContent>
        </Bubble>
      </BubbleGroup>
      <BubbleGroup align="end" name="You" footer={<BubbleStatus status={status} onRetry={retry} />}>
        <Bubble>
          <BubbleContent>🎉</BubbleContent>
        </Bubble>
        <Bubble>
          <BubbleContent>With a minute to spare. We&rsquo;re about to go into a tun</BubbleContent>
        </Bubble>
      </BubbleGroup>
    </BubbleThread>
  );
}
