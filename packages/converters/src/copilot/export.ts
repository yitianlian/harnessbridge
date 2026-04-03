import path from "path";
import type { CanonicalConfig } from "@harnessbridge/schema";
import type {
  ExportResult,
  ExportOptions,
  OutputFile,
  Warning,
} from "../types.js";

/** Export rules to .github/copilot-instructions.md and .github/instructions/*.instructions.md */
function exportRules(config: CanonicalConfig): OutputFile[] {
  const files: OutputFile[] = [];

  // Rules with scope "always" and no globs → concatenate into .github/copilot-instructions.md
  const alwaysRules = config.rules.filter(
    (r) => r.scope === "always" && r.globs.length === 0,
  );

  if (alwaysRules.length > 0) {
    const sections = alwaysRules.map((r) => r.content);
    files.push({
      relativePath: path.join(".github", "copilot-instructions.md"),
      content: sections.join("\n\n---\n\n") + "\n",
    });
  }

  // Rules with scope "auto" → .github/instructions/{id}.instructions.md with frontmatter
  const autoRules = config.rules.filter(
    (r) => r.scope === "auto" && r.globs.length > 0,
  );

  for (const rule of autoRules) {
    const yamlLines: string[] = [];
    yamlLines.push("---");
    yamlLines.push(`applyTo: "${rule.globs.join(",")}"`);
    yamlLines.push("---");
    yamlLines.push("");
    yamlLines.push(rule.content);
    yamlLines.push("");

    files.push({
      relativePath: path.join(".github", "instructions", `${rule.id}.instructions.md`),
      content: yamlLines.join("\n"),
    });
  }

  return files;
}

/** Export skills as .github/agents/*.md */
function exportSkills(config: CanonicalConfig): OutputFile[] {
  const files: OutputFile[] = [];

  for (const skill of config.skills) {
    const frontmatterLines: string[] = [];

    if (skill.description) {
      frontmatterLines.push(`description: "${skill.description}"`);
    }

    if (skill.allowedTools && skill.allowedTools.length > 0) {
      frontmatterLines.push("tools:");
      for (const tool of skill.allowedTools) {
        frontmatterLines.push(`  - "${tool}"`);
      }
    }

    let content: string;
    if (frontmatterLines.length > 0) {
      content = `---\n${frontmatterLines.join("\n")}\n---\n\n${skill.content}\n`;
    } else {
      content = `${skill.content}\n`;
    }

    files.push({
      relativePath: path.join(".github", "agents", `${skill.name}.md`),
      content,
    });
  }

  return files;
}

/** Export MCP servers to .github/copilot-mcp.json */
function exportMcp(config: CanonicalConfig): OutputFile[] {
  if (Object.keys(config.mcpServers).length === 0) return [];

  const mcpServers: Record<string, Record<string, unknown>> = {};

  for (const [name, server] of Object.entries(config.mcpServers)) {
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

  return [
    {
      relativePath: path.join(".github", "copilot-mcp.json"),
      content: JSON.stringify({ mcpServers }, null, 2) + "\n",
    },
  ];
}

/** Generate warnings for unsupported features */
function checkUnsupportedFeatures(config: CanonicalConfig): Warning[] {
  const warnings: Warning[] = [];

  if (config.hooks && config.hooks.length > 0) {
    warnings.push({
      code: "UNSUPPORTED_FEATURE",
      message: "GitHub Copilot does not support hooks; they will be skipped",
      feature: "hooks",
      severity: "warn",
    });
  }

  if (config.memory && config.memory.length > 0) {
    warnings.push({
      code: "UNSUPPORTED_FEATURE",
      message: "GitHub Copilot does not support memory; it will be skipped",
      feature: "memory",
      severity: "warn",
    });
  }

  if (config.permissions) {
    warnings.push({
      code: "UNSUPPORTED_FEATURE",
      message: "GitHub Copilot does not support permissions; they will be skipped",
      feature: "permissions",
      severity: "warn",
    });
  }

  return warnings;
}

/** Export canonical config to GitHub Copilot format */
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

  if (!features || features.includes("skills")) {
    files.push(...exportSkills(config));
  }

  if (!features || features.includes("mcp")) {
    files.push(...exportMcp(config));
  }

  return { files, warnings };
}
