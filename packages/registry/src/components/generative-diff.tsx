"use client";

import * as React from "react";
import { diffArrays } from "diff";
import { Button } from "@/registry/components/button";
import { Loading } from "@/registry/components/loading";
import { cn } from "@/registry/lib/utils";

/*
 * Review what a model wants to change in a file or a text. Pass the text before
 * and after: the changes are found for you, shown in place, and accepted or
 * rejected one at a time or all at once. `onChange` gives you the text with the
 * accepted changes in it, ready to save.
 *
 *   <GenerativeDiff name="Intro" before={draft} after={rewrite} onChange={setDraft} />
 *   <GenerativeDiff format="code" name="route.ts" before={file} after={proposal} streaming={busy} />
 *
 * Keep `before` as it was until the review is over. Changing it starts a new one.
 */

export type DiffFormat = "code" | "prose";
export type DiffDecision = "accepted" | "rejected";
/** Decisions by change ID. A change that isn't in here is still pending. */
export type DiffDecisions = Readonly<Record<string, DiffDecision>>;

export interface DiffReview {
  decisions: DiffDecisions;
  /** How many changes still need a decision. */
  pending: number;
}

/** A piece of a highlighted line. */
export interface DiffToken {
  content: string;
  className?: string;
  style?: React.CSSProperties;
}

export interface GenerativeDiffProps extends Omit<React.ComponentProps<"div">, "children" | "onChange"> {
  /** The text as it is now. */
  before: string;
  /** The text the model proposes. */
  after: string;
  /** code compares lines and shows line numbers. prose compares words and shows them in the running text. */
  format?: DiffFormat;
  /** What is being edited, such as a file name. */
  name?: string;
  /** Set while `after` is still being written. The part it hasn't reached stays as it is. */
  streaming?: boolean;
  /** Decisions to show, if you keep them yourself. */
  decisions?: DiffDecisions;
  /** Called after each decision with the text so far. Pending changes are not in it. */
  onChange?: (text: string, review: DiffReview) => void;
  /** Unchanged lines to show around each change in code. The rest folds away. */
  context?: number;
  /** Colors for code: gets a text and returns the tokens of each of its lines. Keep the function stable. */
  highlight?: (code: string) => DiffToken[][];
}

/* ------------------------------------------------------------------------ */
/* Comparing                                                                */
/* ------------------------------------------------------------------------ */

interface Same { id?: undefined; tokens: string[]; /** Not reached by the model yet. */ waiting?: boolean }
interface Change { id: string; before: string[]; after: string[] }
type Part = Same | Change;

const isChange = (part: Part): part is Change => part.id !== undefined;

const segmenter = typeof Intl !== "undefined" && "Segmenter" in Intl ? new Intl.Segmenter("en", { granularity: "word" }) : undefined;
const words = (text: string) => segmenter ? Array.from(segmenter.segment(text), ({ segment }) => segment) : text.match(/\s+|[\p{L}\p{N}_'’]+|[^\s\p{L}\p{N}_'’]/gu) ?? [];

/** Lines without their endings. A line break at the end of the file doesn't count as another line. */
const lines = (text: string) => text === "" ? [] : text.replace(/\r?\n$/, "").split(/\r?\n/);

/** Changes this close together read as one, such as a phrase that kept a single word. */
function joins(gap: string[], format: DiffFormat) {
  if (format === "code") return gap.every((line) => !line.trim());
  const text = gap.join("");
  return !/\n|[.!?。！？]\s/.test(text) && (text.match(/[\p{L}\p{N}]+/gu)?.length ?? 0) <= 2;
}

/** Hand words or lines that both sides start or end with back to the text around the change. */
function trimEnds(parts: Part[]) {
  for (let i = parts.length - 1; i >= 0; i--) {
    const part = parts[i]!;
    if (!isChange(part)) continue;
    const { before, after } = part;
    const head: string[] = [], tail: string[] = [];
    while (before.length && after.length && before.at(-1) === after.at(-1)) { tail.unshift(before.pop()!); after.pop(); }
    while (before.length && after.length && before[0] === after[0]) { head.push(before.shift()!); after.shift(); }
    if (tail.length) parts.splice(i + 1, 0, { tokens: tail });
    if (head.length) parts.splice(i, 0, { tokens: head });
  }
}

