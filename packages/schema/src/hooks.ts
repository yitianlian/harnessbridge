import { z } from "zod";
import { SourceRef } from "./meta.js";

export const HookEvent = z.enum([
  "session:start",
  "session:end",
  "tool:pre",
  "tool:post",
  "file:pre-write",
  "file:post-write",
  "command:pre-run",
  "command:post-run",
  "notification",
  "stop",
  "custom",
]);
export type HookEvent = z.infer<typeof HookEvent>;

export const CommandHandler = z.object({
  type: z.literal("command"),
  command: z.string(),
  timeout: z.number().optional(),
});

export const HttpHandler = z.object({
  type: z.literal("http"),
  url: z.string(),
  method: z.enum(["GET", "POST", "PUT"]).default("POST"),
  headers: z.record(z.string(), z.string()).default({}),
});

export const PromptHandler = z.object({
  type: z.literal("prompt"),
  prompt: z.string(),
});

export const AgentHandler = z.object({
  type: z.literal("agent"),
  instruction: z.string(),
  model: z.string().optional(),
});

export const ScriptHandler = z.object({
  type: z.literal("script"),
  path: z.string(),
  runtime: z.string().optional(),
});

export const HookHandler = z.discriminatedUnion("type", [
  CommandHandler,
  HttpHandler,
  PromptHandler,
  AgentHandler,
  ScriptHandler,
]);
export type HookHandler = z.infer<typeof HookHandler>;

export const HookEntry = z.object({
  /** Unique identifier */
  id: z.string(),
  /** Lifecycle event that triggers this hook */
  event: HookEvent,
  /** Tool name pattern (for tool:pre / tool:post events) */
  toolPattern: z.string().optional(),
  /** Handler to execute */
  handler: HookHandler,
  /** Only run when file matches these globs */
  fileGlobs: z.array(z.string()).default([]),
  /** Source tool and original path */
  source: SourceRef.optional(),
});
export type HookEntry = z.infer<typeof HookEntry>;
