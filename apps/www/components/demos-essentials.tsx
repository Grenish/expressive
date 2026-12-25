"use client";

import * as React from "react";
import { Button } from "@/registry/components/button";
import { Accordion, AccordionItem, AccordionPanel, AccordionTrigger } from "@/registry/components/accordion";
import { Alert, type AlertVariant } from "@/registry/components/alert";
import {
  AlertDialog,
  AlertDialogActions,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogIcon,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/registry/components/alert-dialog";
import { Avatar, AvatarGroup } from "@/registry/components/avatar";
import { FileTree, type FileTreeNode } from "@/registry/components/file-tree";
import { Breadcrumb, BreadcrumbItem } from "@/registry/components/breadcrumb";
import { Calendar } from "@/registry/components/calendar";
import { DatePicker, type DateRange, DateRangePicker } from "@/registry/components/date-picker";
import { Carousel, CarouselItem } from "@/registry/components/carousel";
import { FilterChip } from "@/registry/components/chip";
import { CodeBlock, CodeTabs } from "@/registry/components/code-block";
import { PackageManagerLogo } from "@/components/command-tabs";
import { MANAGERS, cliCommand } from "@/lib/package-managers";
import { Combobox, type ComboboxItemData } from "@/registry/components/combobox";
import { NumberField } from "@/registry/components/number-field";
import { Select } from "@/registry/components/select";
import { Pagination } from "@/registry/components/pagination";
import { Shape } from "@/registry/components/shape";
import type { MaterialShapeName } from "@/registry/tokens/material-shapes";
import { ConnectedButton, ConnectedButtonGroup } from "@/registry/components/button-group";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarProvider,
  SidebarTrigger,
} from "@/registry/components/sidebar";
import { Icon } from "@/components/icons";

/** Demo links stay on the page. */
const stay = (event: React.MouseEvent) => event.preventDefault();

export function AccordionDemo() {
  return (
    <div className="grid w-full gap-8 md:grid-cols-2">
      <Accordion defaultValue={["shipping"]}>
        <AccordionItem value="shipping">
          <AccordionTrigger icon={<Icon name="send" />}>Shipping</AccordionTrigger>
          <AccordionPanel>Orders ship within two working days. Tracking arrives by email once the parcel leaves the warehouse.</AccordionPanel>
        </AccordionItem>
        <AccordionItem value="returns">
          <AccordionTrigger icon={<Icon name="undo" />}>Returns</AccordionTrigger>
          <AccordionPanel>Return anything within 30 days, free. Print the label from your order page.</AccordionPanel>
        </AccordionItem>
        <AccordionItem value="warranty">
          <AccordionTrigger icon={<Icon name="star" />} supportingText="Two years on everything">
            Warranty
          </AccordionTrigger>
          <AccordionPanel>We repair or replace faulty items for two years from delivery.</AccordionPanel>
        </AccordionItem>
      </Accordion>
      <Accordion variant="divided" multiple>
        {["What is Expressive?", "Do I need Tailwind?", "Can I change the components?"].map((question, i) => (
          <AccordionItem key={question} value={question}>
            <AccordionTrigger>{question}</AccordionTrigger>
            <AccordionPanel>
              {
                [
                  "A Material 3 Expressive design system for React, copied into your project as source.",
                  "Yes: Tailwind CSS v4. Every token is a utility.",
                  "Yes. They're your files now; edit them like any other code.",
                ][i]
              }
            </AccordionPanel>
          </AccordionItem>
        ))}
      </Accordion>
    </div>
  );
}

