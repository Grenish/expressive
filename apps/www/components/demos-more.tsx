"use client";

import * as React from "react";
import { Button } from "@/registry/components/button";
import { Checkbox } from "@/registry/components/checkbox";
import { Radio, RadioGroup } from "@/registry/components/radio-group";
import { Slider } from "@/registry/components/slider";
import { TextField } from "@/registry/components/text-field";
import { Fab } from "@/registry/components/fab";
import { AssistChip, FilterChip, InputChip, SuggestionChip } from "@/registry/components/chip";
import { NavigationBar, NavigationBarItem } from "@/registry/components/navigation-bar";
import { NavigationRail, NavigationRailItem } from "@/registry/components/navigation-rail";
import { TopAppBar } from "@/registry/components/top-app-bar";
import { CircularProgress, LinearProgress } from "@/registry/components/progress";
import { RichTooltip, Tooltip } from "@/registry/components/tooltip";
import { useSnackbar } from "@/registry/components/snackbar";
import { Shape } from "@/registry/components/shape";
import { Loading, type LoadingVariant } from "@/registry/components/loading";
import { Switch } from "@/registry/components/switch";
import { CopyButton } from "@/components/copy-button";
import { type MaterialShapeName, shapeLabels, shapeNames } from "@/registry/tokens/material-shapes";
import { Icon } from "@/components/icons";

/* Demos render inside an outlined card on `surface`. */

export function CheckboxDemo() {
  const [items, setItems] = React.useState({ email: true, sms: false, push: false });
  const values = Object.values(items);
  const all = values.every(Boolean);
  const some = values.some(Boolean) && !all;
  return (
    <div className="flex flex-col text-body-large">
      <label className="flex items-center gap-1">
        <Checkbox
          checked={all}
          indeterminate={some}
          onCheckedChange={(checked) => setItems({ email: checked, sms: checked, push: checked })}
        />
        All notifications
      </label>
      {(Object.keys(items) as Array<keyof typeof items>).map((key) => (
        <label key={key} className="ml-8 flex items-center gap-1">
          <Checkbox checked={items[key]} onCheckedChange={(checked) => setItems((s) => ({ ...s, [key]: checked }))} />
          {key === "sms" ? "SMS" : key[0]!.toUpperCase() + key.slice(1)}
        </label>
      ))}
      <label className="flex items-center gap-1">
        <Checkbox defaultChecked disabled /> Disabled
      </label>
    </div>
  );
}

export function RadioGroupDemo() {
  return (
    <div className="flex flex-col gap-2">
      <span id="ship-label" className="text-title-small">Shipping</span>
      <RadioGroup aria-labelledby="ship-label" defaultValue="standard" className="text-body-large">
        {[
          ["standard", "Standard (3–5 days)"],
          ["express", "Express (1–2 days)"],
          ["pickup", "Pick up in store"],
        ].map(([value, label]) => (
          <label key={value} className="flex items-center gap-1">
            <Radio value={value!} /> {label}
          </label>
        ))}
      </RadioGroup>
    </div>
  );
}

function SliderRow({ id, label, value, children }: { id: string; label: string; value?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex justify-between text-label-large">
        <span id={id}>{label}</span>
        {value !== undefined && <span className="text-on-surface-variant tabular-nums">{value}</span>}
      </div>
      {children}
    </div>
  );
}

