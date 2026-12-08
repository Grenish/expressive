import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { AiShowcase } from "@/components/ai-showcase";
import { C, DocsPage, H2, LinkTiles, List, P } from "@/components/docs/prose";

export const metadata: Metadata = pageMetadata("/docs/ai");

export default function AiShowcasePage() {
  return (
    <DocsPage
      href="/docs/ai"
      eyebrow="AI"
      title="AI components"
      lead="A composable Material 3 Expressive kit for chat, reasoning traces, tool approvals, grounded citations, plans and artifacts — framework-agnostic and styled entirely from your seed theme."
      specs={[
        ["Components", "10 AI + 5 primitives"],
        ["Accent role", "tertiary"],
        ["Markdown", "Bring your own"],
        ["AI SDK", "Optional (agnostic)"],
      ]}
    >
      <div className="my-2" data-md-skip="">
        <AiShowcase />
      </div>

      <H2>How the pieces fit together</H2>
      <P>
        Material 3 Expressive does not publish a dedicated chat specification, so these components compose directly from
        Expressive&apos;s tonal surface ladder, spring physics, Base UI primitives and morphing shapes. Active AI states
        — thinking, running tools, shimmers and the voice orb — read the seed-derived <C>tertiary</C> role so every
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
          { href: "/docs/components/conversation", title: "Conversation", description: "Stick-to-bottom scroll log, scroll FAB and starter cards." },
          { href: "/docs/components/message", title: "Message", description: "Tonal user bubbles, flat assistant prose, actions and copy." },
          { href: "/docs/components/reasoning", title: "Reasoning", description: "Collapsible Thinking trace with morph loader and live timer." },
          { href: "/docs/components/tool-call", title: "Tool call", description: "Six lifecycle states, JSON payloads and Approve / Deny controls." },
          { href: "/docs/components/artifact", title: "Artifact", description: "Docked Preview / Code side panel that becomes a BottomSheet on phones." },
        ]}
      />
    </DocsPage>
  );
}
