import { type BlockDoc, className } from "./types";

export const aiCopilot: BlockDoc = {
  overview:
    "AI copilot sits beside a workspace so someone can ask about files or review an agent's proposed change. Use it to try out a plan and approval flow. For a conversation you can drive with your own replies, use [AI chatbox](/blocks/ai-chatbox).",
  features: [
    "Add files to the context strip and remove them one at a time.",
    "Switch between Ask and Agent and choose a model.",
    "Send a quick prompt or describe a change.",
    "Read the plan, inspect a tool's input and approve or deny the sample action.",
    "Stop a reply, copy a finished answer or reset the thread.",
  ],
  usage: `"use client";

import { AiCopilotBlock } from "@/components/expressive/blocks/ai-copilot";
import { useWorkspace } from "@/lib/workspace";

export function Sidebar() {
  const workspace = useWorkspace();
  return (
    <AiCopilotBlock
      defaultMode="ask"
      contextItems={workspace.files}
      onAddContext={workspace.openPicker}
      onRemoveContext={workspace.removeFile}
      onSend={workspace.savePrompt}
      onClose={workspace.hideSidebar}
    />
  );
}`,
  guides: [
    {
      title: "Attach the active file",
      intro: ["Keep the list in your workspace and update it from both handlers. The prompt carries the ids and labels of the files still attached."],
      code: `const [files, setFiles] = useState<CopilotContextItem[]>([]);

<AiCopilotBlock
  contextItems={files}
  onAddContext={() => setFiles((items) =>
    items.some((item) => item.id === active.id) ? items : [...items, { id: active.id, label: active.path }]
  )}
  onRemoveContext={(id) => setFiles((items) => items.filter((item) => item.id !== id))}
/>`,
      tips: ["These chips hold references. Your app decides what file content to load."],
    },
    {
      title: "Record a decision",
      intro: ["Both buttons give you the id of the turn that contains the tool. You can record the choice while testing the flow."],
      code: `<AiCopilotBlock
  onApproveTool={(id) => logDecision(id, "approved")}
  onDenyTool={(id) => logDecision(id, "denied")}
/>`,
    },
  ],
  props: {
    AiCopilotBlock: [
      { name: "title", type: "string", default: "Workspace Copilot", description: "Panel heading and accessible name." },
      { name: "models", type: "ModelOption[]", default: "DEFAULT_COPILOT_MODELS", description: "Model choices." },
      { name: "defaultModel", type: "string", default: "claude-opus-5-5", description: "Starting model id." },
      { name: "defaultMode", type: "\"ask\" | \"agent\"", default: "agent", description: "Mode for the next prompt when the panel opens." },
      { name: "contextItems", type: "CopilotContextItem[]", description: "Controlled chips. Otherwise the block starts with two sample files." },
      { name: "onRemoveContext", type: "(id: string) => void", description: "Remove the chip with this id from your list." },
      { name: "onAddContext", type: "() => void", description: "Open your file picker." },
      { name: "onSend", type: "({ text, mode, model, effort?, context }) => void", description: "Reports the prompt, current settings and attached items." },
      { name: "onApproveTool / onDenyTool", type: "(turnId: string) => void", description: "Reports the decision on a tool call." },
      { name: "onClose", type: "() => void", description: "Adds a close button that calls your handler." },
      className,
    ],
    CopilotContextItem: [
      { name: "id", type: "string", description: "Unique key used to remove the file." },
      { name: "label", type: "string", description: "File name or path on the chip." },
    ],
    CopilotTurn: [
      { name: "id", type: "string", description: "Turn id passed to the approval handlers." },
      { name: "from", type: "\"user\" | \"assistant\"", description: "Who wrote the turn." },
      { name: "text", type: "string", description: "Message body." },
      { name: "streaming", type: "boolean", description: "Whether the answer is still arriving." },
      { name: "reasoning", type: "{ text, streaming?, duration? }", description: "Explanation with time in seconds." },
      { name: "plan", type: "{ title, streaming?, steps }", description: "Each step has a title and a status of pending, running, done, error or skipped." },
      { name: "tool", type: "{ name, summary, state, duration?, input, output?, approvalMessage? }", description: "One tool call with input and output records, optional duration text and an approval question." },
    ],
    ModelOption: [
      { name: "id / name", type: "string", description: "The id sent with a prompt and the name in the menu." },
      { name: "group / description / badge", type: "string", description: "Group heading, short explanation and extra label." },
      { name: "icon", type: "ReactNode", description: "Mark beside the name." },
      { name: "capabilities", type: "readonly ModelCapability[]", description: "Choose from vision, tools, reasoning, web, files and audio." },
      { name: "efforts", type: "readonly string[]", description: "Available effort levels, lowest first." },
      { name: "defaultEffort", type: "string", description: "Starting level for this model." },
      { name: "disabled", type: "boolean", description: "Keep this model visible but unavailable." },
      { name: "disabledReason", type: "string", description: "Explanation in place of the description." },
    ],
  },
  accessibility: [
    "The title names the sidebar. The mode switch and attached context each have a group label.",
    "Reset and Close have accessible names even though they show only icons.",
    "The conversation announces status changes in a polite live region.",
  ],
  notes: [
    "The panel keeps its own sample turns in memory. `CopilotTurn` describes that internal data. There is no prop for supplying turns.",
    "Sending and approving still run the simulation when callbacks are present. Replace the timers and sample results in your copy before showing real tool activity.",
    "The panel starts at 40rem tall with `max-w-md`. Override both with `className`.",
  ],
};
