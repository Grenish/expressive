import { Shape } from "@/registry/components/shape";
import type { ModelOption } from "@/registry/components/model-selector";

const tertiaryMark =
  "size-4 text-tertiary in-data-selected:text-on-secondary-container in-data-popup-open:text-on-secondary-container";
const primaryMark =
  "size-4 text-primary in-data-selected:text-on-secondary-container in-data-popup-open:text-on-secondary-container";
const secondaryMark =
  "size-4 text-secondary in-data-selected:text-on-secondary-container in-data-popup-open:text-on-secondary-container";

export const AI_MODELS: ModelOption[] = [
  {
    id: "gemini-4-carbon",
    efforts: ["low", "medium", "high"],
    defaultEffort: "medium",
    name: "Gemini 4 Carbon",
    description: "Flagship reasoning and deep research",
    group: "Google",
    icon: <Shape name="soft-burst" className={tertiaryMark} />,
    capabilities: ["reasoning", "tools", "vision", "web"],
  },
  {
    id: "gemini-4-neon",
    efforts: ["low", "high"],
    defaultEffort: "low",
    name: "Gemini 4 Neon",
    description: "Fast multimodal coding and agents",
    group: "Google",
    icon: <Shape name="sunny" className={primaryMark} />,
    capabilities: ["tools", "vision", "web"],
  },
  {
    id: "gemini-4-argon",
    name: "Gemini 4 Argon",
    description: "Long context, files and live audio",
    group: "Google",
    icon: <Shape name="cookie-9" className={secondaryMark} />,
    capabilities: ["files", "audio", "vision"],
  },
  {
    id: "claude-opus-5-5",
    efforts: ["low", "medium", "high", "max"],
    defaultEffort: "high",
    name: "Claude Opus 5.5",
    description: "Complex architecture and deep writing",
    group: "Anthropic",
    icon: <Shape name="flower" className={tertiaryMark} />,
    capabilities: ["reasoning", "tools", "vision", "files"],
  },
  {
    id: "claude-sonnet-5-5",
    efforts: ["low", "medium", "high"],
    defaultEffort: "medium",
    name: "Claude Sonnet 5.5",
    description: "Balanced speed for everyday coding",
    group: "Anthropic",
    icon: <Shape name="clover-4" className={primaryMark} />,
    capabilities: ["tools", "vision", "files"],
  },
  {
    id: "gpt-6-3-astra",
    efforts: ["low", "medium", "high", "xhigh"],
    defaultEffort: "high",
    name: "GPT-6.3 Astra",
    description: "End-to-end agents and spatial UI",
    group: "OpenAI",
    icon: <Shape name="burst" className={secondaryMark} />,
    capabilities: ["reasoning", "tools", "vision", "web"],
  },
];
