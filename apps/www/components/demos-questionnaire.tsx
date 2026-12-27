"use client";

import * as React from "react";
import { BicycleIcon, BuildingsIcon, CodeIcon, ForkKnifeIcon, MountainsIcon, MusicNotesIcon, PaletteIcon, AirplaneTiltIcon } from "@phosphor-icons/react/ssr";
import { Button } from "@/registry/components/button";
import { ConnectedButton, ConnectedButtonGroup } from "@/registry/components/button-group";
import { Message, MessageContent } from "@/registry/components/message";
import { Questionnaire, type QuestionnaireAnswers, type QuestionnaireQuestion } from "@/registry/components/questionnaire";
import { Shape } from "@/registry/components/shape";
import type { MaterialShapeName } from "@/registry/tokens/material-shapes";
import { Icon } from "@/components/icons";

/* One component, three assistants that need to know something first. */

interface Chat {
  ask: string;
  intro: string;
  questions: QuestionnaireQuestion[];
  reply: (answers: QuestionnaireAnswers) => string;
  canSkip?: boolean;
}

/** What to call an answer. One that people typed is quoted. */
const named = (answer = "", names: Record<string, string>) => names[answer] ?? `“${answer}”`;
const listed = (values: string[] = []) => new Intl.ListFormat("en").format(values);

const trip: Chat = {
  ask: "Plan a long weekend in Lisbon for me.",
  intro: "Happy to. A few questions first, so it fits you.",
  questions: [
    { id: "when", question: "When are you going?", options: [{ label: "In spring" }, { label: "In summer" }, { label: "Whenever it’s cheapest" }] },
    {
      id: "likes",
      question: "What should fill your days?",
      description: "Pick as many as you like.",
      multiple: true,
      options: [
        { value: "food", label: "Eating well", icon: <ForkKnifeIcon weight="bold" /> },
        { value: "buildings", label: "Old streets and buildings", icon: <BuildingsIcon weight="bold" /> },
        { value: "music", label: "Live music", icon: <MusicNotesIcon weight="bold" /> },
        { value: "coast", label: "A day out on the coast", icon: <MountainsIcon weight="bold" /> },
        { value: "bikes", label: "Cycling", icon: <BicycleIcon weight="bold" /> },
      ],
    },
    { id: "notes", question: "Anything else I should know?", optional: true, placeholder: "Allergies, budget, who’s coming along…" },
  ],
  reply: ({ when = [], likes = [], notes }) =>
    `Three days in Lisbon, ${when[0]?.replace(/^[IW]/, (letter) => letter.toLowerCase())}, built around ${listed(likes.map((like) => ({ food: "food", buildings: "the old town", music: "live music", coast: "the coast", bikes: "cycling" })[like] ?? like))}.${notes ? " I’ll keep your note in mind." : ""}`,
};

const mood = (background: string, back: MaterialShapeName, backColor: string, front: MaterialShapeName, frontColor: string) => (
  <span className="relative block overflow-hidden" style={{ background }}>
    <Shape name={back} className="absolute -start-[8%] -top-[14%] size-auto w-[72%]" style={{ color: backColor }} />
    <Shape name={front} className="absolute end-[10%] bottom-[8%] size-auto w-[38%]" style={{ color: frontColor }} />
  </span>
);
const page = (...rows: string[]) => (
  <span className="flex flex-col gap-1.5 bg-surface-container-lowest p-3">
    {rows.map((row, i) => <span key={i} className={`block rounded-shape-extra-small ${row}`} />)}
  </span>
);