export function SliderDemo() {
  const [volume, setVolume] = React.useState(40);
  const [balance, setBalance] = React.useState(-15);
  return (
    <div className="grid w-full items-start gap-10 md:grid-cols-[minmax(0,1fr)_auto]">
      <div className="flex min-w-0 flex-col gap-6">
        <SliderRow id="slider-volume" label="Volume" value={volume}>
          <Slider value={volume} onValueChange={(v) => setVolume(v as number)} aria-labelledby="slider-volume" thumbLabels={["Volume"]} valueIndicator />
        </SliderRow>
        <SliderRow id="slider-rating" label="Rating · stops">
          <Slider size="sm" defaultValue={60} step={10} stops valueIndicator aria-labelledby="slider-rating" thumbLabels={["Rating"]} />
        </SliderRow>
        <SliderRow id="slider-price" label="Price · range">
          <Slider defaultValue={[20, 70]} valueIndicator formatValue={(v) => `$${v}`} thumbLabels={["Minimum price", "Maximum price"]} />
        </SliderRow>
        <SliderRow id="slider-balance" label="Balance · centered" value={balance > 0 ? `R ${balance}` : balance < 0 ? `L ${-balance}` : "Center"}>
          <Slider
            variant="centered"
            min={-50}
            max={50}
            value={balance}
            onValueChange={(v) => setBalance(v as number)}
            aria-labelledby="slider-balance"
            thumbLabels={["Balance"]}
          />
        </SliderRow>
        <SliderRow id="slider-brightness" label="Brightness · md with icon">
          <Slider size="md" icon={<Icon name="sun" />} defaultValue={55} aria-labelledby="slider-brightness" thumbLabels={["Brightness"]} />
        </SliderRow>
        <SliderRow id="slider-exposure" label="Exposure · xl">
          <Slider size="xl" icon={<Icon name="camera" />} defaultValue={30} aria-labelledby="slider-exposure" thumbLabels={["Exposure"]} />
        </SliderRow>
        <Slider defaultValue={60} disabled thumbLabels={["Disabled"]} />
      </div>
      <div className="flex h-64 justify-center gap-4">
        <Slider orientation="vertical" className="h-full" defaultValue={70} valueIndicator thumbLabels={["Bass"]} />
        <Slider orientation="vertical" className="h-full" size="md" icon={<Icon name="notifications" />} defaultValue={45} thumbLabels={["Alerts"]} />
        <Slider orientation="vertical" className="h-full" size="lg" defaultValue={[25, 75]} thumbLabels={["Low", "High"]} />
      </div>
    </div>
  );
}

export function TextFieldDemo() {
  const [email, setEmail] = React.useState("ada@");
  const invalid = email.length > 0 && !/^\S+@\S+\.\S+$/.test(email);
  return (
    <div className="flex w-full flex-col gap-7">
      <div className="flex flex-col gap-3">
        <span className="text-label-small uppercase tracking-[0.08em] text-on-surface-variant">Variants</span>
        <div className="grid w-full gap-x-6 gap-y-5 sm:grid-cols-2">
          <TextField
            label="Workspace"
            variant="soft"
            defaultValue="Expressive Studio"
            clearable
            supportingText="Soft surface lifts into focus"
          />
          <TextField
            label="Full name"
            variant="outlined"
            defaultValue="Ada Lovelace"
            leadingIcon={<Icon name="person" />}
            supportingText="Transparent border notch"
          />
          <TextField
            label="Email"
            variant="filled"
            type="email"
            spellCheck={false}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            clearable
            invalid={invalid}
            supportingText="We'll never share it"
            errorText="Enter a valid email address"
          />
          <TextField
            label="Search"
            variant="pill"
            placeholder="Try “springs”…"
            leadingIcon={<Icon name="search" />}
            clearable
          />
          <TextField
            label="Note title"
            variant="underlined"
            placeholder="Quarterly design review…"
            supportingText="Minimal hairline with spring bar"
          />
          <TextField
            label="Password"
            variant="soft"
            type="password"
            defaultValue="m3-expressive"
            supportingText="Built-in visibility toggle"
          />
        </div>
      </div>

      <div className="flex flex-col gap-3">
        <span className="text-label-small uppercase tracking-[0.08em] text-on-surface-variant">
          Outside labels, adornments &amp; multiline
        </span>
        <div className="grid w-full gap-x-6 gap-y-5 sm:grid-cols-2">
          <TextField
            label="Monthly budget"
            variant="outlined"
            size="sm"
            labelPlacement="outside"
            prefix="$"
            suffix="USD"
            inputMode="decimal"
            defaultValue="240.00"
            placeholder="0.00"
          />
          <TextField
            label="Workspace URL"
            variant="soft"
            size="sm"
            labelPlacement="outside"
            prefix="https://"
            suffix=".app"
            spellCheck={false}
            placeholder="studio…"
          />
          <TextField
            label="Share link"
            variant="outlined"
            size="sm"
            labelPlacement="outside"
            readOnly
            leadingIcon={<Icon name="link" />}
            defaultValue="expressive.dev/s/a8f2"
          />
          <TextField
            label="Account ID"
            variant="filled"
            size="sm"
            labelPlacement="outside"
            disabled
            defaultValue="exp_9f2a4c"
          />
          <TextField
            label="Message"
            variant="soft"
            multiline
            rows={2}
            maxRows={6}
            maxLength={160}
            showCount
            clearable
            defaultValue="Building tactile interfaces with Material 3 Expressive springs and dynamic color."
            supportingText="Grows as you type, up to six lines"
            className="sm:col-span-2"
          />
        </div>
      </div>
    </div>
  );
}

