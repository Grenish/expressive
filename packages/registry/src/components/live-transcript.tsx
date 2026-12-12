"use client";

import * as React from "react";
import { cn } from "@/registry/lib/utils";

export interface TranscriptTurn {
  id: string;
  speaker: string;
  words: readonly { text: string; start: number; end: number }[];
}

export interface LiveTranscriptProps {
  turns: readonly TranscriptTurn[];
  time: number;
  duration: number;
  peaks: readonly number[];
  onSeek: (seconds: number) => void;
  className?: string;
}

function clock(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
}

export function LiveTranscript({ turns, time, duration, peaks, onSeek, className }: LiveTranscriptProps) {
  const length = Number.isFinite(duration) ? Math.max(0, duration) : 0;
  const cursor = Math.min(length, Math.max(0, time || 0));
  const fraction = length ? cursor / length : 0;
  return (
    <div data-slot="live-transcript" className={cn("rounded-shape-extra-large bg-surface-container-low p-4 text-on-surface", className)}>
      <div className="relative flex h-16 items-center gap-0.5 rounded-shape-small focus-within:ring-2 focus-within:ring-primary">
        {peaks.map((peak, i) => (
          <span key={i} aria-hidden className={cn("min-w-0 flex-1 rounded-full", i / peaks.length < fraction ? "bg-primary" : "bg-outline-variant")}
            style={{ height: `${Math.max(5, Math.min(100, peak * 100)).toFixed(2)}%` }} />
        ))}
        <span aria-hidden className="absolute inset-y-0 w-0.5 bg-tertiary" style={{ left: `${fraction * 100}%` }} />
        <input aria-label="Playback position" type="range" min={0} max={length} step={0.01} value={cursor} disabled={!length}
          aria-valuetext={clock(cursor)} onChange={(e) => onSeek(e.target.valueAsNumber)}
          className="absolute inset-0 size-full cursor-pointer opacity-0" />
      </div>
      <div className="mt-1 flex justify-between text-label-small text-on-surface-variant tabular-nums">
        <span>{clock(cursor)}</span><span>{clock(length)}</span>
      </div>
      <ol className="mt-4 max-h-80 space-y-3 overflow-y-auto p-1">
        {turns.map(({ id, speaker, words }, index) => {
          const start = words[0]?.start;
          if (start === undefined) return null;
          return (
            <li key={id}>
              <button type="button" className="focus-ring mb-1 flex min-h-7 cursor-pointer items-center gap-2 rounded-shape-small text-label-large"
                onClick={() => onSeek(start)}>
                <span aria-hidden className={cn("size-2.5 rounded-full", index % 2 ? "bg-tertiary" : "bg-primary")} />
                {speaker} <span className="text-label-medium text-on-surface-variant tabular-nums">{clock(start)}</span>
              </button>
              <p className="text-body-large wrap-anywhere">
                {words.map((word, i) => {
                  const active = cursor >= word.start && cursor < word.end;
                  return (
                    <React.Fragment key={i}>
                      {i > 0 && " "}
                      <span aria-current={active ? "time" : undefined} className={cn("rounded-sm", active && "bg-tertiary-container text-on-tertiary-container ring-2 ring-tertiary-container")}>{word.text}</span>
                    </React.Fragment>
                  );
                })}
              </p>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
