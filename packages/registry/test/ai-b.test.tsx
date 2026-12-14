import * as React from "react";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import { Collapsible, CollapsiblePanel, CollapsibleTrigger, type CollapsibleVariant } from "@/registry/components/collapsible";
import { PreviewCard, PreviewCardContent, PreviewCardTrigger } from "@/registry/components/preview-card";
import { ShimmerText, Skeleton } from "@/registry/components/skeleton";
import { Reasoning, ReasoningContent, ReasoningTrigger, type ReasoningVariant } from "@/registry/components/reasoning";
import {
  ToolCall,
  ToolCallApproval,
  ToolCallContent,
  ToolCallSection,
  ToolCallTrigger,
  type ToolCallState,
} from "@/registry/components/tool-call";
import { InlineCitation, SourceItem, Sources, SourcesList, SourcesTrigger } from "@/registry/components/sources";
import { Plan, PlanActions, PlanList, PlanStep, PlanTrigger } from "@/registry/components/plan";
import { Artifact, ArtifactCard } from "@/registry/components/artifact";
import { Button } from "@/registry/components/button";

async function expectNoAxeViolations(container: Element) {
  const result = await axe.run(container, { rules: { "color-contrast": { enabled: false } } });
  expect(result.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
}

describe("Collapsible", () => {
  it("toggles open and closed via keyboard and exposes aria-expanded", async () => {
    const onOpenChange = vi.fn();
    const { container } = render(
      <Collapsible onOpenChange={onOpenChange}>
        <CollapsibleTrigger>Advanced options</CollapsibleTrigger>
        <CollapsiblePanel>Hidden configuration details.</CollapsiblePanel>
      </Collapsible>,
    );
    const trigger = screen.getByRole("button", { name: "Advanced options" });
    expect(trigger).toHaveAttribute("aria-expanded", "false");

    trigger.focus();
    await userEvent.keyboard("{Enter}");
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("Hidden configuration details.")).toBeVisible();
    expect(onOpenChange).toHaveBeenCalledWith(true, expect.anything());

    await userEvent.keyboard(" ");
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    await expectNoAxeViolations(container);
  });

  it("supports controlled open state", async () => {
    function Controlled() {
      const [open, setOpen] = React.useState(true);
      return (
        <Collapsible open={open} onOpenChange={setOpen}>
          <CollapsibleTrigger>Toggle details</CollapsibleTrigger>
          <CollapsiblePanel>Controlled body</CollapsiblePanel>
        </Collapsible>
      );
    }
    render(<Controlled />);
    expect(screen.getByText("Controlled body")).toBeVisible();
    await userEvent.click(screen.getByRole("button", { name: "Toggle details" }));
    expect(screen.getByRole("button", { name: "Toggle details" })).toHaveAttribute("aria-expanded", "false");
  });

  const styledVariants: CollapsibleVariant[] = ["filled", "outlined", "tonal", "pill", "ghost"];

  it.each(styledVariants)("renders %s variant with slots, toggles open, and passes axe", async (variant) => {
    const { container } = render(
      <Collapsible variant={variant} motion="standard">
        <CollapsibleTrigger icon={<svg aria-hidden="true" />} supportingText="Extra info" meta="2 items">
          Section {variant}
        </CollapsibleTrigger>
        <CollapsiblePanel>Panel content for {variant}</CollapsiblePanel>
      </Collapsible>,
    );
    const root = container.querySelector('[data-slot="collapsible"]');
    expect(root).toHaveAttribute("data-variant", variant);
    expect(root).toHaveAttribute("data-motion", "standard");
    expect(root?.querySelector('[data-slot="collapsible-indicator"]')).not.toBeNull();

    const trigger = screen.getByRole("button", { name: new RegExp(`Section ${variant}`) });
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText(`Panel content for ${variant}`)).toBeVisible();
    await expectNoAxeViolations(container);
  });

  it("keeps plain variant unstyled with no default indicator and respects disabled", async () => {
    const { container } = render(
      <Collapsible disabled>
        <CollapsibleTrigger>Locked section</CollapsibleTrigger>
        <CollapsiblePanel>Locked body</CollapsiblePanel>
      </Collapsible>,
    );
    const root = container.querySelector('[data-slot="collapsible"]');
    expect(root).toHaveAttribute("data-variant", "plain");
    expect(root?.querySelector('[data-slot="collapsible-indicator"]')).toBeNull();
    const trigger = screen.getByRole("button", { name: "Locked section" });
    await userEvent.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "false");
  });
});