export function FabDemo() {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end gap-4">
        <Fab icon={<Icon name="edit" />} aria-label="Compose" />
        <Fab icon={<Icon name="edit" />} aria-label="Compose" size="medium" color="secondary-container" />
        <Fab icon={<Icon name="edit" />} aria-label="Compose" size="large" color="tertiary-container" />
        <Fab icon={<Icon name="add" />} aria-label="Add" color="primary" />
      </div>
      <div className="flex flex-wrap items-end gap-4">
        <Fab icon={<Icon name="edit" />} label="Compose" />
        <Fab icon={<Icon name="add" />} label="New list" size="medium" color="surface" />
      </div>
    </div>
  );
}

export function ChipDemo() {
  const [people, setPeople] = React.useState(["Ada Lovelace", "Alan Turing", "Grace Hopper"]);
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap gap-2">
        <AssistChip icon={<Icon name="event" />}>Add to calendar</AssistChip>
        <AssistChip icon={<Icon name="star" />} appearance="elevated">Save</AssistChip>
        <SuggestionChip>Sounds good</SuggestionChip>
        <SuggestionChip>On my way</SuggestionChip>
      </div>
      <div className="flex flex-wrap gap-2">
        <FilterChip defaultPressed>Vegetarian</FilterChip>
        <FilterChip>Gluten-free</FilterChip>
        <FilterChip icon={<Icon name="star" />}>Top rated</FilterChip>
        <FilterChip disabled>Unavailable</FilterChip>
      </div>
      <div className="flex flex-wrap gap-2">
        {people.map((name) => (
          <InputChip
            key={name}
            icon={<Icon name="person" />}
            onRemove={() => setPeople((p) => p.filter((n) => n !== name))}
          >
            {name}
          </InputChip>
        ))}
        {people.length === 0 && (
          <Button variant="text" size="xs" onClick={() => setPeople(["Ada Lovelace", "Alan Turing", "Grace Hopper"])}>
            Reset
          </Button>
        )}
      </div>
    </div>
  );
}

const navItems = [
  { id: "home", label: "Home", icon: "home" },
  { id: "inbox", label: "Inbox", icon: "inbox", badge: 3 as number | boolean },
  { id: "files", label: "Files", icon: "folder", badge: true },
  { id: "profile", label: "Profile", icon: "person" },
] as const;

function DemoBar({ label, ...props }: Omit<React.ComponentProps<typeof NavigationBar>, "children"> & { label: string }) {
  const [active, setActive] = React.useState("home");
  return (
    <NavigationBar aria-label={label} {...props}>
      {navItems.map((item) => (
        <NavigationBarItem
          key={item.id}
          render={<button type="button" />}
          onClick={() => setActive(item.id)}
          active={active === item.id}
          icon={<Icon name={item.icon} />}
          label={item.label}
          badge={"badge" in item ? item.badge : undefined}
        />
      ))}
    </NavigationBar>
  );
}

function DemoFrame({ caption, className, children }: { caption: string; className?: string; children: React.ReactNode }) {
  return (
    <figure className={`flex flex-col gap-2 ${className ?? ""}`}>
      <div className="overflow-hidden rounded-shape-extra-large border border-outline-variant bg-surface">{children}</div>
      <figcaption className="px-1 text-label-medium text-on-surface-variant">{caption}</figcaption>
    </figure>
  );
}

export function NavigationBarDemo() {
  return (
    <div className="grid w-full gap-6 sm:grid-cols-2">
      <DemoFrame caption="Docked · vertical items">
        <div className="h-20" />
        <DemoBar label="Docked" />
      </DemoFrame>
      <DemoFrame caption="Labels on the selected item only">
        <div className="h-20" />
        <DemoBar label="Selected labels" labels="selected" />
      </DemoFrame>
      <DemoFrame caption="Floating · icons only, and horizontal items with the selected label" className="sm:col-span-2">
        <div className="flex h-48 flex-col justify-end gap-4 bg-linear-to-b from-surface to-surface-container-low px-2 pb-4">
          <DemoBar label="Floating" variant="floating" labels="none" />
          <DemoBar label="Floating horizontal" variant="floating" layout="horizontal" labels="selected" />
        </div>
      </DemoFrame>
      <DemoFrame caption="Horizontal items (medium windows; layout=&quot;auto&quot; switches at 600px)" className="sm:col-span-2">
        <div className="h-16" />
        <DemoBar label="Horizontal" layout="horizontal" />
      </DemoFrame>
    </div>
  );
}

