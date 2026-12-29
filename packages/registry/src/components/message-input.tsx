"use client";

import * as React from "react";
import { Button } from "@/registry/components/button";
import { type Mention, type MentionSource, Mentions, typeText } from "@/registry/components/mentions";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@/registry/components/menu";
import { PromptInputContext } from "@/registry/components/prompt-input";
import { ScrollArea } from "@/registry/components/scroll-area";
import { useMicrophoneLevel } from "@/registry/components/voice-input";
import { FileName, extension, fitsAccept, formatSize, isPicture, useObjectUrl } from "@/registry/lib/files";
import { useAutosize } from "@/registry/lib/use-autosize";
import { useComposedRef } from "@/registry/lib/use-fluid";
import { useLeaving } from "@/registry/lib/use-leaving";
import { type MotionProp, useMotion } from "@/registry/lib/use-motion";
import { cn } from "@/registry/lib/utils";

/*
 * Where people write to each other. The field grows with the text, takes
 * photos, videos and files, and can mention people and record a voice message:
 *
 *   <MessageInput
 *     onSend={({ text, files, mentions, voice }) => send(chat, { text, files, mentions, voice })}
 *     mentions={[{ trigger: "@", label: "People", items: people }]}
 *     maxSize={25e6}
 *     voice
 *   />
 *
 * With a keyboard, Enter sends and Shift+Enter starts a new line. On a touch
 * screen Enter starts a new line, as in other messengers, and the button sends.
 *
 * Everything goes out at once through `onSend`, and the field is empty again.
 * Show the message right away and upload its files from there. For writing to
 * an assistant, use PromptInput.
 */

export interface VoiceMessage {
  file: File;
  /** In seconds. */
  duration: number;
  /** How loud it was, from 0 to 1, ten times a second. Draw its waveform with this. */
  levels: number[];
}

export interface OutgoingMessage {
  /** Without the spaces and empty lines around it. */
  text: string;
  files: File[];
  /** Who and what `text` mentions, and where. */
  mentions: Mention[];
  /** A recording. It goes out on its own, without text or files. */
  voice?: VoiceMessage;
}

export interface MessageInputLabels {
  send: string;
  attach: string;
  media: string;
  file: string;
  attachments: string;
  remove: (name: string) => string;
  added: (count: number) => string;
  drop: string;
  tooLarge: (name: string, limit: string) => string;
  notAccepted: (name: string) => string;
  tooMany: (limit: number) => string;
  dismissReply: string;
  record: string;
  recording: string;
  discard: string;
  noMicrophone: string;
}

const defaultLabels: MessageInputLabels = {
  send: "Send",
  attach: "Attach",
  media: "Photos and videos",
  file: "File",
  attachments: "Attachments",
  remove: (name) => `Remove ${name}`,
  added: (count) => (count === 1 ? "1 file added" : `${count} files added`),
  drop: "Drop to attach",
  tooLarge: (name, limit) => `${name} is larger than ${limit}.`,
  notAccepted: (name) => `${name} can’t be sent here.`,
  tooMany: (limit) => (limit === 1 ? "Only one file fits in a message." : `Only ${limit} files fit in a message.`),
  dismissReply: "Stop replying",
  record: "Record a voice message",
  recording: "Recording",
  discard: "Discard the recording",
  noMicrophone: "The microphone can’t be used. Allow it in your browser’s settings.",
};

export interface MessageInputProps extends Omit<React.ComponentProps<"textarea">, "value" | "defaultValue" | "children" | "rows"> {
  /** Everything there is to send. The field empties itself afterwards. */
  onSend: (message: OutgoingMessage) => void;
  value?: string;
  defaultValue?: string;
  /** Called as people type, and with "" once a message is sent. */
  onValueChange?: (value: string) => void;
  /** Names the field for screen readers. Also the placeholder, unless you give one. */
  label?: string;
  /** Grow up to this many lines, then scroll. */
  maxRows?: number;
  /** What can be attached, like an input's `accept`. `false` leaves attachments out. */
  accept?: string | false;
  /** The largest file, in bytes. */
  maxSize?: number;
  maxFiles?: number;
  /** The attached files whenever they change, to start uploading before the message is sent. */
  onFilesChange?: (files: File[]) => void;
  /** Take dropped files anywhere in this element, such as the whole chat. */
  dropTarget?: React.RefObject<HTMLElement | null>;
  /** People, channels or commands, one entry per character that brings them up. */
  mentions?: readonly MentionSource[];
  /** The message this one answers, shown above the text. `media` is what it shows, in small: its photo, or an icon for a file. */
  reply?: { name: string; text?: React.ReactNode; media?: React.ReactNode } | null;
  /** Called by the reply's close button and by Escape. */
  onReplyDismiss?: () => void;
  /** Offer to record a voice message while there is nothing else to send. */
  voice?: boolean;
  /** More <MenuItem>s for the attach menu: a location, a poll, a contact. */
  menu?: React.ReactNode;
  /** Buttons at the end of the field, such as emoji. Reach the text with `useMessageInput`. */
  tools?: React.ReactNode;
  /** What a plain Enter does. By default it sends, except on touch screens. Ctrl or ⌘ with Enter always sends. */
  enterSends?: boolean;
  /** Text for everything, for translation. */
  labels?: Partial<MessageInputLabels>;
  motion?: MotionProp;
  className?: string;
}

