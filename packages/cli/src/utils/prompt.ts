import * as clack from "@clack/prompts";
import { CliError } from "./logger";
import { jsonMode } from "./output";

export interface Choice<T> {
  value: T;
  label: string;
  hint?: string;
}

/** Whether there is someone at the keyboard to answer. */
export function isInteractive() {
  return Boolean(process.stdin.isTTY && process.stdout.isTTY && !process.env.CI && !jsonMode());
}

/** The answer to a clack prompt. Ctrl+C and Esc stop the command. */
async function ask<T>(prompt: Promise<unknown>) {
  const answer = await prompt;
  if (clack.isCancel(answer)) throw new CliError("Cancelled.");
  return answer as T;
}

export function confirm({ message, initial = false }: { message: string; initial?: boolean }) {
  return ask<boolean>(clack.confirm({ message, initialValue: initial }));
}

export function text({ message, initial, validate }: {
  message: string;
  initial: string;
  /** Returns what's wrong with the value, if anything. */
  validate?: (value: string) => string | undefined;
}) {
  return ask<string>(clack.text({ message, initialValue: initial, validate: (value) => validate?.(value ?? "") }));
}

export function select<T>({ message, options, initial }: { message: string; options: Choice<T>[]; initial?: T }) {
  return ask<T>(clack.select<unknown>({ message, options, initialValue: initial }));
}

export function multiselect<T>({ message, options, initial, required }: {
  message: string;
  options: Choice<T>[];
  initial?: T[];
  required?: boolean;
}) {
  return ask<T[]>(clack.multiselect<unknown>({ message, options, initialValues: initial, required }));
}

export interface SearchChoice extends Choice<string> {
  /** What typing matches first. */
  keywords: string;
  /** Searched when no option's keywords match. */
  description: string;
}

/** A multi-select to type into. */
export function search({ message, options }: { message: string; options: SearchChoice[] }) {
  const matching = (input: string) => {
    const words = input.toLowerCase().split(/\s+/).filter(Boolean);
    const find = (field: "keywords" | "description") =>
      options.filter((option) => words.every((word) => option[field].toLowerCase().includes(word)));
    const matches = find("keywords");
    return matches.length ? matches : find("description");
  };
  return ask<string[]>(
    clack.autocompleteMultiselect<string>({
      message,
      placeholder: "Type to search",
      required: true,
      maxItems: 14,
      // Already filtered below.
      filter: () => true,
      options() {
        return matching(this.userInput);
      },
    }),
  );
}

/** Show a spinner while `task` runs. Without a terminal it just runs. */
export async function progress<T>(message: string, task: () => Promise<T>) {
  if (!isInteractive()) return task();
  const spinner = clack.spinner();
  spinner.start(message);
  try {
    const result = await task();
    spinner.stop(message);
    return result;
  } catch (error) {
    spinner.error(message);
    throw error;
  }
}
