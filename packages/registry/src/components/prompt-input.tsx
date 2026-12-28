"use client";

import * as React from "react";
import type { Button as BaseButton } from "@base-ui/react/button";
import { Button } from "@/registry/components/button";
import { InputChip, SuggestionChip, type SuggestionChipProps } from "@/registry/components/chip";
import { ScrollArea } from "@/registry/components/scroll-area";
import { useAutosize } from "@/registry/lib/use-autosize";
import { useComposedRef } from "@/registry/lib/use-fluid";
import type { MotionProp } from "@/registry/lib/use-motion";
import { cn } from "@/registry/lib/utils";

/*
 * Prompt input: where the conversation is typed. A textarea that grows with
 * the prompt, a toolbar for attachments and pickers, and a send button that
 * morphs into a stop button while the reply streams.
 *
 *   <PromptInput status={status} onSubmit={({ text, files }) => send(text, files)} onStop={stop} accept="image/*">
 *     <PromptInputAttachments />
 *     <PromptInputTextarea placeholder="Ask anything" />
 *     <PromptInputToolbar>
 *       <PromptInputTools>
 *         <PromptInputAttachButton />
 *       </PromptInputTools>
 *       <PromptInputSubmit />
 *     </PromptInputToolbar>
 *   </PromptInput>
 *
 * Enter sends and Shift+Enter starts a new line; Enter while an input method
 * is composing (Japanese, Chinese, Korean…) still confirms the composition.
 * Files are only accepted when `accept` is set: then the attach button, paste
 * and drag-and-drop all add them, filtered by `accept`.
 *
 * `status` takes the AI SDK's chat statuses, so `useChat()`'s values plug in.
 */

export type ChatStatus = "submitted" | "streaming" | "ready" | "error";

export interface PromptInputMessage {
  text: string;
  files: File[];
}

interface PromptInputContextValue {
  value: string;
  setValue: (value: string) => void;
  files: File[];
  addFiles: (files: Iterable<File>) => void;
  removeFile: (index: number) => void;
  acceptsFiles: boolean;
  openFileDialog: () => void;
  status: ChatStatus;
  /** Waiting for or receiving a reply. */
  busy: boolean;
  canSubmit: boolean;
  disabled: boolean;
  stop?: () => void;
  textareaRef: React.RefObject<HTMLTextAreaElement | null>;
}

export const PromptInputContext = React.createContext<PromptInputContextValue | null>(null);

/** The prompt's state from inside a <PromptInput>: its text, files and status. */
export function usePromptInput() {
  const context = React.useContext(PromptInputContext);
  if (!context) throw new Error("usePromptInput must be used inside <PromptInput>.");
  return context;
}

export interface PromptInputProps extends Omit<React.ComponentProps<"form">, "onSubmit" | "children"> {
  children?: React.ReactNode;
  /** Called with the text and files. Uncontrolled prompts clear themselves afterwards. */
  onSubmit: (message: PromptInputMessage, event: React.FormEvent<HTMLFormElement>) => void;
  status?: ChatStatus;
  /** Called by the stop button while `status` is "submitted" or "streaming". */
  onStop?: () => void;
  /** Also call `onSubmit` while a reply is on its way, to line messages up in a TaskQueue. The stop button is there while nothing is typed. */
  queue?: boolean;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  /** File types to accept, as in `<input accept>`: "image/*", ".pdf,.txt", "*". Unset: no files. */
  accept?: string;
  /** Allow more than one file. */
  multiple?: boolean;
  disabled?: boolean;
}

/** Whether a file matches an `accept` list ("image/*", ".pdf", "application/json", "*"). */
function matchesAccept(file: File, accept: string) {
  return accept
    .split(",")
    .map((part) => part.trim().toLowerCase())
    .some((rule) => {
      if (!rule) return false;
      if (rule === "*" || rule === "*/*") return true;
      if (rule.startsWith(".")) return file.name.toLowerCase().endsWith(rule);
      if (rule.endsWith("/*")) return file.type.toLowerCase().startsWith(rule.slice(0, -1));
      return file.type.toLowerCase() === rule;
    });
}