interface MessageInputContextValue {
  /** Puts text where the caret is, as if it were typed. */
  insert: (text: string) => void;
  /** Attaches files, such as a picture from your own camera view. */
  addFiles: (files: Iterable<File>) => void;
  /** Opens the file picker. */
  openFileDialog: (accept?: string) => void;
  focus: () => void;
  disabled: boolean;
}

const MessageInputContext = React.createContext<MessageInputContextValue | null>(null);

/** For buttons of your own in `tools` and `menu`. */
export function useMessageInput() {
  const context = React.useContext(MessageInputContext);
  if (!context) throw new Error("useMessageInput must be used inside <MessageInput>.");
  return context;
}

interface Attachment {
  id: string;
  file: File;
}

interface Recording {
  stream: MediaStream;
  recorder: MediaRecorder;
  chunks: Blob[];
  levels: number[];
  started: number;
}

let count = 0;

export function MessageInput({
  onSend,
  value: valueProp,
  defaultValue = "",
  onValueChange,
  label = "Message",
  placeholder = label,
  maxRows = 6,
  accept: acceptProp = "*",
  maxSize,
  maxFiles = Infinity,
  onFilesChange,
  dropTarget,
  mentions,
  reply,
  onReplyDismiss,
  voice = false,
  menu,
  tools,
  enterSends,
  labels: labelsProp,
  motion,
  disabled = false,
  className,
  onKeyDown,
  onPaste,
  onChange,
  ref,
  ...props
}: MessageInputProps) {
  const labels = { ...defaultLabels, ...labelsProp };
  const accept = acceptProp === false ? undefined : acceptProp || "*";
  const form = React.useRef<HTMLFormElement>(null);
  const textarea = React.useRef<HTMLTextAreaElement>(null);
  const picker = React.useRef<HTMLInputElement>(null);
  const button = React.useRef<HTMLButtonElement>(null);
  const touch = useTouchScreen();
  const [said, setSaid] = React.useState("");
  const [problems, setProblems] = React.useState<string[]>([]);

  const focusText = React.useCallback(() => {
    const field = textarea.current;
    if (!field) return;
    // Browsers put the caret of a field nobody has been in yet at the start. People expect the end.
    if (document.activeElement !== field && !field.selectionEnd) field.setSelectionRange(field.value.length, field.value.length);
    field.focus();
  }, []);

  /* --------------------------------------------------------------- text -- */

  const [typed, setTyped] = React.useState(defaultValue);
  const value = valueProp ?? typed;
  const setValue = (next: string) => {
    setTyped(next);
    onValueChange?.(next);
  };
  useAutosize(textarea, { maxRows, value });

  const mentioned = React.useRef<Mention[]>([]);

  // Someone who chose a message to answer is about to write.
  const answering = reply ? `${reply.name} ${typeof reply.text === "string" ? reply.text : ""}` : undefined;
  const before = React.useRef(answering);
  React.useEffect(() => {
    if (answering !== undefined && before.current !== answering) focusText();
    before.current = answering;
  }, [answering, focusText]);

  /* -------------------------------------------------------------- files -- */

  const [attached, setAttached] = React.useState<Attachment[]>([]);
  const attach = (next: Attachment[]) => {
    setAttached(next);
    onFilesChange?.(next.map(({ file }) => file));
  };

  const addFiles = (incoming: Iterable<File>) => {
    if (accept === undefined || disabled) return;
    const refused: string[] = [];
    const good: File[] = [];
    for (const file of incoming) {
      if (!fitsAccept(accept, file.type, file.name)) refused.push(labels.notAccepted(file.name));
      else if (maxSize !== undefined && file.size > maxSize) refused.push(labels.tooLarge(file.name, formatSize(maxSize)));
      else good.push(file);
    }
    // Where only one fits, the new one takes its place.
    const kept = maxFiles === 1 && good.length ? [] : attached;
    const room = Math.max(maxFiles - kept.length, 0);
    if (good.length > room) refused.push(labels.tooMany(maxFiles));
    const added = good.slice(0, room).map((file) => ({ id: `file-${++count}`, file }));
    setProblems(refused);
    if (!added.length) return;
    attach([...kept, ...added]);
    setSaid(labels.added(added.length));
  };
  const removeFile = (index: number) => {
    setProblems([]);
    attach(attached.filter((_, i) => i !== index));
  };
  const openFileDialog = (only = accept) => {
    if (!picker.current) return;
    picker.current.accept = only === "*" ? "" : (only ?? "");
    picker.current.click();
  };
  const over = useFileDrop(dropTarget ?? form, accept !== undefined && !disabled, (files) => {
    addFiles(files);
    if (!touch) focusText();
  });

  /* -------------------------------------------------------------- voice -- */

  const [asking, setAsking] = React.useState(false);
  const [recording, setRecording] = React.useState<Recording | null>(null);
  const live = React.useRef<Recording | null>(null);
  const gone = React.useRef(false);
  React.useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
      release(live.current?.stream);
    };
  }, []);
  const record = (next: Recording | null) => {
    live.current = next;
    setRecording(next);
  };

  const startRecording = async () => {
    setProblems([]);
    setAsking(true);
    let stream: MediaStream | undefined;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (gone.current) return release(stream);
      const recorder = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      recorder.ondataavailable = ({ data }) => data.size && chunks.push(data);
      recorder.start();
      record({ stream, recorder, chunks, levels: [], started: performance.now() });
      setSaid(labels.recording);
      // The text steps aside with the focus it had. From here Escape discards and Enter sends.
      button.current?.focus();
    } catch {
      release(stream);
      setProblems([labels.noMicrophone]);
    } finally {
      setAsking(false);
    }
  };
  const stopRecording = (send: boolean) => {
    if (!recording) return;
    const { stream, recorder, chunks, levels, started } = recording;
    const duration = (performance.now() - started) / 1000;
    const deliver = () => {
      const type = (recorder.mimeType || chunks[0]?.type || "audio/webm").split(";")[0]!;
      const ending = type.split("/")[1]!.replace("mp4", "m4a");
      onSend({ text: "", files: [], mentions: [], voice: { file: new File(chunks, `voice-message.${ending}`, { type }), duration, levels } });
    };
    // A double press on the microphone isn't a message.
    recorder.onstop = send && duration > 0.6 ? deliver : null;
    // It has already stopped when the microphone was unplugged.
    if (recorder.state === "inactive") recorder.onstop?.(new Event("stop"));
    else recorder.stop();
    release(stream);
    record(null);
    setSaid("");
  };

  /* ------------------------------------------------------------ sending -- */

  const canSend = !disabled && (value.trim().length > 0 || attached.length > 0);
  const ready = canSend || recording !== null;
  const { plane, launch } = useLaunch(motion);

  const send = () => {
    if (!ready || disabled) return;
    if (recording) stopRecording(true);
    else {
      const skipped = value.length - value.trimStart().length;
      onSend({
        text: value.trim(),
        files: attached.map(({ file }) => file),
        mentions: mentioned.current.map((mention) => ({ ...mention, start: mention.start - skipped, end: mention.end - skipped })),
      });
      setValue("");
      if (attached.length) attach([]);
      setProblems([]);
      setSaid("");
      // On to the next one. On a phone this would bring up the keyboard for someone who only sent a photo.
      if (!touch) focusText();
    }
    launch();
  };

  const context: MessageInputContextValue = {
    insert: (text) => {
      focusText();
      const field = textarea.current;
      if (field) typeText(field, field.selectionStart, field.selectionEnd, text);
    },
    addFiles,
    openFileDialog,
    focus: focusText,
    disabled,
  };

  /* ------------------------------------------------------------ drawing -- */

  const field = (
    <textarea
      ref={useComposedRef(textarea, ref)}
      data-slot="message-input-textarea"
      name="message"
      aria-label={label}
      placeholder={placeholder}
      enterKeyHint={(enterSends ?? !touch) ? "send" : "enter"}
      {...props}
      rows={1}
      value={value}
      disabled={disabled}
      onChange={(event) => {
        onChange?.(event);
        setValue(event.target.value);
      }}
      onKeyDown={(event) => {
        onKeyDown?.(event);
        // keyCode 229: Safari reports the Enter that confirms a composition (Japanese, Chinese, Korean…) this way.
        const composing = event.nativeEvent.isComposing || event.keyCode === 229;
        if (event.defaultPrevented || event.key !== "Enter" || event.shiftKey || event.altKey || composing) return;
        if (!(enterSends ?? !touch) && !event.ctrlKey && !event.metaKey) return;
        event.preventDefault();
        form.current?.requestSubmit();
      }}
      onPaste={(event) => {
        onPaste?.(event);
        const files = [...event.clipboardData.files];
        if (event.defaultPrevented || accept === undefined || !files.length) return;
        // Text copied from an office app brings a picture of itself. A copied file only brings its name.
        const text = event.clipboardData.getData("text/plain");
        if (text && !files.some(({ name }) => text.includes(name))) return;
        event.preventDefault();
        addFiles(files);
      }}
      className={cn(
        "block w-full min-w-0 resize-none bg-transparent py-3 text-body-large text-on-surface caret-primary outline-none [scrollbar-width:thin]",
        "placeholder:text-on-surface-variant placeholder:opacity-100 disabled:cursor-default",
        accept === undefined && !menu ? "ps-5" : "ps-1",
        tools ? "pe-1" : "pe-5",
      )}
    />
  );

  return (
    <MessageInputContext value={context}>
      {/* Lets Mentions and MentionButton find the text. */}
      <PromptInputContext
        value={{
          value,
          setValue,
          files: attached.map(({ file }) => file),
          addFiles,
          removeFile,
          acceptsFiles: accept !== undefined,
          openFileDialog: () => openFileDialog(),
          status: "ready",
          busy: false,
          canSubmit: canSend,
          disabled,
          textareaRef: textarea,
        }}
      >
        <form
          ref={form}
          data-slot="message-input"
          data-motion={motion}
          data-ready={ready ? "" : undefined}
          data-dragging={over ? "" : undefined}
          data-recording={recording ? "" : undefined}
          onSubmit={(event) => {
            event.preventDefault();
            // Not a form in a popup of yours, which React passes on to here.
            if (event.target === event.currentTarget) send();
          }}
          onKeyDown={(event) => {
            if (event.key !== "Escape" || event.defaultPrevented || !event.currentTarget.contains(event.target as Node)) return;
            if (recording) {
              button.current?.focus();
              stopRecording(false);
            } else if (reply && onReplyDismiss) onReplyDismiss();
            else return;
            // Leaves a dialog around it open.
            event.stopPropagation();
          }}
          className={cn("@container/message flex w-full min-w-0 flex-col text-on-surface", className)}
        >
          <div className="flex items-end gap-2">
            <div
              data-slot="message-input-field"
              className={cn(
                "relative flex min-w-0 flex-1 flex-col rounded-shape-extra-large bg-surface-container-high transition-[background-color,box-shadow,scale] spring-spatial-fast",
                "has-[textarea:focus-visible]:shadow-[inset_0_0_0_2px_var(--ex-color-primary)] in-data-dragging:scale-102",
                disabled && "opacity-(--ex-disabled-content)",
              )}
            >
              <Fold>
                {reply && (
                  <div data-slot="message-input-reply" className={cn("mx-2 mt-2 flex items-center gap-3 bg-surface py-1.5 ps-4 pe-1.5", inner)}>
                    <Icon d="M9.5 7 4.5 12l5 5M5 12h9.5a5 5 0 0 1 5 5v.5" className="size-5 shrink-0 text-primary rtl:-scale-x-100" />
                    {reply.media && (
                      <span className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-shape-medium bg-secondary-container text-on-secondary-container *:[grid-area:1/1] [&>:is(img,video)]:size-full [&>:is(img,video)]:object-cover [&>svg]:size-5">
                        {reply.media}
                      </span>
                    )}
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate text-label-large text-primary">{reply.name}</span>
                      {reply.text && <span className="truncate text-body-medium text-on-surface-variant">{reply.text}</span>}
                    </span>
                    {onReplyDismiss && (
                      <Button
                        size="icon-xs"
                        variant="standard"
                        motion={motion}
                        aria-label={labels.dismissReply}
                        onClick={() => {
                          focusText();
                          onReplyDismiss();
                        }}
                      >
                        <Icon d={cross} />
                      </Button>
                    )}
                  </div>
                )}
              </Fold>
              <Fold>
                {attached.length > 0 && (
                  <Attachments
                    items={attached}
                    labels={labels}
                    motion={motion}
                    disabled={disabled}
                    onRemove={(id) => removeFile(attached.findIndex((item) => item.id === id))}
                    onEmpty={focusText}
                  />
                )}
              </Fold>
              <div className="relative">
                <div inert={recording !== null} className={cn("flex items-end transition-opacity spring-effects-fast", recording && "opacity-0")}>
                  <AddButton accept={accept} menu={menu} labels={labels} motion={motion} disabled={disabled} onPick={openFileDialog} />
                  <Room>
                    {mentions ? (
                      <Mentions sources={mentions} value={value} onMentionsChange={(next) => void (mentioned.current = next)} motion={motion} className="w-full min-w-0">
                        {field}
                      </Mentions>
                    ) : (
                      field
                    )}
                  </Room>
                  {tools && (
                    <div data-slot="message-input-tools" className="flex shrink-0 items-center p-1 ps-0">
                      {tools}
                    </div>
                  )}
                </div>
                {recording && (
                  <Recorder
                    recording={recording}
                    labels={labels}
                    motion={motion}
                    onDiscard={() => {
                      button.current?.focus();
                      stopRecording(false);
                    }}
                  />
                )}
              </div>
              <div
                aria-hidden="true"
                className={cn(
                  "pointer-events-none absolute inset-0 z-10 flex items-center justify-center gap-2 rounded-[inherit] bg-primary-container text-title-medium text-on-primary-container transition-opacity spring-effects-fast",
                  !over && "opacity-0",
                )}
              >
                <Icon d="M12 5v13.5M5.5 12.5 12 19l6.5-6.5" className={cn("size-6 transition-[translate] spring-spatial-default", !over && "-translate-y-3")} />
                {labels.drop}
              </div>
            </div>
            <SendButton
              ref={button}
              plane={plane}
              ready={ready}
              voice={voice}
              asking={asking}
              disabled={disabled}
              labels={labels}
              motion={motion}
              onRecord={startRecording}
            />
          </div>
          <div role="alert">
            <Fold>
              {problems.length > 0 && (
                <div className="flex flex-col px-5 pt-1.5 text-body-small text-error">
                  {problems.map((problem) => (
                    <span key={problem}>{problem}</span>
                  ))}
                </div>
              )}
            </Fold>
          </div>
          <span role="status" className="sr-only">
            {said}
          </span>
          {accept !== undefined && (
            <input
              ref={picker}
              type="file"
              hidden
              multiple={maxFiles !== 1}
              onChange={({ target }) => {
                addFiles([...(target.files ?? [])]);
                target.value = ""; // pick the same file again later
                if (!touch) focusText();
              }}
            />
          )}
        </form>
      </PromptInputContext>
    </MessageInputContext>
  );
}

