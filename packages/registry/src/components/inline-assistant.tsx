"use client";

import * as React from "react";
import { Button } from "@/registry/components/button";
import { cn } from "@/registry/lib/utils";

export interface InlineAssistantProps {
  text: string;
  onRequest: (selection: string, instruction: string) => string | Promise<string>;
  onApply: (text: string) => void;
  /** Enable direct typing as well as selection-based edits. */
  onTextChange?: (text: string) => void;
  actions?: readonly string[];
  customInstruction?: boolean;
  defaultOpen?: boolean;
  className?: string;
}

interface Excerpt {
  source: string;
  start: number;
  end: number;
}

export function InlineAssistant({ text, onRequest, onApply, onTextChange, actions = ["Rewrite", "Translate", "Expand"], customInstruction = true, defaultOpen = false, className }: InlineAssistantProps) {
  const paragraph = React.useRef<HTMLParagraphElement>(null);
  const input = React.useRef<HTMLTextAreaElement>(null);
  const panel = React.useRef<HTMLDivElement>(null);
  const [excerpt, setExcerpt] = React.useState<Excerpt | undefined>(() => defaultOpen && text.trim() ? { source: text, start: 0, end: text.length } : undefined);
  const [prompt, setPrompt] = React.useState("");
  const [result, setResult] = React.useState<string>();
  const [lastEdit, setLastEdit] = React.useState<{ before: string; after: string }>();
  const [busy, setBusy] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const request = React.useRef(0);
  const visible = excerpt && text === excerpt.source;
  const selected = visible ? text.slice(excerpt.start, excerpt.end) : "";

  function select(next?: Excerpt) {
    request.current++;
    setExcerpt(next);
    setPrompt("");
    setResult(undefined);
    setBusy(false);
    setFailed(false);
  }

  React.useEffect(() => {
    if (excerpt && text !== excerpt.source) select();
    if (lastEdit && lastEdit.after !== text && lastEdit.before !== text) setLastEdit(undefined);
  }, [text, excerpt, lastEdit]);

  function readSelection() {
    if (input.current) {
      const { selectionStart: start, selectionEnd: end } = input.current;
      if (!text.slice(start, end).trim()) return select();
      if (!visible || start !== excerpt.start || end !== excerpt.end) select({ source: text, start, end });
      return;
    }
    const node = paragraph.current;
    const selection = window.getSelection();
    if (!node || !selection?.rangeCount || selection.isCollapsed) return select();
    const range = selection.getRangeAt(0);
    if (!node.contains(range.commonAncestorContainer) || !selection.toString().trim()) return select();
    const prefix = range.cloneRange();
    prefix.selectNodeContents(node);
    prefix.setEnd(range.startContainer, range.startOffset);
    const start = prefix.toString().length;
    select({ source: text, start, end: start + range.toString().length });
  }

  React.useEffect(() => {
    const node = input.current;
    if (!node) return;
    node.addEventListener("select", readSelection);
    return () => node.removeEventListener("select", readSelection);
  });

  async function run(instruction: string) {
    if (!selected || !instruction.trim()) return;
    const ticket = ++request.current;
    setBusy(true);
    setFailed(false);
    setResult(undefined);
    try {
      const value = await onRequest(selected, instruction.trim());
      if (ticket === request.current) setResult(value);
    } catch {
      if (ticket === request.current) setFailed(true);
    } finally {
      if (ticket === request.current) setBusy(false);
    }
  }

  function close() {
    select();
    if (input.current) input.current.selectionEnd = input.current.selectionStart;
    else window.getSelection()?.removeAllRanges();
    requestAnimationFrame(() => (input.current ?? paragraph.current)?.focus());
  }

  function open() {
    if (!text.trim()) return;
    if (!visible) select({ source: text, start: 0, end: text.length });
    requestAnimationFrame(() => panel.current?.querySelector("button")?.focus());
  }

  const reviewing = visible && result !== undefined && result !== selected;
  const style = "focus-ring block w-full rounded-shape-small text-body-large whitespace-pre-wrap wrap-anywhere select-text selection:bg-tertiary-container selection:text-on-tertiary-container";
  return (
    <div data-slot="inline-assistant" className={cn("text-on-surface", className)}
      onKeyDown={(event) => {
        if (visible && event.key === "Escape") close();
        if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "j") { event.preventDefault(); open(); }
      }}>
      {reviewing && (
        <div aria-live="polite" className="max-h-64 overflow-auto text-body-large whitespace-pre-wrap wrap-anywhere">
          {text.slice(0, excerpt.start)}
          <del className="bg-error-container/45 text-on-error-container">{selected}</del>{" "}
          <ins className="bg-primary-container text-on-primary-container no-underline">{result || "Remove selection"}</ins>
          {text.slice(excerpt.end)}
        </div>
      )}
      <div hidden={!!reviewing}>
      {onTextChange ? (
        <textarea ref={input} rows={5} aria-label="Draft" value={text} onSelect={readSelection}
          onChange={(e) => { select(); setLastEdit(undefined); onTextChange(e.target.value); }}
          className={cn(style, "resize-y")} />
      ) : (
        <p ref={paragraph} tabIndex={0} onPointerUp={readSelection} onKeyUp={(e) => { if (e.key.startsWith("Arrow") || e.key === "Shift") readSelection(); }}
          className={style}>{text}</p>
      )}
      </div>
      {!visible && <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button size="xs" variant="tonal" disabled={!text.trim()} onClick={open}>
          <svg aria-hidden viewBox="0 0 24 24" fill="currentColor"><path d="M11 2Q12 11 21 12Q12 13 11 22Q10 13 1 12Q10 11 11 2M19 1L20 4L23 5L20 6L19 9L18 6L15 5L18 4Z" /></svg>
          Edit entire passage
        </Button>
        {lastEdit?.after === text && <Button size="xs" variant="text" onClick={() => {
          onApply(lastEdit.before);
          setLastEdit(undefined);
          close();
        }}>Undo</Button>}
      </div>}
      {visible && (
        <div ref={panel} role="group" aria-label="Writing assistant" className="mt-3 rounded-shape-large bg-surface-container-low p-2">
          <div className="mb-1 px-2 text-label-small text-on-surface-variant">
            {selected === text ? "Entire passage" : selected.trim().match(/\s/) ? selected.trim().split(/\s+/).length + " words selected" : "1 word selected"}
          </div>
          <div className="flex flex-wrap items-center gap-1">
            {actions.map((action) => (
              <Button key={action} size="xs" variant="tonal" disabled={busy} onClick={() => run(action)}>{action}</Button>
            ))}
            <Button size="icon-xs" variant="standard" className="ml-auto" aria-label="Close" onClick={close}>
              <svg aria-hidden viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18" stroke="currentColor" strokeWidth="2" /></svg>
            </Button>
          </div>
          {customInstruction && <form className="mt-2 flex items-center gap-1" onSubmit={(e) => { e.preventDefault(); void run(prompt); }}>
            <input aria-label="Custom instruction" value={prompt} onChange={(e) => setPrompt(e.target.value)}
              placeholder="Describe an edit" className="focus-ring min-w-0 flex-1 rounded-shape-medium bg-surface-container-lowest p-2 text-body-medium" />
            <Button type="submit" size="xs" disabled={busy || !prompt.trim()}>Run</Button>
          </form>}
          {busy && <p role="status" className="mt-2 text-body-medium">Writing…</p>}
          {failed && <p role="alert" className="mt-2 text-body-medium text-error">Couldn’t get a suggestion. Try again.</p>}
          {result === selected && <p role="status" className="p-2 text-body-medium">No changes suggested.</p>}
          {reviewing && (
            <div className="mt-2">
              <Button size="xs" onClick={() => {
                const after = text.slice(0, excerpt.start) + result + text.slice(excerpt.end);
                setLastEdit({ before: text, after });
                onApply(after);
                close();
              }}>Apply edit</Button>
              <Button size="xs" variant="text" onClick={close}>Discard</Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
