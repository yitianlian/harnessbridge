import { z } from "zod";
import { SourceRef } from "./meta.js";

export const McpTransport = z.enum(["stdio", "http", "sse"]);
export type McpTransport = z.infer<typeof McpTransport>;

export const McpServerEntry = z.object({
  /** Transport type */
  transport: McpTransport.default("stdio"),
  /** Command to run (for stdio transport) */
  command: z.string().optional(),
  /** Command arguments */
  args: z.array(z.string()).default([]),
  /** Environment variables */
  env: z.record(z.string(), z.string()).default({}),
  /** URL (for http/sse transport) */
  url: z.string().optional(),
  /** HTTP headers */
  headers: z.record(z.string(), z.string()).default({}),
  /** Tool name filter */
  tools: z.array(z.string()).default([]),
  /** Source tool and original path */
  source: SourceRef.optional(),
});
export type McpServerEntry = z.infer<typeof McpServerEntry>;