/* --------------------------------------------------------------- helpers -- */

/** Corners that follow the field's, 8px further in. */
const inner = "rounded-[calc(var(--ex-shape-corner-extra-large)-0.5rem)]";
const cross = "m7 7 10 10M17 7 7 17";

function Icon({ d, className }: { d: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d={d} />
    </svg>
  );
}

const release = (stream: MediaStream | undefined) => stream?.getTracks().forEach((track) => track.stop());

const coarse = "(pointer: coarse)";
function subscribe(callback: () => void) {
  const media = window.matchMedia?.(coarse);
  media?.addEventListener("change", callback);
  return () => media?.removeEventListener("change", callback);
}

/** Whether people type on glass, where Enter is for new lines. */
function useTouchScreen() {
  return React.useSyncExternalStore(subscribe, () => window.matchMedia?.(coarse).matches ?? false, () => false);
}

/** Opens for what's in it and closes after it on a spring, showing what it had on the way out. */
function Fold({ children }: { children: React.ReactNode }) {
  const rows = useLeaving(children ? [children] : [], () => "content");
  return rows.map(({ key, item, leaving, ref }) => (
    <div
      key={key}
      ref={ref}
      inert={leaving}
      data-leaving={leaving ? "" : undefined}
      className="grid grid-rows-[1fr] transition-[grid-template-rows,opacity] spring-spatial-default starting:grid-rows-[0fr] starting:opacity-0 data-leaving:grid-rows-[0fr] data-leaving:opacity-0"
    >
      <div className="min-h-0 overflow-hidden">{item}</div>
    </div>
  ));
}