const look: Chat = {
  ask: "Make a website for my café.",
  intro: "Two quick choices, then I’ll start on it.",
  questions: [
    {
      id: "mood",
      question: "Which mood is closest?",
      options: [
        { label: "Sun-baked", media: mood("#f6dcae", "flower", "#dd6b34", "circle", "#7c2f1f") },
        { label: "Sea glass", media: mood("#cde8e0", "cookie-7", "#34857d", "pill", "#173f4a") },
        { label: "Night market", media: mood("#2b2050", "soft-burst", "#ff7db5", "circle", "#ffd36b") },
      ],
    },
    {
      id: "first",
      question: "What should visitors see first?",
      options: [
        { label: "Photos", media: page("flex-1 bg-tertiary/70", "h-1.5 w-2/3 bg-outline-variant", "h-1.5 w-1/3 bg-outline-variant") },
        { label: "The menu", recommended: true, media: page("h-2.5 w-1/2 bg-tertiary/70", "h-1.5 w-full bg-outline-variant", "h-1.5 w-5/6 bg-outline-variant", "h-1.5 w-full bg-outline-variant", "h-1.5 w-2/3 bg-outline-variant") },
        { label: "Your story", media: page("h-5 w-5 rounded-shape-full! bg-tertiary/70", "h-1.5 w-full bg-outline-variant", "h-1.5 w-full bg-outline-variant", "h-1.5 w-1/2 bg-outline-variant") },
      ],
    },
  ],
  reply: ({ mood = [], first = [] }) => `On it: “${mood[0]}”, with ${named(first[0], { Photos: "photos", "The menu": "the menu", "Your story": "your story" })} up top.`,
};

const code: Chat = {
  ask: "Add tests for the checkout.",
  intro: "The checkout writes to your database, so the tests need one too.",
  questions: [
    {
      id: "database",
      question: "Which database should the tests use?",
      options: [
        { value: "container", label: "A fresh one per run", recommended: true, description: "Starts in Docker. Slower by about four seconds, and nothing leaks between runs." },
        { value: "memory", label: "One in memory", description: "The fastest, but it doesn’t check your SQL against the real thing." },
        { value: "shared", label: "The shared test database", description: "No setup. Two runs at once can trip over each other." },
      ],
    },
  ],
  canSkip: true,
  reply: ({ database }) =>
    database
      ? `Got it. Writing the tests against ${named(database[0], { container: "a fresh database per run", memory: "a database in memory", shared: "the shared test database" })}.`
      : "No problem, I’ll go with a fresh database per run.",
};

const chats = { trip, look, code };

function Conversation({ ask, intro, questions, reply, canSkip, onAgain }: Chat & { onAgain: () => void }) {
  const [answers, setAnswers] = React.useState<QuestionnaireAnswers | null>(null);
  return (
    <div className="flex flex-col gap-5">
      <Message from="user">
        <MessageContent>{ask}</MessageContent>
      </Message>
      <Message from="assistant">
        <MessageContent>
          <p>{intro}</p>
        </MessageContent>
      </Message>
      <Questionnaire questions={questions} answers={answers} onSubmit={setAnswers} onDismiss={canSkip ? () => setAnswers({}) : undefined} />
      {answers && (
        <div className="flex flex-col items-start gap-2 transition-opacity delay-300 spring-effects-slow starting:opacity-0">
          <Message from="assistant">
            <MessageContent>
              <p>{reply(answers)}</p>
            </MessageContent>
          </Message>
          <Button size="xs" variant="text" icon={<Icon name="redo" />} onClick={onAgain} className="-ms-3">
            Ask me again
          </Button>
        </div>
      )}
    </div>
  );
}

export function QuestionnaireDemo() {
  const [chat, setChat] = React.useState<keyof typeof chats>("trip");
  const [round, setRound] = React.useState(0);
  return (
    <div className="flex min-h-140 w-full max-w-xl flex-col gap-8">
      <ConnectedButtonGroup aria-label="Conversation" value={[chat]} onValueChange={([next]) => next && setChat(next as keyof typeof chats)} className="self-center">
        <ConnectedButton value="trip"><AirplaneTiltIcon weight="bold" />Trip</ConnectedButton>
        <ConnectedButton value="look"><PaletteIcon weight="bold" />Pictures</ConnectedButton>
        <ConnectedButton value="code"><CodeIcon weight="bold" />Code</ConnectedButton>
      </ConnectedButtonGroup>
      <Conversation key={`${chat}${round}`} {...chats[chat]} onAgain={() => setRound(round + 1)} />
    </div>
  );
}