describe("PreviewCard", () => {
  it("renders a link trigger and shows preview content when open", async () => {
    const { container } = render(
      <PreviewCard defaultOpen>
        <PreviewCardTrigger href="https://m3.material.io">Material 3</PreviewCardTrigger>
        <PreviewCardContent>Design system guidelines from Google.</PreviewCardContent>
      </PreviewCard>,
    );
    const link = screen.getByRole("link", { name: "Material 3" });
    expect(link).toHaveAttribute("href", "https://m3.material.io");
    expect(await screen.findByText("Design system guidelines from Google.")).toBeInTheDocument();
    await expectNoAxeViolations(container);
  });
});

describe("Skeleton & ShimmerText", () => {
  it("hides decorative skeletons and announces labelled ones", async () => {
    const { container } = render(
      <div>
        <Skeleton className="h-10 w-40" />
        <Skeleton variant="text" lines={3} aria-label="Loading summary" />
        <ShimmerText tone="tertiary">Analyzing tokens…</ShimmerText>
        <ShimmerText tone="primary" motion="none">
          Static shimmer
        </ShimmerText>
      </div>,
    );
    const decorative = container.querySelector('[data-slot="skeleton"][aria-hidden="true"]');
    expect(decorative).toBeInTheDocument();

    const labelled = screen.getByRole("status", { name: "Loading summary" });
    expect(labelled.querySelectorAll("span")).toHaveLength(3);
    expect(screen.getByText("Analyzing tokens…")).toHaveAttribute("data-active", "");
    expect(screen.getByText("Static shimmer")).toHaveAttribute("data-motion", "none");
    await expectNoAxeViolations(container);
  });
});

describe("Reasoning", () => {
  it("opens while streaming, marks content busy, and auto-collapses when finished", async () => {
    const { container, rerender } = render(
      <Reasoning streaming>
        <ReasoningTrigger />
        <ReasoningContent>Checking color contrast ratios across roles.</ReasoningContent>
      </Reasoning>,
    );

    const trigger = screen.getByRole("button", { name: /Thinking/ });
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    const contentText = screen.getByText("Checking color contrast ratios across roles.");
    expect(contentText).toHaveAttribute("aria-busy", "true");
    await expectNoAxeViolations(container);

    rerender(
      <Reasoning streaming={false} duration={4}>
        <ReasoningTrigger />
        <ReasoningContent>Checking color contrast ratios across roles.</ReasoningContent>
      </Reasoning>,
    );

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Thought for 4s" })).toHaveAttribute("aria-expanded", "false");
    });
  });

  it("respects a manual user toggle during streaming instead of auto-collapsing", async () => {
    const { rerender } = render(
      <Reasoning streaming>
        <ReasoningTrigger />
        <ReasoningContent>Step-by-step analysis.</ReasoningContent>
      </Reasoning>,
    );
    const trigger = screen.getByRole("button", { name: /Thinking/ });
    // User closes then re-opens manually while still streaming.
    await userEvent.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");

    rerender(
      <Reasoning streaming={false} duration={2}>
        <ReasoningTrigger />
        <ReasoningContent>Step-by-step analysis.</ReasoningContent>
      </Reasoning>,
    );
    expect(screen.getByRole("button", { name: "Thought for 2s" })).toHaveAttribute("aria-expanded", "true");
  });

  it.each<ReasoningVariant>(["pill", "ghost", "card", "peek"])("renders the %s variant accessibly", async (variant) => {
    const { container } = render(
      <Reasoning variant={variant} duration={3} defaultOpen>
        <ReasoningTrigger />
        <ReasoningContent>Weighing two color roles.</ReasoningContent>
      </Reasoning>,
    );
    expect(container.querySelector('[data-slot="reasoning"]')).toHaveAttribute("data-variant", variant);
    expect(screen.getByRole("button", { name: "Thought for 3s" })).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("Weighing two color roles.")).toBeVisible();
    await expectNoAxeViolations(container);
  });

  it("peeks at the newest lines while streaming and shows the whole trace on press", async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    const trace = (streaming: boolean) => (
      <Reasoning variant="peek" streaming={streaming} duration={streaming ? undefined : 6} onOpenChange={onOpenChange}>
        <ReasoningTrigger />
        <ReasoningContent>Line one. Line two. Line three.</ReasoningContent>
      </Reasoning>
    );
    const { container, rerender } = render(trace(true));
    const root = container.querySelector('[data-slot="reasoning"]')!;

    // Opens capped, and says what a press will do.
    expect(root).toHaveAttribute("data-peeking");
    const trigger = screen.getByRole("button", { name: /Thinking.*show all/ });
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    await expectNoAxeViolations(container);

    // The first press releases the cap instead of closing.
    await user.click(trigger);
    expect(root).not.toHaveAttribute("data-peeking");
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(trigger).not.toHaveAccessibleName(/show all/);
    expect(onOpenChange).not.toHaveBeenCalled();

    // Pressed during the stream, so it stays open when thinking ends.
    rerender(trace(false));
    expect(screen.getByRole("button", { name: "Thought for 6s" })).toHaveAttribute("aria-expanded", "true");

    // After that the trigger is an ordinary toggle.
    await user.click(screen.getByRole("button", { name: "Thought for 6s" }));
    expect(screen.getByRole("button", { name: "Thought for 6s" })).toHaveAttribute("aria-expanded", "false");
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("collapses a peek that nobody touched once thinking ends", async () => {
    const trace = (streaming: boolean) => (
      <Reasoning variant="peek" streaming={streaming} duration={streaming ? undefined : 2}>
        <ReasoningTrigger />
        <ReasoningContent>Short thought.</ReasoningContent>
      </Reasoning>
    );
    const { container, rerender } = render(trace(true));
    expect(container.querySelector('[data-slot="reasoning"]')).toHaveAttribute("data-peeking");
    rerender(trace(false));
    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Thought for 2s" })).toHaveAttribute("aria-expanded", "false");
    });
    expect(container.querySelector('[data-slot="reasoning"]')).not.toHaveAttribute("data-peeking");
  });
});

