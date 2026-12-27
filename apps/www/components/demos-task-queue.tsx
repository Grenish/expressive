"use client";

import * as React from "react";
import { Button } from "@/registry/components/button";
import { Loading } from "@/registry/components/loading";
import { Message, MessageContent } from "@/registry/components/message";
import { PromptInput, PromptInputSubmit, PromptInputTextarea, PromptInputToolbar, PromptInputTools } from "@/registry/components/prompt-input";
import { ShimmerText } from "@/registry/components/skeleton";
import { type QueuedTask, TaskQueue } from "@/registry/components/task-queue";

const waiting: QueuedTask[] = [
  { id: "tests", text: "Write tests for an empty cart and an expired coupon" },
  { id: "copy", text: "Rewrite the error messages so they say what to do next", detail: "tone-of-voice.md" },
  { id: "review", text: "Open a pull request and ask Maya for a review" },
];

interface Turn {
  id: string;
  text: string;
  /** Sent while it was already working on this. */
  extra: string[];
  done?: boolean;
}

const asked: Turn[] = [
  { id: "first", text: "Add a coupon field to the checkout", extra: [], done: true },
  { id: "start", text: "Move the coupon logic out of checkout.tsx", extra: [] },
];

export function TaskQueueDemo() {
  const [turns, setTurns] = React.useState(asked);
  const [queue, setQueue] = React.useState(waiting);
  const [paused, setPaused] = React.useState(false);
  const [editing, setEditing] = React.useState<string | null>(null);
  const count = React.useRef(0);
  const current = turns.at(-1);
  const busy = Boolean(current && !current.done);

  const start = (task: QueuedTask) => setTurns((now) => [...now.map((turn) => ({ ...turn, done: true })), { id: task.id, text: task.text, extra: [] }].slice(-2));
  /** The agent is done with this one, and goes on with the next. */
  const finish = () => {
    const next = queue[0];
    if (next && !paused && next.id !== editing) {
      setQueue(queue.slice(1));
      start(next);
    } else setTurns(turns.map((turn) => ({ ...turn, done: true })));
  };

  const startOver = () => {
    setTurns(asked);
    setQueue(waiting);
  };

  return (
    <div className="flex w-full max-w-xl flex-col gap-5">
      <div className="flex min-h-56 flex-col justify-end gap-4">
        {turns.map((turn) => (
          <div key={turn.id} className="flex animate-fade-in flex-col gap-3">
            {[turn.text, ...turn.extra].map((text) => (
              <Message key={text} from="user">
                <MessageContent>{text}</MessageContent>
              </Message>
            ))}
            <div className="flex min-h-10 items-center gap-2.5 text-body-medium text-on-surface-variant">
              {turn.done ? (
                <>
                  Done.
                  {turn === current && !queue.length && (
                    <Button size="xs" variant="outlined" className="ms-auto" onClick={startOver}>
                      Start over
                    </Button>
                  )}
                </>
              ) : (
                <>
                  <Loading variant="morph" size={20} role="presentation" aria-hidden="true" className="[&_[data-slot=shape]]:text-tertiary" />
                  <ShimmerText tone="tertiary">Working on it</ShimmerText>
                  <Button size="xs" variant="outlined" className="ms-auto" onClick={finish}>
                    Finish this one
                  </Button>
                </>
              )}
            </div>
          </div>
        ))}
      </div>
      <div>
        <TaskQueue
          attached
          items={queue}
          onItemsChange={setQueue}
          onSendNow={({ text }) => (busy ? setTurns((now) => now.map((turn) => (turn.done ? turn : { ...turn, extra: [...turn.extra, text] }))) : start({ id: `now-${++count.current}`, text }))}
          paused={paused}
          onPausedChange={(next) => {
            setPaused(next);
            // Nothing was running: go on right away.
            if (!next && !busy && queue[0]) {
              setQueue(queue.slice(1));
              start(queue[0]);
            }
          }}
          onEditingChange={setEditing}
        />
        <PromptInput
          queue
          status={busy ? "streaming" : "ready"}
          onStop={() => setTurns(turns.map((turn) => ({ ...turn, done: true })))}
          onSubmit={({ text }) => {
            const task = { id: `task-${++count.current}`, text };
            if (busy) setQueue([...queue, task]);
            else start(task);
          }}
          className="relative"
        >
          <PromptInputTextarea placeholder={busy ? "Line up what’s next" : "Ask for something"} />
          <PromptInputToolbar>
            <PromptInputTools />
            <PromptInputSubmit />
          </PromptInputToolbar>
        </PromptInput>
      </div>
    </div>
  );
}