export function PromptInput({
  className,
  children,
  onSubmit,
  status = "ready",
  onStop,
  queue = false,
  value: valueProp,
  defaultValue = "",
  onValueChange,
  accept,
  multiple = true,
  disabled = false,
  ...props
}: PromptInputProps) {
  const [uncontrolled, setUncontrolled] = React.useState(defaultValue);
  const controlled = valueProp !== undefined;
  const value = controlled ? valueProp : uncontrolled;
  const setValue = React.useCallback(
    (next: string) => {
      if (!controlled) setUncontrolled(next);
      onValueChange?.(next);
    },
    [controlled, onValueChange],
  );

  const [files, setFiles] = React.useState<File[]>([]);
  const acceptsFiles = accept !== undefined;
  const addFiles = React.useCallback(
    (incoming: Iterable<File>) => {
      if (!accept) return;
      const accepted = Array.from(incoming).filter((file) => matchesAccept(file, accept));
      if (!accepted.length) return;
      setFiles((current) => (multiple ? [...current, ...accepted] : accepted.slice(0, 1)));
    },
    [accept, multiple],
  );
  const removeFile = React.useCallback((index: number) => {
    setFiles((current) => current.filter((_, i) => i !== index));
  }, []);

  const fileInput = React.useRef<HTMLInputElement>(null);
  const textareaRef = React.useRef<HTMLTextAreaElement>(null);
  const openFileDialog = React.useCallback(() => fileInput.current?.click(), []);

  const busy = status === "submitted" || status === "streaming";
  const canSubmit = !disabled && (!busy || queue) && (value.trim().length > 0 || files.length > 0);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    // Unless there is a queue, Enter while a reply streams does nothing; the stop button is explicit.
    if (!canSubmit) return;
    onSubmit({ text: value, files }, event);
    if (!controlled) setUncontrolled("");
    setFiles([]);
  };

  // Drag and drop. The counter survives dragenter/dragleave pairs from children.
  const [dragging, setDragging] = React.useState(false);
  const dragDepth = React.useRef(0);
  const hasFiles = (event: React.DragEvent) => acceptsFiles && !disabled && Array.from(event.dataTransfer.types).includes("Files");

  const context: PromptInputContextValue = {
    value,
    setValue,
    files,
    addFiles,
    removeFile,
    acceptsFiles,
    openFileDialog,
    status,
    busy,
    canSubmit,
    disabled,
    stop: onStop,
    textareaRef,
  };

  return (
    <PromptInputContext value={context}>
      <form
        data-slot="prompt-input"
        data-status={status}
        data-dragging={dragging ? "" : undefined}
        data-disabled={disabled ? "" : undefined}
        onSubmit={handleSubmit}
        onDragEnter={(event) => {
          if (!hasFiles(event)) return;
          event.preventDefault();
          dragDepth.current += 1;
          setDragging(true);
        }}
        onDragOver={(event) => {
          if (hasFiles(event)) event.preventDefault();
        }}
        onDragLeave={() => {
          dragDepth.current = Math.max(0, dragDepth.current - 1);
          if (dragDepth.current === 0) setDragging(false);
        }}
        onDrop={(event) => {
          if (!hasFiles(event)) return;
          event.preventDefault();
          dragDepth.current = 0;
          setDragging(false);
          addFiles(event.dataTransfer.files);
          textareaRef.current?.focus();
        }}
        className={cn(
          // 28px corners on a 56px+ field: a pill while it's one line, a rounded card as it grows.
          "group/prompt relative flex w-full flex-col rounded-shape-extra-large border border-outline-variant/80 bg-surface-container-low text-on-surface shadow-elevation-1",
          "outline-2 outline-offset-2 outline-transparent transition-[background-color,border-color,box-shadow,outline-color] spring-effects-fast",
          "hover:border-outline/70",
          "focus-within:border-primary/70 focus-within:bg-surface-container-lowest focus-within:shadow-elevation-2 focus-within:ring-2 focus-within:ring-primary/12",
          "data-dragging:border-primary data-dragging:bg-primary-container data-dragging:text-on-primary-container data-dragging:outline-dashed data-dragging:outline-primary",
          "data-disabled:opacity-(--ex-disabled-content)",
          className,
        )}
        {...props}
      >
        {children}
        {acceptsFiles && (
          <input
            ref={fileInput}
            type="file"
            hidden
            tabIndex={-1}
            aria-hidden="true"
            accept={accept}
            multiple={multiple}
            onChange={(event) => {
              if (event.target.files) addFiles(event.target.files);
              event.target.value = ""; // pick the same file again later
              textareaRef.current?.focus();
            }}
          />
        )}
      </form>
    </PromptInputContext>
  );
}

