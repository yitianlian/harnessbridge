import { z } from "zod";
import { SourceRef } from "./meta.js";

export const MemoryType = z.enum(["user", "feedback", "project", "reference", "general"]);
export type MemoryType = z.infer<typeof MemoryType>;

export const MemoryEntry = z.object({
  /** Unique identifier */
  id: z.string(),
  /** Memory name/title */
  name: z.string().optional(),
  /** Memory type */
  memoryType: MemoryType.default("general"),
  /** The memory content */
  content: z.string(),
  /** Short description for indexing */
  description: z.string().optional(),
  /** Tags for categorization */
  tags: z.array(z.string()).default([]),
  /** ISO datetime when this memory was created/updated */
  timestamp: z.string().datetime().optional(),
  /** Source tool and original path */
  source: SourceRef.optional(),
});
export type MemoryEntry = z.infer<typeof MemoryEntry>;
