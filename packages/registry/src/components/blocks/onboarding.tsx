"use client";

import * as React from "react";
import { Alert } from "@/registry/components/alert";
import { Button, buttonVariants } from "@/registry/components/button";
import { FilterChip } from "@/registry/components/chip";
import { CircularProgress, LinearProgress } from "@/registry/components/progress";
import { Shape } from "@/registry/components/shape";
import { Switch } from "@/registry/components/switch";
import { TextField } from "@/registry/components/text-field";
import { useReducedMotion } from "@/registry/lib/use-reduced-motion";
import { cn } from "@/registry/lib/utils";
import { colorRoles, generateScheme, toKebab } from "@/registry/tokens/colors";
import type { MaterialShapeName } from "@/registry/tokens/material-shapes";
import { DEFAULT_SEED } from "@/registry/tokens/theme";

/*
 * Onboarding block: three setup steps (about you, interests, personalize) and
 * a summary. A profile preview builds up as people answer: the avatar morphs
 * into their role's shape, each topic adds a shape to its orbit, and the
 * chosen color re-themes the whole block. Going back keeps every answer.
 */

export interface OnboardingRole {
  id: string;
  label: string;
  description?: string;
  /** The avatar morphs into this shape when the role is picked. */
  shape?: MaterialShapeName;
}

export interface OnboardingTopicGroup {
  label: string;
  topics: readonly string[];
}

export interface OnboardingValues {
  name: string;
  /** The picked role's `id`. */
  role: string | null;
  /** Topics in the order they were picked, including ones people added. */
  interests: string[];
  /** A null seed follows the surrounding theme. */
  seed: string | null;
  weeklyPicks: boolean;
}

export interface OnboardingBlockProps {
  className?: string;
  brandName?: string;
  roles?: readonly OnboardingRole[];
  topics?: readonly OnboardingTopicGroup[];
  /** Topics needed before the interests step can continue. */
  minInterests?: number;
  initialValues?: Partial<OnboardingValues>;
  /** Supply the host theme's seed so the Default swatch shows it. */
  appSeed?: string;
  /** Persist the answers. Throw to show an error; the answers stay in place for a retry. */
  onComplete?: (values: OnboardingValues) => void | Promise<void>;
  /** Where the final button leads once setup is done. */
  doneHref?: string;
  onDone?: (event: React.MouseEvent<HTMLAnchorElement>) => void;
}

const defaultRoles: OnboardingRole[] = [
  { id: "design", label: "Designer", description: "Interfaces, brands and visuals", shape: "flower" },
  { id: "engineering", label: "Developer", description: "Front-end, apps and tools", shape: "pixel-circle" },
  { id: "product", label: "Product manager", description: "Strategy, roadmaps and launches", shape: "puffy-diamond" },
  { id: "research", label: "Researcher", description: "Interviews, data and insight", shape: "clover-4" },
  { id: "student", label: "Student", description: "Learning something new", shape: "sunny" },
  { id: "other", label: "Something else", description: "A bit of everything", shape: "cookie-9" },
];

const defaultTopics: OnboardingTopicGroup[] = [
  { label: "Craft", topics: ["Typography", "Color", "Motion", "Illustration", "Iconography", "3D"] },
  { label: "Product", topics: ["Design systems", "Accessibility", "Prototyping", "UX research", "UX writing", "Strategy"] },
  { label: "Code", topics: ["Front-end", "Creative coding", "AI tools", "Data viz"] },
];

const seeds = [
  ["Violet", "#7653c7"],
  ["Blue", "#2874da"],
  ["Teal", "#008c9a"],
  ["Green", "#538637"],
  ["Amber", "#da8b13"],
  ["Coral", "#d45049"],
] as const;

const steps = [
  { title: "About you", heading: "Let’s get to know you", caption: "Your name and role shape your profile. You can change both later." },
  { title: "Interests", heading: "What are you into?", caption: "Pick the topics you want more of. Each one adds a shape to your profile." },
  { title: "Personalize", heading: "Make it yours", caption: "Choose an accent color. Everything here adapts as you try them." },
] as const;

const DONE = steps.length;
const ORBIT_SLOTS = 8;

const topicShapes: MaterialShapeName[] = [
  "cookie-4",
  "clover-4",
  "sunny",
  "pill",
  "gem",
  "heart",
  "puffy",
  "soft-burst",
  "triangle",
  "cookie-6",
  "arch",
  "clover-8",
  "diamond",
  "pentagon",
  "bun",
  "fan",
];

