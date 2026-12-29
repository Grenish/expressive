import type { PropRow } from "@/components/docs/prose";

/** What a block's page says under its preview. Strings take `code` and [links](/docs/…). */
export interface BlockDoc {
  /** What the block is and when to reach for it, in one paragraph. */
  overview: string;
  /** What people can do in it. One short line each. */
  features: string[];
  /** The block connected to your own data, as a file you could paste. */
  usage: string;
  /** How-tos after Usage, each under its own heading: connecting a server, changing a part. */
  guides?: Array<{ title: string; intro: string[]; code?: string; tips?: string[] }>;
  /** The block's own props first, then the shapes of its data, such as `Chat` and `Person`. */
  props: Record<string, PropRow[]>;
  accessibility: string[];
  /** What to know before shipping it. */
  notes?: string[];
}

export const className: PropRow = { name: "className", type: "string", description: "Extra classes, such as a height. Merged with tailwind-merge." };
