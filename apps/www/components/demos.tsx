"use client";

import * as React from "react";
import { Button, type ButtonStatus, ToggleButton } from "@/registry/components/button";
import {
  IconButton,
  ToggleIconButton,
} from "@/registry/components/icon-button";
import {
  Card,
  CardActions,
  CardBody,
  CardContent,
  CardDescription,
  CardEyebrow,
  CardHeader,
  CardMedia,
  CardTitle,
} from "@/registry/components/card";
import { Shape } from "@/registry/components/shape";
import { GaugeDemo } from "@/components/demos-gauge";
import { TimePickerDemo } from "@/components/demos-time-picker";
import { SearchDemo } from "@/components/demos-search";
import { CommandPaletteDemo } from "@/components/demos-command-palette";
import { OTPFieldDemo } from "@/components/demos-otp-field";
import { RatingDemo } from "@/components/demos-rating";
import { ReactionButtonDemo } from "@/components/demos-reaction-button";
import { TextMarkerDemo } from "@/components/demos-text-marker";
import { MessageBubbleDemo } from "@/components/demos-message-bubble";
import { MessageInputDemo } from "@/components/demos-message-input";
import { RollingNumberDemo } from "@/components/demos-rolling-number";
import { EmptyStateDemo } from "@/components/demos-empty-state";
import { StepperDemo } from "@/components/demos-stepper";
import { FileUploadDemo } from "@/components/demos-file-upload";
import { SwipeActionsDemo } from "@/components/demos-swipe-actions";
import { ColorPickerDemo } from "@/components/demos-color-picker";
import { TaskQueueDemo } from "@/components/demos-task-queue";
import { MentionsDemo } from "@/components/demos-mentions";
import { QuestionnaireDemo } from "@/components/demos-questionnaire";
import { MorphingDemo } from "@/components/demos-morphing";
import {
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogIcon,
  DialogTitle,
  DialogTrigger,
} from "@/registry/components/dialog";
import { Switch } from "@/registry/components/switch";
import { Icon } from "@/components/icons";
import {
  ConversationDemo,
  MessageDemo,
  ModelSelectorDemo,
  PopoverDemo,
  PromptInputDemo,
  ScrollAreaDemo,
  VoiceInputDemo,
} from "@/components/demos-ai-a";
import {
  ArtifactDemo,
  CollapsibleDemo,
  PlanDemo,
  PreviewCardDemo,
  ReasoningDemo,
  SkeletonDemo,
  SourcesDemo,
  ToolCallDemo,
} from "@/components/demos-ai-b";
import {
  CheckboxDemo,
  ChipDemo,
  FabDemo,
  NavigationBarDemo,
  NavigationRailDemo,
  ProgressDemo,
  RadioGroupDemo,
  SliderDemo,
  SnackbarDemo,
  TextFieldDemo,
  TooltipDemo,
  TopAppBarDemo,
  ShapeDemo,
  LoadingDemo,
} from "@/components/demos-more";
import {
  BadgeDemo,
  BottomSheetDemo,
  ButtonGroupDemo,
  DividerDemo,
  FabMenuDemo,
  ListDemo,
  MenuDemo,
  NavigationDrawerDemo,
  SideSheetDemo,
  SplitButtonDemo,
  TableDemo,
  TabsDemo,
  ToastDemo,
  ToolbarDemo,
} from "@/components/demos-expressive";
import { aiPlaygrounds } from "@/components/demos-ai-tools";
import { ChartDemo } from "@/components/demos-chart";
import {
  AccordionDemo,
  AlertDemo,
  AlertDialogDemo,
  AvatarDemo,
  BreadcrumbDemo,
  FileTreeDemo,
  CalendarDemo,
  CarouselDemo,
  CodeBlockDemo,
  ComboboxDemo,
  NumberFieldDemo,
  DatePickerDemo,
  PaginationDemo,
  SelectDemo,
  SidebarDemo,
} from "@/components/demos-essentials";

