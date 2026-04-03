import { z } from "zod";
import { Provenance } from "./meta.js";
import { RuleEntry } from "./rules.js";
import { SkillEntry } from "./skills.js";
import { HookEntry } from "./hooks.js";
import { MemoryEntry } from "./memory.js";
import { PermissionConfig } from "./permissions.js";
import { McpServerEntry } from "./mcp.js";

export const CanonicalConfig = z.object({
  /** Schema version for forward compatibility */
  version: z.literal("1.0"),
  /** Import provenance metadata */
  provenance: Provenance.optional(),
  /** Rules/instructions for the AI agent */
  rules: z.array(RuleEntry).default([]),
  /** Reusable skills/commands */
  skills: z.array(SkillEntry).default([]),
  /** Lifecycle hooks */
  hooks: z.array(HookEntry).default([]),
  /** Persistent memory entries */
  memory: z.array(MemoryEntry).default([]),
  /** Tool-level permissions */
  permissions: PermissionConfig.optional(),
  /** MCP server configurations */
  mcpServers: z.record(z.string(), McpServerEntry).default({}),
  /** Tool-specific opaque extensions (escape hatch for lossless round-tripping) */
  extensions: z.record(z.string(), z.unknown()).default({}),
});
export type CanonicalConfig = z.infer<typeof CanonicalConfig>;

/** Create an empty canonical config */
export function createEmptyConfig(): CanonicalConfig {
  return {
    version: "1.0",
    rules: [],
    skills: [],
    hooks: [],
    memory: [],
    mcpServers: {},
    extensions: {},
  };
}

/** Merge two canonical configs (b overrides a where conflicting by id) */
export function mergeConfigs(a: CanonicalConfig, b: CanonicalConfig): CanonicalConfig {
  const mergeById = <T extends { id: string }>(arrA: T[], arrB: T[]): T[] => {
    const map = new Map<string, T>();
    for (const item of arrA) map.set(item.id, item);
    for (const item of arrB) map.set(item.id, item);
    return [...map.values()];
  };

  return {
    version: "1.0",
    provenance: b.provenance ?? a.provenance,
    rules: mergeById(a.rules, b.rules),
    skills: mergeById(a.skills, b.skills),
    hooks: mergeById(a.hooks, b.hooks),
    memory: mergeById(a.memory, b.memory),
    permissions: b.permissions ?? a.permissions,
    mcpServers: { ...a.mcpServers, ...b.mcpServers },
    extensions: { ...a.extensions, ...b.extensions },
  };
}
