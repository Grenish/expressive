import prompts from "prompts";
import { CliError } from "./logger";
import { jsonMode } from "./output";

export function isInteractive(): boolean {
  return Boolean(process.stdin.isTTY && process.stdout.isTTY && !process.env.CI && !jsonMode());
}

async function ask<T>(question: prompts.PromptObject): Promise<T> {
  if (!isInteractive()) throw new CliError("A terminal is required for this choice.");
  const answers = await prompts(question, { onCancel() { throw new CliError("Cancelled."); } });
  return answers.value;
}

export function confirm(options: { message: string; initial?: boolean }): Promise<boolean> {
  return ask({ type: "confirm", name: "value", ...options });
}

interface Choices<T> {
  message: string;
  options: { value: T; label: string; hint?: string }[];
}

export function select<T>({ message, options, initial }: Choices<T> & { initial?: T }): Promise<T> {
  return ask({
    type: "select", name: "value", message,
    initial: Math.max(0, options.findIndex((choice) => choice.value === initial)),
    choices: options.map(({ label, value, hint }) => ({ title: label, value, description: hint })),
  });
}

export function multiselect<T>({ message, options, initial, required }: Choices<T> & {
  initial?: T[]; required?: boolean;
}): Promise<T[]> {
  return ask({
    type: "multiselect", name: "value", message, min: required ? 1 : 0,
    choices: options.map(({ label, value, hint }) => ({
      title: label, description: hint, value, selected: initial?.includes(value),
    })),
  });
}