/** A stable shape for each topic, so it keeps its look wherever it moves. */
function topicShape(topic: string) {
  let hash = 7;
  for (const char of topic) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return topicShapes[hash % topicShapes.length]!;
}

// On-container roles stay legible on the primary-container panel in light and dark schemes.
const orbitColors = [
  "text-on-tertiary-container",
  "text-on-primary-container",
  // An opaque mix, so the slot dots don't show through.
  "text-[color-mix(in_oklab,var(--ex-color-on-primary-container)_55%,var(--ex-color-primary-container))]",
];

const paths = {
  back: "M19 12H5M11 18l-6-6 6-6",
  forward: "M5 12h14M13 6l6 6-6 6",
  search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14ZM20 20l-4-4",
  plus: "M12 5v14M5 12h14",
  check: "M5 12l4.5 4.5L19 7",
  mail: "M3 5h18v14H3ZM3 6l9 7 9-7",
  person: "M20 21a8 8 0 0 0-16 0M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z",
};

function Icon({ path, className, style }: { path: string; className?: string; style?: React.CSSProperties }) {
  return (
    <svg
      aria-hidden="true"
      className={cn("size-5 shrink-0", className)}
      style={style}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={path} />
    </svg>
  );
}

function initialsOf(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0] ?? "")
    .join("")
    .toUpperCase();
}

function Brand({ name, className, markClassName }: { name: string; className?: string; markClassName?: string }) {
  return (
    <span className={cn("flex items-center gap-2.5", className)}>
      <span className={cn("grid size-9 place-items-center rounded-shape-medium bg-primary text-on-primary", markClassName)}>
        <Shape name="sunny" className="size-5" />
      </span>
      <span className="font-display text-title-large font-semibold tracking-tight">{name}</span>
    </span>
  );
}

const burst = Array.from({ length: 12 }, (_, index) => ({
  angle: (index / 12) * Math.PI * 2 + (index % 2) * 0.26,
  reach: index % 3 === 0 ? 62 : 52,
  shape: topicShapes[(index * 5) % topicShapes.length]!,
  color: orbitColors[index % orbitColors.length],
}));

/** Shapes fly out of the avatar once when setup completes. Skipped with reduced motion. */
function Burst() {
  const ref = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    const pieces = Array.from(ref.current?.children ?? []) as SVGElement[];
    const animations = pieces.map((piece, index) => {
      const { angle, reach } = burst[index]!;
      const at = (distance: number) => ({ left: `${50 + distance * Math.cos(angle)}%`, top: `${50 + distance * Math.sin(angle)}%` });
      return piece.animate?.(
        [
          { ...at(0), opacity: 0, transform: "translate(-50%, -50%) scale(0.2)" },
          { opacity: 1, offset: 0.15 },
          { ...at(reach), opacity: 1, transform: "translate(-50%, -50%) scale(1) rotate(120deg)", offset: 0.65 },
          { ...at(reach + 10), opacity: 0, transform: "translate(-50%, -50%) scale(0.6) rotate(200deg)" },
        ],
        { duration: 1400, delay: index * 18, easing: "cubic-bezier(0.2, 0, 0, 1)", fill: "both" },
      );
    });
    return () => animations.forEach((animation) => animation?.cancel());
  }, []);
  return (
    <div ref={ref} className="pointer-events-none absolute inset-0">
      {burst.map(({ shape, color }, index) => (
        <Shape key={index} name={shape} className={cn("absolute top-1/2 left-1/2 size-[8%] opacity-0", color)} />
      ))}
    </div>
  );
}