export interface PromptInputTextareaProps extends Omit<React.ComponentProps<"textarea">, "value" | "defaultValue"> {
  minRows?: number;
  /** Grow up to this many lines, then scroll. */
  maxRows?: number;
}

export function PromptInputTextarea({
  className,
  minRows = 1,
  maxRows = 8,
  placeholder = "Ask anything",
  onKeyDown,
  onPaste,
  onChange,
  ref,
  ...props
}: PromptInputTextareaProps) {
  const { value, setValue, textareaRef, addFiles, acceptsFiles, disabled } = usePromptInput();
  useAutosize(textareaRef, { minRows, maxRows, value });
  return (
    <textarea
      ref={useComposedRef(textareaRef, ref)}
      data-slot="prompt-input-textarea"
      name="message"
      aria-label={props["aria-label"] ?? "Message"}
      rows={minRows}
      value={value}
      disabled={disabled}
      placeholder={placeholder}
      onChange={(event) => {
        onChange?.(event);
        setValue(event.target.value);
      }}
      onKeyDown={(event) => {
        onKeyDown?.(event);
        if (event.defaultPrevented) return;
        // keyCode 229: Safari reports IME confirmations this way after isComposing is already false.
        const composing = event.nativeEvent.isComposing || event.keyCode === 229;
        if (event.key === "Enter" && !event.shiftKey && !composing) {
          event.preventDefault();
          event.currentTarget.form?.requestSubmit();
        }
      }}
      onPaste={(event) => {
        onPaste?.(event);
        if (event.defaultPrevented || !acceptsFiles) return;
        const files = Array.from(event.clipboardData.files);
        if (!files.length) return;
        // A screenshot pastes as a file only; keep the default when there's text too.
        if (!event.clipboardData.getData("text")) event.preventDefault();
        addFiles(files);
      }}
      className={cn(
        "block w-full resize-none bg-transparent px-5 pt-4 pb-2 text-body-large text-on-surface caret-primary outline-none",
        "placeholder:text-on-surface-variant disabled:cursor-default",
        className,
      )}
      {...props}
    />
  );
}