describe("ToolCall", () => {
  it("opens on awaiting-approval, invokes approve/deny callbacks, and hides approval bar when done", async () => {
    const onApprove = vi.fn();
    const onDeny = vi.fn();

    function InteractiveTool() {
      const [state, setState] = React.useState<ToolCallState>("awaiting-approval");
      return (
        <ToolCall state={state}>
          <ToolCallTrigger name="run_sql" summary="SELECT count(*) FROM sessions" />
          <ToolCallContent>
            <ToolCallSection label="Input" value={{ query: "SELECT count(*) FROM sessions" }} />
          </ToolCallContent>
          <ToolCallApproval
            onApprove={() => {
              onApprove();
              setState("done");
            }}
            onDeny={() => {
              onDeny();
              setState("denied");
            }}
          />
        </ToolCall>
      );
    }

    const { container } = render(<InteractiveTool />);
    expect(screen.getByRole("button", { name: /run_sql/ })).toHaveAttribute("aria-expanded", "true");
    const approvalGroup = screen.getByRole("group", { name: "Tool approval" });
    await expectNoAxeViolations(container);

    await userEvent.click(within(approvalGroup).getByRole("button", { name: "Approve" }));
    expect(onApprove).toHaveBeenCalledOnce();
    expect(screen.queryByRole("group", { name: "Tool approval" })).not.toBeInTheDocument();
    expect(screen.getByText("Done")).toBeInTheDocument();
  });

  it("renders error payloads with copy support", async () => {
    const user = userEvent.setup();
    const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
    const { container } = render(
      <ToolCall state="error">
        <ToolCallTrigger name="fetch_url" summary="https://example.com" />
        <ToolCallContent>
          <ToolCallSection label="Error" value="ETIMEDOUT: connection timed out" tone="error" />
        </ToolCallContent>
      </ToolCall>,
    );

    expect(screen.getByText("ETIMEDOUT: connection timed out")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Copy error" }));
    expect(writeText).toHaveBeenCalledWith("ETIMEDOUT: connection timed out");
    expect(await screen.findByRole("button", { name: "Copied" })).toBeInTheDocument();
    await expectNoAxeViolations(container);
  });
});

describe("Sources & InlineCitation", () => {
  it("renders accessible inline citations and toggles the sources tray", async () => {
    const { container } = render(
      <div>
        <p>
          Expressive uses HCT color roles
          <InlineCitation
            index={1}
            href="https://m3.material.io/styles/color/roles"
            title="Color roles"
            excerpt="Dynamic schemes derive every container and on-container role from one seed."
          />
          .
        </p>
        <Sources count={2}>
          <SourcesTrigger />
          <SourcesList>
            <SourceItem index={1} href="https://m3.material.io/styles/color/roles" title="Color roles" />
            <SourceItem index={2} href="https://base-ui.com/react/components/preview-card" title="Base UI Preview Card" />
          </SourcesList>
        </Sources>
      </div>,
    );

    const citation = screen.getByRole("link", { name: "Source 1: Color roles" });
    expect(citation).toHaveAttribute("href", "https://m3.material.io/styles/color/roles");

    const trigger = screen.getByRole("button", { name: "2 sources" });
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    const list = screen.getByRole("list", { name: "Sources" });
    expect(within(list).getAllByRole("link")).toHaveLength(2);
    expect(within(list).getByText("m3.material.io")).toBeInTheDocument();
    expect(within(list).getByText("base-ui.com")).toBeInTheDocument();
    await expectNoAxeViolations(container);
  });
});

describe("Plan", () => {
  it("renders step statuses, marks the running step as current, and collapses", async () => {
    const { container } = render(
      <Plan streaming completed={2} total={5}>
        <PlanTrigger title="Build AI components" />
        <PlanList>
          <PlanStep status="done" title="Inspect registry conventions" />
          <PlanStep status="done" title="Add general primitives" />
          <PlanStep status="running" title="Implement agent panels" description="Plan and Artifact components" />
          <PlanStep status="pending" title="Write accessibility tests" />
          <PlanStep status="skipped" title="Add resizable splitters" />
        </PlanList>
        <PlanActions>
          <Button size="xs" variant="outlined">
            Cancel
          </Button>
        </PlanActions>
      </Plan>,
    );

    expect(screen.getByText("2 / 5")).toBeInTheDocument();
    const steps = screen.getAllByRole("listitem");
    expect(steps).toHaveLength(5);
    expect(steps[2]).toHaveAttribute("aria-current", "step");
    expect(steps[2]).toHaveTextContent("In progress:");
    expect(steps[4]).toHaveTextContent("Skipped:");
    await expectNoAxeViolations(container);

    const trigger = screen.getByRole("button", { name: /Build AI components/ });
    expect(trigger).toHaveAccessibleName(/2 of 5 done/);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    await userEvent.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "false");
  });
});