export function NavigationRailDemo() {
  const [active, setActive] = React.useState("inbox");
  const [expanded, setExpanded] = React.useState(false);
  return (
    <div className="flex h-[30rem] w-full overflow-hidden rounded-shape-extra-large border border-outline-variant">
      <NavigationRail
        aria-label="Demo"
        expanded={expanded}
        className="bg-surface-container"
        header={
          <>
            <Button size="icon" variant="standard" aria-label={expanded ? "Collapse" : "Expand"} aria-expanded={expanded} onClick={() => setExpanded((e) => !e)}>
              <Icon name="menu" />
            </Button>
            {/* One FAB that grows its label on the rail's spring, instead of swapping to an extended FAB. */}
            <Fab icon={<Icon name="edit" />} aria-label="Compose" color="tertiary-container" className="w-max px-4">
              <span
                aria-hidden="true"
                className={`grid transition-[grid-template-columns] spring-spatial-default ${expanded ? "grid-cols-[1fr]" : "grid-cols-[0fr]"}`}
              >
                {/* The padding is inside the clip, so a collapsed label takes no width and the FAB stays square. */}
                <span className="overflow-hidden text-title-medium whitespace-nowrap">
                  <span className="ps-3">Compose</span>
                </span>
              </span>
            </Fab>
          </>
        }
      >
        {navItems.map((item) => (
          <NavigationRailItem
            key={item.id}
            render={<button type="button" />}
            onClick={() => setActive(item.id)}
            active={active === item.id}
            icon={<Icon name={item.icon} />}
            label={item.label}
            badge={"badge" in item ? item.badge : undefined}
          />
        ))}
      </NavigationRail>
      <div className="grid flex-1 place-items-center bg-surface text-body-medium text-on-surface-variant">
        {navItems.find((i) => i.id === active)?.label}
      </div>
    </div>
  );
}

export function TopAppBarDemo() {
  const scroller = React.useRef<HTMLDivElement>(null);
  const actions = (
    <>
      <Button size="icon" variant="standard" aria-label="Search"><Icon name="search" /></Button>
      <Button size="icon" variant="standard" aria-label="More options"><Icon name="more" /></Button>
    </>
  );
  return (
    <div className="flex w-full flex-col gap-4">
      <TopAppBar title="Inbox" navigation={<Button size="icon" variant="standard" aria-label="Menu"><Icon name="menu" /></Button>} actions={actions} className="rounded-shape-large" scrolled={false} />
      <TopAppBar variant="center" title="Photos" navigation={<Button size="icon" variant="standard" aria-label="Back"><Icon name="back" /></Button>} actions={<Button size="icon" variant="standard" aria-label="Profile"><Icon name="person" /></Button>} className="rounded-shape-large" scrolled />
      <div ref={scroller} className="h-72 overflow-y-auto rounded-shape-large border border-outline-variant">
        <TopAppBar
          variant="large"
          title="Trips"
          subtitle="3 upcoming · scroll me"
          navigation={<Button size="icon" variant="standard" aria-label="Back"><Icon name="back" /></Button>}
          actions={actions}
          scrollTarget={scroller}
          className="sticky top-0 z-10"
        />
        <div className="flex flex-col gap-3 p-4">
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className="h-14 rounded-shape-medium bg-surface-container-low" />
          ))}
        </div>
      </div>
    </div>
  );
}

function ProgressControl({ value, setValue }: { value: number; setValue: (value: number) => void }) {
  const id = React.useId();
  return (
    <SliderRow id={id} label="Progress" value={`${value}%`}>
      <Slider value={value} onValueChange={(next) => setValue(next as number)} aria-labelledby={id} thumbLabels={["Progress"]} />
    </SliderRow>
  );
}

export function ProgressDemo() {
  const [value, setValue] = React.useState(64);
  const [indeterminate, setIndeterminate] = React.useState(false);
  const progress = indeterminate ? null : value;
  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-5">
      <div className="flex flex-wrap items-center justify-center gap-6 rounded-[1.75rem] bg-surface-container-lowest p-6 sm:p-8">
        <div className="relative grid size-24 place-items-center">
          <CircularProgress value={progress} size={96} aria-label="Circular progress" />
          {!indeterminate && <span className="absolute font-display text-2xl font-bold tabular-nums">{value}%</span>}
        </div>
        <div className="flex min-w-0 grow basis-48 flex-col gap-5">
          <div className="flex flex-col gap-3 text-label-large">
            Linear
            <LinearProgress value={progress} aria-label="Linear progress" />
          </div>
          <div className="flex flex-col gap-2 text-label-large">
            Wavy
            <LinearProgress value={progress} wavy aria-label="Wavy progress" />
          </div>
        </div>
      </div>
      <label className="flex items-center justify-between gap-3 text-label-large">
        Indeterminate <Switch checked={indeterminate} onCheckedChange={setIndeterminate} />
      </label>
      {!indeterminate && <ProgressControl value={value} setValue={setValue} />}
    </div>
  );
}

