"use client";

import * as React from "react";
import { ArchiveIcon, ArrowCounterClockwiseIcon, CheckIcon, EnvelopeIcon, EnvelopeOpenIcon, QueueIcon, TrashIcon } from "@phosphor-icons/react/ssr";
import { Avatar } from "@/registry/components/avatar";
import { Button } from "@/registry/components/button";
import { EmptyState } from "@/registry/components/empty-state";
import { useSnackbar } from "@/registry/components/snackbar";
import { SwipeActions, SwipeActionsGroup } from "@/registry/components/swipe-actions";

const inbox = [
  { id: 1, from: "Maya Chen", subject: "The floor plan is ready", time: "9:41", unread: true },
  { id: 2, from: "Jonas Weber", subject: "Can we move the tasting to Friday?", time: "9:12", unread: true },
  { id: 3, from: "Priya Nair", subject: "Photos from Saturday", time: "8:30", unread: false },
  { id: 4, from: "Leo Martins", subject: "Your bike is fixed", time: "Sun", unread: false },
];

export function SwipeActionsDemo() {
  return (
    <div className="grid w-full max-w-3xl items-start gap-8 md:grid-cols-2">
      <Inbox />
      <Songs />
    </div>
  );
}

const tile = "group-first/swipe:rounded-t-shape-large group-last/swipe:rounded-b-shape-large";

function Inbox() {
  const [mails, setMails] = React.useState(inbox);
  const snackbar = useSnackbar();
  const take = (mail: (typeof inbox)[number], message: string) => {
    setMails((now) => now.filter(({ id }) => id !== mail.id));
    snackbar.show({ message, action: { label: "Undo", onClick: () => setMails((now) => (now.some(({ id }) => id === mail.id) ? now : [...now, mail].sort((a, b) => a.id - b.id))) } });
  };
  return (
    <section className="flex min-w-0 flex-col gap-3">
      <Heading note="Swipe left or right">Inbox</Heading>
      {mails.length ? (
        <SwipeActionsGroup aria-label="Inbox">
          {mails.map((mail) => (
            <SwipeActions
              key={mail.id}
              start={{
                label: mail.unread ? "Read" : "Unread",
                icon: mail.unread ? <EnvelopeOpenIcon weight="bold" /> : <EnvelopeIcon weight="bold" />,
                color: "primary",
                onAction: () => setMails((now) => now.map((other) => (other.id === mail.id ? { ...other, unread: !other.unread } : other))),
              }}
              end={[
                { label: "Delete", icon: <TrashIcon weight="bold" />, color: "error", dismiss: true, onAction: () => take(mail, "Message deleted") },
                { label: "Archive", icon: <ArchiveIcon weight="bold" />, color: "tertiary", dismiss: true, onAction: () => take(mail, "Message archived") },
              ]}
            >
              <div className={`flex items-center gap-4 bg-surface-container px-4 py-3 ${tile}`}>
                <Avatar alt={mail.from} />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className={mail.unread ? "text-title-medium-emphasized" : "text-body-large"}>{mail.from}</span>
                  <span className="truncate text-body-medium text-on-surface-variant">{mail.subject}</span>
                </span>
                <span className="flex flex-col items-end gap-1.5 text-label-small text-on-surface-variant">
                  {mail.time}
                  <span className={`size-2 rounded-shape-full bg-primary transition-[scale] spring-spatial-fast ${mail.unread ? "" : "scale-0"}`} />
                  {mail.unread && <span className="sr-only">Unread</span>}
                </span>
              </div>
            </SwipeActions>
          ))}
        </SwipeActionsGroup>
      ) : (
        <EmptyState scene="done" title="Nothing left to read" className="rounded-shape-large bg-surface-container-low">
          <Button size="sm" variant="tonal" onClick={() => setMails(inbox)}>
            <ArrowCounterClockwiseIcon weight="bold" />
            Bring them back
          </Button>
        </EmptyState>
      )}
    </section>
  );
}

const songs = [
  { title: "Paper Lanterns", artist: "Ida Holm", length: "3:42" },
  { title: "Slow Ferry", artist: "The Tidewaters", length: "4:18" },
  { title: "Marigold", artist: "Noor & Sam", length: "2:57" },
  { title: "Kitchen Light", artist: "Ida Holm", length: "3:20" },
];

function Songs() {
  const [queued, setQueued] = React.useState<string[]>(["Marigold"]);
  return (
    <section className="flex min-w-0 flex-col gap-3">
      <Heading note={`${queued.length} up next`}>Songs</Heading>
      <SwipeActionsGroup aria-label="Songs">
        {songs.map(({ title, artist, length }) => {
          const on = queued.includes(title);
          return (
            <SwipeActions
              key={title}
              start={{
                label: on ? "Remove" : "Play next",
                icon: <QueueIcon weight="bold" />,
                color: on ? "neutral" : "tertiary",
                onAction: () => setQueued((now) => (on ? now.filter((other) => other !== title) : [...now, title])),
              }}
            >
              <div className={`flex items-center gap-4 bg-surface-container px-5 py-3 ${tile}`}>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-body-large">{title}</span>
                  <span className="truncate text-body-medium text-on-surface-variant">{artist}</span>
                </span>
                {on && <CheckIcon weight="bold" className="size-5 animate-pop text-tertiary" aria-label="Up next" />}
                <span className="text-label-medium text-on-surface-variant tabular-nums">{length}</span>
              </div>
            </SwipeActions>
          );
        })}
      </SwipeActionsGroup>
    </section>
  );
}

function Heading({ children, note }: { children: React.ReactNode; note: string }) {
  return (
    <div className="flex items-baseline justify-between px-2">
      <h3 className="text-title-medium">{children}</h3>
      <span className="text-body-small text-on-surface-variant">{note}</span>
    </div>
  );
}
