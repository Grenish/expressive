import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { AiPlayground } from "@/components/demos-ai-tools";
import { Specimen } from "@/components/docs/specimen";
import { titles, groups } from "@/lib/site";
import { AiShowcase } from "@/components/ai-showcase";
import { C, DocsPage, H2, LinkTiles, List, P } from "@/components/docs/prose";

export const metadata: Metadata = pageMetadata("/docs/ai");

export default function AiShowcasePage() {
  return (
    <DocsPage
      href="/docs/ai"
      eyebrow="AI"
      title="AI components"
      lead="Build voice conversations, agent workflows and editing tools with React components that follow your Material 3 seed theme. Try every example locally without an API key."
      specs={[
        ["Components", `${groups.find((group) => group.title === "AI")?.items.length} AI + 5 primitives`],
        ["Accent role", "tertiary"],
        ["Markdown", "Bring your own"],
        ["AI SDK", "Optional (agnostic)"],
      ]}
    >
      <H2>AI playground</H2>
      <P>Try a microphone check, build a prompt from local files or review a suggested edit. Audio and files stay on your device. Agent runs and model replies use sample data.</P>
      <Specimen label="Playground" className="px-3 py-5 sm:px-6 sm:py-6">
        <AiPlayground titles={titles} />
      </Specimen>

      <H2>Chat workspace</H2>
      <div className="my-2" data-md-skip="">
        <AiShowcase />
      </div>

      <H2>How the pieces fit together</H2>
      <P>
        Material 3 Expressive does not publish a dedicated chat specification, so these components compose directly from
        Expressive&apos;s tonal surface ladder, spring physics, Base UI primitives and morphing shapes. Active AI states
        — thinking, running tools and shimmers — read the seed-derived <C>tertiary</C> role so every
        theme stays coherent in light and dark mode.
      </P>
      <List>
        <li>
          <strong>Full-page first, side-sheet ready.</strong> Use <C>Conversation</C>, <C>Message</C> and{" "}
          <C>PromptInput</C> in a full-height layout, or drop the exact same tree inside <C>SideSheet</C> for an
          embedded copilot.
        </li>
        <li>
          <strong>Zero SDK or Markdown lock-in.</strong> Chat statuses (<C>submitted | streaming | ready | error</C>) and
          tool states (<C>pending | running | awaiting-approval | done | error | denied</C>) map 1:1 from Vercel AI SDK
          without taking a runtime dependency. Render Markdown with <C>streamdown</C> or <C>react-markdown</C> inside{" "}
          <C>MessageContent</C>.
        </li>
        <li>
          <strong>Streaming-safe accessibility.</strong> Fast token streams set <C>aria-busy</C> instead of spamming live
          regions; polite screen-reader announcements fire only on coarse transitions like thinking finished or approval
          requested.
        </li>
      </List>

      <H2>Explore the components</H2>
      <LinkTiles
        items={[
          { href: "/docs/components/prompt-input", title: "Prompt input", description: "Auto-growing composer, attachments, suggestions and morphing Send/Stop." },
          { href: "/docs/components/mentions", title: "Mentions", description: "Type @ for files and people, or / for commands." },
          { href: "/docs/components/questionnaire", title: "Questionnaire", description: "Let the assistant ask first: choices, picture cards or text." },
          { href: "/docs/components/task-queue", title: "Task queue", description: "Line up messages while the agent is busy, then edit or reorder them." },
          { href: "/docs/components/conversation", title: "Conversation", description: "Stick-to-bottom scroll log, scroll FAB and starter cards." },
          { href: "/docs/components/message", title: "Message", description: "Tonal user bubbles, flat assistant prose, actions and copy." },
          { href: "/docs/components/chain-of-thought", title: "Chain of thought", description: "Inspect the searches, sources and tool results behind a reply." },
          { href: "/docs/components/reasoning", title: "Reasoning", description: "Collapsible Thinking trace with morph loader and live timer." },
          { href: "/docs/components/tool-call", title: "Tool call", description: "Six lifecycle states, JSON payloads and Approve / Deny controls." },
          { href: "/docs/components/artifact", title: "Artifact", description: "Docked Preview / Code side panel that becomes a BottomSheet on phones." },
        ]}
      />
    </DocsPage>
  );
}
