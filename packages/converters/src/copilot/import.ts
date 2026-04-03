import * as fs from "fs/promises";
import * as path from "path";
import matter from "gray-matter";
import type {
  CanonicalConfig,
  RuleEntry,
  SkillEntry,
  McpServerEntry,
} from "@harnessbridge/schema";
import { createEmptyConfig } from "@harnessbridge/schema";
import type {
  ImportResult,
  DetectionResult,
  ImportOptions,
  Warning,
} from "../types.js";

/** Check whether a path exists on disk */
async function exists(p: string): Promise<boolean> {
  try {
    await fs.access(p);
    return true;
  } catch {
    return false;
  }
}

/** Import rules from Copilot config files */
async function importRules(projectRoot: string): Promise<{ rules: RuleEntry[]; warnings: Warning[] }> {
  const rules: RuleEntry[] = [];
  const warnings: Warning[] = [];

  // 1. .github/copilot-instructions.md → always-scope rule (plain markdown, no frontmatter)
  const globalInstructions = path.join(projectRoot, ".github", "copilot-instructions.md");
  if (await exists(globalInstructions)) {
    try {
      const content = await fs.readFile(globalInstructions, "utf-8");
      rules.push({
        id: "copilot-rule-global",
        content: content.trim(),
        scope: "always",
        globs: [],
        paths: [],
        priority: 0,
        source: {
          tool: "copilot",
          filePath: ".github/copilot-instructions.md",
          originalFormat: "markdown",
        },
      });
    } catch (err) {
      warnings.push({
        code: "PARSE_ERROR",
        message: `Failed to read .github/copilot-instructions.md: ${err}`,
        severity: "error",
      });
    }
  }

  // 2. .github/instructions/*.instructions.md → one RuleEntry per file with frontmatter
  const instructionsDir = path.join(projectRoot, ".github", "instructions");
  if (await exists(instructionsDir)) {
    try {
      const entries = await fs.readdir(instructionsDir);
      const mdFiles = entries.filter((f) => f.endsWith(".instructions.md")).sort();

      for (const filename of mdFiles) {
        const filePath = path.join(instructionsDir, filename);
        try {
          const raw = await fs.readFile(filePath, "utf-8");
          const parsed = matter(raw);
          const baseName = filename.replace(/\.instructions\.md$/, "");
          const frontmatter = parsed.data as Record<string, unknown>;

          const rule: RuleEntry = {
            id: `copilot-rule-${baseName}`,
            content: parsed.content.trim(),
            scope: "always",
            globs: [],
            paths: [],
            priority: 0,
            source: {
              tool: "copilot",
              filePath: `.github/instructions/${filename}`,
              originalFormat: "yaml-frontmatter",
            },
          };

          // If frontmatter has applyTo, set scope to "auto" and split by comma into globs
          if (typeof frontmatter.applyTo === "string" && frontmatter.applyTo.trim().length > 0) {
            rule.scope = "auto";
            rule.globs = frontmatter.applyTo
              .split(",")
              .map((g: string) => g.trim())
              .filter((g: string) => g.length > 0);
          }

          rules.push(rule);
        } catch (err) {
          warnings.push({
            code: "PARSE_ERROR",
            message: `Failed to parse ${filename}: ${err}`,
            severity: "warn",
          });
        }
      }
    } catch (err) {
      warnings.push({
        code: "PARSE_ERROR",
        message: `Failed to read .github/instructions directory: ${err}`,
        severity: "warn",
      });
    }
  }

  return { rules, warnings };
}

/** Import skills from .github/agents/*.md */
async function importSkills(projectRoot: string): Promise<{ skills: SkillEntry[]; warnings: Warning[] }> {
  const skills: SkillEntry[] = [];
  const warnings: Warning[] = [];

  const agentsDir = path.join(projectRoot, ".github", "agents");
  if (!(await exists(agentsDir))) {
    return { skills, warnings };
  }

  try {
    const entries = await fs.readdir(agentsDir);
    const mdFiles = entries.filter((f) => f.endsWith(".md")).sort();

    for (const filename of mdFiles) {
      const filePath = path.join(agentsDir, filename);
      try {
        const raw = await fs.readFile(filePath, "utf-8");
        const parsed = matter(raw);
        const baseName = filename.replace(/\.md$/, "");
        const frontmatter = parsed.data as Record<string, unknown>;

        const skill: SkillEntry = {
          id: `copilot-agent-${baseName}`,
          name: baseName,
          description: typeof frontmatter.description === "string" ? frontmatter.description : undefined,
          content: parsed.content.trim(),
          userInvocable: true,
          allowedTools: Array.isArray(frontmatter.tools) ? (frontmatter.tools as string[]) : [],
          context: [],
          hooks: [],
          paths: [],
          source: {
            tool: "copilot",
            filePath: `.github/agents/${filename}`,
            originalFormat: "yaml-frontmatter",
          },
        };

        skills.push(skill);
      } catch (err) {
        warnings.push({
          code: "PARSE_ERROR",
          message: `Failed to parse agent ${filename}: ${err}`,
          severity: "warn",
        });
      }
    }
  } catch (err) {
    warnings.push({
      code: "PARSE_ERROR",
      message: `Failed to read .github/agents directory: ${err}`,
      severity: "warn",
    });
  }

  return { skills, warnings };
}