export function SnackbarDemo() {
  const snackbar = useSnackbar();
  return (
    <div className="flex flex-wrap gap-3">
      <Button variant="tonal" onClick={() => snackbar.show({ message: "Message archived" })}>
        Simple
      </Button>
      <Button
        variant="tonal"
        onClick={() =>
          snackbar.show({
            message: "Photo deleted",
            action: { label: "Undo", onClick: () => snackbar.show({ message: "Photo restored" }) },
          })
        }
      >
        With action
      </Button>
      <Button
        variant="outlined"
        onClick={() => snackbar.show({ message: "Connection lost. Changes will sync when you're back online.", closable: true, timeout: 0 })}
      >
        Persistent
      </Button>
    </div>
  );
}

export function TooltipDemo() {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Tooltip content="Search">
        <Button size="icon" variant="standard" aria-label="Search"><Icon name="search" /></Button>
      </Tooltip>
      <Tooltip content="Add to favorites" side="bottom">
        <Button size="icon" aria-label="Favorite" variant="tonal"><Icon name="favorite" /></Button>
      </Tooltip>
      <RichTooltip
        title="Spring motion"
        content="Expressive animates with physics-based springs. Spatial springs can overshoot; effect springs never do."
        actions={<Button variant="text" size="sm">Learn more</Button>}
      >
        <Button variant="outlined" icon={<Icon name="info" />}>Rich tooltip</Button>
      </RichTooltip>
    </div>
  );
}

/** All 35 shapes; picking one morphs the big preview into it. */
export function ShapeGallery({ compact = false }: { compact?: boolean }) {
  const [current, setCurrent] = React.useState<MaterialShapeName>("flower");
  return (
    <div className={compact ? "flex flex-col gap-6" : "grid gap-6 lg:grid-cols-[minmax(0,16rem)_minmax(0,1fr)]"}>
      <div className="flex flex-col items-center justify-center gap-3 rounded-shape-extra-large bg-surface-container p-6">
        <Shape name={current} className="size-40 text-primary" label={shapeLabels[current]} />
        <span className="text-title-medium text-on-surface">{shapeLabels[current]}</span>
        <code className="text-label-medium text-on-surface-variant">{`<Shape name="${current}" />`}</code>
      </div>
      <div role="radiogroup" aria-label="Shape" className="grid grid-cols-5 gap-2 sm:grid-cols-7">
        {shapeNames.map((name) => (
          <button
            key={name}
            type="button"
            role="radio"
            aria-checked={current === name}
            aria-label={shapeLabels[name]}
            title={shapeLabels[name]}
            onClick={() => setCurrent(name)}
            className="state-layer focus-ring flex aspect-square cursor-pointer items-center justify-center rounded-shape-large text-on-surface-variant aria-checked:bg-secondary-container aria-checked:text-on-secondary-container"
          >
            <Shape name={name} className="size-3/5" />
          </button>
        ))}
      </div>
    </div>
  );
}

export function ShapeDemo() {
  return (
    <div className="flex flex-col gap-8">
      <ShapeGallery />
      <div className="flex flex-wrap items-center gap-4">
        <div className="size-20 bg-linear-to-br from-primary to-tertiary shape-cookie-9" />
        <div className="size-20 bg-linear-to-br from-secondary to-primary shape-clover-4" />
        <div className="size-20 bg-linear-to-br from-tertiary to-secondary shape-soft-burst" />
        <p className="max-w-xs text-body-small text-on-surface-variant">
          The same shapes as Tailwind masks: <code>shape-cookie-9</code>, <code>shape-clover-4</code>, <code>shape-soft-burst</code>.
        </p>
      </div>
    </div>
  );
}

const loadingStyles = ["morph", "circular", "wavy", "shape", "dots", "pulse"] as const;
const loadingShapes = ["flower", "heart", "sunny", "clover-4", "cookie-4"] as const;
const customSequence: MaterialShapeName[] = ["heart", "flower", "clover-4", "burst"];

