import type { CanonicalConfig } from "@harnessbridge/schema";
import type {
  ExportResult,
  ExportOptions,
  OutputFile,
  Warning,
} from "../types.js";

/** Export rules to opencode.md and .opencode/commands/*.md */
function exportRules(config: CanonicalConfig): OutputFile[] {
  const files: OutputFile[] = [];

  // Always-scope rules → opencode.md (main instruction file)
  const alwaysRules = config.rules.filter(
    (r) => r.scope === "always" || r.scope === "auto",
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
      relativePath: "opencode.md",
      content: sections.join("\n\n---\n\n") + "\n",
    });
  }

  // Manual-scope rules → .opencode/commands/{id}.md (custom commands)
  const manualRules = config.rules.filter((r) => r.scope === "manual");

  for (const rule of manualRules) {
    const name = rule.id.replace(/^[^-]+-(?:cmd|rule)-/, "");
    files.push({
      relativePath: `.opencode/commands/${name}.md`,
      content: rule.content + "\n",
    });
  }

  return files;
}

/** Export MCP servers to .opencode.json */
function exportMcp(config: CanonicalConfig): OutputFile[] {
  const serverEntries = Object.entries(config.mcpServers);
  if (serverEntries.length === 0) return [];

  const mcpServers: Record<string, Record<string, unknown>> = {};

  for (const [name, server] of serverEntries) {
    const entry: Record<string, unknown> = {};

    if (server.transport === "sse") {
      entry.type = "sse";
      if (server.url) entry.url = server.url;
      if (server.headers && Object.keys(server.headers).length > 0) {
        entry.headers = server.headers;
      }
    } else if (server.transport === "http") {
      entry.type = "sse"; // OpenCode uses "sse" for remote servers
      if (server.url) entry.url = server.url;
      if (server.headers && Object.keys(server.headers).length > 0) {
        entry.headers = server.headers;
      }
    } else {
      entry.type = "stdio";
      if (server.command) entry.command = server.command;
      if (server.args && server.args.length > 0) entry.args = server.args;
      if (server.env && Object.keys(server.env).length > 0) {
        // OpenCode supports both array ["K=V"] and object format; use object
        entry.env = server.env;
      }
    }

    mcpServers[name] = entry;
  }

  return [
    {
      relativePath: ".opencode.json",
      content: JSON.stringify({ mcpServers }, null, 2) + "\n",
    },
  ];
}

/** Generate warnings for unsupported features */
function checkUnsupportedFeatures(config: CanonicalConfig): Warning[] {
  const warnings: Warning[] = [];

  if (config.skills && config.skills.length > 0) {
    warnings.push({
      code: "UNSUPPORTED_FEATURE",
      message: `OpenCode does not support skills; ${config.skills.length} skill(s) will be skipped`,
      feature: "skills",
      severity: "warn",
    });
  }

  if (config.hooks && config.hooks.length > 0) {
    warnings.push({
      code: "UNSUPPORTED_FEATURE",
      message: `OpenCode does not support hooks; ${config.hooks.length} hook(s) will be skipped`,
      feature: "hooks",
      severity: "warn",
    });
  }

  if (config.memory && config.memory.length > 0) {
    warnings.push({
      code: "UNSUPPORTED_FEATURE",
      message: `OpenCode does not support memory; ${config.memory.length} entry(ies) will be skipped`,
      feature: "memory",
      severity: "warn",
    });
  }

  if (config.permissions) {
    warnings.push({
      code: "UNSUPPORTED_FEATURE",
      message: "OpenCode does not support permissions; they will be skipped",
      feature: "permissions",
      severity: "warn",
    });
  }

  return warnings;
}

/** Export canonical config to OpenCode format */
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