export function AlertDemo() {
  const [shown, setShown] = React.useState(true);
  const [look, setLook] = React.useState(["tonal"]);
  const variant = look[0] as AlertVariant;
  return (
    <div className="flex w-full max-w-xl flex-col gap-4">
      <ConnectedButtonGroup aria-label="Emphasis" size="xs" value={look} onValueChange={setLook}>
        <ConnectedButton value="tonal">Tonal</ConnectedButton>
        <ConnectedButton value="filled">Filled</ConnectedButton>
        <ConnectedButton value="outlined">Outlined</ConnectedButton>
      </ConnectedButtonGroup>
      <div className="flex flex-col gap-3">
        <Alert variant={variant} title="New version available">Reload to get the latest components.</Alert>
        <Alert variant={variant} type="success" title="Payment received">Your receipt is on its way to your inbox.</Alert>
        <Alert variant={variant} type="warning" title="Storage almost full" actions={<Button variant="text" size="sm">Manage storage</Button>}>
          You&apos;ve used 92% of your 15 GB.
        </Alert>
        {shown ? (
          <Alert
            variant={variant}
            type="error"
            title="Sync failed"
            onDismiss={() => setShown(false)}
            actions={<Button variant="text" size="sm">Retry</Button>}
          >
            Changes on this device haven&apos;t been saved yet.
          </Alert>
        ) : (
          <Button variant="outlined" className="self-start" onClick={() => setShown(true)}>
            Show the error again
          </Button>
        )}
      </div>
    </div>
  );
}