/** Follows the textarea's height on a spring. It is held at the bottom, so the line being typed stays where it is. */
function Room({ children }: { children: React.ReactNode }) {
  const room = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    const element = room.current;
    const content = element?.firstElementChild as HTMLElement | null;
    if (!element || !content || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => void (element.style.height = `${content.offsetHeight}px`));
    observer.observe(content);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={room} className="flex min-w-0 flex-1 items-end overflow-clip transition-[height] spring-spatial-fast">
      {children}
    </div>
  );
}

/** Files held over `target`: whether there are any, and what is let go of there. */
function useFileDrop(target: React.RefObject<HTMLElement | null>, enabled: boolean, onDrop: (files: File[]) => void) {
  const [over, setOver] = React.useState(false);
  const drop = React.useRef(onDrop);
  React.useEffect(() => {
    drop.current = onDrop;
  });
  React.useEffect(() => {
    const area = target.current;
    if (!enabled || !area) return;
    // Enter and leave come in pairs for every element on the way.
    let depth = 0;
    const holdsFiles = (event: DragEvent) => Boolean(event.dataTransfer?.types.includes("Files"));
    const listeners = {
      dragenter: (event: DragEvent) => {
        if (!holdsFiles(event)) return;
        event.preventDefault();
        depth++;
        setOver(true);
      },
      dragover: (event: DragEvent) => {
        if (!holdsFiles(event) || event.defaultPrevented) return;
        event.preventDefault();
        event.dataTransfer!.dropEffect = "copy";
      },
      dragleave: () => {
        if (depth && !--depth) setOver(false);
      },
      drop: (event: DragEvent) => {
        depth = 0;
        setOver(false);
        if (!holdsFiles(event) || event.defaultPrevented) return;
        event.preventDefault();
        drop.current([...event.dataTransfer!.files]);
      },
    };
    // A file dropped next to it would open in place of the page.
    const beside = (event: DragEvent) => {
      if (!holdsFiles(event) || event.defaultPrevented) return;
      event.preventDefault();
      event.dataTransfer!.dropEffect = "none";
    };
    for (const [type, listener] of Object.entries(listeners)) area.addEventListener(type, listener as EventListener);
    window.addEventListener("dragover", beside);
    return () => {
      for (const [type, listener] of Object.entries(listeners)) area.removeEventListener(type, listener as EventListener);
      window.removeEventListener("dragover", beside);
      setOver(false);
    };
  }, [target, enabled]);
  return over;
}

