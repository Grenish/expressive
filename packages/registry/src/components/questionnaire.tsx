"use client";

import * as React from "react";
import { Checkbox } from "@base-ui/react/checkbox";
import { Radio } from "@base-ui/react/radio";
import { RadioGroup } from "@base-ui/react/radio-group";
import { Button } from "@/registry/components/button";
import { Shape } from "@/registry/components/shape";
import type { MaterialShapeName } from "@/registry/tokens/material-shapes";
import { useAutosize } from "@/registry/lib/use-autosize";
import type { MotionProp } from "@/registry/lib/use-motion";
import { cn } from "@/registry/lib/utils";

/*
 * Questionnaire: an assistant that needs to know something asks, one question
 * at a time. People pick from choices, or answer in their own words.
 *
 *   <Questionnaire
 *     questions={[
 *       { id: "when", question: "When are you going?", options: [{ label: "This spring" }, { label: "Next summer" }] },
 *       { id: "likes", question: "What do you like?", multiple: true, options: [{ label: "Food" }, { label: "Hiking" }] },
 *       { id: "notes", question: "Anything else?", optional: true },
 *     ]}
 *     onSubmit={(answers) => reply(answers)}  // { when: ["Next summer"], likes: ["Food", "Tiny museums"] }
 *   />
 *
 * Once answered it folds into a short list of the answers, which is also what
 * `answers` shows for a chat that was saved. Questions and answers are plain
 * data, so an agent's tool can fill in the one and be sent the other.
 */

export interface QuestionnaireOption {
  label: string;
  /** What the answer contains when this is picked. Defaults to the label. */
  value?: string;
  /** What picking it means. */
  description?: React.ReactNode;
  /** Shown instead of the option's number. */
  icon?: React.ReactNode;
  /** A picture, a swatch or a small preview. Options with one line up as cards. */
  media?: React.ReactNode;
  /** The one the assistant would pick. */
  recommended?: boolean;
}

export interface QuestionnaireQuestion {
  question: string;
  /** The question's key in the answers. Defaults to its text. */
  id?: string;
  description?: React.ReactNode;
  /** The choices. Without them the question is answered in text. */
  options?: readonly QuestionnaireOption[];
  /** Let people pick more than one. */
  multiple?: boolean;
  /** Offer a field for an answer that isn't listed. On by default. */
  other?: boolean;
  /** Can be left empty. */
  optional?: boolean;
  /** For the text field. */
  placeholder?: string;
}

/** What was picked and typed, by question. Questions left empty are missing. */
export type QuestionnaireAnswers = Record<string, string[]>;

const defaultLabels = {
  continue: "Continue",
  send: "Send",
  /** The same button, when an optional question is left empty. */
  skip: "Skip",
  back: "Previous question",
  dismiss: "Skip the questions",
  other: "Something else",
  recommended: "Recommended",
  /** Stands in for an answer that wasn't given. */
  skipped: "Skipped",
  answers: "Your answers",
  position: (current: number, total: number) => `${current} of ${total}`,
};

export interface QuestionnaireProps extends Omit<React.ComponentProps<"div">, "onSubmit" | "children"> {
  questions: readonly QuestionnaireQuestion[];
  /** Called once, with every answer. */
  onSubmit?: (answers: QuestionnaireAnswers) => void;
  /** Adds a button to skip all of it. */
  onDismiss?: () => void;
  /** Answers already given, from a saved chat. Shows them instead of asking; `{}` shows that it was skipped. */
  answers?: QuestionnaireAnswers | null;
  /** Go on to the next question when a single choice is clicked. The last question always waits for Send. */
  autoAdvance?: boolean;
  /** Take the focus when it appears, so number keys work right away. */
  autoFocus?: boolean;
  /** The words it uses, for translation. */
  labels?: Partial<typeof defaultLabels>;
  motion?: MotionProp;
}

interface Draft {
  picked: readonly string[];
  text: string;
  /** Whether the typed text is part of the answer. Picking another choice sets it aside without losing it. */
  typed: boolean;
}

const empty: Draft = { picked: [], text: "", typed: false };
const keyOf = (question: QuestionnaireQuestion) => question.id ?? question.question;
const valueOf = (option: QuestionnaireOption) => option.value ?? option.label;

function answerOf({ options = [] }: QuestionnaireQuestion, { picked, text, typed }: Draft) {
  const chosen = options.map(valueOf).filter((value) => picked.includes(value));
  return typed && text.trim() ? [...chosen, text.trim()] : chosen;
}

