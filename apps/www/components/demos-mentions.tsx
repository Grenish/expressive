"use client";

import * as React from "react";
import { BroomIcon, FileCssIcon, FilePdfIcon, FileTsxIcon, ListChecksIcon, TranslateIcon } from "@phosphor-icons/react/ssr";
import { Avatar } from "@/registry/components/avatar";
import { type Mention, MentionButton, type MentionItem, type MentionSource, Mentions } from "@/registry/components/mentions";
import { PromptInput, PromptInputSubmit, PromptInputTextarea, PromptInputToolbar, PromptInputTools } from "@/registry/components/prompt-input";
import { TextField } from "@/registry/components/text-field";
import { Icon } from "@/components/icons";

const files: MentionItem[] = [
  { value: "checkout", label: "checkout.tsx", supportingText: "src/pages", icon: <FileTsxIcon weight="bold" /> },
  { value: "cart", label: "cart.tsx", supportingText: "src/components", icon: <FileTsxIcon weight="bold" /> },
  { value: "theme", label: "theme.css", supportingText: "src/styles", icon: <FileCssIcon weight="bold" /> },
  { value: "brief", label: "brief.pdf", supportingText: "Uploaded on Tuesday", icon: <FilePdfIcon weight="bold" /> },
];
const people: MentionItem[] = ["Amara Okafor", "Jonas Berg", "Maya Chen", "Priya Nair", "Yuki Mori"].map((name) => ({
  value: name,
  label: name,
  icon: <Avatar alt={name} size="xs" color="secondary" />,
}));

/** Files and people with "@", commands with "/". */
function Prompt({ container }: { container: React.RefObject<HTMLDivElement | null> }) {
  const [text, setText] = React.useState("Why does @checkout.tsx jump when ");
  const [mentions, setMentions] = React.useState<Mention[]>([]);
  const [note, setNote] = React.useState("");

  const sources: MentionSource[] = [
    { trigger: "@", label: "Files and people", items: [{ label: "Files", items: files }, { label: "People", items: people }] },
    {
      trigger: "/",
      label: "Commands",
      items: [
        { value: "plan", label: "plan", supportingText: "Think it through before changing anything", icon: <ListChecksIcon weight="bold" /> },
        { value: "translate", label: "translate", supportingText: "Into another language", icon: <TranslateIcon weight="bold" /> },
        { value: "clear", label: "clear", supportingText: "Start with an empty prompt", icon: <BroomIcon weight="bold" />, onSelect: () => setText("") },
      ],
    },
  ];
  const attached = [...new Map(mentions.filter(({ trigger }) => trigger === "@").map(({ item }) => [item.value, item])).values()];

  return (
    <div className="flex flex-col gap-3">
      <PromptInput
        value={text}
        onValueChange={setText}
        onSubmit={() => {
          setNote(attached.length ? `Sent with ${attached.map(({ label }) => label).join(" and ")}.` : "Sent.");
          setText("");
        }}
      >
        <Mentions sources={sources} onMentionsChange={setMentions} portalContainer={container}>
          <PromptInputTextarea placeholder="Ask anything, @ for files, / for commands" />
        </Mentions>
        <PromptInputToolbar>
          <PromptInputTools>
            <MentionButton trigger="@" label="Mention a file or person" />
            <MentionButton trigger="/" label="Run a command" />
          </PromptInputTools>
          <PromptInputSubmit />
        </PromptInputToolbar>
      </PromptInput>
      <p aria-live="polite" className="px-4 text-body-medium text-on-surface-variant">
        {attached.length ? `Goes along with it: ${attached.map(({ label }) => label).join(", ")}` : note || "Mention a file and it goes along with the prompt."}
      </p>
    </div>
  );
}

const issues: MentionItem[] = [
  ["412", "Cart total is off by a cent"], ["409", "Dark mode flashes on load"], ["398", "Slow search on old phones"], ["377", "Wrong date in receipts"],
].map(([number, title]) => ({ value: number!, label: number!, supportingText: title, keywords: [title!], icon: <Icon name="info" /> }));

/** Any other textarea works too, with any trigger. */
function Comment({ container }: { container: React.RefObject<HTMLDivElement | null> }) {
  const [text, setText] = React.useState("");
  return (
    <Mentions
      sources={[{ trigger: "@", label: "People", items: people }, { trigger: "#", label: "Issues", items: issues }]}
      value={text}
      side="bottom"
      portalContainer={container}
    >
      <TextField label="Comment" multiline rows={2} variant="outlined" value={text} onValueChange={setText} supportingText="@ for people, # for issues" />
    </Mentions>
  );
}

export function MentionsDemo() {
  const container = React.useRef<HTMLDivElement>(null);
  return (
    <div ref={container} className="w-full max-w-2xl">
      <div className="flex flex-col gap-24">
        <Comment container={container} />
        <Prompt container={container} />
      </div>
    </div>
  );
}