/* --------------------------------------------------------------- buttons -- */

const isMedia = (part: string) => /^(image|video)\/|^\.(jpe?g|png|gif|webp|avif|heic|heif|mp4|m4v|mov|webm)$/i.test(part);

/** Splits an `accept` list in two: phones open their gallery for the first, and their files for the second. */
function kindsOf(accept: string | undefined) {
  if (accept === undefined) return {};
  if (accept === "*" || accept === "*/*") return { media: "image/*,video/*", files: "*" };
  const parts = accept.split(",").map((part) => part.trim()).filter(Boolean);
  return { media: parts.filter(isMedia).join() || undefined, files: parts.filter((part) => !isMedia(part)).join() || undefined };
}

interface AddButtonProps {
  accept?: string;
  menu?: React.ReactNode;
  labels: MessageInputLabels;
  motion?: MotionProp;
  disabled: boolean;
  onPick: (accept: string) => void;
}

/** A plus that turns into a cross while its menu is open. With one thing to choose, it goes straight there. */
function AddButton({ accept, menu, labels, motion, disabled, onPick }: AddButtonProps) {
  const { media, files } = kindsOf(accept);
  const only = menu || (media && files) ? undefined : (media ?? files);
  if (only === undefined && !menu && !media) return null;
  const look = { size: "icon", variant: "standard", motion, disabled, "aria-label": labels.attach, className: "m-1 data-popup-open:rounded-shape-medium data-popup-open:bg-secondary-container data-popup-open:text-on-secondary-container" } as const;
  const plus = <Icon d="M12 5.5v13M5.5 12h13" className="transition-[rotate] spring-spatial-default in-data-popup-open:rotate-135" />;
  if (only !== undefined) {
    return (
      <Button {...look} onClick={() => onPick(only)}>
        {plus}
      </Button>
    );
  }
  return (
    <Menu>
      <MenuTrigger render={<Button {...look} />}>{plus}</MenuTrigger>
      <MenuContent side="top" align="start" sideOffset={8} motion={motion} className="min-w-52">
        {media && (
          <MenuItem icon={<Icon d="M7 4.5h10a2.5 2.5 0 0 1 2.5 2.5v10a2.5 2.5 0 0 1-2.5 2.5H7A2.5 2.5 0 0 1 4.5 17V7A2.5 2.5 0 0 1 7 4.5ZM5 16.5l4-4.5 5.5 7M13 16.5l2.5-2.5 3.5 3.5M15 8.7v.01" />} onClick={() => onPick(media)}>
            {labels.media}
          </MenuItem>
        )}
        {files && (
          <MenuItem icon={<Icon d="M13.5 3.5H7.5A2 2 0 0 0 5.5 5.5v13a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2V8.5ZM13.5 3.5v5h5" />} onClick={() => onPick(files)}>
            {labels.file}
          </MenuItem>
        )}
        {menu}
      </MenuContent>
    </Menu>
  );
}

