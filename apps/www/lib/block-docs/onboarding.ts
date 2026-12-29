import { type BlockDoc, className } from "./types";

export const onboarding: BlockDoc = {
  overview:
    "Onboarding helps someone with an account set up a profile, choose interests and personalize a feed. Use it for the first visit after [Sign up](/blocks/sign-up). For changes to an existing profile and preferences, use [Settings](/blocks/settings).",
  features: [
    "Enter a name and pick a role to see the avatar change.",
    "Search topics, choose several or add your own.",
    "Preview an accent color across the whole setup screen.",
    "Choose whether to receive weekly picks.",
    "Go back without losing answers and reopen any step from the summary.",
    "Try saving again after a failed request.",
  ],
  usage: `"use client";

import { OnboardingBlock } from "@/components/expressive/blocks/onboarding";
import { api } from "@/lib/api";

export function Setup({ name }: { name: string }) {
  return (
    <OnboardingBlock
      initialValues={{ name, weeklyPicks: false }}
      onComplete={(answers) => api.saveProfile(answers)}
      doneHref="/feed"
    />
  );
}`,
  guides: [
    {
      title: "Choose roles and topics",
      intro: ["Give each role a stable id. The form saves that id and the topic names in selection order. A person can also type a topic outside your list."],
      code: `<OnboardingBlock
  roles={[
    { id: "reader", label: "Reader", shape: "flower" },
    { id: "writer", label: "Writer", shape: "sunny" },
  ]}
  topics={[{ label: "Books", topics: ["Fiction", "History", "Poetry"] }]}
  minInterests={1}
/>`,
      tips: ["Set `minInterests` to zero to make the topic step optional. A role is always required."],
    },
    {
      title: "Save before opening the feed",
      intro: ["Finish setup waits for your handler. Throw if saving fails to keep the answers and show a retry message. After a successful save the summary opens."],
      code: `<OnboardingBlock
  onComplete={async (answers) => {
    const response = await fetch("/api/profile", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(answers),
    });
    if (!response.ok) throw new Error("Save failed");
  }}
  doneHref="/feed"
/>`,
      tips: ["Someone can edit the summary and finish again. Update the same profile on each save."],
    },
  ],
  props: {
    OnboardingBlock: [
      { name: "brandName", type: "string", default: "Expressive", description: "Name beside the mark." },
      { name: "roles", type: "readonly OnboardingRole[]", default: "6 built-in roles", description: "Choices on the first step." },
      { name: "topics", type: "readonly OnboardingTopicGroup[]", default: "3 built-in groups", description: "Groups to search and choose from." },
      { name: "minInterests", type: "number", default: "3", description: "Minimum topics needed to continue." },
      { name: "initialValues", type: "Partial<OnboardingValues>", description: "Prefill any answers when the block mounts." },
      { name: "appSeed", type: "string", default: "#6750A4", description: "Color used to draw the Default swatch." },
      { name: "onComplete", type: "(values: OnboardingValues) => void | Promise<void>", description: "Save all three steps before the summary appears." },
      { name: "doneHref", type: "string", default: "#home", description: "Destination of Go to my feed." },
      { name: "onDone", type: "(event: React.MouseEvent<HTMLAnchorElement>) => void", description: "Handle the final link. Call `preventDefault()` for client-side routing." },
      className,
    ],
    OnboardingValues: [
      { name: "name", type: "string", description: "Trimmed on completion. The field allows 40 characters." },
      { name: "role", type: "string | null", description: "Selected role id. Starts empty." },
      { name: "interests", type: "string[]", default: "[]", description: "Selected topics, including custom ones." },
      { name: "seed", type: "string | null", default: "null", description: "Accent color. Default follows the surrounding theme." },
      { name: "weeklyPicks", type: "boolean", default: "true", description: "Whether to receive the Monday email." },
    ],
    OnboardingRole: [
      { name: "id / label", type: "string", description: "Saved value and visible name." },
      { name: "description", type: "string", description: "Extra line below the name." },
      { name: "shape", type: "MaterialShapeName", default: "circle", description: "Avatar and role [shape](/docs/shape)." },
    ],
    OnboardingTopicGroup: [
      { name: "label", type: "string", description: "Group heading." },
      { name: "topics", type: "readonly string[]", description: "One chip per name." },
    ],
  },
  accessibility: [
    "Moving to a step focuses its heading. On the first step a missing name or role gets focus on submit.",
    "Roles and colors are native radio groups with legends.",
    "Enter in search selects an exact match or adds a topic. A status region reports how many more are needed.",
    "Reduced motion stops the orbit and skips the burst at the end.",
  ],
  notes: [
    "Without `onComplete` saving is simulated. Answers stay in memory. Your app builds the feed and manages email delivery.",
    "The preview changes colors inside this block only. Apply the saved seed to your app separately.",
    "The avatar shows up to eight topics. The summary and saved list include them all.",
  ],
};