/** Comparing gets slow when little is shared. Past this many differences, show one big replacement. */
const LIMIT = { code: 3000, prose: 1500 };

function compare(before: string, after: string, format: DiffFormat, streaming: boolean): Part[] {
  const split = format === "code" ? lines : words;
  const next = split(after);
  let old = split(before), rest: string[] = [];
  if (streaming) {
    // Compare with the start of the old text only, or the first new words could match far ahead.
    const reach = next.length + (format === "code" ? 8 : 24);
    rest = old.slice(reach);
    old = old.slice(0, reach);
  }

  const parts: Part[] = [];
  let count = 0;
  const found = diffArrays(old, next, { maxEditLength: LIMIT[format] }) ?? [
    { value: old, added: false, removed: true },
    { value: next, added: true, removed: false },
  ];
  for (const { value, added, removed } of found) {
    const last = parts.at(-1);
    if (!added && !removed) { parts.push({ tokens: value }); continue; }
    let change = last && isChange(last) ? last : undefined;
    const earlier = parts.at(-2);
    if (!change && last && !isChange(last) && earlier && isChange(earlier) && joins(last.tokens, format)) {
      parts.pop();
      change = earlier;
      change.before.push(...last.tokens);
      change.after.push(...last.tokens);
    }
    if (!change) parts.push(change = { id: String(++count), before: [], after: [] });
    change[added ? "after" : "before"].push(...value);
  }

  trimEnds(parts);

  if (streaming) {
    // What looks removed at the end is mostly text that is still to come.
    const last = parts.at(-1);
    if (last && isChange(last)) {
      rest = [...last.before.splice(last.after.length), ...rest];
      if (!last.before.length && !last.after.length) parts.pop();
    }
    if (rest.length) parts.push({ tokens: rest, waiting: true });
  }
  return parts;
}

function compose(parts: Part[], decisions: DiffDecisions, before: string, after: string, format: DiffFormat) {
  const tokens = parts.flatMap((part) => !isChange(part) ? part.tokens : decisions[part.id] === "accepted" ? part.after : part.before);
  if (format === "prose") return tokens.join("");
  // Models often change line endings by accident, so keep the ones the file had.
  const source = before || after;
  const end = source.includes("\r\n") ? "\r\n" : "\n";
  return tokens.join(end) + (tokens.length && /\n$/.test(source) ? end : "");
}

/** The text with only the accepted changes in it, for example to apply saved decisions on a server. */
export function applyDecisions(before: string, after: string, decisions: DiffDecisions, format: DiffFormat = "prose") {
  return compose(compare(before, after, format, false), decisions, before, after, format);
}

type Range = [start: number, end: number];

/** What changed inside a line, or nothing when the two lines have little in common. */
function marksOf(before: string, after: string): [Range[], Range[]] {
  const marks: [Range[], Range[]] = [[], []];
  const at = [0, 0];
  let shared = 0;
  for (const { value, added, removed } of diffArrays(words(before), words(after))) {
    const text = value.join("");
    for (const side of [0, 1] as const) {
      if (side ? removed : added) continue;
      if (added || removed) {
        const last = marks[side].at(-1);
        const line = side ? after : before;
        // Join marks with only a space between them.
        if (last && !line.slice(last[1], at[side]).trim()) last[1] = at[side]! + text.length;
        else marks[side].push([at[side]!, at[side]! + text.length]);
      }
      at[side]! += text.length;
    }
    if (!added && !removed) shared += text.trim().length;
  }
  return (2 * shared) / (before.trim().length + after.trim().length || 1) >= 0.4 ? marks : [[], []];
}

/* ------------------------------------------------------------------------ */
/* Small parts                                                              */
/* ------------------------------------------------------------------------ */

const paths = {
  previous: "m12 10.8-4.6 4.6L6 14l6-6 6 6-1.4 1.4z",
  next: "m12 15.4-6-6L7.4 8l4.6 4.6L16.6 8 18 9.4z",
  unfold: "m12 21-5-5 1.4-1.4 3.6 3.6 3.6-3.6L17 16zM8.4 9.4 7 8l5-5 5 5-1.4 1.4L12 5.8z",
};
const Glyph = ({ name }: { name: keyof typeof paths }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="size-4 shrink-0"><path d={paths[name]} /></svg>
);

