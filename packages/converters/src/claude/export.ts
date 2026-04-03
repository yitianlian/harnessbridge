import type { CanonicalConfig } from "@harnessbridge/schema";
import type {
  ExportResult,
  ExportOptions,
  OutputFile,
  Warning,
} from "../types.js";

/** Export canonical config back to Claude Code format */
export async function exportConfig(
  config: CanonicalConfig,
  _projectRoot: string,
  options?: ExportOptions,
): Promise<ExportResult> {
  const files: OutputFile[] = [];
  const warnings: Warning[] = [];
  const features = options?.features;

  // Export rules
  if (!features || features.includes("rules")) {
    exportRules(config, files, warnings);
  }

  // Export MCP servers
  if (!features || features.includes("mcp")) {
    exportMcp(config, files, warnings);
  }

  return { files, warnings };
}

/** Export rules to CLAUDE.md and .claude/rules/*.md */
function exportRules(
  config: CanonicalConfig,
  files: OutputFile[],
  _warnings: Warning[],
): void {
  // Rules with scope "always" and no globs → CLAUDE.md
  const alwaysRules = config.rules.filter(
    (r) => r.scope === "always" && r.globs.length === 0,
  );

  if (alwaysRules.length > 0) {
    const sections = alwaysRules.map((r) => {
      const parts: string[] = [];
      if (r.title) {
        parts.push(`# ${r.title}`);
        parts.push("");
      }
      parts.push(r.content);
      return parts.join("\n");
    });

    files.push({
      relativePath: "CLAUDE.md",
      content: sections.join("\n\n---\n\n") + "\n",
    });
  }

  // Rules with scope "auto" and globs → .claude/rules/{id}.md with frontmatter
  const autoRules = config.rules.filter(
    (r) => r.scope === "auto" && r.globs.length > 0,
  );

  for (const rule of autoRules) {
    const frontmatter: Record<string, unknown> = {};
    frontmatter.paths = rule.globs;
    if (rule.description) {
      frontmatter.description = rule.description;
    }

    const yamlLines: string[] = [];
    yamlLines.push("---");
    yamlLines.push(`paths:`);
    for (const p of rule.globs) {
      yamlLines.push(`  - "${p}"`);
    }
    if (rule.description) {
      yamlLines.push(`description: "${rule.description}"`);
    }
    yamlLines.push("---");
    yamlLines.push("");
    yamlLines.push(rule.content);
    yamlLines.push("");

    files.push({
      relativePath: `.claude/rules/${rule.id}.md`,
      content: yamlLines.join("\n"),
    });
  }
}

/** Export MCP servers to .mcp.json */
function exportMcp(
  config: CanonicalConfig,
  files: OutputFile[],
  _warnings: Warning[],
): void {
  const serverEntries = Object.entries(config.mcpServers);
  if (serverEntries.length === 0) return;

  const mcpServers: Record<string, Record<string, unknown>> = {};

  for (const [name, server] of serverEntries) {
    const entry: Record<string, unknown> = {};

    if (server.transport === "stdio") {
      if (server.command) entry.command = server.command;
      if (server.args && server.args.length > 0) entry.args = server.args;
      if (server.env && Object.keys(server.env).length > 0) entry.env = server.env;
    } else if (server.transport === "http" || server.transport === "sse") {
      if (server.url) entry.url = server.url;
      if (server.headers && Object.keys(server.headers).length > 0) entry.headers = server.headers;
    }

    mcpServers[name] = entry;
  }

  files.push({
    relativePath: ".mcp.json",
    content: JSON.stringify({ mcpServers }, null, 2) + "\n",
  });
}