describe("Artifact & ArtifactCard", () => {
  it("switches Preview and Code tabs, copies code, downloads and closes", async () => {
    const user = userEvent.setup();
    const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
    const onDownload = vi.fn();
    const onClose = vi.fn();
    const onCardClick = vi.fn();

    const { container } = render(
      <div>
        <ArtifactCard title="Counter.tsx" subtitle="React · v1" language="tsx" active onClick={onCardClick} />
        <Artifact
          title="Counter.tsx"
          subtitle="React · v1"
          language="tsx"
          code={"export function Counter() {\n  return <button>Count</button>;\n}"}
          preview={<div>Live counter preview</div>}
          onDownload={onDownload}
          onClose={onClose}
        />
      </div>,
    );

    const card = screen.getByRole("button", { name: /Counter\.tsx/ });
    expect(card).toHaveAttribute("aria-pressed", "true");
    await user.click(card);
    expect(onCardClick).toHaveBeenCalledOnce();

    expect(screen.getByText("Live counter preview")).toBeVisible();
    await user.click(screen.getByRole("tab", { name: "Code" }));
    expect(screen.getByText(/export function Counter/)).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Copy" }));
    expect(writeText).toHaveBeenCalledWith("export function Counter() {\n  return <button>Count</button>;\n}");
    expect(await screen.findByRole("button", { name: "Copied" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Download" }));
    expect(onDownload).toHaveBeenCalledOnce();

    await user.click(screen.getByRole("button", { name: "Close artifact" }));
    expect(onClose).toHaveBeenCalledOnce();
    await expectNoAxeViolations(container);
  });

  it("renders as a bottom sheet dialog on phone viewports", async () => {
    const originalMatchMedia = window.matchMedia;
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: query.includes("767.98px"),
        media: query,
        onchange: null,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });

    try {
      render(
        <Artifact
          open
          title="theme.css"
          language="css"
          code=":root { --ex-color-primary: #6750a4; }"
          onClose={() => {}}
        />,
      );
      const dialog = await screen.findByRole("dialog", { name: "theme.css" });
      expect(within(dialog).getByText(/--ex-color-primary/)).toBeInTheDocument();
    } finally {
      await act(async () => {
        Object.defineProperty(window, "matchMedia", { writable: true, value: originalMatchMedia });
      });
    }
  });
});