/** For screen readers only, and left out when someone copies the text. */
const Spoken = ({ children }: { children: string }) => <span className="sr-only select-none">{children}</span>;

const plural = (count: number, noun: string) => `${count} ${noun}${count === 1 ? "" : "s"}`;
const quote = (tokens: string[], format: DiffFormat) => {
  const text = tokens.join(format === "code" ? " " : "").replace(/\s+/g, " ").trim();
  return text ? `“${text.length > 120 ? `${text.slice(0, 120)}…` : text}”` : "a blank line";
};
function describe({ before, after }: Change, format: DiffFormat) {
  if (!before.length) return `add ${quote(after, format)}`;
  if (!after.length) return `remove ${quote(before, format)}`;
  return `replace ${quote(before, format)} with ${quote(after, format)}`;
}

/** The text of one line, cut where a token or a mark starts or ends. */
function Line({ text, tokens, marks, markClass }: { text: string; tokens?: DiffToken[]; marks?: Range[]; markClass?: string }) {
  const colored = tokens && tokens.map(({ content }) => content).join("") === text ? tokens : [{ content: text } as DiffToken];
  const pieces: React.ReactNode[] = [];
  let start = 0;
  for (const { content, className, style } of colored) {
    const end = start + content.length;
    const cuts = [start, ...(marks ?? []).flat().filter((cut) => cut > start && cut < end), end];
    for (let i = 0; i < cuts.length - 1; i++) {
      const from = cuts[i]!, to = cuts[i + 1]!;
      const marked = marks?.some((mark) => mark[0] <= from && to <= mark[1]);
      pieces.push(<span key={from} style={style} className={cn(className, marked && markClass)}>{text.slice(from, to)}</span>);
    }
    start = end;
  }
  return pieces;
}

/* ------------------------------------------------------------------------ */
/* Code                                                                     */
/* ------------------------------------------------------------------------ */

interface BodyProps {
  parts: Part[];
  decisions: DiffDecisions;
  current?: string;
  onSelect: (id: string) => void;
}

const rowTones = {
  same: { row: "", sign: "", mark: "" },
  add: { row: "bg-(--diff-add)/15", sign: "+", mark: "bg-(--diff-add)/30" },
  remove: { row: "bg-(--diff-remove)/12", sign: "−", mark: "bg-(--diff-remove)/28" },
};

const numbers = "shrink-0 text-end text-on-surface-variant/80 tabular-nums select-none";

/** `was` and `is` are the line's numbers before and after. Narrow frames only show the second. */
function Row({ tone = "same", was, is, ...line }: { tone?: keyof typeof rowTones; was?: number; is?: number; text: string; tokens?: DiffToken[]; marks?: Range[] }) {
  const { row, sign, mark } = rowTones[tone];
  return (
    <div className={cn("flex min-h-6 pe-4", row)}>
      <span aria-hidden="true" className={cn("hidden w-[5ch] @[30rem]:block", numbers)}>{was}</span>
      <span aria-hidden="true" className={cn("w-[4ch] @[30rem]:w-[5ch]", numbers)}>{is}</span>
      <span aria-hidden="true" className="w-[3ch] shrink-0 text-center select-none">{sign}</span>
      <code className="font-mono whitespace-pre"><Line {...line} markClass={mark} /></code>
    </div>
  );
}

function CodeChange({ change, decision, oldLine, newLine, oldTokens, newTokens }: {
  change: Change; decision?: DiffDecision; oldLine: number; newLine: number; oldTokens?: DiffToken[][]; newTokens?: DiffToken[][];
}) {
  const { before, after } = change;
  const marks = React.useMemo(() => before.slice(0, after.length).map((line, i) => marksOf(line, after[i]!)), [before, after]);
  const removed = before.map((text, i) => (
    <Row key={i} tone={decision ? "same" : "remove"} was={oldLine + i} text={text} tokens={oldTokens?.[oldLine + i - 1]} marks={decision ? undefined : marks[i]?.[0]} />
  ));
  const added = after.map((text, i) => (
    <Row key={i} tone={decision ? "same" : "add"} is={newLine + i} text={text} tokens={newTokens?.[newLine + i - 1]} marks={decision ? undefined : marks[i]?.[1]} />
  ));
  if (decision) {
    const kept = decision === "accepted" ? added : removed;
    if (kept.length) return kept;
    return (
      <div className="ps-[7ch] text-on-surface-variant @[30rem]:ps-[13ch]">
        <span className="font-sans text-label-medium">{decision === "accepted" ? `${plural(before.length, "line")} removed` : `${plural(after.length, "line")} not added`}</span>
      </div>
    );
  }
  return (
    <>
      {removed.length > 0 && <div><Spoken>Removed: </Spoken>{removed}</div>}
      {added.length > 0 && <div><Spoken>Added: </Spoken>{added}</div>}
    </>
  );
}