/** Stands in for a request: loads, then succeeds or fails. Success clears itself; an error waits for the next try. */
function useFakeRequest({ failsFirst = false } = {}) {
  const [status, setStatus] = React.useState<ButtonStatus>("idle");
  const willFail = React.useRef(failsFirst);
  const timer = React.useRef(0);
  React.useEffect(() => () => window.clearTimeout(timer.current), []);
  const run = () => {
    window.clearTimeout(timer.current);
    setStatus("loading");
    timer.current = window.setTimeout(() => {
      setStatus(willFail.current ? "error" : "success");
      if (!willFail.current) timer.current = window.setTimeout(() => setStatus("idle"), 2400);
      // Trying again works, and the time after that fails once more.
      willFail.current = failsFirst && !willFail.current;
    }, 2600);
  };
  return { status, run };
}

export function ButtonDemo() {
  const send = useFakeRequest();
  const publish = useFakeRequest({ failsFirst: true });
  const save = useFakeRequest();
  const archive = useFakeRequest();
  return (
    <div className="flex flex-col items-start gap-6">
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="filled">Filled</Button>
        <Button variant="tonal">Tonal</Button>
        <Button variant="outlined">Outlined</Button>
        <Button variant="elevated">Elevated</Button>
        <Button variant="text">Text</Button>
        <Button disabled>Disabled</Button>
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <Button size="xs" icon={<Icon name="add" />}>
          XS
        </Button>
        <Button size="sm" icon={<Icon name="add" />}>
          Small
        </Button>
        <Button size="md" icon={<Icon name="add" />}>
          Medium
        </Button>
        <Button size="lg" shape="square" icon={<Icon name="bolt" />}>
          Large
        </Button>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <ToggleButton defaultPressed>Selected</ToggleButton>
        <ToggleButton variant="tonal">Tonal toggle</ToggleButton>
        <ToggleButton variant="outlined" shape="square">
          Outlined toggle
        </ToggleButton>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button
          icon={<Icon name="send" />}
          status={send.status}
          statusText={{ loading: "Sending", success: "Sent" }}
          onClick={send.run}
        >
          Send
        </Button>
        <Button
          icon={<Icon name="globe" />}
          status={publish.status}
          statusText={{ loading: "Publishing", success: "Published", error: "Failed, try again" }}
          onClick={publish.run}
        >
          Publish
        </Button>
        <Button variant="tonal" status={save.status} onClick={save.run}>
          Save changes
        </Button>
        <Button size="icon" variant="outlined" aria-label="Archive" status={archive.status} onClick={archive.run}>
          <Icon name="archive" />
        </Button>
      </div>
    </div>
  );
}

export function IconButtonDemo() {
  return (
    <div className="flex flex-col items-start gap-6">
      <div className="flex flex-wrap items-center gap-3">
        <IconButton aria-label="Edit">
          <Icon name="edit" />
        </IconButton>
        <IconButton aria-label="Edit" variant="filled">
          <Icon name="edit" />
        </IconButton>
        <IconButton aria-label="Edit" variant="tonal">
          <Icon name="edit" />
        </IconButton>
        <IconButton aria-label="Edit" variant="outlined">
          <Icon name="edit" />
        </IconButton>
        <IconButton aria-label="Edit" variant="filled" disabled>
          <Icon name="edit" />
        </IconButton>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <IconButton aria-label="Add" variant="tonal" width="narrow">
          <Icon name="add" />
        </IconButton>
        <IconButton aria-label="Add" variant="tonal">
          <Icon name="add" />
        </IconButton>
        <IconButton aria-label="Add" variant="tonal" width="wide">
          <Icon name="add" />
        </IconButton>
        <IconButton aria-label="Add" variant="filled" size="md" shape="square">
          <Icon name="add" />
        </IconButton>
        <IconButton aria-label="Add" variant="filled" size="lg">
          <Icon name="add" />
        </IconButton>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <ToggleIconButton aria-label="Favorite">
          <Icon name="favorite" />
        </ToggleIconButton>
        <ToggleIconButton aria-label="Favorite" variant="filled" defaultPressed>
          <Icon name="favorite" />
        </ToggleIconButton>
        <ToggleIconButton aria-label="Favorite" variant="tonal">
          <Icon name="favorite" />
        </ToggleIconButton>
        <ToggleIconButton aria-label="Favorite" variant="outlined">
          <Icon name="favorite" />
        </ToggleIconButton>
      </div>
    </div>
  );
}

