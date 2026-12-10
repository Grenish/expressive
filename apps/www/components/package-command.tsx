import { CommandTabs } from "@/components/command-tabs";
import { highlight } from "@/lib/highlight";
import { MANAGERS, cliCommand, shadcnCommand } from "@/lib/package-managers";

/**
 * CLI commands, shown for npm, pnpm, Yarn and Bun. Each entry in `args` is one
 * line: everything after the package name (comments included). `tool` picks
 * the `expressive` CLI (default) or the shadcn CLI.
 */
export async function PackageCommand({
  args,
  tool = "expressive",
  className,
}: {
  args: string | string[];
  tool?: "expressive" | "shadcn";
  className?: string;
}) {
  const lines = Array.isArray(args) ? args : [args];
  const toCommand = tool === "shadcn" ? shadcnCommand : cliCommand;
  const items = await Promise.all(
    MANAGERS.map(async (manager) => {
      const command = lines.map((line) => toCommand(manager, line)).join("\n");
      return { manager, command, html: await highlight(command, "bash") };
    }),
  );
  return <CommandTabs items={items} className={className} />;
}