/** The assistant's mark: a new shape for every question. */
const glyphs: readonly MaterialShapeName[] = ["soft-burst", "clover-4", "cookie-7", "flower", "sunny", "clover-8"];

/** Long enough to see the choice land before the next question comes in. */
const advanceDelay = 280;

export function Questionnaire({
  questions,
  onSubmit,
  onDismiss,
  answers,
  autoAdvance = true,
  autoFocus = false,
  labels: labelsProp,
  motion,
  className,
  ...props
}: QuestionnaireProps) {
  const labels = { ...defaultLabels, ...labelsProp };
  const id = React.useId();
  const [drafts, setDrafts] = React.useState<Record<string, Draft>>({});
  const [index, setIndex] = React.useState(0);
  /** The question before this one: how many rows it had, and which way we left it (1 forward, -1 back). */
  const [previous, setPrevious] = React.useState({ rows: 0, turn: 0 });
  const [own, setOwn] = React.useState<QuestionnaireAnswers | null>(null);
  const given = answers === undefined ? own : answers;

  const content = React.useRef<HTMLDivElement>(null);
  const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined);
  React.useEffect(() => () => clearTimeout(timer.current), []);

  // The card grows and shrinks to fit what it shows.
  const [height, setHeight] = React.useState<number>();
  React.useLayoutEffect(() => {
    const element = content.current;
    if (!element || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => setHeight(element.offsetHeight));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // Every step replaces the element that had the focus, so hand it on.
  const moveFocus = React.useRef(autoFocus);
  React.useEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    // Once the radio group has counted its options. Any sooner and it doesn't know which one the arrow keys start from.
    queueMicrotask(() => {
      const find = (selector: string) => content.current?.querySelector<HTMLElement>(selector);
      const target = find("[data-slot=questionnaire-option][data-checked]") ?? find("[data-slot=questionnaire-option], textarea, [data-slot=questionnaire-answers]");
      target?.focus({ preventScroll: true });
    });
  }, [index, given]);

  const question = questions[Math.min(index, questions.length - 1)];
  if (!question) return null;

  const options = question.options ?? [];
  const { multiple = false, optional = false, other = true } = question;
  const draft = drafts[keyOf(question)] ?? empty;
  const answered = answerOf(question, draft).length > 0;
  const last = index >= questions.length - 1;
  const cards = options.some(({ media }) => media);
  const rows = options.length + (other || !options.length ? 1 : 0);

  const update = (next: Draft) => {
    const all = { ...drafts, [keyOf(question)]: next };
    setDrafts(all);
    return all;
  };
  const pick = (value: string) => {
    if (!multiple) return update({ ...draft, picked: [value], typed: false });
    return update({ ...draft, picked: draft.picked.includes(value) ? draft.picked.filter((each) => each !== value) : [...draft.picked, value] });
  };
  const type = (text: string) => {
    const typed = text.trim() !== "";
    update({ picked: typed && !multiple ? [] : draft.picked, text, typed });
  };

  const go = (step: 1 | -1) => {
    clearTimeout(timer.current);
    moveFocus.current = true;
    setPrevious({ rows: cards ? 0 : rows, turn: step });
    setIndex(index + step);
  };
  const finish = (result: QuestionnaireAnswers) => {
    clearTimeout(timer.current);
    moveFocus.current = true;
    setOwn(result);
  };
  const proceed = (all = drafts) => {
    if (!last) return go(1);
    const result = Object.fromEntries(questions.map((each) => [keyOf(each), answerOf(each, all[keyOf(each)] ?? empty)]).filter(([, values]) => values!.length));
    finish(result);
    onSubmit?.(result);
  };
  const advanceSoon = () => {
    clearTimeout(timer.current);
    if (autoAdvance && !multiple && !last) timer.current = setTimeout(() => go(1), advanceDelay);
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLFormElement>) => {
    const target = event.target as HTMLElement;
    if (event.nativeEvent.isComposing || event.keyCode === 229 || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === "Enter" && !event.shiftKey) {
      if (target instanceof HTMLTextAreaElement) {
        event.preventDefault();
        if (answered || optional) proceed();
        return;
      }
      // Radios and checkboxes ignore Enter. Here it takes the choice you're on and goes on.
      const value = target.closest<HTMLElement>("[data-slot=questionnaire-option]")?.dataset.value;
      if (value === undefined) return;
      event.preventDefault();
      if (!multiple) proceed(pick(value));
      else if (answered) proceed();
      else pick(value);
      return;
    }
    if (target instanceof HTMLTextAreaElement || !/^[1-9]$/.test(event.key)) return;
    const chosen = options[Number(event.key) - 1];
    if (chosen) {
      pick(valueOf(chosen));
      advanceSoon();
    } else if (options.length && other && Number(event.key) === options.length + 1) {
      content.current?.querySelector("textarea")?.focus();
    } else return;
    event.preventDefault();
  };

  /* ------------------------------------------------------------ drawing -- */

  /** Comes in after the ones before it, from the side we're heading to. */
  const enter = (order: number, turn = previous.turn) => ({
    className: "transition-[translate,opacity] spring-spatial-fast starting:translate-x-[calc(var(--turn)*1rem)] starting:opacity-0 rtl:starting:translate-x-[calc(var(--turn)*-1rem)]",
    style: { "--turn": turn, transitionDelay: `${Math.min(order, 6) * 20}ms` } as React.CSSProperties,
  });
  // A row that was already there stays put, and only its words change. That way the card is never empty.
  const stays = (row: number) => !cards && row < previous.rows;
  /** Joined tiles: only the ends of the column are round. A chosen one lets go of its neighbors. */
  const corners = (i: number) => (cards ? "rounded-shape-large" : cn("rounded-shape-extra-small", i === 0 && "rounded-t-shape-large", i === rows - 1 && "rounded-b-shape-large"));

  const tiles = options.map((option, i) => {
    const value = valueOf(option);
    const checked = draft.picked.includes(value);
    const shared = {
      render: <div />,
      "data-slot": "questionnaire-option",
      "data-value": value,
      "aria-labelledby": `${id}-label-${i}`,
      "aria-describedby": option.description ? `${id}-description-${i}` : undefined,
      onClick: (event: React.MouseEvent) => {
        // Pressing Space also ends up here, from people still looking through the choices with the keyboard.
        if (event.type === "click" && event.detail > 0) advanceSoon();
      },
      className: cn(
        tileClass,
        // Focused, it comes forward, so the next tile doesn't cover its ring.
        "state-layer focus-ring cursor-pointer focus-visible:z-1",
        corners(i),
        cards ? "h-full flex-col gap-2 p-2 pb-2.5" : "min-h-14 items-center px-3 py-2.5",
      ),
    };
    // On a card it lies on the picture, in the card's own color.
    const mark = <Mark checked={checked} multiple={multiple} motion={motion} className={cards ? "text-surface-container-high" : undefined}>{option.icon ?? i + 1}</Mark>;
    const words = (
      <span className={cn("flex min-w-0 flex-col", cards ? "px-1" : "flex-1")}>
        <span id={`${id}-label-${i}`} className={cn("flex flex-wrap items-center gap-x-2 gap-y-0.5 wrap-anywhere", cards ? "text-label-large" : "text-body-large")}>
          {option.label}
          {option.recommended && <span className="rounded-pill bg-tertiary-container px-1.5 py-0.5 text-label-small wrap-normal text-on-tertiary-container">{labels.recommended}</span>}
        </span>
        {option.description && (
          <span id={`${id}-description-${i}`} className="text-body-medium text-on-surface-variant transition-colors spring-effects-fast in-data-checked:text-on-secondary-container">{option.description}</span>
        )}
      </span>
    );
    const { className: moves, style: when } = enter(i + 1);
    const inside = cards ? (
      <>
        <span aria-hidden="true" className="block aspect-4/3 overflow-hidden rounded-shape-medium bg-surface-container-highest [&>*]:size-full [&>*]:object-cover">{option.media}</span>
        <span className="absolute end-3 top-3">{mark}</span>
        {words}
      </>
    ) : (
      <span className={cn("flex min-w-0 flex-1 items-center gap-3", stays(i) && moves)} style={stays(i) ? when : undefined}>{mark}{words}</span>
    );
    return (
      <div key={`${i}${value}`} {...(stays(i) ? undefined : enter(i + 1, 0))}>
        {multiple ? (
          <Checkbox.Root {...shared} checked={checked} onCheckedChange={() => pick(value)}>{inside}</Checkbox.Root>
        ) : (
          <Radio.Root {...shared} value={value}>{inside}</Radio.Root>
        )}
      </div>
    );
  });
  const columnClass = cards ? "grid grid-cols-[repeat(auto-fit,minmax(7rem,1fr))] gap-2" : "flex flex-col gap-0.5";
  const several = questions.length > 1;
  const group = { "aria-labelledby": `${id}-question`, "aria-describedby": cn(several && `${id}-position`, question.description && `${id}-about`) || undefined };

  const asking = (
    <form
      noValidate
      onKeyDown={onKeyDown}
      onSubmit={(event) => {
        event.preventDefault();
        if (answered || optional) proceed();
      }}
      // Room at the bottom for the buttons, which stay at the card's edge while it grows and shrinks.
      className="flex flex-col gap-4 p-4 pb-18"
    >
      <div className="flex min-h-8 items-start gap-2 ps-9">
        <div key={index} {...enter(0)} className={cn("flex min-w-0 flex-1 flex-col gap-0.5 pt-1", enter(0).className)}>
          <p id={`${id}-question`} className="text-title-medium text-pretty wrap-anywhere">{question.question}</p>
          {question.description && <div id={`${id}-about`} className="text-body-medium text-on-surface-variant">{question.description}</div>}
        </div>
        {several && <span id={`${id}-position`} dir="auto" className="shrink-0 pt-2 text-label-medium text-on-surface-variant tabular-nums">{labels.position(index + 1, questions.length)}</span>}
        {onDismiss && (
          <Button
            size="icon-xs"
            variant="standard"
            motion={motion}
            aria-label={labels.dismiss}
            onClick={() => {
              finish({});
              onDismiss();
            }}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M6.4 19 5 17.6l5.6-5.6L5 6.4 6.4 5l5.6 5.6L17.6 5 19 6.4 13.4 12l5.6 5.6-1.4 1.4-5.6-5.6Z" /></svg>
          </Button>
        )}
      </div>

      <div key={index} className={cn("flex flex-col", cards ? "gap-2" : "gap-0.5")}>
        {options.length > 0 &&
          (multiple ? (
            <div role="group" {...group} className={columnClass}>{tiles}</div>
          ) : (
            <RadioGroup {...group} value={draft.picked[0] ?? null} onValueChange={(value) => pick(value as string)} className={columnClass}>{tiles}</RadioGroup>
          ))}
        {(other || !options.length) && (
          <div {...(stays(rows - 1) ? undefined : enter(rows, 0))}>
            <label
              data-slot="questionnaire-other"
              data-checked={options.length && draft.typed ? "" : undefined}
              // Coming back to an answer that was set aside for another choice.
              onClick={() => draft.text.trim() && !draft.typed && type(draft.text)}
              className={cn(
                tileClass,
                "min-h-14 cursor-text gap-3 px-3 py-3 outline-2 -outline-offset-2 outline-transparent has-[textarea:focus]:outline-primary",
                options.length ? corners(rows - 1) : "rounded-shape-large px-4",
              )}
            >
              {options.length > 0 && <Mark checked={draft.typed} multiple={multiple} motion={motion}>{options.length + 1}</Mark>}
              <Field
                value={draft.text}
                onValueChange={type}
                minRows={options.length ? 1 : 2}
                placeholder={question.placeholder ?? (options.length ? `${labels.other}…` : undefined)}
                {...(options.length ? { "aria-label": labels.other, "aria-describedby": `${id}-question` } : group)}
                className={cn(options.length && "self-center", options.length && !draft.typed && "text-on-surface-variant")}
              />
            </label>
          </div>
        )}
      </div>

      <div className="absolute inset-x-0 bottom-0 flex items-center gap-2 bg-surface-container-low p-4">
        {index > 0 && (
          <Button size="icon" variant="standard" motion={motion} aria-label={labels.back} onClick={() => go(-1)} className="-ms-1 transition-[scale,opacity] spring-spatial-fast starting:scale-50 starting:opacity-0">
            <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" className="rtl:-scale-x-100"><path d="m7.83 13 5.6 5.6L12 20l-8-8 8-8 1.43 1.4L7.82 11H20v2Z" /></svg>
          </Button>
        )}
        {several && (
          <span aria-hidden="true" className="flex items-center gap-1 ps-1">
            {questions.map((each, i) => (
              <span
                key={keyOf(each)}
                className={cn("h-1.5 rounded-pill transition-[width,background-color] spring-spatial-fast", i === index ? "w-6 bg-primary" : cn("w-1.5", answerOf(each, drafts[keyOf(each)] ?? empty).length ? "bg-primary" : "bg-outline-variant"))}
              />
            ))}
          </span>
        )}
        <Button type="submit" motion={motion} disabled={!answered && !optional} className="ms-auto">
          {!answered && optional ? labels.skip : last ? labels.send : labels.continue}
        </Button>
      </div>
    </form>
  );

  const skipped = given && !Object.keys(given).length;
  const summary = given && (
    <div data-slot="questionnaire-answers" role="group" aria-label={labels.answers} tabIndex={-1} className="py-5.5 ps-13 pe-4 outline-none">
      {skipped ? (
        <p className="text-body-medium text-on-surface-variant">{labels.skipped}</p>
      ) : (
        <dl className="flex flex-col gap-3">
          {questions.map((each, i) => {
            const names = given[keyOf(each)]?.map((value) => each.options?.find((option) => valueOf(option) === value)?.label ?? value);
            return (
              <div key={keyOf(each)} className="flex flex-col transition-[translate,opacity] spring-spatial-fast starting:translate-y-2 starting:opacity-0" style={{ transitionDelay: `${i * 30}ms` }}>
                <dt className="text-body-medium text-on-surface-variant">{each.question}</dt>
                <dd className={cn("text-body-large whitespace-pre-wrap wrap-anywhere", !names?.length && "text-on-surface-variant")}>{names?.length ? names.join(", ") : labels.skipped}</dd>
              </div>
            );
          })}
        </dl>
      )}
    </div>
  );

  return (
    <div
      data-slot="questionnaire"
      data-state={!given ? "asking" : skipped ? "skipped" : "answered"}
      data-motion={motion}
      className={cn("w-full overflow-clip rounded-shape-extra-large border border-outline-variant/60 bg-surface-container-low text-on-surface", className)}
      {...props}
    >
      <div className="relative transition-[height] spring-spatial-default" style={{ height }}>
        <div ref={content}>
          <span aria-hidden="true" className="pointer-events-none absolute start-4 top-4 mt-1 grid size-6 place-items-center">
            <Shape
              name={!given ? glyphs[index % glyphs.length]! : skipped ? "circle" : "cookie-9"}
              motion={motion}
              className={cn("col-start-1 row-start-1 size-6 transition-colors spring-effects-default", !given ? "text-tertiary" : skipped ? "text-outline-variant" : "text-primary")}
            />
            <Check shown={Boolean(given && !skipped)} className="col-start-1 row-start-1 size-4 text-on-primary" />
          </span>
          {summary || asking}
        </div>
      </div>
    </div>
  );
}

