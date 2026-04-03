import type { CanonicalConfig } from "@harnessbridge/schema";
import type {
  ExportResult,
  ExportOptions,
  OutputFile,
  Warning,
} from "../types.js";

/** Export rules to AGENTS.md */
function exportRules(config: CanonicalConfig): OutputFile[] {
  const files: OutputFile[] = [];

  const allRules = config.rules.filter(
    (r) => r.scope === "always" || r.scope === "auto",
  );

  if (allRules.length > 0) {
    const sections = allRules.map((r) => {
      const parts: string[] = [];
      if (r.title) {
        parts.push(`# ${r.title}`);
        parts.push("");
      }
      parts.push(r.content);
      return parts.join("\n");
    });

    files.push({
      relativePath: "AGENTS.md",
      content: sections.join("\n\n---\n\n") + "\n",
    });
  }

  return files;
}

/** Export skills to .codex/skills/{name}/SKILL.md */
function exportSkills(config: CanonicalConfig): OutputFile[] {
  const files: OutputFile[] = [];

  for (const skill of config.skills) {
    const fmLines: string[] = [];
    fmLines.push("---");
    fmLines.push(`name: ${skill.name}`);
    if (skill.description) {
      fmLines.push(`description: "${skill.description}"`);
    }
    if (skill.allowedTools.length > 0) {
      fmLines.push(`allowed-tools: [${skill.allowedTools.join(", ")}]`);
    }
    if (skill.userInvocable === false) {
      fmLines.push("user-invocable: false");
    }
    if (skill.model) {
      fmLines.push(`model: ${skill.model}`);
    }
    fmLines.push("---");
    fmLines.push("");
    fmLines.push(skill.content);
    fmLines.push("");

    const dirName = skill.name.toLowerCase().replace(/[^a-z0-9-]/g, "-");
    files.push({
      relativePath: `.codex/skills/${dirName}/SKILL.md`,
      content: fmLines.join("\n"),
    });
  }

  return files;
}

/** Export MCP servers to .codex/config.toml */
function exportMcp(config: CanonicalConfig): OutputFile[] {
  const serverEntries = Object.entries(config.mcpServers);
  if (serverEntries.length === 0) return [];

  const lines: string[] = [];
  lines.push("# HarnessBridge generated config");
  lines.push("");

  for (const [name, server] of serverEntries) {
    lines.push(`[mcp_servers.${name}]`);

    if (server.transport === "stdio") {
      if (server.command) lines.push(`command = "${server.command}"`);
      if (server.args.length > 0) {
        lines.push(`args = [${server.args.map((a) => `"${a}"`).join(", ")}]`);
      }
      if (Object.keys(server.env).length > 0) {
        const envPairs = Object.entries(server.env)
          .map(([k, v]) => `${k} = "${v}"`)
          .join(", ");
        lines.push(`env = { ${envPairs} }`);
      }
    } else {
      if (server.url) lines.push(`url = "${server.url}"`);
      if (Object.keys(server.headers).length > 0) {
        const headerPairs = Object.entries(server.headers)
          .map(([k, v]) => `"${k}" = "${v}"`)
          .join(", ");
        lines.push(`http_headers = { ${headerPairs} }`);
      }
    }
    lines.push("");
  }

  return [
    {
      relativePath: ".codex/config.toml",
      content: lines.join("\n"),
    },
  ];
}

/** Generate warnings for unsupported features */
function checkUnsupportedFeatures(config: CanonicalConfig): Warning[] {
  const warnings: Warning[] = [];

  if (config.hooks && config.hooks.length > 0) {
    warnings.push({
      code: "UNSUPPORTED_FEATURE",
      message: `Codex CLI does not support hooks; ${config.hooks.length} hook(s) will be skipped`,
      feature: "hooks",
      severity: "warn",
    });
  }

  if (config.memory && config.memory.length > 0) {
    warnings.push({
      code: "UNSUPPORTED_FEATURE",
      message: "Codex CLI has its own memory system; imported memory entries will be skipped",
      feature: "memory",
      severity: "warn",
    });
  }

  return warnings;
}

/** Export canonical config to Codex CLI format */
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