export function LoadingDemo() {
  const [variant, setVariant] = React.useState<LoadingVariant>("morph");
  const [size, setSize] = React.useState(80);
  const [shape, setShape] = React.useState<MaterialShapeName>("flower");
  const [contained, setContained] = React.useState(true);
  const [custom, setCustom] = React.useState(false);
  const [determinate, setDeterminate] = React.useState(true);
  const [value, setValue] = React.useState(64);
  const ring = variant === "circular" || variant === "wavy";
  const canContain = variant === "morph" || variant === "shape";
  const withShape = !ring && variant !== "morph";
  const sequence = variant === "morph" && custom ? customSequence : undefined;
  const snippet = [
    `<Loading variant="${variant}" size={${size}}`,
    withShape && `shape="${shape}"`,
    sequence && `shapes={${JSON.stringify(sequence)}}`,
    canContain && contained && "contained",
    ring && determinate && `value={${value}}`,
    "/>",
  ].filter(Boolean).join(" ");

  return (
    <div className="@container mx-auto flex w-full max-w-2xl flex-col gap-4">
      <div className="grid gap-2 grid-cols-3 @lg:grid-cols-6" role="group" aria-label="Loading style">
        {loadingStyles.map((style) => (
          <button
            key={style}
            type="button"
            aria-pressed={variant === style}
            onClick={() => setVariant(style)}
            className="focus-ring flex min-w-0 cursor-pointer flex-col items-center gap-2 rounded-2xl bg-surface-container-lowest px-1 py-3 text-label-medium capitalize transition-colors hover:bg-surface-container-high aria-pressed:bg-primary-container aria-pressed:text-on-primary-container aria-pressed:ring-2 aria-pressed:ring-primary aria-pressed:[&_[data-slot=loading]]:[--ex-color-primary:var(--ex-color-on-primary-container)]"
          >
            <span aria-hidden="true" className="grid size-8 place-items-center">
              <Loading variant={style} size={28} shape={style === "pulse" ? "sunny" : "flower"} />
            </span>
            {style}
          </button>
        ))}
      </div>
      <div className="grid min-w-0 items-center gap-5 rounded-3xl bg-surface-container-lowest p-3 @lg:grid-cols-[42%_1fr] @lg:gap-6 @lg:pe-6">
        <div className="grid min-h-44 place-items-center self-stretch rounded-2xl bg-surface-container-low @lg:min-h-52">
          <Loading
            variant={variant}
            size={size}
            shape={shape}
            shapes={sequence}
            contained={canContain && contained}
            value={ring && determinate ? value : null}
            aria-label={`${variant} preview`}
          />
        </div>
        <div className="flex min-w-0 flex-col gap-3 px-1 pb-2 text-label-large @lg:p-0">
          <SliderRow id="loading-size" label="Size" value={`${size} px`}>
            <Slider value={size} min={16} max={128} step={4} onValueChange={(next) => setSize(next as number)} aria-labelledby="loading-size" thumbLabels={["Size"]} />
          </SliderRow>
          {canContain && (
            <label className="flex items-center justify-between gap-2">
              Contained <Switch checked={contained} onCheckedChange={setContained} />
            </label>
          )}
          {variant === "morph" && (
            <label className="flex items-center justify-between gap-2">
              Custom sequence <Switch checked={custom} onCheckedChange={setCustom} />
            </label>
          )}
          {withShape && (
            <div role="group" aria-label="Shape" className="flex flex-wrap gap-1">
              {loadingShapes.map((name) => (
                <button
                  key={name}
                  type="button"
                  aria-label={shapeLabels[name]}
                  aria-pressed={name === shape}
                  onClick={() => setShape(name)}
                  className="focus-ring grid size-10 cursor-pointer place-items-center rounded-full text-primary hover:bg-surface-container-high aria-pressed:bg-primary aria-pressed:text-on-primary"
                >
                  <Shape name={name} className="size-6" />
                </button>
              ))}
            </div>
          )}
          {ring && (
            <>
              <label className="flex items-center justify-between gap-2">
                Determinate <Switch checked={determinate} onCheckedChange={setDeterminate} />
              </label>
              {determinate && <ProgressControl value={value} setValue={setValue} />}
            </>
          )}
        </div>
      </div>
      <div className="flex items-center gap-2 rounded-2xl bg-surface-container-lowest py-2 ps-4 pe-2">
        <code className="min-w-0 flex-1 font-mono text-xs leading-relaxed wrap-anywhere">{snippet}</code>
        <CopyButton value={snippet} label="Copy loading example" />
      </div>
    </div>
  );
}
