import { act, fireEvent, render, renderHook, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import { VoiceOrb, useVoiceSession } from "@/registry/components/voice-orb";
import { AgentSwarm } from "@/registry/components/agent-swarm";
import { ContextMeter, contextBudget } from "@/registry/components/context-meter";
import { GenerativeDiff } from "@/registry/components/generative-diff";
import { ConversationBranch } from "@/registry/components/conversation-branch";
import { Checkpoint } from "@/registry/components/checkpoint";
import { ModelArena } from "@/registry/components/model-arena";
import { InlineAssistant } from "@/registry/components/inline-assistant";
import { AiMemory } from "@/registry/components/ai-memory";
import { LiveTranscript } from "@/registry/components/live-transcript";

const button = (name: string | RegExp) => screen.getByRole("button", { name });
const turns = [{ id: "a", speaker: "Ari", words: [
  { text: "Hello", start: 1, end: 2 }, { text: "again", start: 2, end: 3 },
] }];
const entries = [{ id: "units", label: "Distance", value: "Miles" }];
const agents = [{ id: "r", name: "Reader", task: "Check dates", status: "running" as const, detail: "Checking July" }];
const versions = [
  { id: "a", title: "Draft", time: "10:15", preview: "Earlier" },
  { id: "b", title: "Final", time: "11:30", preview: "Latest" },
];
const root = { id: "start", speaker: "Me", content: "Hello", replies: [{ id: "next", speaker: "Guide", content: "Hi" }] };
const edits = [{ id: "intro", before: "old", after: "new" }];
const answer = { id: "a", name: "Atlas", status: "done" as const, content: "Coast" };

describe("AI tools", () => {
  it("exposes the current audio state without requesting input on mount", () => {
    const { rerender } = render(<VoiceOrb state="speaking" spectrum={[0, 1]} />);
    expect(button("Voice speaking")).toHaveAttribute("data-state", "speaking");
    for (const state of ["connecting", "listening", "thinking", "talking"] as const) {
      rerender(<VoiceOrb state={state} />);
      expect(button(`Voice ${state}`)).toHaveAttribute("data-state", state);
    }
    rerender(<VoiceOrb state="idle" label="Ready" motion="none" />);
    expect(screen.getByRole("img", { name: "Ready" })).toHaveAttribute("data-state", "idle");
  });

  it("allows custom fog colors in both interactive and still modes", () => {
    const { rerender } = render(<VoiceOrb color="#22cc88" />);
    expect(button("Voice idle")).toHaveStyle({ color: "rgb(34, 204, 136)" });
    expect(button("Voice idle")).toHaveAccessibleDescription("Scatter the fog");
    expect(button("Voice idle")).toHaveAttribute("tabindex", "0");
    rerender(<VoiceOrb color="#fa713f" interactive={false} />);
    const still = screen.getByRole("img", { name: "Voice idle" });
    expect(still).toHaveStyle({ color: "rgb(250, 113, 63)" });
    expect(still).not.toHaveAttribute("tabindex");
  });

  it("supports a ribbon alongside the default fog and disables interaction when motion stops", () => {
    const { rerender } = render(<VoiceOrb />);
    expect(button("Voice idle")).toHaveAttribute("data-variant", "fog");
    rerender(<VoiceOrb variant="ribbon" state="listening" />);
    const loop = button("Voice listening");
    expect(loop).toHaveAttribute("data-variant", "ribbon");
    expect(loop).toHaveAccessibleDescription("Ripple the ribbon");
    rerender(<VoiceOrb variant="ribbon" state="speaking" motion="none" />);
    const still = screen.getByRole("img", { name: "Voice speaking" });
    expect(still).not.toHaveAttribute("tabindex");
    expect(still).not.toHaveAttribute("aria-description");
  });

  it("releases a microphone granted after a session was cancelled", async () => {
    let grant!: (stream: MediaStream) => void;
    const pending = new Promise<MediaStream>((done) => { grant = done; });
    const stop = vi.fn(), close = vi.fn(), getUserMedia = vi.fn(() => pending);
    vi.stubGlobal("AudioContext", class {
      createAnalyser = () => ({});
      resume = () => Promise.resolve();
      close = close;
    });
    vi.stubGlobal("navigator", { mediaDevices: { getUserMedia } });
    try {
      const { result } = renderHook(() => useVoiceSession());
      expect(getUserMedia).not.toHaveBeenCalled();
      await act(async () => { void result.current.start(); });
      expect(getUserMedia).toHaveBeenCalledOnce();
      expect(result.current.state).toBe("connecting");
      act(() => result.current.stop());
      expect(result.current.state).toBe("idle");
      await act(async () => grant({ getTracks: () => [{ stop }] } as unknown as MediaStream));
      expect(close).toHaveBeenCalledOnce();
      expect(stop).toHaveBeenCalledOnce();
      expect(result.current.state).toBe("idle");
    } finally { vi.unstubAllGlobals(); }
  });

  it("includes reply space and lets the caller remove context", async () => {
    const onRemove = vi.fn();
    const props = { segments: [{ label: "Brief", tokens: 80, onRemove }], capacity: 100, reserve: 30 };
    expect(contextBudget(props)).toEqual({ used: 80, remaining: -10, overCapacity: true });
    render(<ContextMeter {...props} defaultOpen />);
    await userEvent.click(button("Remove Brief"));
    expect(onRemove).toHaveBeenCalledOnce();
    expect(button(/10 over capacity/)).toHaveFocus();
  });

  it("runs the action for only the expanded worker", async () => {
    const retry = vi.fn(), cancel = vi.fn();
    const failed = { ...agents[0]!, id: "other", name: "Writer", status: "failed" as const };
    render(<AgentSwarm coordinator="Lead" agents={[...agents, failed]} defaultExpanded="other" onRetry={retry} onCancel={cancel} />);
    await userEvent.click(button("Retry Writer"));
    expect(retry).toHaveBeenCalledWith(failed);
    await userEvent.click(button(/Reader/));
    await userEvent.click(button("Cancel Reader"));
    expect(cancel).toHaveBeenCalledWith(agents[0]);
  });

  it("creates a preference and can exclude one without forgetting it", async () => {
    const add = vi.fn(), toggle = vi.fn(), forget = vi.fn();
    render(<AiMemory defaultOpen entries={entries} onSave={vi.fn()} onAdd={add} onToggle={toggle} onForget={forget} />);
    await userEvent.click(screen.getByRole("checkbox", { name: "Use Distance" }));
    expect(toggle).toHaveBeenCalledWith(entries[0], false);
    expect(forget).not.toHaveBeenCalled();
    await userEvent.click(button(/Add memory/));
    await userEvent.type(screen.getByLabelText("Memory name"), "Language");
    await userEvent.type(screen.getByLabelText("Memory value"), "English");
    await userEvent.click(button("Save"));
    expect(add).toHaveBeenCalledWith({ label: "Language", value: "English" });
  });

  it("reviews and undoes a change in an editable draft", async () => {
    const apply = vi.fn();
    const props = { onTextChange: vi.fn(), onApply: apply, onRequest: (s: string) => s.toUpperCase(), customInstruction: false };
    const { rerender } = render(<InlineAssistant {...props} text="go now" />);
    const field = screen.getByRole("textbox") as HTMLTextAreaElement;
    field.focus();
    field.setSelectionRange(3, 6);
    fireEvent.select(field);
    await userEvent.click(button("Rewrite"));
    expect(screen.getByText("NOW")).toBeVisible();
    await userEvent.click(button("Apply edit"));
    expect(apply).toHaveBeenCalledWith("go NOW");
    rerender(<InlineAssistant {...props} text="go NOW" />);
    await userEvent.click(button("Undo"));
    expect(apply).toHaveBeenLastCalledWith("go now");
  });

  it("reports over-budget context and expands the breakdown", async () => {
    render(<ContextMeter segments={[{ label: "Files", tokens: 120 }]} capacity={100} />);
    const toggle = button(/20 over capacity/);
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(toggle);
    expect(screen.getByText("Files")).toBeVisible();
    expect(toggle).toHaveAttribute("aria-expanded", "true");
  });

  it("inspects a running agent even with animations disabled", async () => {
    const inspect = vi.fn();
    const { container } = render(<AgentSwarm coordinator="Lead" agents={agents} motion="none" onInspect={inspect} />);
    expect(container.querySelector("animate")).toBeNull();
    await userEvent.click(button(/Reader/));
    expect(inspect).toHaveBeenCalledWith(agents[0]);
    expect(screen.getByText("Checking July")).toBeVisible();
  });

  it("accepts, rejects and undoes changes by stable ID", async () => {
    const decide = vi.fn();
    const { rerender } = render(<GenerativeDiff edits={edits} decisions={{}} onDecision={decide} />);
    await userEvent.click(button("Reject"));
    expect(decide).toHaveBeenCalledWith("intro", "rejected");
    await userEvent.click(button("Accept"));
    expect(decide).toHaveBeenCalledWith("intro", "accepted");
    rerender(<GenerativeDiff edits={edits} decisions={{ intro: "accepted" }} onDecision={decide} />);
    await userEvent.click(button("Undo"));
    expect(decide).toHaveBeenLastCalledWith("intro", "pending");
  });

  it("forks from the chosen node without selecting a different ancestor", async () => {
    const select = vi.fn();
    const fork = vi.fn();
    render(<ConversationBranch root={root} selected="start" onSelect={select} onFork={fork} />);
    await userEvent.click(button(/Guide/));
    expect(select).toHaveBeenCalledWith(root.replies[0]);
    await userEvent.click(screen.getAllByRole("button", { name: "Fork" })[1]!);
    expect(fork).toHaveBeenCalledWith(root.replies[0]);
  });

  it("previews and compares without restoring until requested", async () => {
    const restore = vi.fn();
    render(<Checkpoint versions={versions} current="b" onRestore={restore} />);
    await userEvent.click(button(/Draft/));
    await userEvent.click(button("Compare"));
    expect(screen.getByText("Earlier")).toBeVisible();
    expect(screen.getByText("Latest")).toBeVisible();
    expect(restore).not.toHaveBeenCalled();
    await userEvent.click(button("Restore version"));
    expect(restore).toHaveBeenCalledWith(versions[0]);
  });

  it("dispatches one shared prompt, stops and gates voting while streaming", async () => {
    const props = { onSend: vi.fn(), onStop: vi.fn(), onChoose: vi.fn() };
    const { rerender } = render(<ModelArena {...props} responses={[answer]} />);
    await userEvent.type(screen.getByRole("textbox"), "  Routes  {Enter}");
    expect(props.onSend).toHaveBeenCalledWith("Routes");
    await userEvent.click(button("Choose Atlas"));
    expect(props.onChoose).toHaveBeenCalledWith(answer);
    rerender(<ModelArena {...props} responses={[answer, { ...answer, id: "b", name: "Cove", status: "streaming" }]} />);
    expect(button("Choose Atlas")).toBeDisabled();
    await userEvent.click(button("Stop"));
    expect(props.onStop).toHaveBeenCalledOnce();
  });

  it("applies only the selected occurrence", async () => {
    const apply = vi.fn();
    render(<InlineAssistant text="sea and sea" onRequest={(s) => s.toUpperCase()} onApply={apply} />);
    const paragraph = screen.getByText("sea and sea");
    const range = document.createRange();
    range.setStart(paragraph.firstChild!, 8);
    range.setEnd(paragraph.firstChild!, 11);
    window.getSelection()!.removeAllRanges();
    window.getSelection()!.addRange(range);
    fireEvent.pointerUp(paragraph);
    await userEvent.click(button("Rewrite"));
    await userEvent.click(button("Apply edit"));
    expect(apply).toHaveBeenCalledWith("sea and SEA");
  });

  it("discards a late response after Escape", async () => {
    let resolve!: (result: string) => void;
    const pending = new Promise<string>((done) => { resolve = done; });
    render(<InlineAssistant text="Draft" onRequest={() => pending} onApply={vi.fn()} />);
    await userEvent.click(button("Edit entire passage"));
    await userEvent.click(button("Expand"));
    fireEvent.keyDown(button("Close"), { key: "Escape" });
    await act(async () => resolve("Late result"));
    await userEvent.click(button("Edit entire passage"));
    expect(screen.queryByText("Late result")).not.toBeInTheDocument();
  });

  it("saves a memory and asks before forgetting it", async () => {
    const save = vi.fn();
    const forget = vi.fn();
    render(<AiMemory defaultOpen entries={entries} onSave={save} onForget={forget} />);
    await userEvent.click(button("Edit"));
    const field = screen.getByRole("textbox", { name: "Distance" });
    await userEvent.clear(field);
    await userEvent.type(field, "km");
    await userEvent.click(button("Save"));
    expect(save).toHaveBeenCalledWith({ ...entries[0], value: "km" });
    await userEvent.click(button("Forget"));
    expect(forget).not.toHaveBeenCalled();
    await userEvent.click(button("Confirm forget"));
    expect(forget).toHaveBeenCalledWith(entries[0]);
  });

  it("highlights exactly one word on a boundary and seeks by speaker or waveform", async () => {
    const seek = vi.fn();
    const { container } = render(<LiveTranscript turns={turns} peaks={[0, 1]} time={2} duration={3} onSeek={seek} />);
    expect(container.querySelectorAll("[aria-current=time]")).toHaveLength(1);
    expect(screen.getByText("again")).toHaveAttribute("aria-current", "time");
    await userEvent.click(button(/Ari/));
    expect(seek).toHaveBeenCalledWith(1);
    fireEvent.change(screen.getByRole("slider"), { target: { value: "2.5" } });
    expect(seek).toHaveBeenCalledWith(2.5);
  });

  it("exposes the controls to assistive technology", async () => {
    const noop = vi.fn();
    const { container } = render(<main>
      <VoiceOrb /><AgentSwarm coordinator="Lead" agents={agents} />
      <ContextMeter segments={[{ label: "Map", tokens: 4 }]} capacity={10} defaultOpen />
      <GenerativeDiff edits={edits} decisions={{}} onDecision={noop} />
      <ConversationBranch root={root} selected="start" onSelect={noop} onFork={noop} />
      <Checkpoint versions={versions} current="a" onRestore={noop} />
      <ModelArena responses={[answer]} onSend={noop} onChoose={noop} />
      <InlineAssistant text="A draft" onApply={noop} onRequest={() => "New draft"} />
      <AiMemory entries={entries} onSave={noop} onForget={noop} defaultOpen />
      <LiveTranscript turns={turns} peaks={[1]} time={1} duration={3} onSeek={noop} />
    </main>);
    expect(within(container).getByRole("slider")).toHaveAccessibleName();
    const results = await axe.run(container, { rules: { "color-contrast": { enabled: false } } });
    expect(results.violations.map((v) => v.id)).toEqual([]);
  });
});