export function AlertDialogDemo() {
  return (
    <div className="flex flex-wrap gap-3">
      <AlertDialog>
        <AlertDialogTrigger render={<Button variant="tonal" icon={<Icon name="delete" />} />}>Delete files</AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogIcon>
            <Icon name="delete" />
          </AlertDialogIcon>
          <AlertDialogTitle>Delete 3 files?</AlertDialogTitle>
          <AlertDialogDescription>They&apos;ll be removed from all your devices and can&apos;t be recovered.</AlertDialogDescription>
          <AlertDialogActions>
            <AlertDialogClose render={<Button variant="text" />}>Cancel</AlertDialogClose>
            <AlertDialogClose render={<Button variant="text" />}>Delete</AlertDialogClose>
          </AlertDialogActions>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog>
        <AlertDialogTrigger render={<Button variant="outlined" />}>Discard draft</AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogTitle>Discard draft?</AlertDialogTitle>
          <AlertDialogDescription>Your message hasn&apos;t been sent.</AlertDialogDescription>
          <AlertDialogActions>
            <AlertDialogClose render={<Button variant="text" />}>Keep editing</AlertDialogClose>
            <AlertDialogClose render={<Button variant="text" />}>Discard</AlertDialogClose>
          </AlertDialogActions>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

const people = ["Ada Lovelace", "Grace Hopper", "Alan Turing", "Katherine Johnson", "Margaret Hamilton", "Tim Berners-Lee"];

export function AvatarDemo() {
  const shapes: MaterialShapeName[] = ["circle", "cookie-9", "clover-4", "sunny", "flower"];
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-end gap-4">
        {(["xs", "sm", "md", "lg", "xl"] as const).map((size, i) => (
          <Avatar key={size} alt={people[i]!} size={size} color={(["primary", "secondary", "tertiary", "surface", "primary"] as const)[i]} />
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-4">
        {shapes.map((shape, i) => (
          <Avatar key={shape} alt={people[i]!} size="lg" shape={shape} color={(["primary", "secondary", "tertiary", "primary", "secondary"] as const)[i]} />
        ))}
      </div>
      <AvatarGroup max={4} aria-label="Project members">
        {people.map((name, i) => (
          <Avatar key={name} alt={name} color={(["primary", "secondary", "tertiary"] as const)[i % 3]} />
        ))}
      </AvatarGroup>
    </div>
  );
}

const projectFiles: FileTreeNode[] = [
  { id: "src", name: "src", children: [
    { id: "src/components", name: "components", children: [
      { id: "src/components/button.tsx", name: "button.tsx", trailing: "3 KB" },
      { id: "src/components/file-tree.tsx", name: "file-tree.tsx", trailing: "9 KB" },
    ] },
    { id: "src/styles", name: "styles", children: [
      { id: "src/styles/theme.css", name: "theme.css", trailing: "4 KB" },
    ] },
    { id: "src/app.tsx", name: "app.tsx", trailing: "2 KB" },
  ] },
  { id: "public", name: "public", children: [
    { id: "public/mark.svg", name: "mark.svg", trailing: "5 KB" },
    { id: "public/cover.webp", name: "cover.webp", trailing: "82 KB" },
  ] },
  { id: "package.json", name: "package.json", trailing: "1 KB" },
  { id: "README.md", name: "README.md", trailing: "2 KB" },
];

const projectFolders = ["src", "src/components", "src/styles", "public"];

export function FileTreeDemo() {
  const [expanded, setExpanded] = React.useState(["src", "src/components", "public"]);
  const [selected, setSelected] = React.useState("src/components/file-tree.tsx");
  const allOpen = expanded.length === projectFolders.length;
  return (
    <div className="mx-auto w-full max-w-md overflow-hidden rounded-shape-extra-large border border-outline-variant/60 bg-surface-container-lowest shadow-elevation-1">
      <div className="flex flex-wrap items-center justify-between gap-1 px-4 pt-4 pb-2">
        <div className="flex items-center gap-2 text-title-medium">
          <Shape name="flower" className="size-7 text-primary" />
          Expressive
        </div>
        <Button size="xs" variant="text" onClick={() => setExpanded(allOpen ? [] : projectFolders)}>
          {allOpen ? "Collapse all" : "Expand all"}
        </Button>
      </div>
      <FileTree
        aria-label="Expressive project"
        className="p-2"
        items={projectFiles}
        expandedIds={expanded}
        onExpandedIdsChange={setExpanded}
        selectedId={selected}
        onSelectedIdChange={setSelected}
      />
      <div className="flex items-center gap-2 bg-surface-container-low px-5 py-3 text-body-small text-on-surface-variant">
        <Icon name="terminal" className="size-4 shrink-0" />
        <span className="truncate font-mono" title={selected}>{selected}</span>
      </div>
    </div>
  );
}

export function BreadcrumbDemo() {
  return (
    <div className="flex flex-col gap-4">
      <Breadcrumb>
        <BreadcrumbItem href="#" onClick={stay} icon={<Icon name="home" />}>
          Home
        </BreadcrumbItem>
        <BreadcrumbItem href="#" onClick={stay}>
          Docs
        </BreadcrumbItem>
        <BreadcrumbItem href="#" onClick={stay}>
          Components
        </BreadcrumbItem>
        <BreadcrumbItem current>Breadcrumb</BreadcrumbItem>
      </Breadcrumb>
      <Breadcrumb aria-label="Folder path">
        <BreadcrumbItem href="#" onClick={stay} icon={<Icon name="folder" />}>
          Drive
        </BreadcrumbItem>
        <BreadcrumbItem href="#" onClick={stay}>
          Projects
        </BreadcrumbItem>
        <BreadcrumbItem current>Expressive</BreadcrumbItem>
      </Breadcrumb>
    </div>
  );
}

export function CalendarDemo() {
  const [date, setDate] = React.useState<Date | undefined>(new Date());
  const [range, setRange] = React.useState<DateRange | undefined>(() => {
    const from = new Date();
    return { from, to: new Date(from.getFullYear(), from.getMonth(), from.getDate() + 9) };
  });
  return (
    <div className="flex flex-wrap gap-6">
      <div className="rounded-shape-extra-large bg-surface-container-high p-3">
        <Calendar mode="single" selected={date} onSelect={setDate} />
      </div>
      <div className="rounded-shape-extra-large bg-surface-container-high p-3">
        <Calendar mode="range" selected={range} onSelect={setRange} captionLayout="dropdown" />
      </div>
    </div>
  );
}

export function DatePickerDemo() {
  const [date, setDate] = React.useState<Date | undefined>();
  const [today] = React.useState(() => new Date());
  return (
    <div className="grid w-full max-w-xl gap-4 sm:grid-cols-2">
      <DatePicker label="Departure" value={date ?? null} onValueChange={setDate} supportingText="Pick a day, or drag it around" />
      <DatePicker label="Birthday" calendarProps={{ disabled: { after: today } }} supportingText="Just type it, like 10 31 1987" />
      <DatePicker
        label="Appointment"
        variant="outlined"
        calendarProps={{ disabled: [{ dayOfWeek: [0, 6] }, { before: today }] }}
        supportingText="Weekdays only"
      />
      <DatePicker label="Abgabe" variant="outlined" locale="de-DE" labels={german} defaultValue={new Date(2027, 2, 12)} supportingText="In German, from Monday" />
      <DateRangePicker label="Stay" calendarProps={{ numberOfMonths: 2 }} supportingText="Drag across the days" className="sm:col-span-2" />
    </div>
  );
}

const german = {
  day: "Tag",
  month: "Monat",
  year: "Jahr",
  previous: "Zurück",
  next: "Weiter",
  today: "Heute",
  keyboard: "Datum eingeben",
  calendar: "Kalender verwenden",
  cancel: "Abbrechen",
};

const places: Array<{ name: string; shape: MaterialShapeName; tone: string }> = [
  { name: "Lisbon", shape: "sunny", tone: "from-primary to-tertiary" },
  { name: "Kyoto", shape: "flower", tone: "from-tertiary to-secondary" },
  { name: "Reykjavík", shape: "clover-4", tone: "from-secondary to-primary" },
  { name: "Oaxaca", shape: "cookie-9", tone: "from-primary to-secondary" },
  { name: "Tbilisi", shape: "soft-burst", tone: "from-tertiary to-primary" },
  { name: "Hobart", shape: "gem", tone: "from-secondary to-tertiary" },
];

const highlights = places.slice(0, 4);

export function CarouselDemo() {
  const [highlight, setHighlight] = React.useState(0);
  return (
    <div className="flex w-full flex-col gap-8">
      <Carousel aria-label="Destinations" indicators>
        {places.map((place) => (
          <CarouselItem key={place.name} label={place.name}>
            <div className={`flex size-full items-center justify-center bg-linear-to-br ${place.tone}`}>
              <Shape name={place.shape} className="size-32 text-on-primary/40" />
            </div>
          </CarouselItem>
        ))}
      </Carousel>
      {/* The chips and the row steer each other. */}
      <div className="flex flex-col gap-4">
        <div role="group" aria-label="Go to a highlight" className="flex flex-wrap gap-2">
          {highlights.map((place, index) => (
            <FilterChip key={place.name} pressed={index === highlight} onPressedChange={() => setHighlight(index)}>
              {place.name}
            </FilterChip>
          ))}
        </div>
        <Carousel aria-label="Highlights" layout="hero" height="12rem" indicators="start" value={highlight} onValueChange={setHighlight}>
          {highlights.map((place) => (
            <CarouselItem key={place.name} label={place.name}>
              <div className={`flex size-full items-center justify-center bg-linear-to-tr ${place.tone}`}>
                <Shape name={place.shape} className="size-24 text-on-primary/40" />
              </div>
            </CarouselItem>
          ))}
        </Carousel>
      </div>
    </div>
  );
}

const sample = `import { Button } from "@/components/expressive/button";

export function Save({ onSave }: { onSave: () => void }) {
  return (
    <Button variant="filled" onClick={onSave}>
      Save changes
    </Button>
  );
}`;

const theme = `@import "tailwindcss";
@import "./expressive.css";

/* expressive:theme:start */
:root {
  --ex-color-primary: #65558f;
}
/* expressive:theme:end */`;

const config = `{
  "framework": "next",
  "css": "src/app/globals.css",
  "motion": "css"
}`;

export function CodeBlockDemo() {
  return (
    <div className="flex w-full flex-col gap-4">
      <CodeTabs
        aria-label="Package manager"
        syncKey="demo-package-manager"
        items={MANAGERS.map((manager) => ({
          value: manager,
          label: manager,
          language: "bash",
          icon: <PackageManagerLogo manager={manager} />,
          code: cliCommand(manager, "add code-block"),
        }))}
      />
      <CodeTabs
        aria-label="Files"
        lineNumbers
        items={[
          { value: "save", label: "save.tsx", language: "tsx", code: sample },
          { value: "globals", label: "globals.css", language: "css", code: theme },
          { value: "config", label: "expressive.json", language: "json", code: config },
        ]}
      />
      <CodeBlock code={sample} title="save.tsx" language="tsx" lineNumbers maxHeight="12rem" />
      <CodeTabs
        aria-label="Same choice, synced"
        syncKey="demo-package-manager"
        items={MANAGERS.map((manager) => ({
          value: manager,
          label: manager,
          language: "bash",
          icon: <PackageManagerLogo manager={manager} />,
          code: cliCommand(manager, "init"),
        }))}
      />
    </div>
  );
}

const assignees = [
  { value: "maya", label: "Maya Chen", icon: <Avatar alt="Maya Chen" size="xs" color="tertiary" /> },
  { value: "sana", label: "Sana Rai", icon: <Avatar alt="Sana Rai" size="xs" color="primary" /> },
  { value: "nico", label: "Nico Silva", icon: <Avatar alt="Nico Silva" size="xs" color="secondary" /> },
  { value: "none", label: "Unassigned", icon: <Icon name="person" /> },
];

const priorities = ["Low", "Medium", "High", "Urgent"].map((label, i) => ({
  value: label.toLowerCase(),
  label,
  icon: (
    <svg viewBox="0 0 20 20" fill="currentColor" className={["text-on-surface-variant", "text-primary", "text-tertiary", "text-error"][i]}>
      {[5, 9, 13, 17].map((height, bar) => (
        <rect key={height} x={1 + bar * 5} y={19 - height} width={3} height={height} rx={1.5} opacity={bar <= i ? 1 : 0.2} />
      ))}
    </svg>
  ),
}));

const taskLabels = [
  { value: "design", label: "Design", icon: <Icon name="palette" /> },
  { value: "frontend", label: "Frontend", icon: <Icon name="code" /> },
  { value: "mobile", label: "Mobile", icon: <Icon name="mobile" /> },
  { value: "performance", label: "Performance", icon: <Icon name="bolt" /> },
  { value: "docs", label: "Documentation", icon: <Icon name="document" /> },
];

export function SelectDemo() {
  const container = React.useRef<HTMLDivElement>(null);
  return (
    <div ref={container} className="grid w-full max-w-xl gap-5 sm:grid-cols-2">
      <Select label="Assignee" variant="soft" defaultValue="maya" items={assignees} portalContainer={container} />
      <Select label="Priority" variant="outlined" className="[&_[data-slot=select-container]]:bg-surface" defaultValue="high" items={priorities} portalContainer={container} />
      <Select
        label="Labels"
        className="sm:col-span-2"
        labelPlacement="outside"
        variant="outlined"
        placeholder="Add labels"
        multiple
        defaultValue={["design", "frontend"]}
        items={taskLabels}
        portalContainer={container}
      />
    </div>
  );
}

const countries = [
  { label: "Africa", items: ["Egypt", "Ethiopia", "Ghana", "Kenya", "Morocco", "Nigeria", "Rwanda", "Senegal", "South Africa", "Tanzania"] },
  { label: "Americas", items: ["Argentina", "Brazil", "Canada", "Chile", "Colombia", "Costa Rica", "Mexico", "Peru", "United States", "Uruguay"] },
  { label: "Asia", items: ["Bhutan", "India", "Indonesia", "Japan", "Malaysia", "Nepal", "Singapore", "South Korea", "Thailand", "Vietnam"] },
  { label: "Europe", items: ["Denmark", "Finland", "France", "Germany", "Iceland", "Ireland", "Italy", "Netherlands", "Portugal", "Spain"] },
  { label: "Oceania", items: ["Australia", "Fiji", "New Zealand", "Samoa", "Tonga"] },
].map((group) => ({ ...group, items: group.items.map((label) => ({ value: label, label })) }));

const teammates = [
  "Aarav Joshi", "Amara Okafor", "Ben Carter", "Chloe Martin", "Daniel Kim", "Elena Rossi", "Farah Haddad", "Hana Sato", "Ines Duarte", "Jonas Berg",
  "Lena Fischer", "Maya Chen", "Nico Silva", "Omar Farouk", "Priya Nair", "Sana Rai", "Tomás Vega", "Yuki Mori",
].map((name) => ({ value: name, label: name, icon: <Avatar alt={name} size="xs" color="tertiary" /> }));

/** Stands in for a search endpoint: answers after a short delay. */
function usePeopleSearch(query: string) {
  const [result, setResult] = React.useState<{ query: string; items: ComboboxItemData<string>[] }>();
  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      const needle = query.trim().toLowerCase();
      setResult({ query, items: teammates.filter((person) => person.label.toLowerCase().includes(needle)).slice(0, 6) });
    }, 700);
    return () => window.clearTimeout(timer);
  }, [query]);
  return { items: result?.items, loading: result?.query !== query };
}

