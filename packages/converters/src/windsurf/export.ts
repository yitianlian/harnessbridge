import type { CanonicalConfig } from "@harnessbridge/schema";
import type { ExportResult, Warning } from "../types.js";

const WINDSURFRULES_FILE = ".windsurfrules";

export async function exportWindsurf(
  config: CanonicalConfig,
  _projectRoot: string,
): Promise<ExportResult> {
  const warnings: Warning[] = [];

  if (config.skills && config.skills.length > 0) {
    warnings.push({
      code: "UNSUPPORTED_FEATURE",
      message: "Windsurf does not support skills",
      feature: "skills",
      severity: "warn",
    });
  }

  if (config.hooks && config.hooks.length > 0) {
    warnings.push({
      code: "UNSUPPORTED_FEATURE",
      message: "Windsurf does not support hooks",
      feature: "hooks",
      severity: "warn",
    });
  }

  if (config.memory && config.memory.length > 0) {
    warnings.push({
      code: "UNSUPPORTED_FEATURE",
      message: "Windsurf does not support memory",
      feature: "memory",
      severity: "warn",
    });
  }

  if (config.permissions) {
    warnings.push({
      code: "UNSUPPORTED_FEATURE",
      message: "Windsurf does not support permissions",
      feature: "permissions",
      severity: "warn",
    });
  }

  if (config.mcpServers && Object.keys(config.mcpServers).length > 0) {
    warnings.push({
      code: "UNSUPPORTED_FEATURE",
      message: "Windsurf MCP is stored globally, not per-project",
      feature: "mcp",
      severity: "warn",
    });
  }

  const sections = (config.rules ?? []).map((rule) => {
    const parts: string[] = [];
    if (rule.title) {
      parts.push(`# ${rule.title}\n\n${rule.content}`);
    } else {
      parts.push(rule.content);
    }
    return parts.join("");
  });

  const content = sections.join("\n\n---\n\n");

  return {
    files: [{ relativePath: WINDSURFRULES_FILE, content }],
    warnings,
  };
}
