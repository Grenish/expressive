"use client";

import * as React from "react";
import { Toggle as BaseToggle } from "@base-ui/react/toggle";
import { Loading } from "@/registry/components/loading";
import { Ripple } from "@/registry/components/ripple";
import { Shape } from "@/registry/components/shape";
import type { MaterialShapeName } from "@/registry/tokens/material-shapes";
import { useComposedRef, useFluidPress } from "@/registry/lib/use-fluid";
import type { MotionProp } from "@/registry/lib/use-motion";
import { cn } from "@/registry/lib/utils";

/*
 * Voice input: a mic toggle for dictating a prompt. While listening, a
 * tertiary Material shape swells with the speaker's voice and morphs from a
 * circle to a cookie to a burst as they get louder; while the speech is being
 * turned into text, it shows the morphing loading indicator.
 *
 *   const [state, setState] = React.useState<VoiceInputState>("idle");
 *   const { level } = useMicrophoneLevel(state === "listening");
 *   <VoiceInput state={state} level={level} onStart={start} onStop={stop} />
 *
 * It only draws the states; recognition is yours to bring (the Web Speech
 * API, a speech-to-text endpoint fed by MediaRecorder…). `useMicrophoneLevel`
 * measures loudness with the Web Audio API for the `level` prop, from its own
 * microphone stream or one you already have.
 */

export type VoiceInputState = "idle" | "listening" | "processing";

export interface VoiceInputProps
  extends Omit<BaseToggle.Props, "pressed" | "defaultPressed" | "onPressedChange" | "className" | "children" | "value" | "ref"> {
  state?: VoiceInputState;
  /** Loudness while listening, 0–1. Scales and reshapes the orb. */
  level?: number;
  /** Pressed while idle. */
  onStart?: () => void;
  /** Pressed while listening. */
  onStop?: () => void;
  /** Accessible name. The pressed state says whether it's listening. */
  label?: string;
  /** Announced when listening starts and when processing starts. */
  labels?: { listening?: string; processing?: string };
  motion?: MotionProp;
  className?: string;
  ref?: React.Ref<HTMLElement>;
}

/** Quiet speech keeps a circle; louder speech scallops it, then bursts it. */
function orbShape(level: number): MaterialShapeName {
  if (level > 0.55) return "soft-burst";
  if (level > 0.2) return "cookie-9";
  return "circle";
}

