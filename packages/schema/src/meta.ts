import { z } from "zod";

/** Tracks where a config entry was imported from */
export const SourceRef = z.object({
  /** Tool identifier: "claude", "cursor", "windsurf", etc. */
  tool: z.string(),
  /** Original file path relative to project root */
  filePath: z.string(),
  /** Original format: "markdown", "mdc", "yaml-frontmatter", "json", etc. */
  originalFormat: z.string().optional(),
});
export type SourceRef = z.infer<typeof SourceRef>;

/** Tracks import provenance for a canonical config */
export const Provenance = z.object({
  /** Tool the config was imported from */
  importedFrom: z.string(),
  /** ISO datetime of import */
  importedAt: z.string().datetime(),
  /** Absolute path to the project root at import time */
  projectRoot: z.string(),
});
export type Provenance = z.infer<typeof Provenance>;
