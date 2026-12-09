// Made-up calls a visitor can try without a transcript of their own.

import strongPull from "../../samples/strong-pull.txt?raw";
import weakPull from "../../samples/weak-pull.txt?raw";

export interface Sample {
  label: string;
  text: string;
  /** The speaker key of the seller. */
  self: string;
  title: string;
}

export const SAMPLES: Sample[] = [
  { label: "a call with weak PULL", text: weakPull, self: "dana", title: "Brightline Logistics (sample)" },
  { label: "a call with strong PULL", text: strongPull, self: "dana", title: "Harbor Freightways (sample)" },
];