/** The avatar and its orbit of topics. Decorative: the caption beside it carries the text. */
function Orbit({
  shape,
  initials,
  interests,
  done,
  celebrate,
}: {
  shape: MaterialShapeName;
  initials: string;
  interests: string[];
  done: boolean;
  celebrate: boolean;
}) {
  const shown = interests.slice(0, ORBIT_SLOTS);
  const slot = (index: number) => {
    const angle = (index / ORBIT_SLOTS) * Math.PI * 2 - Math.PI / 2;
    return { left: `${50 + 40 * Math.cos(angle)}%`, top: `${50 + 40 * Math.sin(angle)}%` };
  };
  return (
    <div aria-hidden="true" className="relative aspect-square w-32 shrink-0 @md/onboarding:w-40 @4xl/onboarding:w-full @4xl/onboarding:max-w-[24rem]">
      {/* A halo that turns into a sunburst when setup is done. */}
      <Shape
        name={done ? "very-sunny" : "cookie-12"}
        className="absolute inset-[7%] size-[86%] text-on-primary-container/10 motion-safe:animate-[spin_80s_linear_infinite]"
      />
      <div
        className={cn(
          "absolute inset-0 motion-reduce:animate-none",
          done ? "animate-[spin_16s_linear_infinite]" : "animate-[spin_90s_linear_infinite]",
        )}
      >
        {Array.from({ length: ORBIT_SLOTS }, (_, index) => (
          <span
            key={index}
            style={slot(index)}
            className="absolute size-[5%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-on-primary-container/20"
          />
        ))}
        {shown.map((topic, index) => (
          <span
            key={topic}
            style={slot(index)}
            className={cn(
              "absolute size-[17%] -translate-x-1/2 -translate-y-1/2 transition-[left,top,color,scale,rotate] spring-spatial-default starting:scale-0 starting:-rotate-90",
              orbitColors[index % orbitColors.length],
            )}
          >
            <Shape name={topicShape(topic)} className="size-full drop-shadow-sm" />
          </span>
        ))}
      </div>
      <div className="absolute inset-[27%] grid place-items-center text-primary-container">
        <Shape
          name={done ? "soft-burst" : shape}
          className="absolute size-full text-on-primary-container drop-shadow-md motion-safe:animate-[spin_40s_linear_infinite]"
        />
        {initials ? (
          <span className="relative font-display text-headline-small font-semibold @md/onboarding:text-headline-large @4xl/onboarding:text-display-medium">
            {initials}
          </span>
        ) : (
          <Icon path={paths.person} className="relative size-1/3" />
        )}
      </div>
      {celebrate && <Burst />}
    </div>
  );
}