function CodeBody({ parts, decisions, current, onSelect, context, oldTokens, newTokens, onUnfold }: BodyProps & {
  context: number; oldTokens?: DiffToken[][]; newTokens?: DiffToken[][]; onUnfold: () => void;
}) {
  const [open, setOpen] = React.useState<readonly number[]>([]);
  let oldLine = 1, newLine = 1;
  return (
    // A scrollable region must be reachable by keyboard.
    <div tabIndex={0} className="overflow-x-auto bg-surface-container-lowest py-1.5 font-mono text-[0.8125rem] leading-6 focus-ring [--ex-focus-ring-offset:-2px]">
      <div className="w-max min-w-full">
        {parts.map((part, index) => {
          const oldStart = oldLine, newStart = newLine;
          if (isChange(part)) {
            oldLine += part.before.length;
            newLine += part.after.length;
            return (
              <div key={`${part.id}-change`} data-change={part.id} data-decision={decisions[part.id] ?? "pending"} aria-current={current === part.id || undefined} onClick={() => onSelect(part.id)}
                className={cn("scroll-my-24 cursor-pointer", decisions[part.id] ? "shadow-[inset_3px_0_0_var(--color-outline-variant)]" : "", current === part.id && "shadow-[inset_3px_0_0_var(--color-primary)]")}>
                <CodeChange change={part} decision={decisions[part.id]} oldLine={oldStart} newLine={newStart} oldTokens={oldTokens} newTokens={newTokens} />
              </div>
            );
          }
          const { tokens, waiting } = part;
          oldLine += tokens.length;
          newLine += tokens.length;
          const head = index === 0 ? 0 : context;
          const tail = index === parts.length - 1 ? 0 : context;
          const hidden = tokens.length - head - tail;
          // A fold takes a line itself, so it has to save more than that.
          const folded = hidden > 2 && !open.includes(oldStart);
          const row = (text: string, i: number) => <Row key={oldStart + i} was={oldStart + i} is={waiting ? undefined : newStart + i} text={text} tokens={oldTokens?.[oldStart + i - 1]} />;
          return (
            <div key={`${oldStart}-same`} className={cn(waiting && "opacity-50")}>
              {folded ? (
                <>
                  {tokens.slice(0, head).map(row)}
                  <button type="button" onClick={() => { setOpen([...open, oldStart]); onUnfold(); }}
                    className="state-layer sticky left-0 my-1 flex h-7 w-[100cqw] max-w-full cursor-pointer items-center gap-2 bg-surface-container-low ps-[2ch] font-sans text-label-medium text-on-surface-variant focus-ring [--ex-focus-ring-offset:-2px]">
                    <Glyph name="unfold" />{plural(hidden, "unchanged line")}
                  </button>
                  {tokens.slice(tokens.length - tail).map((text, i) => row(text, tokens.length - tail + i))}
                </>
              ) : tokens.map(row)}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------------ */
/* Prose                                                                    */
/* ------------------------------------------------------------------------ */

/** Show a line break that is the whole change. */
const visible = (text: string) => (!text.trim() && text.includes("\n") ? `¶${text}` : text);

function ProseBody({ parts, decisions, current, onSelect }: BodyProps) {
  return (
    <div className="bg-surface-container-lowest px-4 py-4 text-body-large leading-7 break-words whitespace-pre-wrap">
      {parts.map((part, index) => {
        if (!isChange(part)) return <span key={index} className={cn(part.waiting && "opacity-50")}>{part.tokens.join("")}</span>;
        const decision = decisions[part.id];
        const selected = current === part.id;
        const before = part.before.join(""), after = part.after.join("");
        const kept = decision === "accepted" ? after : before;
        return (
          <span key={index} data-change={part.id} data-decision={decision ?? "pending"} aria-current={selected || undefined} onClick={() => onSelect(part.id)} className="scroll-my-24 cursor-pointer">
            {decision ? (
              <span className={cn("rounded-xs box-decoration-clone underline decoration-dotted decoration-2 underline-offset-4", selected ? "bg-primary/12 decoration-primary" : "decoration-outline-variant", !kept && "px-0.5")}>{kept}</span>
            ) : (
              <>
                {before && (
                  <del className={cn("rounded-xs box-decoration-clone px-0.5 decoration-(--diff-remove)", selected ? "bg-(--diff-remove)/25" : "bg-(--diff-remove)/10")}>
                    <Spoken>Removed: </Spoken>{visible(before)}
                  </del>
                )}
                {after && (
                  <ins className={cn("rounded-xs box-decoration-clone px-0.5 no-underline", selected ? "bg-(--diff-add)/35" : "bg-(--diff-add)/15")}>
                    <Spoken>Added: </Spoken>{visible(after)}
                  </ins>
                )}
              </>
            )}
          </span>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------------ */
/* GenerativeDiff                                                           */
/* ------------------------------------------------------------------------ */

const none: DiffDecisions = {};

export function GenerativeDiff({
  before, after, format = "prose", name = "Suggested changes", streaming = false, decisions: controlled, onChange, context = 2, highlight, className, ...props
}: GenerativeDiffProps) {
  const root = React.useRef<HTMLDivElement>(null);
  const parts = React.useMemo(() => compare(before, after, format, streaming), [before, after, format, streaming]);
  const changes = React.useMemo(() => parts.filter(isChange), [parts]);
  const oldTokens = React.useMemo(() => format === "code" ? highlight?.(lines(before).join("\n")) : undefined, [highlight, before, format]);
  const newTokens = React.useMemo(() => format === "code" ? highlight?.(lines(after).join("\n")) : undefined, [highlight, after, format]);

  const [own, setOwn] = React.useState(none);
  const [chosen, setChosen] = React.useState<string>();
  // Other text means other changes, so earlier decisions no longer fit.
  const [source, setSource] = React.useState({ before, after, format });
  if (source.before !== before || source.after !== after || source.format !== format) {
    setSource({ before, after, format });
    setOwn(none);
    setChosen(undefined);
  }

  const decisions = streaming ? none : controlled ?? own;
  const pending = changes.filter(({ id }) => !decisions[id]);
  const accepted = changes.filter(({ id }) => decisions[id] === "accepted").length;
  const rejected = changes.length - pending.length - accepted;
  const current = streaming ? undefined : changes.find(({ id }) => id === chosen) ?? pending[0] ?? changes[0];
  const position = current ? changes.indexOf(current) : -1;
  const decision = current && decisions[current.id];

  // Bring the current change into view, but only after someone moved to it.
  const moved = React.useRef(false);
  React.useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    root.current?.querySelector(`[data-change="${chosen}"]`)?.scrollIntoView?.({ block: "nearest" });
    // The pressed button may be gone. Keep keyboard users inside the review.
    if (document.activeElement === document.body) root.current?.focus({ preventScroll: true });
  });

  const go = (id?: string) => { moved.current = true; setChosen(id); };
  const save = (next: DiffDecisions) => {
    setOwn(next);
    onChange?.(compose(parts, next, before, after, format), { decisions: next, pending: changes.filter(({ id }) => !next[id]).length });
  };
  const decide = (choice: DiffDecision) => {
    if (!current) return;
    save({ ...decisions, [current.id]: choice });
    // On to the next one that is open, starting over at the top if needed.
    const left = [...changes.slice(position + 1), ...changes.slice(0, position)].find(({ id }) => !decisions[id]);
    go((left ?? current).id);
  };
  const undo = () => {
    if (!current) return;
    const { [current.id]: _, ...rest } = decisions;
    save(rest);
    go(current.id);
  };
  const decideAll = (choice: DiffDecision) => {
    save(Object.fromEntries(changes.map(({ id }) => [id, decisions[id] ?? choice])));
    go(current?.id);
  };
  const undoAll = () => { save(none); go(changes[0]?.id); };

  const done = changes.length > 0 && !pending.length;
  const totals = `${accepted} accepted, ${rejected} rejected`;
  const count = (side: "before" | "after") => changes.reduce((sum, change) => sum + change[side].length, 0);
  let status = "No changes";
  if (streaming) status = "Writing changes";
  else if (done && !chosen) status = totals;
  else if (current) status = `${done ? `${totals}. ` : ""}Change ${position + 1} of ${changes.length}${decision ? `, ${decision}` : ""}: ${describe(current, format)}`;

  const body = { parts, decisions, current: current?.id, onSelect: (id: string) => { if (!streaming) setChosen(id); } };

  return (
    <div
      ref={root}
      data-slot="generative-diff"
      role="group"
      aria-label={name}
      aria-busy={streaming}
      tabIndex={-1}
      className={cn(
        "@container w-full rounded-shape-large border border-outline-variant/60 bg-surface-container-low text-on-surface outline-none",
        "[--diff-add:oklch(0.65_0.17_150)] [--diff-remove:var(--color-error)]",
        className,
      )}
      {...props}
    >
      <span role="status" className="sr-only">{status}</span>

      <div className="flex min-h-12 flex-wrap items-center gap-x-3 gap-y-1 py-1.5 ps-4 pe-2">
        <span className={cn("min-w-0 truncate", format === "code" ? "font-mono text-label-large" : "text-title-small")}>{name}</span>
        {format === "code" && changes.length > 0 && (
          <span className="flex gap-2 font-mono text-label-medium">
            <span className="text-[color-mix(in_oklab,var(--diff-add)_55%,var(--color-on-surface))]"><Spoken>Lines added: </Spoken>+{count("after")}</span>
            <span className="text-[color-mix(in_oklab,var(--diff-remove)_75%,var(--color-on-surface))]"><Spoken>Lines removed: </Spoken>−{count("before")}</span>
          </span>
        )}
        {!streaming && changes.length > 1 && (
          <span className="ms-auto flex items-center gap-1">
            {done ? (
              <>
                <span aria-hidden="true" className="text-label-medium text-on-surface-variant">{totals}</span>
                <Button key="undo" variant="text" size="xs" onClick={undoAll}>Undo all</Button>
              </>
            ) : (
              <>
                <Button key="reject" variant="text" size="xs" onClick={() => decideAll("rejected")}>Reject all</Button>
                <Button key="accept" variant="text" size="xs" onClick={() => decideAll("accepted")}>Accept all</Button>
              </>
            )}
          </span>
        )}
      </div>

      {format === "code"
        ? <CodeBody key={before} {...body} context={Math.max(0, context)} oldTokens={oldTokens} newTokens={newTokens} onUnfold={() => root.current?.focus({ preventScroll: true })} />
        : <ProseBody {...body} />}

      <div className="sticky bottom-0 flex min-h-12 items-center gap-1 rounded-b-shape-large bg-surface-container-low px-1 py-1.5 @[20rem]:px-2 text-label-medium text-on-surface-variant">
        {streaming ? (
          <span aria-hidden="true" className="flex items-center gap-2 px-2"><Loading variant="morph" size={16} role="presentation" />Writing changes…</span>
        ) : !current ? <span className="px-2">No changes</span> : (
          <>
            {changes.length > 1 && (
              <>
                <Button variant="text" size="icon-xs" aria-label="Previous change" title="Previous change" onClick={() => go(changes.at(position - 1)!.id)}><Glyph name="previous" /></Button>
                <Button variant="text" size="icon-xs" aria-label="Next change" title="Next change" onClick={() => go(changes[(position + 1) % changes.length]!.id)}><Glyph name="next" /></Button>
              </>
            )}
            <span className="px-1 whitespace-nowrap tabular-nums">
              {position + 1} of {changes.length}{decision && <span className="capitalize"> · {decision}</span>}
            </span>
            <span className="ms-auto flex items-center gap-1">
              {decision ? <Button key="undo" variant="tonal" size="xs" onClick={undo}>Undo</Button> : (
                <>
                  <Button key="reject" variant="text" size="xs" onClick={() => decide("rejected")}>Reject</Button>
                  <Button key="accept" size="xs" onClick={() => decide("accepted")}>Accept</Button>
                </>
              )}
            </span>
          </>
        )}
      </div>
    </div>
  );
}
