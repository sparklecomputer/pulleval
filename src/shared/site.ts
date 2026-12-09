// The framework this site scores with. The pages, the Worker and the scripts all read it from here.

import type { Framework, MomentDef } from "./framework.ts";
import { pull } from "./pull.ts";

export const FRAMEWORK: Framework = pull;

export function defOf(kind: string): MomentDef | undefined {
  return FRAMEWORK.moments.find((m) => m.name === kind);
}
