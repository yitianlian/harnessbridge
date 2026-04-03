import { z } from "zod";
import { SourceRef } from "./meta.js";
import { HookEntry } from "./hooks.js";

export const SkillEntry = z.object({
  /** Unique identifier */
  id: z.string(),
  /** Skill name */
  name: z.string(),
  /** Short description */
  description: z.string().optional(),
  /** The skill instruction content (markdown) */
  content: z.string(),
  /** Whether end-users can invoke this directly */
  userInvocable: z.boolean().default(true),
  /** Tools this skill is allowed to use */
  allowedTools: z.array(z.string()).default([]),
  /** Preferred model override */
  model: z.string().optional(),
  /** Context files to include when skill is active */
  context: z.array(z.string()).default([]),
  /** Hooks specific to this skill */
  hooks: z.array(HookEntry).default([]),
  /** File path scoping */
  paths: z.array(z.string()).default([]),
  /** Source tool and original path */
  source: SourceRef.optional(),
});
export type SkillEntry = z.infer<typeof SkillEntry>;