/** The row under the textarea: tools on one side, the send button on the other. */
export function PromptInputToolbar({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="prompt-input-toolbar" className={cn("flex items-center gap-1.5 px-2.5 pt-1 pb-2.5", className)} {...props} />;
}

/** Leading tools in the toolbar: attach, model picker, voice. */
export function PromptInputTools({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="prompt-input-tools" className={cn("flex min-w-0 flex-1 items-center gap-1", className)} {...props} />;
}

export interface PromptInputSubmitProps extends Omit<BaseButton.Props, "className" | "type"> {
  labels?: { send?: string; stop?: string; queue?: string };
  motion?: MotionProp;
  className?: string;
}

/**
 * Sends the prompt; while a reply is on its way, stops it. The button's
 * corners morph from round to square as it turns into stop, M3 Expressive's
 * shape-change-on-state.
 */
export function PromptInputSubmit({ labels, motion, className, disabled, onClick, ...props }: PromptInputSubmitProps) {
  const { busy: replying, canSubmit, stop, disabled: inputDisabled } = usePromptInput();
  // With a queue, typing something turns stop back into send.
  const busy = replying && !canSubmit;
  const stopping = busy && Boolean(stop);
  return (
    <Button
      data-slot="prompt-input-submit"
      type={stopping ? "button" : "submit"}
      size="icon"
      variant="filled"
      shape={busy ? "square" : "round"}
      motion={motion}
      aria-label={busy ? (labels?.stop ?? "Stop") : replying ? (labels?.queue ?? "Queue") : (labels?.send ?? "Send")}
      disabled={disabled || inputDisabled || (busy ? !stop : !canSubmit)}
      onClick={(event) => {
        onClick?.(event);
        if (stopping && !event.defaultPrevented) stop?.();
      }}
      className={className}
      {...props}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" className={cn("transition-[transform,translate,scale,rotate,opacity] spring-spatial-fast", busy && "scale-50 opacity-0")}>
        <path d="M11 20V7.83l-5.6 5.6L4 12l8-8 8 8-1.4 1.43-5.6-5.6V20Z" />
      </svg>
      <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" className={cn("absolute transition-[transform,translate,scale,rotate,opacity] spring-spatial-fast", !busy && "scale-50 opacity-0")}>
        <path d="M7 17V7h10v10Z" />
      </svg>
    </Button>
  );
}

export interface PromptInputAttachButtonProps extends Omit<BaseButton.Props, "className" | "onClick"> {
  label?: string;
  motion?: MotionProp;
  className?: string;
}

/** Opens the file picker. Needs `accept` on <PromptInput>. */
export function PromptInputAttachButton({ label = "Attach files", motion, className, disabled, children, ...props }: PromptInputAttachButtonProps) {
  const { openFileDialog, acceptsFiles, disabled: inputDisabled } = usePromptInput();
  return (
    <Button
      data-slot="prompt-input-attach"
      size="icon"
      variant="standard"
      aria-label={label}
      motion={motion}
      disabled={disabled || inputDisabled || !acceptsFiles}
      onClick={openFileDialog}
      className={className}
      {...props}
    >
      {children ?? (
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
          <path d="M18 15.75q0 2.6-1.83 4.43Q14.35 22 11.75 22t-4.43-1.82Q5.5 18.35 5.5 15.75V6.5q0-1.88 1.31-3.19Q8.13 2 10 2t3.19 1.31Q14.5 4.63 14.5 6.5v8.75q0 1.15-.8 1.95t-1.95.8q-1.15 0-1.95-.8T9 15.25V6h2v9.25q0 .33.21.54.22.21.54.21t.54-.21q.21-.21.21-.54V6.5q-.02-1.05-.74-1.77Q11.05 4 10 4t-1.77.73Q7.5 5.45 7.5 6.5v9.25q-.02 1.78 1.23 3.01Q9.98 20 11.75 20q1.75 0 2.98-1.24Q15.95 17.5 16 15.75V6h2Z" />
        </svg>
      )}
    </Button>
  );
}

function useObjectUrl(file: File) {
  const [url, setUrl] = React.useState<string>();
  React.useEffect(() => {
    if (!file.type.startsWith("image/") || typeof URL.createObjectURL !== "function") return;
    const next = URL.createObjectURL(file);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [file]);
  return url;
}

function AttachmentChip({ file, onRemove, removeLabel }: { file: File; onRemove: () => void; removeLabel: string }) {
  const preview = useObjectUrl(file);
  return (
    <InputChip
      data-slot="prompt-input-attachment"
      onRemove={onRemove}
      removeLabel={removeLabel}
      icon={
        preview ? (
          <img src={preview} alt="" className="size-full object-cover" />
        ) : (
          <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
            <path d="M8 18h8v-2H8Zm0-4h8v-2H8Zm-2 8q-.82 0-1.41-.59Q4 20.83 4 20V4q0-.82.59-1.41Q5.18 2 6 2h8l6 6v12q0 .83-.59 1.41Q18.82 22 18 22Zm7-13V4H6v16h12V9Z" />
          </svg>
        )
      }
    >
      <span className="max-w-40 truncate">{file.name}</span>
    </InputChip>
  );
}

export interface PromptInputAttachmentsProps extends React.ComponentProps<"div"> {
  /** Builds the remove button's accessible name. */
  removeLabel?: (file: File) => string;
}

/** The attached files, as removable chips above the textarea. Renders nothing without files. */
export function PromptInputAttachments({ className, removeLabel = (file) => `Remove ${file.name}`, ...props }: PromptInputAttachmentsProps) {
  const { files, removeFile, textareaRef } = usePromptInput();
  if (!files.length) return null;
  return (
    <div role="group" aria-label="Attachments" data-slot="prompt-input-attachments" className={cn("flex flex-wrap gap-2 px-4 pt-3", className)} {...props}>
      {files.map((file, index) => (
        <AttachmentChip
          key={`${file.name}-${file.size}-${file.lastModified}-${index}`}
          file={file}
          removeLabel={removeLabel(file)}
          onRemove={() => {
            removeFile(index);
            // The chip (and its focused button) is gone; don't drop focus on the body.
            textareaRef.current?.focus();
          }}
        />
      ))}
    </div>
  );
}

export interface PromptSuggestionsProps extends React.ComponentProps<"div"> {
  /** Wrap onto several centered lines instead of one row that scrolls sideways. */
  wrap?: boolean;
  /** Accessible name of the group. */
  label?: string;
}

/** Suggested prompts. One scrolling row by default, which suits phones and the space above the input. */
export function PromptSuggestions({ className, wrap = false, label = "Suggestions", children, ...props }: PromptSuggestionsProps) {
  if (wrap) {
    return (
      <div role="group" aria-label={label} data-slot="prompt-suggestions" className={cn("flex flex-wrap justify-center gap-2", className)} {...props}>
        {children}
      </div>
    );
  }
  return (
    <ScrollArea
      orientation="horizontal"
      fade
      className={cn(
        // The scrollbar gets a lane of its own under the chips. It borrows the space below, so nothing moves.
        "z-1 -mb-2.5 w-full in-data-[slot=prompt-input]:mx-3.5 in-data-[slot=prompt-input]:mt-3 in-data-[slot=prompt-input]:w-auto",
        "[&>[data-slot=scroll-bar]]:h-2 [&>[data-slot=scroll-bar]]:hover:h-2.5 [&_[data-slot=scroll-bar-thumb]]:bg-outline-variant [&>[data-slot=scroll-bar]:hover>*]:bg-outline",
        className,
      )}
    >
      <div role="group" aria-label={label} data-slot="prompt-suggestions" className="flex w-max gap-2 pt-0.5 pb-3" {...props}>
        {children}
      </div>
    </ScrollArea>
  );
}

export interface PromptSuggestionProps extends Omit<SuggestionChipProps, "onClick" | "onSelect"> {
  /** The prompt this chip stands for. Also the label, unless you pass children. */
  suggestion: string;
  /**
   * Called with `suggestion` when picked. Inside a <PromptInput> the default
   * puts the suggestion in the textarea, ready to edit or send.
   */
  onSelect?: (suggestion: string) => void;
}

export function PromptSuggestion({ suggestion, onSelect, className, children, ...props }: PromptSuggestionProps) {
  const prompt = React.useContext(PromptInputContext);
  return (
    <SuggestionChip
      data-slot="prompt-suggestion"
      className={cn(
        "rounded-pill! border-outline-variant/70 bg-surface-container/70 text-label-medium text-on-surface [--ex-control-height:2rem] hover:border-outline-variant hover:bg-surface-container",
        className,
      )}
      onClick={() => {
        if (onSelect) return onSelect(suggestion);
        if (!prompt) return;
        prompt.setValue(suggestion);
        prompt.textareaRef.current?.focus();
      }}
      {...props}
    >
      {children ?? suggestion}
    </SuggestionChip>
  );
}
