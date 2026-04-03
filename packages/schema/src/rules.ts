import { z } from "zod";
import { SourceRef } from "./meta.js";

export const RuleScope = z.enum(["always", "auto", "manual", "agent"]);
export type RuleScope = z.infer<typeof RuleScope>;

export const RuleEntry = z.object({
  /** Unique identifier (derived from filename or generated) */
  id: z.string(),
  /** Human-readable title */
  title: z.string().optional(),
  /** The rule content (markdown) */
  content: z.string(),
  /** When this rule applies */
  scope: RuleScope.default("always"),
  /** File globs this rule applies to (for scope="auto") */
  globs: z.array(z.string()).default([]),
  /** Path patterns this rule is relevant to */
  paths: z.array(z.string()).default([]),
  /** Description used by tools that surface rule metadata */
  description: z.string().optional(),
  /** Priority/ordering hint (higher = applied first) */
  priority: z.number().default(0),
  /** Source tool and original path */
  source: SourceRef.optional(),
});
export type RuleEntry = z.infer<typeof RuleEntry>;
