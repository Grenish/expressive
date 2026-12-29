import type { BlockSlug } from "@/lib/blocks";
import type { BlockDoc } from "./types";
import { aiChatbox } from "./ai-chatbox";
import { aiCopilot } from "./ai-copilot";
import { analyticsDashboard } from "./analytics-dashboard";
import { calendarScheduler } from "./calendar-scheduler";
import { fileManager } from "./file-manager";
import { messenger } from "./messenger";
import { musicPlayer } from "./music-player";
import { onboarding } from "./onboarding";
import { photoGallery } from "./photo-gallery";
import { settings } from "./settings";
import { signIn } from "./sign-in";
import { signUp } from "./sign-up";
import { teamChat } from "./team-chat";
import { voiceAssistant } from "./voice-assistant";

export type { BlockDoc } from "./types";

/** One file per block, next to this one. */
export const blockDocs: Partial<Record<BlockSlug, BlockDoc>> = {
  "ai-chatbox": aiChatbox,
  "ai-copilot": aiCopilot,
  "analytics-dashboard": analyticsDashboard,
  "calendar-scheduler": calendarScheduler,
  "file-manager": fileManager,
  messenger,
  "music-player": musicPlayer,
  onboarding,
  "photo-gallery": photoGallery,
  settings,
  "sign-in": signIn,
  "sign-up": signUp,
  "team-chat": teamChat,
  "voice-assistant": voiceAssistant,
};
