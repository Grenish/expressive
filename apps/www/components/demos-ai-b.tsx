"use client";

import * as React from "react";
import { Button } from "@/registry/components/button";
import { ConnectedButton, ConnectedButtonGroup } from "@/registry/components/button-group";
import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from "@/registry/components/collapsible";
import { PreviewCard, PreviewCardContent, PreviewCardTrigger } from "@/registry/components/preview-card";
import { ShimmerText, Skeleton, type ShimmerTone } from "@/registry/components/skeleton";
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
import { Plan, PlanActions, PlanList, PlanStep, PlanTrigger, type PlanStepStatus } from "@/registry/components/plan";
import { Artifact, ArtifactCard } from "@/registry/components/artifact";
import { Shape } from "@/registry/components/shape";
import { Icon } from "@/components/icons";

const stay = (event: React.MouseEvent) => event.preventDefault();

/* ------------------------------------------------------------- Collapsible */

export function CollapsibleDemo() {
  const heading = "text-label-small uppercase tracking-[0.08em] text-on-surface-variant";
  return (
    <div className="flex w-full max-w-lg flex-col gap-6">
      <div className="flex flex-col gap-2">
        <span className={heading}>Filled</span>
        <Collapsible variant="filled" defaultOpen>
          <CollapsibleTrigger
            icon={<Icon name="settings" />}
            supportingText="Sampling and token limits"
            meta="3 params"
          >
            Model parameters
          </CollapsibleTrigger>
          <CollapsiblePanel className="flex flex-col gap-2">
            <div className="flex justify-between">
              <span>Temperature</span>
              <span className="font-mono text-on-surface">0.4</span>
            </div>
            <div className="flex justify-between">
              <span>Max output tokens</span>
              <span className="font-mono text-on-surface">4,096</span>
            </div>
            <div className="flex justify-between">
              <span>Reasoning effort</span>
              <span className="font-mono text-on-surface">medium</span>
            </div>
          </CollapsiblePanel>
        </Collapsible>
      </div>

      <div className="flex flex-col gap-2">
        <span className={heading}>Pill morph</span>
        <Collapsible variant="pill">
          <CollapsibleTrigger icon={<Icon name="bolt" />} meta="3 keys">
            Recovery keys
          </CollapsibleTrigger>
          <CollapsiblePanel className="flex flex-col gap-1.5 font-mono text-body-small text-on-surface">
            <span>amber-cedar-4821</span>
            <span>linen-river-9043</span>
            <span>quartz-harbor-1176</span>
          </CollapsiblePanel>
        </Collapsible>
      </div>

      <div className="flex flex-col gap-2">
        <span className={heading}>Outlined</span>
        <Collapsible variant="outlined">
          <CollapsibleTrigger icon={<Icon name="document" />} meta="Findable">
            Shipping &amp; returns
          </CollapsibleTrigger>
          <CollapsiblePanel hiddenUntilFound>
            Orders ship within two working days with tracked delivery. Uses <code className="font-mono text-on-surface">hiddenUntilFound</code> so browser find-in-page opens this panel on a match.
          </CollapsiblePanel>
        </Collapsible>
      </div>

      <div className="flex flex-col gap-2">
        <span className={heading}>Tonal</span>
        <Collapsible variant="tonal" defaultOpen>
          <CollapsibleTrigger icon={<Icon name="lightbulb" />}>
            Why spring height feels better
          </CollapsibleTrigger>
          <CollapsiblePanel>
            Animating panel height on Expressive&apos;s spatial spring preserves layout continuity and lets users interrupt mid-flight without snapping.
          </CollapsiblePanel>
        </Collapsible>
      </div>

      <div className="flex flex-col gap-2">
        <span className={heading}>Ghost inline</span>
        <Collapsible variant="ghost" defaultOpen>
          <CollapsibleTrigger meta="v2.4">Release notes</CollapsibleTrigger>
          <CollapsiblePanel className="flex flex-col gap-1.5">
            <span>Added five styled disclosure variants with built-in indicators.</span>
            <span>Kept the default plain variant unstyled for AI trace primitives.</span>
          </CollapsiblePanel>
        </Collapsible>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------- PreviewCard */

export function PreviewCardDemo() {
  return (
    <p className="max-w-lg text-body-large text-on-surface">
      Expressive combines{" "}
      <PreviewCard>
        <PreviewCardTrigger href="https://m3.material.io" onClick={stay}>
          Material 3 Expressive
        </PreviewCardTrigger>
        <PreviewCardContent>
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center gap-2 text-label-small text-on-surface-variant">
              <Shape name="flower" className="size-4 text-primary" />
              m3.material.io
            </div>
            <div className="text-title-small text-on-surface">Material 3 Expressive</div>
            <p className="text-body-small text-on-surface-variant">
              Dynamic HCT color roles, spring-driven spatial and effects motion tokens, and 35 morphing shapes.
            </p>
          </div>
        </PreviewCardContent>
      </PreviewCard>{" "}
      with accessible primitives from{" "}
      <PreviewCard>
        <PreviewCardTrigger href="https://base-ui.com" onClick={stay}>
          Base UI
        </PreviewCardTrigger>
        <PreviewCardContent>
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center gap-2 text-label-small text-on-surface-variant">
              <Shape name="cookie-4" className="size-4 text-tertiary" />
              base-ui.com
            </div>
            <div className="text-title-small text-on-surface">Base UI</div>
            <p className="text-body-small text-on-surface-variant">
              Unstyled React components focused on keyboard interaction, focus management and ARIA semantics.
            </p>
          </div>
        </PreviewCardContent>
      </PreviewCard>
      . Hover either link to preview it without interrupting keyboard focus.
    </p>
  );
}

/* --------------------------------------------------------------- Skeleton */

export function SkeletonDemo() {
  const [tone, setTone] = React.useState<ShimmerTone>("tertiary");
  return (
    <div className="flex w-full max-w-lg flex-col gap-6">
      <div className="flex items-start gap-3 rounded-shape-large border border-outline-variant/60 bg-surface-container-low p-4">
        <Skeleton variant="circle" className="size-10 shrink-0" />
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <Skeleton variant="text" className="w-1/3" />
          <Skeleton variant="text" lines={3} />
          <Skeleton className="h-24 w-full" />
        </div>
      </div>

      <div className="flex flex-col items-start gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <ConnectedButtonGroup value={[tone]} onValueChange={(next) => next[0] && setTone(next[0] as ShimmerTone)}>
            <ConnectedButton value="tertiary">Tertiary</ConnectedButton>
            <ConnectedButton value="primary">Primary</ConnectedButton>
            <ConnectedButton value="neutral">Neutral</ConnectedButton>
          </ConnectedButtonGroup>
        </div>
        <ShimmerText tone={tone} className="text-title-medium">
          Synthesizing design tokens from your seed color…
        </ShimmerText>
      </div>
    </div>
  );
}

/* --------------------------------------------------------------- Reasoning */

const reasoningSteps = [
  "Inspecting existing color roles in tokens/colors.ts to ensure AA contrast in light and dark schemes.",
  "Mapping active AI states (thinking, tool execution, shimmer) onto the seed-derived tertiary palette.",
  "Checking that the tertiary accent still reads as “busy” next to primary buttons.",
  "Verifying collapsible transitions use spatial springs and respect prefers-reduced-motion.",
  "Confirming the live region only announces start and finish, not every token.",
  "Drafting the answer: keep tertiary for AI activity, primary for actions.",
];

const reasoningVariants: Array<{ variant: ReasoningVariant; label: string; open: boolean }> = [
  { variant: "pill", label: "Pill", open: true },
  { variant: "ghost", label: "Ghost", open: false },
  { variant: "card", label: "Card", open: true },
  { variant: "peek", label: "Peek · replay to see it follow the stream", open: false },
];

export function ReasoningDemo() {
  const [streaming, setStreaming] = React.useState(false);
  const [shownLines, setShownLines] = React.useState(reasoningSteps.length);
  const [duration, setDuration] = React.useState<number | undefined>(5);
  const heading = "text-label-small uppercase tracking-[0.08em] text-on-surface-variant";

  React.useEffect(() => {
    if (!streaming) return;
    setShownLines(1);
    const timers = reasoningSteps.slice(1).map((_, i) => setTimeout(() => setShownLines(i + 2), (i + 1) * 800));
    timers.push(setTimeout(() => setStreaming(false), reasoningSteps.length * 800 + 400));
    return () => timers.forEach(clearTimeout);
  }, [streaming]);

  const replay = () => {
    setDuration(undefined);
    setStreaming(true);
  };

  return (
    <div className="flex w-full max-w-xl flex-col items-start gap-6">
      <Button size="xs" variant="tonal" icon={<Icon name="redo" />} onClick={replay} disabled={streaming}>
        {streaming ? "Thinking…" : "Replay stream"}
      </Button>
      {reasoningVariants.map(({ variant, label, open }) => (
        <div key={variant} className="flex w-full flex-col gap-2">
          <span className={heading}>{label}</span>
          <Reasoning variant={variant} streaming={streaming} duration={duration} defaultOpen={open}>
            <ReasoningTrigger />
            <ReasoningContent>
              <div className="flex flex-col gap-1.5">
                {reasoningSteps.slice(0, shownLines).map((line, i) => (
                  <p key={i}>{line}</p>
                ))}
              </div>
            </ReasoningContent>
          </Reasoning>
        </div>
      ))}
    </div>
  );
}

/* ---------------------------------------------------------------- ToolCall */

export function ToolCallDemo() {
  const [state, setState] = React.useState<ToolCallState>("awaiting-approval");
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  React.useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const approve = () => {
    setState("running");
    timer.current = setTimeout(() => setState("done"), 1400);
  };

  return (
    <div className="flex w-full max-w-xl flex-col gap-3">
      <ToolCall state={state}>
        <ToolCallTrigger
          name="generate_theme"
          summary="seed: #0B57D0 · expressive"
          duration={state === "done" ? "180ms" : undefined}
        />
        <ToolCallContent>
          <ToolCallSection label="Input" value={{ seed: "#0B57D0", variant: "expressive", contrast: 0 }} />
          {state === "done" && (
            <ToolCallSection
              label="Output"
              value={{ primary: "#0B57D0", tertiary: "#6B5778", rolesGenerated: 49 }}
            />
          )}
        </ToolCallContent>
        <ToolCallApproval
          message="Write generated tokens to expressive.css?"
          onApprove={approve}
          onDeny={() => setState("denied")}
        />
      </ToolCall>

      <ToolCall state="error" defaultOpen={false}>
        <ToolCallTrigger name="fetch_spec" summary="https://m3.material.io/ai" />
        <ToolCallContent>
          <ToolCallSection label="Error" value="404 Not Found: Material 3 Expressive has no published chat spec." tone="error" />
        </ToolCallContent>
      </ToolCall>

      {state !== "awaiting-approval" && (
        <Button size="xs" variant="outlined" className="self-start" onClick={() => setState("awaiting-approval")}>
          Reset approval demo
        </Button>
      )}
    </div>
  );
}

/* ----------------------------------------------------------------- Sources */

export function SourcesDemo() {
  return (
    <div className="flex w-full max-w-xl flex-col gap-3">
      <p className="text-body-large text-on-surface">
        Material 3 Expressive derives its tonal surface hierarchy and tertiary accent from one HCT seed color
        <InlineCitation
          index={1}
          href="https://m3.material.io/styles/color/roles"
          title="Material 3 color roles"
          excerpt="Tonal palettes guarantee accessible contrast between every container role and its paired on-color."
          meta="Spec"
        />
        , while interactive popups inherit keyboard and focus behavior from Base UI
        <InlineCitation
          index={2}
          href="https://base-ui.com/react/components/preview-card"
          title="Base UI Preview Card"
          excerpt="Shows a destination preview on hover without disrupting keyboard or screen-reader navigation."
          meta="Docs"
        />
        .
      </p>

      <Sources count={3} defaultOpen>
        <SourcesTrigger />
        <SourcesList>
          <SourceItem
            index={1}
            href="https://m3.material.io/styles/color/roles"
            title="Material 3 color roles"
            excerpt="Tonal palettes and dynamic container roles."
            onClick={stay}
          />
          <SourceItem
            index={2}
            href="https://base-ui.com/react/components/preview-card"
            title="Base UI Preview Card"
            excerpt="Accessible link previews for React."
            onClick={stay}
          />
          <SourceItem
            index={3}
            href="https://m3.material.io/styles/motion/overview"
            title="Expressive spring motion"
            excerpt="Spatial and effects spring physics."
            onClick={stay}
          />
        </SourcesList>
      </Sources>
    </div>
  );
}

/* -------------------------------------------------------------------- Plan */

const planStepDefs = [
  { title: "Audit registry tokens and Base UI primitives", description: "Check collapsible, preview-card and motion tokens." },
  { title: "Build core disclosure and citation components", description: "Reasoning, ToolCall and Sources with tertiary active states." },
  { title: "Compose Artifact panel with responsive sheet", description: "Docked side panel on desktop, BottomSheet on phones." },
  { title: "Verify keyboard, ARIA and axe-core checks", description: "Run registry test suite and shape lint." },
];

export function PlanDemo() {
  const [step, setStep] = React.useState(2);

  const statusFor = (index: number): PlanStepStatus => {
    if (index < step) return "done";
    if (index === step) return "running";
    return "pending";
  };

  const completed = Math.min(step, planStepDefs.length);
  const streaming = step < planStepDefs.length;

  return (
    <div className="flex w-full max-w-xl flex-col gap-3">
      <Plan streaming={streaming} completed={completed} total={planStepDefs.length}>
        <PlanTrigger title="Ship Expressive AI components" />
        <PlanList>
          {planStepDefs.map((item, i) => (
            <PlanStep
              key={item.title}
              status={statusFor(i)}
              title={item.title}
              description={item.description}
              meta={i < step ? `${(i + 1) * 1.2}s` : undefined}
            />
          ))}
          <PlanStep status="skipped" title="Add resizable pane drag handles" description="Deferred to Wave 2." />
        </PlanList>
        <PlanActions>
          <Button size="xs" variant="outlined" onClick={() => setStep(0)}>
            Reset
          </Button>
          <Button
            size="xs"
            variant="filled"
            disabled={step >= planStepDefs.length}
            onClick={() => setStep((s) => Math.min(planStepDefs.length, s + 1))}
          >
            Advance step
          </Button>
        </PlanActions>
      </Plan>
    </div>
  );
}

/* ---------------------------------------------------------------- Artifact */

const sampleArtifactCode = `import { Button } from "@/components/expressive/button";
import { Shape } from "@/components/expressive/shape";

export function WelcomeCard() {
  return (
    <div className="flex items-center gap-4 rounded-shape-extra-large bg-tertiary-container p-5 text-on-tertiary-container">
      <Shape name="soft-burst" className="size-10 shrink-0" />
      <div className="min-w-0 flex-1">
        <h3 className="text-title-medium">Seed theme ready</h3>
        <p className="text-body-small opacity-85">All 49 color roles synced.</p>
      </div>
      <Button size="xs" variant="filled">Apply</Button>
    </div>
  );
}`;

export function ArtifactDemo() {
  const [open, setOpen] = React.useState(true);
  const [applied, setApplied] = React.useState(false);

  return (
    <div className="flex w-full flex-col gap-4 md:flex-row md:items-stretch">
      <div className="flex min-w-0 flex-1 flex-col justify-between gap-4 rounded-shape-large border border-outline-variant/60 bg-surface p-4">
        <div className="flex flex-col gap-3">
          <p className="text-body-medium text-on-surface">
            I created a WelcomeCard component using your tertiary container role and a morphable Expressive shape.
          </p>
          <ArtifactCard
            title="WelcomeCard.tsx"
            subtitle="React component · v1"
            language="tsx"
            active={open}
            onClick={() => setOpen((value) => !value)}
          />
        </div>
        <p className="text-body-small text-on-surface-variant">
          Click the card to toggle the docked panel (or bottom sheet on narrow viewports).
        </p>
      </div>

      <Artifact
        open={open}
        onOpenChange={setOpen}
        title="WelcomeCard.tsx"
        subtitle="React component · v1"
        language="tsx"
        width="19.5rem"
        code={sampleArtifactCode}
        preview={
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-3.5 rounded-shape-extra-large bg-tertiary-container p-4 text-on-tertiary-container">
              <Shape name={applied ? "flower" : "soft-burst"} className="size-10 shrink-0" />
              <div className="min-w-0 flex-1">
                <div className="text-title-small">Seed theme ready</div>
                <p className="text-body-small opacity-85">
                  {applied ? "Applied to preview surface." : "All 49 color roles synced."}
                </p>
              </div>
              <Button size="xs" variant="filled" onClick={() => setApplied((v) => !v)}>
                {applied ? "Reset" : "Apply"}
              </Button>
            </div>
            <p className="text-body-small text-on-surface-variant">
              Switch to the Code tab to inspect the source, or copy and download from the header.
            </p>
          </div>
        }
      />
    </div>
  );
}