/** The plane takes off when a message goes out, and the next one rolls in behind it. */
function useLaunch(motion?: MotionProp) {
  const plane = React.useRef<HTMLSpanElement>(null);
  const flight = React.useRef<{ cancel: () => void }>(null);
  const { animate, reducedMotion } = useMotion(motion);
  React.useEffect(() => () => flight.current?.cancel(), []);
  const launch = async () => {
    const icon = plane.current;
    if (!icon || reducedMotion) return;
    flight.current?.cancel();
    const away = getComputedStyle(icon).direction === "rtl" ? -200 : 200;
    const takeoff = (flight.current = animate(icon, { transform: ["translateX(0%)", `translateX(${away}%)`] }, { type: "effects", speed: "fast" }));
    await takeoff.finished;
    // Another message has gone out meanwhile, or the chat is closed.
    if (flight.current !== takeoff || !icon.isConnected) return;
    flight.current = animate(icon, { transform: [`translateX(${-away}%)`, "translateX(0%)"] });
    takeoff.cancel();
  };
  return { plane, launch };
}

interface SendButtonProps {
  ref: React.Ref<HTMLButtonElement>;
  plane: React.Ref<HTMLSpanElement>;
  /** There is something to send. */
  ready: boolean;
  voice: boolean;
  asking: boolean;
  disabled: boolean;
  labels: MessageInputLabels;
  motion?: MotionProp;
  onRecord: () => void;
}