export function VoiceInput({
  state = "idle",
  level = 0,
  onStart,
  onStop,
  label = "Voice input",
  labels,
  motion,
  disabled,
  className,
  ref,
  ...props
}: VoiceInputProps) {
  const local = React.useRef<HTMLElement>(null);
  useFluidPress(local, motion, !disabled);
  const listening = state === "listening";
  const processing = state === "processing";
  const loudness = Math.min(Math.max(level, 0), 1);

  return (
    <>
      <BaseToggle
        ref={useComposedRef(local, ref)}
        data-slot="voice-input"
        data-state={state}
        data-motion={motion}
        aria-label={label}
        aria-busy={processing || undefined}
        pressed={listening}
        disabled={disabled}
        onPressedChange={(pressed) => {
          // Nothing to toggle while the last recording is being transcribed.
          if (processing) return;
          if (pressed) onStart?.();
          else onStop?.();
        }}
        className={cn(
          "state-layer focus-ring relative inline-flex size-(--ex-control-height) shrink-0 cursor-pointer select-none items-center justify-center rounded-pill [--ex-control-height:2.5rem]",
          "border border-outline-variant/70 bg-surface-container-low text-on-surface-variant shadow-elevation-1",
          "in-data-[slot=prompt-input-toolbar]:border-transparent in-data-[slot=prompt-input-toolbar]:bg-transparent in-data-[slot=prompt-input-toolbar]:shadow-none",
          "transition-[background-color,border-color,color,box-shadow] spring-effects-fast",
          "hover:border-outline-variant hover:bg-surface-container hover:text-on-surface",
          "data-[state=listening]:border-transparent data-[state=listening]:bg-transparent data-[state=listening]:text-on-tertiary-container data-[state=listening]:shadow-none",
          "data-[state=processing]:border-tertiary/40 data-[state=processing]:bg-tertiary-container/30",
          "disabled:cursor-default disabled:text-on-surface/(--ex-disabled-content)",
          className,
        )}
        {...props}
      >
        {/* Outer reactive aura ring behind the morphing orb while listening. */}
        <Shape
          name={listening ? orbShape(loudness) : "circle"}
          motion={motion}
          speed="fast"
          className={cn(
            "pointer-events-none absolute inset-0 -z-20 size-full text-tertiary/25 transition-[scale,opacity] spring-spatial-fast motion-reduce:scale-100",
            !listening && "scale-75 opacity-0",
          )}
          style={listening ? { scale: String(1.18 + loudness * 0.6) } : undefined}
        />
        {/* The orb sits under the state layer (z -1) so hover and press still tint it. */}
        <Shape
          name={listening ? orbShape(loudness) : "circle"}
          motion={motion}
          speed="fast"
          className={cn(
            "pointer-events-none absolute inset-0 -z-10 size-full text-tertiary-container transition-[scale,opacity] spring-spatial-fast motion-reduce:scale-100",
            !listening && "scale-50 opacity-0",
          )}
          style={listening ? { scale: String(1 + loudness * 0.36) } : undefined}
        />
        {processing ? (
          <span aria-hidden="true" className="flex">
            <Loading variant="morph" size={28} />
          </span>
        ) : (
          <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" className="pointer-events-none size-6 shrink-0">
            <path d="M12 14q-1.25 0-2.12-.88Q9 12.25 9 11V5q0-1.25.88-2.12Q10.75 2 12 2t2.13.88Q15 3.75 15 5v6q0 1.25-.87 2.12Q13.25 14 12 14Zm-1 7v-3.07q-2.6-.35-4.3-2.33Q5 13.62 5 11h2q0 2.07 1.46 3.54Q9.93 16 12 16t3.54-1.46Q17 13.07 17 11h2q0 2.62-1.7 4.6T13 17.93V21Z" />
          </svg>
        )}
        <Ripple motion={motion} disabled={disabled} />
      </BaseToggle>
      <span aria-live="polite" className="sr-only">
        {listening ? (labels?.listening ?? "Listening") : processing ? (labels?.processing ?? "Processing speech") : ""}
      </span>
    </>
  );
}

export interface UseMicrophoneLevelOptions {
  /** Measure this stream instead of opening the microphone. It's left running on cleanup. */
  stream?: MediaStream | null;
  /** 0–1: how much the analyser smooths between frames. */
  smoothing?: number;
}

/**
 * Loudness of the microphone, 0–1, while `active`. Opens the microphone (the
 * browser asks for permission) unless you pass a `stream`, and releases it
 * when `active` turns false or the component unmounts.
 */
export function useMicrophoneLevel(active: boolean, { stream, smoothing = 0.75 }: UseMicrophoneLevelOptions = {}) {
  const [level, setLevel] = React.useState(0);
  const [error, setError] = React.useState<Error | null>(null);

  React.useEffect(() => {
    if (!active) return;
    let cancelled = false;
    let frame = 0;
    let context: AudioContext | undefined;
    let own: MediaStream | undefined;

    (async () => {
      try {
        const source = stream ?? (own = await navigator.mediaDevices.getUserMedia({ audio: true }));
        if (cancelled) return;
        setError(null);
        context = new AudioContext();
        const analyser = context.createAnalyser();
        analyser.fftSize = 512;
        analyser.smoothingTimeConstant = smoothing;
        context.createMediaStreamSource(source).connect(analyser);
        const samples = new Uint8Array(analyser.fftSize);
        let last = 0;

        const tick = () => {
          analyser.getByteTimeDomainData(samples);
          // Root mean square of the waveform. Speech lands around 0.02–0.25,
          // so stretch it to fill 0–1.
          let sum = 0;
          for (const sample of samples) {
            const x = (sample - 128) / 128;
            sum += x * x;
          }
          const next = Math.min(1, Math.sqrt(sum / samples.length) * 4);
          // Skip re-renders for changes nobody could see.
          if (Math.abs(next - last) > 0.02) {
            last = next;
            setLevel(next);
          }
          frame = requestAnimationFrame(tick);
        };
        tick();
      } catch (caught) {
        if (!cancelled) setError(caught instanceof Error ? caught : new Error(String(caught)));
      }
    })();

    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      void context?.close();
      for (const track of own?.getTracks() ?? []) track.stop();
      setLevel(0);
    };
  }, [active, stream, smoothing]);

  return { level, error };
}