export function ComboboxDemo() {
  const container = React.useRef<HTMLDivElement>(null);
  const [query, setQuery] = React.useState("");
  const search = usePeopleSearch(query);
  return (
    <div ref={container} className="grid w-full max-w-xl gap-5 sm:grid-cols-2">
      <Combobox label="Country" variant="soft" clearable defaultValue="Nepal" items={countries} portalContainer={container} />
      <Combobox label="Assignee" variant="outlined" placeholder="Type a name" items={teammates} portalContainer={container} />
      <Combobox
        label="Reviewers"
        className="sm:col-span-2"
        labelPlacement="outside"
        variant="outlined"
        placeholder="Search people"
        supportingText="Results load as you type, like a server search."
        multiple
        defaultValue={["Amara Okafor"]}
        itemToStringLabel={(name) => name}
        filter={null}
        items={search.items}
        loading={search.loading}
        onInputValueChange={(value, { reason }) => {
          if (reason === "input-change" || reason === "input-clear") setQuery(value);
        }}
        portalContainer={container}
      />
    </div>
  );
}

export function NumberFieldDemo() {
  const [guests, setGuests] = React.useState<number | null>(2);
  const full = (guests ?? 0) >= 8;
  return (
    <div className="grid w-full max-w-xl gap-5 sm:grid-cols-2">
      <NumberField label="Quantity" variant="outlined" min={0} max={99} />
      <NumberField label="Budget" variant="soft" defaultValue={1250} min={0} step={50} format={{ style: "currency", currency: "EUR", maximumFractionDigits: 0 }} />
      <NumberField
        label="Guests"
        controls="split"
        variant="pill"
        value={guests}
        onValueChange={setGuests}
        min={1}
        max={8}
        supportingText={full ? "That’s the most this table seats" : "Up to 8 people"}
      />
      <NumberField
        label="Oven"
        controls="split"
        defaultValue={180}
        min={50}
        max={250}
        step={5}
        format={{ style: "unit", unit: "celsius" }}
        supportingText="Hold a button to keep going"
      />
    </div>
  );
}