export function CardDemo() {
  const [selected, setSelected] = React.useState("expressive");
  const [saved, setSaved] = React.useState(false);

  return (
    <div className="flex w-full flex-col gap-6">
      {/* Core Material 3 surfaces */}
      <div className="grid w-full gap-4 sm:grid-cols-3">
        {(
          [
            { variant: "elevated", eyebrow: "Shadow", title: "Elevated", body: "Lifts off the canvas with a soft shadow and subtle contour." },
            { variant: "filled", eyebrow: "Surface", title: "Filled", body: "Uses a stronger container role for clear grouping without elevation." },
            { variant: "outlined", eyebrow: "Border", title: "Outlined", body: "Quiet hairline frame for lower-emphasis content and dense grids." },
          ] as const
        ).map((item) => (
          <Card key={item.variant} variant={item.variant} shape="large">
            <CardHeader>
              <CardEyebrow>{item.eyebrow}</CardEyebrow>
              <CardTitle>{item.title}</CardTitle>
              <CardDescription>{item.body}</CardDescription>
            </CardHeader>
            <CardActions>
              <Button variant="text" size="sm">
                Details
              </Button>
            </CardActions>
          </Card>
        ))}
      </div>

      {/* Expressive tonal containers */}
      <div className="grid w-full gap-4 sm:grid-cols-3">
        {(
          [
            { variant: "tonal", shape: "clover-4", title: "Tonal", body: "Secondary container for warm callouts and supporting cards." },
            { variant: "primary", shape: "flower", title: "Primary", body: "Brand-tinted emphasis for hero summaries and highlights." },
            { variant: "tertiary", shape: "sunny", title: "Tertiary", body: "Contrasting accent surface for creative notes and AI insights." },
          ] as const
        ).map((item) => (
          <Card key={item.variant} variant={item.variant} shape="large">
            <CardHeader
              leading={
                <span className="grid size-9 place-items-center rounded-shape-medium bg-surface/35">
                  <Shape name={item.shape} className="size-5 text-current" />
                </span>
              }
              className="items-center"
            >
              <CardTitle>{item.title}</CardTitle>
            </CardHeader>
            <CardContent className="pt-2">
              <CardDescription>{item.body}</CardDescription>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Inset media with interactive press morph */}
      <Card
        interactive
        shape="extra-large"
        render={<a href="#card" onClick={(event) => event.preventDefault()} />}
      >
        <CardMedia
          inset
          aspect="wide"
          className="flex items-center justify-center bg-primary-container text-on-primary-container"
          overlay={
            <span className="absolute top-3 start-3 rounded-shape-full bg-surface/90 px-3 py-1 text-label-small text-on-surface backdrop-blur-xs">
              Interactive link
            </span>
          }
        >
          <div className="flex items-center gap-6">
            <Shape name="cookie-9" className="size-16 text-on-primary-container/25" />
            <Shape name="flower" className="size-22 text-on-primary-container" />
            <Shape name="soft-burst" className="size-14 text-on-primary-container/45" />
          </div>
        </CardMedia>
        <CardHeader>
          <CardEyebrow>Press &amp; hold</CardEyebrow>
          <CardTitle>Inset media with spring morph</CardTitle>
          <CardDescription>
            Concentric corners match the card radius; pressing ripples and tightens the corners on a spatial spring.
          </CardDescription>
        </CardHeader>
      </Card>

      {/* Horizontal card */}
      <Card variant="outlined" shape="extra-large" orientation="horizontal">
        <CardMedia
          inset
          aspect="square"
          className="flex items-center justify-center bg-tertiary-container text-on-tertiary-container sm:w-44"
        >
          <Shape name="clover-4" className="size-20 text-on-tertiary-container" />
        </CardMedia>
        <CardBody>
          <CardHeader
            action={
              <ToggleIconButton
                aria-label="Bookmark"
                pressed={saved}
                onPressedChange={setSaved}
                size="sm"
              >
                <Icon name="star" />
              </ToggleIconButton>
            }
          >
            <CardEyebrow>Horizontal</CardEyebrow>
            <CardTitle>Spring study</CardTitle>
            <CardDescription>Media stacks on phones and docks beside the body on wider viewports.</CardDescription>
          </CardHeader>
          <CardActions className="justify-between">
            <span className="text-label-medium text-(--ex-card-muted)">14 min read</span>
            <Button variant="tonal" size="sm">
              Open
            </Button>
          </CardActions>
        </CardBody>
      </Card>

      {/* Selectable cards */}
      <div className="grid w-full gap-4 sm:grid-cols-2" role="group" aria-label="Motion preset">
        {(
          [
            { id: "expressive", title: "Expressive springs", desc: "Lively spatial overshoot with crisp effects curves." },
            { id: "standard", title: "Standard springs", desc: "Quiet, tightly damped motion for utilitarian views." },
          ] as const
        ).map((plan) => {
          const isSelected = selected === plan.id;
          return (
            <Card
              key={plan.id}
              variant="outlined"
              shape="large"
              interactive
              selected={isSelected}
              render={
                <button
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setSelected(plan.id)}
                />
              }
            >
              <CardHeader
                action={
                  <span
                    aria-hidden="true"
                    className={`grid size-6 place-items-center rounded-shape-full border transition-colors spring-effects-fast ${
                      isSelected ? "border-primary bg-primary text-on-primary" : "border-outline-variant text-transparent"
                    }`}
                  >
                    <Icon name="check" className="size-3.5" />
                  </span>
                }
              >
                <CardTitle>{plan.title}</CardTitle>
                <CardDescription>{plan.desc}</CardDescription>
              </CardHeader>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

export function DialogDemo() {
  return (
    <div className="flex flex-wrap gap-3">
      <Dialog>
        <DialogTrigger render={<Button variant="tonal" />}>
          Open dialog
        </DialogTrigger>
        <DialogContent>
          <DialogTitle>Reset settings?</DialogTitle>
          <DialogDescription>
            This will reset your app preferences back to their default settings.
          </DialogDescription>
          <DialogActions>
            <DialogClose render={<Button variant="text" />}>Cancel</DialogClose>
            <DialogClose render={<Button variant="text" />}>Accept</DialogClose>
          </DialogActions>
        </DialogContent>
      </Dialog>
      <Dialog>
        <DialogTrigger
          render={<Button variant="outlined" icon={<Icon name="delete" />} />}
        >
          With icon
        </DialogTrigger>
        <DialogContent>
          <DialogIcon>
            <Icon name="delete" />
          </DialogIcon>
          <DialogTitle>Permanently delete?</DialogTitle>
          <DialogDescription>
            Deleting the selected messages will also remove them from synced
            devices.
          </DialogDescription>
          <DialogActions>
            <DialogClose render={<Button variant="text" />}>Cancel</DialogClose>
            <DialogClose render={<Button variant="filled" />}>
              Delete
            </DialogClose>
          </DialogActions>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function SwitchDemo() {
  const [wifi, setWifi] = React.useState(true);
  return (
    <div className="flex flex-col gap-4">
      <label className="flex items-center gap-4 text-body-large">
        <Switch checked={wifi} onCheckedChange={setWifi} /> Wi-Fi{" "}
        {wifi ? "on" : "off"}
      </label>
      <label className="flex items-center gap-4 text-body-large">
        <Switch icons defaultChecked /> With icons
      </label>
      <label className="flex items-center gap-4 text-body-large text-on-surface/(--ex-disabled-content)">
        <Switch disabled /> Disabled
      </label>
    </div>
  );
}

export const demos = {
  button: ButtonDemo,
  "icon-button": IconButtonDemo,
  card: CardDemo,
  dialog: DialogDemo,
  switch: SwitchDemo,
  checkbox: CheckboxDemo,
  "radio-group": RadioGroupDemo,
  slider: SliderDemo,
  "text-field": TextFieldDemo,
  fab: FabDemo,
  chip: ChipDemo,
  "navigation-bar": NavigationBarDemo,
  "navigation-rail": NavigationRailDemo,
  "top-app-bar": TopAppBarDemo,
  progress: ProgressDemo,
  gauge: GaugeDemo,
  snackbar: SnackbarDemo,
  tooltip: TooltipDemo,
  shape: ShapeDemo,
  morphing: MorphingDemo,
  loading: LoadingDemo,
  "button-group": ButtonGroupDemo,
  "split-button": SplitButtonDemo,
  "fab-menu": FabMenuDemo,
  toolbar: ToolbarDemo,
  menu: MenuDemo,
  tabs: TabsDemo,
  list: ListDemo,
  badge: BadgeDemo,
  divider: DividerDemo,
  "bottom-sheet": BottomSheetDemo,
  "side-sheet": SideSheetDemo,
  "navigation-drawer": NavigationDrawerDemo,
  table: TableDemo,
  toast: ToastDemo,
  accordion: AccordionDemo,
  alert: AlertDemo,
  "alert-dialog": AlertDialogDemo,
  avatar: AvatarDemo,
  breadcrumb: BreadcrumbDemo,
  "file-tree": FileTreeDemo,
  calendar: CalendarDemo,
  "date-picker": DatePickerDemo,
  "time-picker": TimePickerDemo,
  carousel: CarouselDemo,
  chart: ChartDemo,
  "code-block": CodeBlockDemo,
  combobox: ComboboxDemo,
  search: SearchDemo,
  "command-palette": CommandPaletteDemo,
  "number-field": NumberFieldDemo,
  "otp-field": OTPFieldDemo,
  rating: RatingDemo,
  "reaction-button": ReactionButtonDemo,
  "text-marker": TextMarkerDemo,
  "message-bubble": MessageBubbleDemo,
  "message-input": MessageInputDemo,
  select: SelectDemo,
  pagination: PaginationDemo,
  sidebar: SidebarDemo,
  "scroll-area": ScrollAreaDemo,
  popover: PopoverDemo,
  conversation: ConversationDemo,
  message: MessageDemo,
  "prompt-input": PromptInputDemo,
  mentions: MentionsDemo,
  questionnaire: QuestionnaireDemo,
  "model-selector": ModelSelectorDemo,
  "voice-input": VoiceInputDemo,
  collapsible: CollapsibleDemo,
  "preview-card": PreviewCardDemo,
  skeleton: SkeletonDemo,
  reasoning: ReasoningDemo,
  "tool-call": ToolCallDemo,
  sources: SourcesDemo,
  plan: PlanDemo,
  ...aiPlaygrounds,
  artifact: ArtifactDemo,
  "rolling-number": RollingNumberDemo,
  "empty-state": EmptyStateDemo,
  stepper: StepperDemo,
  "file-upload": FileUploadDemo,
  "swipe-actions": SwipeActionsDemo,
  "color-picker": ColorPickerDemo,
  "task-queue": TaskQueueDemo,
} as const;

export type DemoName = keyof typeof demos;

export function Demo({ name }: { name: DemoName }) {
  const Component = demos[name];
  return <Component />;
}
