import path from "path";
import type { CanonicalConfig, RuleEntry } from "@harnessbridge/schema";
import type { ExportResult, ExportOptions, OutputFile, Warning } from "../types.js";

/**
 * Build YAML frontmatter + body for a .mdc rule file.
 */
function buildMdcContent(rule: RuleEntry): string {
  const frontmatterLines: string[] = [];

  if (rule.description) {
    frontmatterLines.push(`description: ${rule.description}`);
  }

  if (rule.scope === "always") {
    frontmatterLines.push("alwaysApply: true");
  } else {
    frontmatterLines.push("alwaysApply: false");
  }

  if (rule.scope === "auto" && rule.globs.length > 0) {
    frontmatterLines.push(`globs: ${rule.globs.join(",")}`);
  }

  const frontmatter = frontmatterLines.join("\n");
  return `---\n${frontmatter}\n---\n\n${rule.content}\n`;
}

/**
 * Export rules to .cursor/rules/*.mdc files.
 */
function exportRules(config: CanonicalConfig): OutputFile[] {
  const files: OutputFile[] = [];

  for (const rule of config.rules) {
    const filename = rule.id.replace(/[^a-zA-Z0-9_-]/g, "-");
    const relativePath = path.join(".cursor", "rules", `${filename}.mdc`);
    files.push({
      relativePath,
      content: buildMdcContent(rule),
    });
  }

  return files;
}

/**
 * Export MCP servers to .cursor/mcp.json.
 */
function exportMcp(config: CanonicalConfig): OutputFile[] {
  if (Object.keys(config.mcpServers).length === 0) return [];

  const mcpServers: Record<string, Record<string, unknown>> = {};

  for (const [name, entry] of Object.entries(config.mcpServers)) {
    if (entry.transport === "http" || entry.transport === "sse") {
      mcpServers[name] = { url: entry.url };
    } else {
      const server: Record<string, unknown> = {};
      if (entry.command) server.command = entry.command;
      if (entry.args && entry.args.length > 0) server.args = entry.args;
      if (entry.env && Object.keys(entry.env).length > 0) server.env = entry.env;
      mcpServers[name] = server;
    }
  }

  return [
    {
      relativePath: path.join(".cursor", "mcp.json"),
      content: JSON.stringify({ mcpServers }, null, 2) + "\n",
    },
  ];
}

/**
 * Generate warnings for unsupported features.
 */
function checkUnsupportedFeatures(config: CanonicalConfig): Warning[] {
  const warnings: Warning[] = [];

  if (config.skills && config.skills.length > 0) {
    warnings.push({
      code: "UNSUPPORTED_FEATURE",
      message: "Cursor does not support skills; they will be skipped",
      feature: "skills",
      severity: "warn",
    });
  }

  if (config.hooks && config.hooks.length > 0) {
    warnings.push({
      code: "UNSUPPORTED_FEATURE",
      message: "Cursor does not support hooks; they will be skipped",
      feature: "hooks",
      severity: "warn",
    });
  }

  if (config.memory && config.memory.length > 0) {
    warnings.push({
      code: "UNSUPPORTED_FEATURE",
      message: "Cursor does not support memory; it will be skipped",
      feature: "memory",
      severity: "warn",
    });
  }

  if (config.permissions) {
    warnings.push({
      code: "UNSUPPORTED_FEATURE",
      message: "Cursor does not support permissions; they will be skipped",
      feature: "permissions",
      severity: "warn",
    });
  }

  return warnings;
}

/**
 * Export canonical config to Cursor format.
 */
export async function exportConfig(
  config: CanonicalConfig,
  _projectRoot: string,
  options?: ExportOptions,
): Promise<ExportResult> {
  const files: OutputFile[] = [];
  const warnings: Warning[] = [];
  const features = options?.features;

  warnings.push(...checkUnsupportedFeatures(config));

  if (!features || features.includes("rules")) {
    files.push(...exportRules(config));
  }

  if (!features || features.includes("mcp")) {
    files.push(...exportMcp(config));
  }

  return { files, warnings };
}