export function PaginationDemo() {
  const [page, setPage] = React.useState(6);
  const [small, setSmall] = React.useState(1);
  return (
    <div className="flex flex-col gap-6">
      <Pagination page={page} pageCount={20} onPageChange={setPage} />
      <Pagination page={small} pageCount={4} onPageChange={setSmall} aria-label="Results pages" />
    </div>
  );
}

/*
 * Header and footer keep the same geometry in both states: with the header's
 * 12px padding plus 12px here, the 32px logo and avatar are centred 40px from
 * the edge, the middle of the rail. Only the text fades, so nothing jumps.
 */
const fadeInRail = "transition-opacity spring-effects-fast group-data-[collapsible=icon]/sidebar:opacity-0";

function SidebarBrand() {
  return (
    <div className="flex items-center gap-3 overflow-hidden px-3 py-1 whitespace-nowrap">
      <Shape name="cookie-9" className="size-8 shrink-0 text-primary" />
      <span className={`truncate text-title-medium text-on-surface ${fadeInRail}`}>Expressive Mail</span>
    </div>
  );
}

function SidebarAccount() {
  return (
    <div className="flex items-center gap-3 overflow-hidden px-3 py-1 whitespace-nowrap">
      <Avatar alt="Ada Lovelace" size="sm" />
      <span className={`flex min-w-0 flex-col ${fadeInRail}`}>
        <span className="truncate text-label-large text-on-surface">Ada Lovelace</span>
        <span className="truncate text-body-small">ada@example.com</span>
      </span>
    </div>
  );
}

