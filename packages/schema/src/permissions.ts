import { z } from "zod";

export const PermissionConfig = z.object({
  /** Tool patterns to always allow (e.g. "Bash(git *)") */
  allow: z.array(z.string()).default([]),
  /** Tool patterns to always deny */
  deny: z.array(z.string()).default([]),
  /** Tool patterns that require user confirmation */
  ask: z.array(z.string()).default([]),
});
export type PermissionConfig = z.infer<typeof PermissionConfig>;
