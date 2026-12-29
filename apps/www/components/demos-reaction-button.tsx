"use client";

import * as React from "react";
import { ChatCircleIcon } from "@phosphor-icons/react/ssr";
import { Avatar } from "@/registry/components/avatar";
import { Button } from "@/registry/components/button";
import { type Reaction, ReactionButton, ReactionIcon, type ReactionName, reactions } from "@/registry/components/reaction-button";
import { cn } from "@/registry/lib/utils";

const recipe: Reaction[] = [
  { name: "yum", label: "Yum", shape: "cookie-7", face: "smile", color: "tertiary" },
  { name: "again", label: "Making it again", shape: "heart", color: "error" },
  { name: "easy", label: "So easy", shape: "clover-4", face: "laugh", color: "secondary" },
  { name: "hot", label: "Too hot", shape: "very-sunny", face: "wow", color: "error" },
];

export function ReactionButtonDemo() {
  return (
    <div className="flex w-full max-w-3xl flex-col gap-8">
      <div className="grid items-start gap-8 md:grid-cols-2">
        <Post />
        <div className="flex min-w-0 flex-col gap-8">
          <Chat />
          <Recipe />
        </div>
      </div>
      <Faces />
    </div>
  );
}

function Post() {
  const [value, setValue] = React.useState<string | null>(null);
  // The ones other people chose, and yours in front of them.
  const top = [...new Set([value, "love", "laugh", "like"])].filter((name) => name !== null).slice(0, 3) as ReactionName[];
  return (
    <article className="flex flex-col gap-4 rounded-shape-extra-large bg-surface-container-low p-5">
      <header className="flex items-center gap-3">
        <Avatar alt="Maya Chen" />
        <span className="flex flex-col">
          <span className="text-title-medium">Maya Chen</span>
          <span className="text-body-small text-on-surface-variant">Tuesday at 18:20</span>
        </span>
      </header>
      <p className="text-body-large text-pretty">We taught the dog to ring the doorbell. We have not slept since.</p>
      <div className="flex items-center gap-2 text-body-medium text-on-surface-variant">
        <span className="flex -space-x-1.5">
          {top.map((name, i) => (
            <span key={name} className="relative rounded-shape-full bg-surface-container-low p-0.5" style={{ zIndex: top.length - i }}>
              <ReactionIcon reaction={name} className="size-5" />
            </span>
          ))}
        </span>
        <span>{value ? "You and 128 others" : "128 people"}</span>
      </div>
      <div className="flex flex-wrap gap-2 border-t border-outline-variant pt-4">
        <ReactionButton value={value} onValueChange={setValue} />
        <Button variant="text" icon={<ChatCircleIcon weight="bold" />} className="text-on-surface-variant">Comment</Button>
      </div>
    </article>
  );
}

function Chat() {
  return (
    <section aria-label="Chat" className="flex flex-col gap-5">
      <Bubble defaultValue="laugh" count={3}>He&rsquo;s at the door again.</Bubble>
      <Bubble mine>That&rsquo;s the pizza. I think.</Bubble>
    </section>
  );
}

function Bubble({ mine, defaultValue = null, count, children }: { mine?: boolean; defaultValue?: string | null; count?: number; children: React.ReactNode }) {
  const [value, setValue] = React.useState<string | null>(defaultValue);
  const total = (count ?? 0) + (value ? 1 : 0);
  return (
    <div className={cn("flex max-w-[85%] flex-col", mine ? "items-end self-end" : "items-start")}>
      <p className={cn("rounded-shape-large px-4 pt-3 pb-4 text-body-large", mine ? "rounded-ee-shape-extra-small bg-primary text-on-primary" : "rounded-es-shape-extra-small bg-surface-container-high")}>{children}</p>
      <ReactionButton
        size="xs"
        showLabel={false}
        align={mine ? "end" : "start"}
        value={value}
        onValueChange={setValue}
        count={total || undefined}
        className="mx-3 -mt-2 rounded-shape-full ring-3 ring-surface"
      />
    </div>
  );
}

function Recipe() {
  const [value, setValue] = React.useState<string | null>(null);
  return (
    <section className="flex flex-col items-start gap-3 rounded-shape-extra-large border border-outline-variant p-5">
      <div>
        <h3 className="text-title-medium">Miso aubergine</h3>
        <p className="text-body-medium text-on-surface-variant">How did it turn out?</p>
      </div>
      <ReactionButton reactions={recipe} variant="outlined" value={value} onValueChange={setValue} count={41 + (value ? 1 : 0)} />
    </section>
  );
}

function Faces() {
  const names = Object.keys(reactions) as ReactionName[];
  const [name, setName] = React.useState<ReactionName>("like");
  return (
    <button
      type="button"
      onClick={() => setName(names[(names.indexOf(name) + 1) % names.length]!)}
      className="focus-ring flex cursor-pointer flex-col items-center gap-3 self-center rounded-shape-extra-large p-6 select-none"
    >
      <ReactionIcon reaction={name} className="size-28" />
      <span className="text-body-medium text-on-surface-variant">{reactions[name].label}. Press for the next one.</span>
    </button>
  );
}