export function OnboardingBlock({
  className,
  brandName = "Expressive",
  roles = defaultRoles,
  topics = defaultTopics,
  minInterests = 3,
  initialValues,
  appSeed = DEFAULT_SEED,
  onComplete,
  doneHref = "#home",
  onDone,
}: OnboardingBlockProps) {
  const [values, setValues] = React.useState<OnboardingValues>(() => ({
    name: "",
    role: null,
    seed: null,
    weeklyPicks: true,
    ...initialValues,
    interests: [...(initialValues?.interests ?? [])],
  }));
  const [step, setStep] = React.useState(0);
  const [showErrors, setShowErrors] = React.useState(false);
  const [status, setStatus] = React.useState<"idle" | "saving" | "error">("idle");
  const [query, setQuery] = React.useState("");
  const known = React.useMemo(() => new Set(topics.flatMap((group) => group.topics)), [topics]);
  // Topics people typed in stay listed after they're unselected.
  const [added, setAdded] = React.useState(() => values.interests.filter((topic) => !known.has(topic)));

  const id = React.useId();
  const headingRef = React.useRef<HTMLHeadingElement>(null);
  const nameRef = React.useRef<HTMLInputElement>(null);
  const rolesRef = React.useRef<HTMLDivElement>(null);
  const moved = React.useRef(false);
  const reducedMotion = useReducedMotion();

  const busy = status === "saving";
  const done = step === DONE;
  const name = values.name.trim();
  const firstName = name.split(/\s+/)[0] ?? "";
  const role = roles.find((item) => item.id === values.role);
  const required = Math.max(0, minInterests);
  const count = values.interests.length;
  const nameError = name ? undefined : "Enter your name.";
  const roleError = role ? undefined : "Choose the option that fits best.";
  const interestsError = count >= required ? undefined : `Pick at least ${required} topics to continue.`;

  // Move focus to the new step's heading, but not on first render.
  React.useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    headingRef.current?.focus();
  }, [step]);

  function update(change: Partial<OnboardingValues>) {
    setValues((current) => ({ ...current, ...change }));
    if (status === "error") setStatus("idle");
  }

  function go(target: number) {
    moved.current = true;
    setShowErrors(false);
    setStatus("idle");
    setStep(target);
  }

  function toggle(topic: string) {
    setValues((current) => ({
      ...current,
      interests: current.interests.includes(topic)
        ? current.interests.filter((item) => item !== topic)
        : [...current.interests, topic],
    }));
  }

  const allTopics = React.useMemo(() => [...known, ...added], [known, added]);
  const search = query.trim().replace(/\s+/g, " ");
  const exact = allTopics.find((topic) => topic.toLowerCase() === search.toLowerCase());
  const matches = (topic: string) => topic.toLowerCase().includes(search.toLowerCase());
  const groups = [...topics, { label: "Added by you", topics: added }]
    .map((group) => ({ label: group.label, topics: group.topics.filter(matches) }))
    .filter((group) => group.topics.length > 0);

  function addSearch() {
    if (!search) return;
    if (exact) {
      if (!values.interests.includes(exact)) toggle(exact);
    } else {
      const topic = search.slice(0, 32);
      setAdded((current) => [...current, topic]);
      setValues((current) => ({ ...current, interests: [...current.interests, topic] }));
    }
    setQuery("");
  }

  async function finish() {
    const result = { ...values, name, interests: [...values.interests] };
    setStatus("saving");
    try {
      await (onComplete ? onComplete(result) : new Promise((resolve) => setTimeout(resolve, 600)));
      setValues(result);
      go(DONE);
    } catch {
      setStatus("error");
    }
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || done) return;
    if (step === 0 && (nameError || roleError)) {
      setShowErrors(true);
      if (nameError) nameRef.current?.focus();
      else rolesRef.current?.querySelector("input")?.focus();
      return;
    }
    if (step === 1 && interestsError) {
      setShowErrors(true);
      return;
    }
    if (step === steps.length - 1) void finish();
    else go(step + 1);
  }

  // Preview the chosen color on this instance only, in light and dark.
  const style = React.useMemo(() => {
    if (!values.seed) return undefined;
    const scheme = generateScheme({ seed: values.seed });
    const vars: Record<string, string> = {};
    for (const key of colorRoles) vars[`--ex-color-${toKebab(key)}`] = `light-dark(${scheme.light[key]}, ${scheme.dark[key]})`;
    return vars as React.CSSProperties;
  }, [values.seed]);

  const custom = values.seed && !seeds.some(([, color]) => color === values.seed) ? values.seed : null;
  const swatches = React.useMemo(
    () =>
      [
        ["Default", null, appSeed] as const,
        ...seeds.map(([label, color]) => [label, color, color] as const),
        ...(custom ? [["Custom", custom, custom] as const] : []),
      ].map(([label, value, seed]) => {
        const { light, dark } = generateScheme({ seed });
        return {
          label,
          value,
          fill: `light-dark(${light.primary}, ${dark.primary})`,
          ink: `light-dark(${light.onPrimary}, ${dark.onPrimary})`,
        };
      }),
    [appSeed, custom],
  );
  const colorLabel = swatches.find((swatch) => swatch.value === values.seed)?.label ?? "Default";

  const initials = initialsOf(name);
  const roleShape = role?.shape ?? "circle";
  const pills = [
    role ? { key: "role", label: role.label } : null,
    count ? { key: "topics", label: `${count} ${count === 1 ? "topic" : "topics"}` } : null,
    values.seed ? { key: "color", label: colorLabel, swatch: true } : null,
  ].filter((pill) => pill !== null);
  const progress = ((Math.min(step, DONE) + 1) / (DONE + 1)) * 100;
  const current = steps[step];

  return (
    <section
      data-slot="onboarding"
      aria-label="Set up your account"
      style={style}
      className={cn("@container/onboarding flex flex-col bg-surface text-on-surface", className)}
    >
      {/* Narrow: header, profile band, then the form. Wide: the profile panel beside the header and form. */}
      <div className="grid flex-1 grid-rows-[auto_auto_1fr] [grid-template-areas:'header'_'profile'_'form'] @4xl/onboarding:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] @4xl/onboarding:grid-rows-[auto_1fr] @4xl/onboarding:gap-x-4 @4xl/onboarding:p-4 @4xl/onboarding:[grid-template-areas:'profile_header'_'profile_form']">
        <header className="flex flex-col gap-3 px-4 pt-4 pb-4 [grid-area:header] @lg/onboarding:px-8 @4xl/onboarding:pt-6">
          <div className="flex items-center justify-between gap-3">
            <Brand name={brandName} className="@4xl/onboarding:hidden" />
            <p className="text-label-large text-on-surface-variant">{done ? "All set" : `Step ${step + 1} of ${steps.length}`}</p>
          </div>
          <LinearProgress value={progress} wavy={!reducedMotion} aria-label="Setup progress" />
        </header>

        <div className="relative isolate mx-4 flex items-center gap-5 overflow-hidden rounded-shape-extra-large bg-primary-container p-5 text-on-primary-container [grid-area:profile] @lg/onboarding:mx-8 @4xl/onboarding:mx-0 @4xl/onboarding:flex-col @4xl/onboarding:items-stretch @4xl/onboarding:gap-6 @4xl/onboarding:p-8">
          {/* A faint dot grid that fades out toward the edges. */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(circle,var(--ex-color-on-primary-container)_1px,transparent_1.5px)] bg-size-[22px_22px] opacity-15 [mask-image:radial-gradient(ellipse_at_30%_45%,black_10%,transparent_70%)] @4xl/onboarding:[mask-image:radial-gradient(ellipse_at_50%_42%,black_15%,transparent_65%)]"
          />
          <Brand name={brandName} className="hidden @4xl/onboarding:flex" markClassName="bg-on-primary-container text-primary-container" />
          <div className="contents @4xl/onboarding:flex @4xl/onboarding:flex-1 @4xl/onboarding:items-center @4xl/onboarding:justify-center">
            <Orbit shape={roleShape} initials={initials} interests={values.interests} done={done} celebrate={done && !reducedMotion} />
          </div>
          <div className="min-w-0 @4xl/onboarding:text-center">
            <p
              key={done ? "done" : "draft"}
              className={cn(
                "truncate font-display text-title-large font-semibold tracking-tight @4xl/onboarding:text-headline-medium",
                done && "animate-pop",
              )}
            >
              {name || "Your profile"}
            </p>
            {pills.length ? (
              <ul aria-label="Your answers" className="mt-2 flex flex-wrap gap-1.5 @4xl/onboarding:justify-center">
                {pills.map((pill) => (
                  <li
                    key={pill.key}
                    className="inline-flex items-center gap-1.5 rounded-full bg-surface/70 px-3 py-1 text-label-medium text-on-surface transition-[opacity,scale] spring-spatial-fast starting:scale-75 starting:opacity-0"
                  >
                    {"swatch" in pill && <span aria-hidden="true" className="size-2.5 rounded-full bg-primary" />}
                    {pill.label}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-body-medium opacity-80">Your answers build this profile</p>
            )}
          </div>
          <ol aria-label="Setup steps" className="hidden gap-2 @4xl/onboarding:grid">
            {steps.map((item, index) => {
              const complete = index < step;
              const marker = (
                <span
                  className={cn(
                    "grid size-7 shrink-0 place-items-center rounded-full text-label-medium transition-colors spring-effects-fast",
                    complete
                      ? "bg-on-primary-container text-primary-container"
                      : index === step
                        ? "border-2 border-on-primary-container font-semibold"
                        : "border border-on-primary-container/35 opacity-80",
                  )}
                >
                  {complete ? <Icon path={paths.check} className="size-4 stroke-[2.6]" /> : index + 1}
                </span>
              );
              return (
                <li
                  key={item.title}
                  className={cn(
                    // Connect each marker to the next one; the line fills in once the step is done.
                    "relative after:absolute after:start-[1.625rem] after:top-10 after:-bottom-3 after:w-0.5 after:-translate-x-1/2 after:rounded-full after:transition-colors after:spring-effects-default last:after:hidden rtl:after:translate-x-1/2",
                    complete ? "after:bg-on-primary-container" : "after:bg-on-primary-container/20",
                  )}
                >
                  {complete ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => go(index)}
                      className="state-layer focus-ring flex w-full cursor-pointer items-center gap-3 rounded-full px-3 py-2 text-start text-title-small"
                    >
                      {marker}
                      {item.title}
                      <span className="sr-only">, done</span>
                    </button>
                  ) : (
                    <span
                      aria-current={index === step ? "step" : undefined}
                      className={cn("flex items-center gap-3 px-3 py-2 text-title-small", index > step && "opacity-70")}
                    >
                      {marker}
                      {item.title}
                    </span>
                  )}
                </li>
              );
            })}
          </ol>
        </div>

        <form noValidate onSubmit={submit} className="@container/step flex min-w-0 flex-col [grid-area:form]">
          <fieldset disabled={busy} className="min-w-0 flex-1 px-4 pt-5 pb-6 @lg/onboarding:px-8">
            <div
              key={step}
              className="grid gap-6 transition-[opacity,translate] spring-spatial-default starting:translate-y-3 starting:opacity-0"
            >
              <header>
                <h2
                  ref={headingRef}
                  tabIndex={-1}
                  className="font-display text-headline-medium font-semibold tracking-tight text-balance outline-none @lg/step:text-headline-large"
                >
                  {done ? `You’re all set${firstName ? `, ${firstName}` : ""}!` : current?.heading}
                </h2>
                <p className="mt-1 text-body-medium text-pretty text-on-surface-variant @lg/step:text-body-large">
                  {done
                    ? "Your feed is ready. Review your answers below, or change them any time in Settings."
                    : current?.caption}
                </p>
              </header>

              {step === 0 && (
                <>
                  <TextField
                    ref={nameRef}
                    label="Your name"
                    name="name"
                    autoComplete="name"
                    maxLength={40}
                    value={values.name}
                    invalid={showErrors && Boolean(nameError)}
                    errorText={nameError}
                    onValueChange={(value) => update({ name: value })}
                  />
                  <fieldset className="min-w-0">
                    <legend className="mb-3 px-1 text-title-medium font-semibold">What best describes you?</legend>
                    <div ref={rolesRef} className="grid grid-cols-2 gap-2 @lg/step:gap-3 @xl/step:grid-cols-3">
                      {roles.map((item) => (
                        <label key={item.id} className="group/role min-w-0 cursor-pointer">
                          <input
                            type="radio"
                            className="peer sr-only"
                            name={`${id}-role`}
                            value={item.id}
                            checked={values.role === item.id}
                            aria-describedby={showErrors && roleError ? `${id}-role-error` : undefined}
                            onChange={() => update({ role: item.id })}
                          />
                          <span className="relative flex h-full flex-col gap-4 rounded-shape-large bg-surface-container-low p-3.5 transition-[border-radius,background-color,color] spring-spatial-fast group-hover/role:bg-surface-container peer-checked:rounded-shape-extra-large peer-checked:bg-primary-container peer-checked:text-on-primary-container peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary @lg/step:p-4">
                            <span className="grid size-11 place-items-center rounded-[1.375rem] bg-surface-container-highest transition-[background-color,border-radius] spring-spatial-default group-has-checked/role:rounded-shape-large group-has-checked/role:bg-surface/70">
                              <Shape
                                name={item.shape ?? "circle"}
                                className="size-7 text-primary transition-transform spring-spatial-default group-hover/role:rotate-12 group-has-checked/role:scale-110 group-has-checked/role:rotate-45"
                              />
                            </span>
                            <span
                              aria-hidden="true"
                              className="absolute end-3 top-3 grid size-6 scale-0 place-items-center rounded-full bg-on-primary-container text-primary-container transition-transform spring-spatial-fast group-has-checked/role:scale-100"
                            >
                              <Icon path={paths.check} className="size-4 stroke-[2.6]" />
                            </span>
                            <span className="grid gap-0.5">
                              <span className="text-title-small">{item.label}</span>
                              {item.description && (
                                <span className="text-body-small text-on-surface-variant group-has-checked/role:text-on-primary-container/80">
                                  {item.description}
                                </span>
                              )}
                            </span>
                          </span>
                        </label>
                      ))}
                    </div>
                    {showErrors && roleError && (
                      <p id={`${id}-role-error`} role="alert" className="mt-2 px-1 text-body-small text-error">
                        {roleError}
                      </p>
                    )}
                  </fieldset>
                </>
              )}

              {step === 1 && (
                <div className="grid gap-5">
                  <div className="grid gap-2">
                    <TextField
                      label="Search or add a topic"
                      value={query}
                      clearable
                      maxLength={32}
                      leadingIcon={<Icon path={paths.search} />}
                      onValueChange={setQuery}
                      onKeyDown={(event) => {
                        if (event.key !== "Enter") return;
                        event.preventDefault();
                        addSearch();
                      }}
                    />
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-1 text-body-small">
                      {required > 0 && (
                        <span aria-hidden="true" className="flex gap-1">
                          {Array.from({ length: required }, (_, index) => (
                            <span
                              key={index}
                              className={cn(
                                "h-2 rounded-full transition-[width,background-color] spring-spatial-fast",
                                index < count ? "w-4 bg-primary" : "w-2 bg-outline-variant",
                              )}
                            />
                          ))}
                        </span>
                      )}
                      <p role="status" className="text-on-surface-variant">
                        {count} selected{count < required ? ` · pick ${required - count} more` : ""}
                      </p>
                      {showErrors && interestsError && (
                        <p role="alert" className="text-error">
                          {interestsError}
                        </p>
                      )}
                    </div>
                  </div>

                  {groups.map((group, index) => (
                    <div key={group.label} role="group" aria-labelledby={`${id}-group-${index}`} className="grid gap-2.5">
                      <h3 id={`${id}-group-${index}`} className="px-1 text-title-small text-on-surface-variant">
                        {group.label}
                      </h3>
                      <div className="flex flex-wrap gap-2">
                        {group.topics.map((topic) => (
                          <FilterChip
                            key={topic}
                            icon={<Shape name={topicShape(topic)} className="text-primary" />}
                            pressed={values.interests.includes(topic)}
                            onPressedChange={() => toggle(topic)}
                          >
                            {topic}
                          </FilterChip>
                        ))}
                      </div>
                    </div>
                  ))}

                  {search && !exact && groups.length > 0 && (
                    <Button type="button" variant="text" size="xs" className="justify-self-start" icon={<Icon path={paths.plus} />} onClick={addSearch}>
                      Add “{search}”
                    </Button>
                  )}

                  {groups.length === 0 && (
                    <div className="grid justify-items-center gap-2 rounded-shape-extra-large bg-surface-container-low px-6 py-8 text-center">
                      <Shape name="ghostish" className="mb-1 size-14 text-tertiary" />
                      <p className="text-title-medium">No topics match “{search}”</p>
                      <p className="text-body-medium text-on-surface-variant">Add it as your own topic, or try another word.</p>
                      <Button type="button" variant="tonal" className="mt-2" icon={<Icon path={paths.plus} />} onClick={addSearch}>
                        Add “{search}”
                      </Button>
                    </div>
                  )}
                </div>
              )}

              {step === 2 && (
                <div className="grid gap-6">
                  <fieldset className="min-w-0">
                    <legend className="mb-3 px-1 text-title-medium font-semibold">Accent color</legend>
                    <div className="grid grid-cols-4 gap-x-2 gap-y-4 @md/step:grid-cols-7">
                      {swatches.map((swatch) => {
                        const selected = values.seed === swatch.value;
                        return (
                          <label key={swatch.label} className="group/swatch grid cursor-pointer justify-items-center gap-2">
                            <input
                              type="radio"
                              className="peer sr-only"
                              name={`${id}-seed`}
                              checked={selected}
                              onChange={() => update({ seed: swatch.value })}
                            />
                            <span className="relative grid size-12 place-items-center rounded-full transition-transform spring-spatial-fast peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary motion-safe:group-hover/swatch:scale-105 @lg/step:size-14">
                              <Shape name={selected ? "cookie-9" : "circle"} className="absolute size-full" style={{ color: swatch.fill }} />
                              {selected && <Icon path={paths.check} className="relative size-6 stroke-[2.6]" style={{ color: swatch.ink }} />}
                            </span>
                            <span className="text-label-medium">{swatch.label}</span>
                          </label>
                        );
                      })}
                    </div>
                  </fieldset>

                  <figure className="grid gap-4 rounded-shape-extra-large bg-surface-container-low p-4 @lg/step:p-5">
                    <figcaption className="text-label-large text-on-surface-variant">Preview</figcaption>
                    <div className="flex items-center gap-3">
                      <span className="relative grid size-11 shrink-0 place-items-center text-label-large font-semibold text-on-primary">
                        <Shape name={roleShape} className="absolute size-full text-primary" />
                        <span className="relative">{initials || "?"}</span>
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-title-medium">Good morning{firstName ? `, ${firstName}` : ""}</span>
                        <span className="block text-body-small text-on-surface-variant">12 new stories in your topics</span>
                      </span>
                    </div>
                    <div className="flex items-center gap-4 rounded-shape-large bg-surface-container-lowest p-3">
                      <span className="grid size-16 shrink-0 place-items-center rounded-shape-medium bg-tertiary-container text-on-tertiary-container">
                        <Shape name={topicShape(values.interests[0] ?? "Motion")} className="size-9" />
                      </span>
                      <span className="grid min-w-0 gap-1">
                        <span className="text-label-medium text-primary">{values.interests[0] ?? "Motion"}</span>
                        <span className="text-title-small text-pretty">What’s new this week, picked for you</span>
                        <span className="text-body-small text-on-surface-variant">6 min read</span>
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {values.interests.slice(0, 3).map((topic) => (
                        <span key={topic} className="rounded-shape-small bg-secondary-container px-3 py-1 text-label-medium text-on-secondary-container">
                          {topic}
                        </span>
                      ))}
                      <span className="rounded-shape-full bg-primary px-4 py-1 text-label-medium text-on-primary">Follow</span>
                    </div>
                  </figure>

                  <label className="flex cursor-pointer items-center gap-4 rounded-shape-extra-large bg-surface-container-low px-4 py-4 @lg/step:px-5">
                    <Icon path={paths.mail} className="size-6 text-primary" />
                    <span className="grid flex-1 gap-0.5 text-title-medium">
                      Weekly picks
                      <span className="text-body-medium text-on-surface-variant">A Monday email with the best of your topics</span>
                    </span>
                    <Switch
                      icons
                      aria-label="Weekly picks"
                      checked={values.weeklyPicks}
                      onCheckedChange={(checked) => update({ weeklyPicks: checked })}
                    />
                  </label>

                  {status === "error" && (
                    <Alert type="error" title="Couldn’t finish setup">
                      Your answers are still here. Check your connection and try again.
                    </Alert>
                  )}
                </div>
              )}

              {done && (
                <ul className="grid gap-0.5 overflow-hidden rounded-shape-extra-large [&>li]:rounded-shape-extra-small [&>li]:bg-surface-container-low">
                  {(
                    [
                      ["About you", [name, role?.label].filter(Boolean).join(" · "), 0],
                      ["Topics", values.interests.join(", ") || "None yet", 1],
                      ["Look", `${colorLabel} color · Weekly picks ${values.weeklyPicks ? "on" : "off"}`, 2],
                    ] as const
                  ).map(([label, value, target]) => (
                    <li
                      key={label}
                      style={{ transitionDelay: `${target * 70}ms` }}
                      className="flex items-center gap-4 px-4 py-3.5 transition-[opacity,translate] spring-spatial-default starting:translate-y-2 starting:opacity-0 @lg/step:px-5"
                    >
                      <span aria-hidden="true" className="relative grid size-11 shrink-0 place-items-center">
                        {target === 0 ? (
                          <>
                            <Shape name={roleShape} className="absolute size-full text-primary" />
                            <span className="relative text-label-large font-semibold text-on-primary">{initials || "?"}</span>
                          </>
                        ) : target === 1 ? (
                          <span className="grid size-full place-items-center rounded-shape-medium bg-tertiary-container text-on-tertiary-container">
                            <Shape name={topicShape(values.interests[0] ?? "Motion")} className="size-6" />
                          </span>
                        ) : (
                          <Shape name="cookie-9" className="size-full text-primary" />
                        )}
                      </span>
                      <span className="grid min-w-0 flex-1 gap-0.5">
                        <span className="text-label-large text-on-surface-variant">{label}</span>
                        <span className="line-clamp-2 text-body-large text-pretty">{value}</span>
                      </span>
                      <Button type="button" variant="text" size="xs" aria-label={`Edit ${label.toLowerCase()}`} onClick={() => go(target)}>
                        Edit
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </fieldset>

          <div className="sticky bottom-0 z-10 flex items-center gap-2 border-t border-outline-variant/50 bg-surface px-4 py-3 @lg/onboarding:px-8 @4xl/onboarding:border-0 @4xl/onboarding:pb-6">
            {step > 0 && !done && (
              <Button type="button" variant="text" size="md" disabled={busy} icon={<Icon path={paths.back} className="rtl:-scale-x-100" />} onClick={() => go(step - 1)}>
                Back
              </Button>
            )}
            <span className="flex-1" />
            {done ? (
              // A real link, so it opens in a new tab and reads as one.
              <a
                href={doneHref}
                className={buttonVariants({ size: "md" })}
                onClick={(event) => {
                  if (onDone) onDone(event);
                  else if (doneHref.startsWith("#")) event.preventDefault();
                }}
              >
                Go to my feed
                <Icon path={paths.forward} className="rtl:-scale-x-100" />
              </a>
            ) : (
              <Button
                type="submit"
                size="md"
                disabled={busy}
                icon={busy ? <CircularProgress value={null} size={20} aria-label="Finishing setup" /> : undefined}
              >
                {busy ? "Finishing…" : step === steps.length - 1 ? "Finish setup" : "Continue"}
              </Button>
            )}
          </div>
        </form>
      </div>
    </section>
  );
}