/** Import MCP servers from .github/copilot-mcp.json */
async function importMcp(projectRoot: string): Promise<{ mcpServers: Record<string, McpServerEntry>; warnings: Warning[] }> {
  const mcpServers: Record<string, McpServerEntry> = {};
  const warnings: Warning[] = [];

  const mcpPath = path.join(projectRoot, ".github", "copilot-mcp.json");
  if (!(await exists(mcpPath))) {
    return { mcpServers, warnings };
  }

  try {
    const raw = await fs.readFile(mcpPath, "utf-8");
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const servers = (parsed.mcpServers ?? {}) as Record<string, Record<string, unknown>>;

    for (const [name, entry] of Object.entries(servers)) {
      const server: McpServerEntry = {
        transport: "stdio",
        args: [],
        env: {},
        headers: {},
        tools: [],
        source: {
          tool: "copilot",
          filePath: ".github/copilot-mcp.json",
          originalFormat: "json",
        },
      };

      if (typeof entry.command === "string") {
        server.transport = "stdio";
        server.command = entry.command;
      } else if (typeof entry.url === "string") {
        server.transport = "http";
        server.url = entry.url;
      }

      if (Array.isArray(entry.args)) {
        server.args = entry.args as string[];
      }

      if (entry.env && typeof entry.env === "object") {
        server.env = entry.env as Record<string, string>;
      }

      if (entry.headers && typeof entry.headers === "object") {
        server.headers = entry.headers as Record<string, string>;
      }

      mcpServers[name] = server;
    }
  } catch (err) {
    warnings.push({
      code: "PARSE_ERROR",
      message: `Failed to parse .github/copilot-mcp.json: ${err}`,
      severity: "error",
    });
  }

  return { mcpServers, warnings };
}

/** Detect whether GitHub Copilot config exists in the project */
export async function detect(projectRoot: string): Promise<DetectionResult> {
  const files: string[] = [];

  const globalInstructions = path.join(projectRoot, ".github", "copilot-instructions.md");
  const instructionsDir = path.join(projectRoot, ".github", "instructions");
  const agentsDir = path.join(projectRoot, ".github", "agents");
  const mcpJson = path.join(projectRoot, ".github", "copilot-mcp.json");

  const [hasGlobal, hasInstructions, hasAgents, hasMcp] = await Promise.all([
    exists(globalInstructions),
    exists(instructionsDir),
    exists(agentsDir),
    exists(mcpJson),
  ]);

  if (hasGlobal) files.push(".github/copilot-instructions.md");
  if (hasInstructions) files.push(".github/instructions/");
  if (hasAgents) files.push(".github/agents/");
  if (hasMcp) files.push(".github/copilot-mcp.json");

  const detected = files.length > 0;
  let confidence = 0;
  if (hasGlobal) {
    confidence = 0.9;
  } else if (hasInstructions || hasAgents) {
    confidence = 0.7;
  } else if (hasMcp) {
    confidence = 0.5;
  }

  return { detected, confidence, files };
}

/** Import GitHub Copilot configuration into canonical format */
export async function importConfig(
  projectRoot: string,
  options?: ImportOptions,
): Promise<ImportResult> {
  const config = createEmptyConfig();
  config.provenance = {
    importedFrom: "copilot",
    importedAt: new Date().toISOString(),
    projectRoot,
  };

  const allWarnings: Warning[] = [];
  const features = options?.features;

  // Import rules
  if (!features || features.includes("rules")) {
    const { rules, warnings } = await importRules(projectRoot);
    config.rules = rules;
    allWarnings.push(...warnings);
  }

  // Import skills (agents)
  if (!features || features.includes("skills")) {
    const { skills, warnings } = await importSkills(projectRoot);
    config.skills = skills;
    allWarnings.push(...warnings);
  }

  // Import MCP servers
  if (!features || features.includes("mcp")) {
    const { mcpServers, warnings } = await importMcp(projectRoot);
    config.mcpServers = mcpServers;
    allWarnings.push(...warnings);
  }

  return { config, warnings: allWarnings };
}