/** Quiet while there's nothing to send, or a microphone. Then it fills, widens where there's room, and shows the plane. */
function SendButton({ ref, plane, ready, voice, asking, disabled, labels, motion, onRecord }: SendButtonProps) {
  const talk = voice && !ready;
  return (
    <Button
      ref={ref}
      data-slot="message-input-send"
      type={talk ? "button" : "submit"}
      size="icon"
      variant={ready ? "filled" : "tonal"}
      motion={motion}
      loading={asking}
      disabled={disabled || (!ready && !voice)}
      aria-label={talk ? labels.record : labels.send}
      // The text keeps the focus, and a phone its keyboard.
      onMouseDown={(event) => !talk && event.preventDefault()}
      onClick={() => talk && onRecord()}
      className={cn("w-12 [--ex-control-height:3rem]", ready && "@sm/message:w-16")}
    >
      <span className="absolute inset-0 grid place-items-center overflow-hidden rounded-[inherit]">
        <span ref={plane} className="col-start-1 row-start-1">
          <svg
            viewBox="0 0 24 24"
            aria-hidden="true"
            fill="currentColor"
            className={cn("transition-[scale,rotate,opacity] spring-spatial-fast rtl:-scale-x-100", talk && "scale-50 -rotate-45 opacity-0 rtl:rotate-45")}
          >
            <path d="M3.73 5.23A0.8 0.8 0 0 1 4.83 4.27L20.33 11.27A0.8 0.8 0 0 1 20.33 12.73L4.83 19.73A0.8 0.8 0 0 1 3.73 18.77L5.43 13.07A0.8 0.8 0 0 1 6.05 12.51L8.74 12L6.05 11.49A0.8 0.8 0 0 1 5.43 10.93Z" />
          </svg>
        </span>
        {voice && (
          <Icon
            d="M12 3.5a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0v-5a3 3 0 0 0-3-3ZM5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v2.5"
            className={cn("col-start-1 row-start-1 transition-[scale,rotate,opacity] spring-spatial-fast", !talk && "scale-50 rotate-45 opacity-0")}
          />
        )}
      </span>
    </Button>
  );
}

/* ----------------------------------------------------------- attachments -- */

interface AttachmentsProps {
  items: Attachment[];
  labels: MessageInputLabels;
  motion?: MotionProp;
  disabled: boolean;
  onRemove: (id: string) => void;
  /** Called before the last one goes, to give the focus a place. */
  onEmpty: () => void;
}