const tileClass = cn(
  "relative flex w-full bg-surface-container-high text-start text-on-surface transition-[background-color,border-radius,color] spring-effects-fast",
  "data-checked:rounded-shape-large data-checked:bg-secondary-container data-checked:text-on-secondary-container",
);

function Check({ shown, className }: { shown: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" className={className}>
      {/* pathLength=1 lets the stroke draw itself. Fully away, a round cap would still leave a dot. */}
      <path d="M5.5 12.5l4.2 4.2L18.5 8" pathLength={1} strokeDasharray={1} className={cn("transition-[stroke-dashoffset,opacity] spring-effects-default", shown ? "[stroke-dashoffset:0]" : "opacity-0 [stroke-dashoffset:1]")} />
    </svg>
  );
}

/** An option's number, which is also its key on the keyboard. Round for one choice, square for several. */
function Mark({ checked, multiple, motion, className = "text-surface-container-lowest", children }: { checked: boolean; multiple: boolean; motion?: MotionProp; className?: string; children: React.ReactNode }) {
  return (
    <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center [&>*]:col-start-1 [&>*]:row-start-1">
      <Shape
        name={checked ? (multiple ? "cookie-4" : "cookie-9") : multiple ? "square" : "circle"}
        speed="fast"
        motion={motion}
        className={cn("size-8 transition-colors spring-effects-fast", checked ? "text-primary" : className)}
      />
      <span className={cn("grid place-items-center text-label-large text-on-surface-variant transition-[scale,opacity] spring-spatial-fast [&_svg]:size-5", checked && "scale-50 opacity-0")}>{children}</span>
      <Check shown={checked} className="size-5 text-on-primary" />
    </span>
  );
}

function Field({ onValueChange, minRows, className, value, ...props }: Omit<React.ComponentProps<"textarea">, "value"> & { value: string; onValueChange: (value: string) => void; minRows: number }) {
  const ref = React.useRef<HTMLTextAreaElement>(null);
  useAutosize(ref, { minRows, maxRows: 8, value });
  return (
    <textarea
      ref={ref}
      rows={minRows}
      value={value}
      onChange={(event) => onValueChange(event.target.value)}
      className={cn("block w-full min-w-0 flex-1 resize-none bg-transparent text-body-large caret-primary outline-none placeholder:text-on-surface-variant", className)}
      {...props}
    />
  );
}
