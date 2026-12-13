import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import { VoiceAssistantBlock } from "@/registry/components/blocks/voice-assistant";

const button = (name: string) => screen.getByRole("button", { name });
const assistant = () => document.querySelector('[data-slot="voice-assistant"]');

class MockRecognition {
  start = vi.fn();
  stop = vi.fn();
  abort = vi.fn();
  onstart!: () => void;
  onend!: () => void;
  onerror!: (event: { error: string }) => void;
  onresult!: (event: { results: { isFinal: boolean; 0: { transcript: string } }[] }) => void;
  report(transcript: string, isFinal: boolean) {
    this.onresult({ results: [{ isFinal, 0: { transcript } }] });
  }
}

function mockMic() {
  const mic = new MockRecognition();
  vi.stubGlobal(
    "SpeechRecognition",
    class {
      constructor() {
        return mic;
      }
    },
  );
  return mic;
}

describe("VoiceAssistantBlock", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("waits for an explicit mic action and submits only finalized speech", async () => {
    const mic = mockMic();
    const onRequest = vi.fn().mockResolvedValue("Here is the plan.");
    const { container } = render(<VoiceAssistantBlock defaultSpeak={false} onRequest={onRequest} />);
    expect(mic.start).not.toHaveBeenCalled();
    expect(button("Voice idle")).toHaveAttribute("data-variant", "ribbon");
    await userEvent.click(button("Pause animation"));
    expect(screen.getByRole("img", { name: "Voice idle" })).toBeVisible();
    await userEvent.click(button("Resume animation"));
    const result = await axe.run(container, { rules: { "color-contrast": { enabled: false } } });
    expect(result.violations.map((v) => v.id)).toEqual([]);
    await userEvent.click(button("Start listening"));
    expect(mic.start).toHaveBeenCalledOnce();
    expect(assistant()).toHaveAttribute("data-state", "connecting");
    act(() => {
      mic.onstart();
      mic.report("Plan", false);
    });
    expect(screen.getByRole("status")).toHaveTextContent("Plan");
    expect(assistant()).toHaveAttribute("data-state", "listening");
    expect(onRequest).not.toHaveBeenCalled();
    await userEvent.click(button("Stop listening"));
    expect(mic.stop).toHaveBeenCalledOnce();
    await act(async () => {
      mic.report("Plan my week", true);
      mic.onend();
    });
    expect(onRequest).toHaveBeenCalledWith([{ role: "user", text: "Plan my week" }], expect.any(AbortSignal));
    expect(screen.getByText("Here is the plan.")).toBeVisible();
    expect(assistant()).toHaveAttribute("data-state", "idle");
  });

  it("falls back to text when the microphone is denied and retains history across turns", async () => {
    const mic = mockMic();
    const onRequest = vi.fn().mockResolvedValueOnce("One").mockResolvedValueOnce("Two");
    render(<VoiceAssistantBlock defaultSpeak={false} onRequest={onRequest} />);
    await userEvent.click(button("Start listening"));
    act(() => mic.onerror({ error: "not-allowed" }));
    expect(screen.getByRole("alert")).toHaveTextContent("denied");
    expect(mic.abort).toHaveBeenCalledOnce();
    await userEvent.type(screen.getByRole("textbox"), "First{Enter}");
    await screen.findByText("One");
    await userEvent.type(screen.getByRole("textbox"), "Next{Enter}");
    expect(onRequest.mock.calls[1]![0]).toEqual([
      { role: "user", text: "First" },
      { role: "assistant", text: "One" },
      { role: "user", text: "Next" },
    ]);
    await userEvent.click(button("Transcript"));
    const history = within(screen.getByRole("complementary"));
    expect(history.getByText("One")).toBeVisible();
    expect(history.getByText("Two")).toBeVisible();
    await userEvent.click(button("Clear"));
    await userEvent.click(button("Clear all"));
    expect(history.queryByText("First")).toBeNull();
  });

  it("cancels work and ignores late responses", async () => {
    let resolve!: (reply: string) => void;
    const response = new Promise<string>((done) => {
      resolve = done;
    });
    const onRequest = vi.fn((_messages: unknown, _signal: AbortSignal) => response);
    render(<VoiceAssistantBlock onRequest={onRequest} />);
    await userEvent.click(button("Plan my day"));
    expect(assistant()).toHaveAttribute("data-state", "thinking");
    await userEvent.click(button("Stop response"));
    expect(onRequest.mock.calls[0]![1].aborted).toBe(true);
    await act(async () => resolve("Stale answer"));
    expect(screen.queryByText("Stale answer")).toBeNull();
    expect(assistant()).toHaveAttribute("data-state", "idle");
  });

  it("replays replies and stops its own utterance on unmount", async () => {
    const speak = vi.fn();
    const cancel = vi.fn();
    vi.stubGlobal("speechSynthesis", { speak, cancel });
    vi.stubGlobal(
      "SpeechSynthesisUtterance",
      class {
        text: string;
        constructor(text: string) {
          this.text = text;
        }
      },
    );
    const { unmount } = render(<VoiceAssistantBlock onRequest={() => "A tiny story."} />);
    await userEvent.click(button("Tell me a story"));
    expect(assistant()).toHaveAttribute("data-state", "loading");
    act(() => speak.mock.calls[0]![0].onstart());
    expect(assistant()).toHaveAttribute("data-state", "speaking");
    expect(speak.mock.calls[0]![0].text).toBe("A tiny story.");
    await userEvent.click(button("Stop speaking"));
    expect(cancel).toHaveBeenCalledOnce();
    await userEvent.click(button("Transcript"));
    await userEvent.click(button("Replay"));
    expect(speak).toHaveBeenCalledTimes(2);
    unmount();
    expect(cancel).toHaveBeenCalledTimes(2);
  });

  it("plays demo speech without device voices and stops playback on mute", async () => {
    const close = vi.fn();
    const audio = { connect: vi.fn(), start: vi.fn(), onended: () => {} };
    const fetch = vi.fn().mockResolvedValue({ ok: true, arrayBuffer: async () => new ArrayBuffer(1) });
    vi.stubGlobal("fetch", fetch);
    vi.stubGlobal("speechSynthesis", undefined);
    vi.stubGlobal(
      "AudioContext",
      class {
        currentTime = 0;
        resume = async () => {};
        close = close;
        decodeAudioData = async () => ({ duration: 7 });
        createAnalyser = () => ({ connect: vi.fn() });
        createBufferSource = () => audio;
      },
    );
    render(<VoiceAssistantBlock demoVoiceUrl="/sona" />);
    expect(fetch).not.toHaveBeenCalled();
    await userEvent.click(button("Surprise me"));
    expect(fetch).toHaveBeenCalledWith("/sona/fact.mp3", { signal: expect.any(AbortSignal) });
    expect(audio.start).toHaveBeenCalledWith(0, 0, 7);
    expect(document.querySelector('[data-slot="voice-orb"]')).toHaveAttribute("data-state", "speaking");
    await userEvent.click(button("Spoken replies"));
    expect(close).toHaveBeenCalledOnce();
    expect(assistant()).toHaveAttribute("data-state", "idle");
    await userEvent.click(button("Replay answer"));
    expect(audio.start).toHaveBeenCalledTimes(2);
    act(() => audio.onended());
    expect(close).toHaveBeenCalledTimes(2);
    expect(assistant()).toHaveAttribute("data-state", "idle");
  });

  it("aborts a pending custom recording without starting device speech", async () => {
    const speak = vi.fn();
    const fetch = vi.fn().mockImplementation(() => new Promise(() => {}));
    vi.stubGlobal("speechSynthesis", { speak });
    vi.stubGlobal("fetch", fetch);
    vi.stubGlobal(
      "AudioContext",
      class {
        resume = async () => {};
        close = vi.fn();
      },
    );
    render(<VoiceAssistantBlock onRequest={() => ({ text: "Hello there", audioUrl: "/greeting.mp3" })} />);
    await userEvent.click(button("Plan my day"));
    expect(assistant()).toHaveAttribute("data-state", "loading");
    expect(fetch.mock.calls[0]![0]).toBe("/greeting.mp3");
    await userEvent.click(button("Stop speaking"));
    expect(fetch.mock.calls[0]![1].signal.aborted).toBe(true);
    expect(speak).not.toHaveBeenCalled();
    expect(assistant()).toHaveAttribute("data-state", "idle");
  });

  it("shows a readable reply with a direct retry if audio is unavailable", async () => {
    vi.stubGlobal("AudioContext", undefined);
    vi.stubGlobal("speechSynthesis", undefined);
    render(<VoiceAssistantBlock />);
    await userEvent.click(button("Tell me a story"));
    expect(screen.getByRole("status")).toHaveTextContent("lighthouse");
    expect(screen.getByRole("alert")).toHaveTextContent("Couldn’t play audio");
    expect(button("Replay answer")).toBeEnabled();
    expect(assistant()).toHaveAttribute("data-state", "idle");
  });

  it("restores the question on failure and aborts a live microphone on unmount", async () => {
    const mic = mockMic();
    const { unmount } = render(<VoiceAssistantBlock onRequest={() => Promise.reject(new Error())} />);
    await userEvent.click(button("Surprise me"));
    expect(await screen.findByRole("textbox")).toHaveValue("Surprise me");
    await userEvent.click(button("Switch to voice"));
    await userEvent.click(button("Start listening"));
    unmount();
    expect(mic.abort).toHaveBeenCalledOnce();
  });
});