function Attachments({ items, labels, motion, disabled, onRemove, onEmpty }: AttachmentsProps) {
  const viewport = React.useRef<HTMLDivElement>(null);
  const rows = useLeaving(items, (item) => item.id);

  // Show what was just added.
  const last = items.at(-1)?.id;
  const known = React.useRef(items.length);
  React.useEffect(() => {
    const area = viewport.current;
    const more = items.length > known.current;
    known.current = items.length;
    if (!area || !more) return;
    const end = getComputedStyle(area).direction === "rtl" ? -area.scrollWidth : area.scrollWidth;
    area.scrollTo?.({ left: end, behavior: "smooth" });
  }, [items.length, last]);

  const remove = (id: string) => {
    // The button that was pressed goes away: on to the next one, or back to the text.
    const buttons = [...(viewport.current?.querySelectorAll<HTMLElement>("li:not([data-leaving]) [data-remove]") ?? [])];
    const index = buttons.findIndex((button) => button.dataset.remove === id);
    const next = buttons[index + 1] ?? buttons[index - 1];
    if (next) next.focus();
    else onEmpty();
    onRemove(id);
  };

  return (
    <ScrollArea orientation="horizontal" fade scrollbar={false} viewportRef={viewport} className={cn("mx-2 mt-2", inner)}>
      <ul data-slot="message-input-attachments" aria-label={labels.attachments} className="flex w-max">
        {rows.map(({ key, item: { id, file }, leaving, ref }) => (
          <li
            key={key}
            ref={ref}
            inert={leaving}
            data-leaving={leaving ? "" : undefined}
            className="group/item grid grid-cols-[1fr] transition-[grid-template-columns] spring-spatial-default data-leaving:grid-cols-[0fr]"
          >
            <div className="min-w-0 pe-2">
              <div className="relative w-max transition-[scale,opacity] spring-spatial-default starting:scale-50 starting:opacity-0 group-data-leaving/item:scale-50 group-data-leaving/item:opacity-0">
                <Preview file={file} />
                <Button
                  size="icon-xs"
                  variant="tonal"
                  motion={motion}
                  disabled={disabled}
                  data-remove={id}
                  aria-label={labels.remove(file.name)}
                  onClick={() => remove(id)}
                  // Small to look at, but not to touch.
                  className="absolute end-1.5 top-1.5 w-7 [--ex-control-height:1.75rem] after:absolute after:-inset-2"
                >
                  <Icon d={cross} />
                </Button>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </ScrollArea>
  );
}

function Preview({ file }: { file: File }) {
  const [broken, setBroken] = React.useState(false);
  const [seconds, setSeconds] = React.useState<number>();
  const video = file.type.startsWith("video/");
  const shows = !broken && (video || isPicture(file));
  const url = useObjectUrl(file, shows);
  const media = cn("size-24 bg-surface object-cover", inner);

  if (!shows) {
    return (
      <div data-slot="message-input-file" className={cn("flex h-24 w-44 flex-col justify-between bg-surface p-3", inner)}>
        <span className="self-start rounded-shape-small bg-tertiary-container px-2 py-1 text-label-medium text-on-tertiary-container">{extension(file.name)}</span>
        <span className="flex min-w-0 flex-col">
          <span className="text-body-medium">
            <FileName>{file.name}</FileName>
          </span>
          <bdi className="self-start text-body-small text-on-surface-variant">{formatSize(file.size)}</bdi>
        </span>
      </div>
    );
  }
  if (!video) return <img src={url} alt={file.name} onError={() => setBroken(true)} className={cn(media, !url && "opacity-0")} />;
  return (
    <>
      <video
        // Safari shows nothing until it's told which moment to show.
        src={url && `${url}#t=0.1`}
        aria-label={file.name}
        muted
        playsInline
        preload="metadata"
        onLoadedMetadata={({ currentTarget }) => setSeconds(currentTarget.duration)}
        onError={() => setBroken(true)}
        className={cn(media, "pointer-events-none")}
      />
      <span aria-hidden="true" className="absolute start-1.5 bottom-1.5 flex items-center gap-1 rounded-shape-full bg-surface/85 py-0.5 ps-1 pe-2 text-label-medium text-on-surface tabular-nums only:pe-1">
        <svg viewBox="0 0 24 24" fill="currentColor" className="size-4">
          <path d="M8 6.2v11.6a1 1 0 0 0 1.53.85l9.2-5.8a1 1 0 0 0 0-1.7L9.53 5.35A1 1 0 0 0 8 6.2Z" />
        </svg>
        {seconds !== undefined && Number.isFinite(seconds) && clock(seconds)}
      </span>
    </>
  );
}

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;

/* ------------------------------------------------------------- recording -- */

/** The most bars there's ever room for. */
const BARS = 160;

function Recorder({ recording, labels, motion, onDiscard }: { recording: Recording; labels: MessageInputLabels; motion?: MotionProp; onDiscard: () => void }) {
  const { level } = useMicrophoneLevel(true, { stream: recording.stream });
  const now = React.useRef(level);
  const [seconds, setSeconds] = React.useState(0);
  React.useEffect(() => {
    now.current = level;
  }, [level]);
  React.useEffect(() => {
    const timer = window.setInterval(() => {
      recording.levels.push(now.current);
      setSeconds((performance.now() - recording.started) / 1000);
    }, 100);
    return () => window.clearInterval(timer);
  }, [recording]);
  const first = Math.max(recording.levels.length - BARS, 0);

  return (
    <div data-slot="message-input-recorder" className="absolute inset-0 flex animate-fade-in items-center gap-2 p-1 pe-5">
      <Button size="icon" variant="standard" motion={motion} aria-label={labels.discard} onClick={onDiscard}>
        <Icon d="M5 7h14M9.5 7V4.5h5V7M7 7l.8 11.5a1.5 1.5 0 0 0 1.5 1.5h5.4a1.5 1.5 0 0 0 1.5-1.5L17 7M10.5 11v5M13.5 11v5" />
      </Button>
      <span aria-hidden="true" style={{ scale: String(1 + level) }} className="size-2.5 shrink-0 rounded-shape-full bg-error transition-[scale] spring-spatial-fast" />
      <span role="timer" className="w-10 shrink-0 text-body-large tabular-nums">
        {clock(seconds)}
      </span>
      {/* New bars grow in at the end and push the others along. */}
      <span
        aria-hidden="true"
        className="flex h-8 min-w-0 flex-1 items-center justify-end overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_2rem)] rtl:[mask-image:linear-gradient(to_left,transparent,black_2rem)]"
      >
        {recording.levels.slice(first).map((loudness, i) => (
          <span key={first + i} className="flex h-full w-1.25 shrink-0 items-center justify-center transition-[width] spring-effects-fast starting:w-0">
            <span style={{ height: `${10 + loudness * 90}%` }} className="w-0.75 rounded-shape-full bg-primary transition-[scale] spring-spatial-fast starting:scale-y-0" />
          </span>
        ))}
      </span>
    </div>
  );
}