export function SidebarDemo() {
  const [mode, setMode] = React.useState(["icon"]);
  const [look, setLook] = React.useState(["standard"]);
  const [page, setPage] = React.useState("inbox");
  const go = (id: string) => (event: React.MouseEvent) => {
    stay(event);
    setPage(id);
  };
  const mail = [
    { id: "inbox", label: "Inbox", icon: "inbox", badge: "24" },
    { id: "starred", label: "Starred", icon: "star" },
    { id: "sent", label: "Sent", icon: "send" },
    { id: "drafts", label: "Drafts", icon: "document", badge: "3" },
  ] as const;
  return (
    <div className="flex w-full flex-col gap-4">
      <div className="flex flex-wrap gap-3">
        <ConnectedButtonGroup aria-label="Collapse to" size="xs" value={mode} onValueChange={setMode}>
          <ConnectedButton value="icon">Icon rail</ConnectedButton>
          <ConnectedButton value="offcanvas">Off-canvas</ConnectedButton>
        </ConnectedButtonGroup>
        <ConnectedButtonGroup aria-label="Look" size="xs" variant="tonal" value={look} onValueChange={setLook}>
          <ConnectedButton value="standard">Standard</ConnectedButton>
          <ConnectedButton value="floating">Floating</ConnectedButton>
          <ConnectedButton value="inset">Inset</ConnectedButton>
        </ConnectedButtonGroup>
      </div>
      <div className="h-[30rem] overflow-hidden rounded-shape-extra-large border border-outline-variant">
        <SidebarProvider storageKey={null} keyboardShortcut={false} className="h-full min-h-0">
          <Sidebar
            aria-label="Mail"
            collapsible={mode[0] as "icon" | "offcanvas"}
            variant={look[0] as "standard" | "floating" | "inset"}
            className="h-full"
          >
            <SidebarHeader>
              <SidebarBrand />
            </SidebarHeader>
            <SidebarContent aria-label="Mail">
              <SidebarGroup label="Mail">
                <SidebarMenu>
                  {mail.map((item) => (
                    <SidebarMenuItem key={item.id}>
                      <SidebarMenuButton href={`#${item.id}`} onClick={go(item.id)} icon={<Icon name={item.icon} />} badge={"badge" in item ? item.badge : undefined} active={page === item.id}>
                        {item.label}
                      </SidebarMenuButton>
                      {item.id === "sent" && page.startsWith("sent") && (
                        <SidebarMenuSub>
                          <li>
                            <SidebarMenuSubButton href="#sent-today" onClick={go("sent-today")} active={page === "sent-today"}>
                              Today
                            </SidebarMenuSubButton>
                          </li>
                          <li>
                            <SidebarMenuSubButton href="#sent-week" onClick={go("sent-week")} active={page === "sent-week"}>
                              This week
                            </SidebarMenuSubButton>
                          </li>
                        </SidebarMenuSub>
                      )}
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroup>
              <SidebarGroup label="Labels" collapsible>
                <SidebarMenu>
                  {["Family", "Work", "Travel"].map((label) => (
                    <SidebarMenuItem key={label}>
                      <SidebarMenuButton href={`#${label}`} onClick={go(label)} icon={<Icon name="folder" />} active={page === label}>
                        {label}
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroup>
            </SidebarContent>
            <SidebarFooter>
              <SidebarAccount />
            </SidebarFooter>
          </Sidebar>
          <SidebarInset className="min-h-0 bg-surface">
            <header className="flex h-16 shrink-0 items-center gap-2 px-3">
              <SidebarTrigger />
              <h3 className="text-title-large text-on-surface capitalize">{page.replace("sent-", "Sent · ")}</h3>
              <span className="ms-auto hidden text-label-medium text-on-surface-variant sm:block">Ctrl+B in your app</span>
            </header>
            <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-4 pb-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {Array.from({ length: 6 }, (_, i) => (
                <div key={i} className="flex items-center gap-3 rounded-shape-large bg-surface-container-low p-3">
                  <Avatar alt={people[i % people.length]!} size="sm" color={(["primary", "secondary", "tertiary"] as const)[i % 3]} />
                  <div className="flex min-w-0 flex-col">
                    <span className="truncate text-label-large text-on-surface">{people[i % people.length]}</span>
                    <span className="truncate text-body-small text-on-surface-variant">Notes from Thursday&apos;s review, and the next steps…</span>
                  </div>
                </div>
              ))}
            </div>
          </SidebarInset>
        </SidebarProvider>
      </div>
    </div>
  );
}
