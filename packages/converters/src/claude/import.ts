import * as fs from "fs/promises";
import * as path from "path";
import matter from "gray-matter";
import type {
  CanonicalConfig,
  RuleEntry,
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

/** Import rules from Claude Code config files */
async function importRules(projectRoot: string): Promise<{ rules: RuleEntry[]; warnings: Warning[] }> {
  const rules: RuleEntry[] = [];
  const warnings: Warning[] = [];

  // 1. Root CLAUDE.md → always-scope rule
  const rootClaudeMd = path.join(projectRoot, "CLAUDE.md");
  if (await exists(rootClaudeMd)) {
    try {
      const content = await fs.readFile(rootClaudeMd, "utf-8");
      rules.push({
        id: "claude-rule-root",
        content,
        scope: "always",
        globs: [],
        paths: [],
        priority: 0,
        source: {
          tool: "claude",
          filePath: "CLAUDE.md",
          originalFormat: "markdown",
        },
      });
    } catch (err) {
      warnings.push({
        code: "PARSE_ERROR",
        message: `Failed to read CLAUDE.md: ${err}`,
        severity: "error",
      });
    }
  }

  // 2. .claude/CLAUDE.md → another always-scope rule
  const dotClaudeMd = path.join(projectRoot, ".claude", "CLAUDE.md");
  if (await exists(dotClaudeMd)) {
    try {
      const content = await fs.readFile(dotClaudeMd, "utf-8");
      rules.push({
        id: "claude-rule-dotclaude",
        content,
        scope: "always",
        globs: [],
        paths: [],
        priority: 0,
        source: {
          tool: "claude",
          filePath: ".claude/CLAUDE.md",
          originalFormat: "markdown",
        },
      });
    } catch (err) {
      warnings.push({
        code: "PARSE_ERROR",
        message: `Failed to read .claude/CLAUDE.md: ${err}`,
        severity: "error",
      });
    }
  }

  // 3. .claude/rules/*.md → one RuleEntry per file with frontmatter parsing
  const rulesDir = path.join(projectRoot, ".claude", "rules");
  if (await exists(rulesDir)) {
    try {
      const entries = await fs.readdir(rulesDir);
      const mdFiles = entries.filter((f) => f.endsWith(".md")).sort();

      for (const filename of mdFiles) {
        const filePath = path.join(rulesDir, filename);
        try {
          const raw = await fs.readFile(filePath, "utf-8");
          const parsed = matter(raw);
          const baseName = filename.replace(/\.md$/, "");
          const frontmatter = parsed.data as Record<string, unknown>;

          const rule: RuleEntry = {
            id: `claude-rule-${baseName}`,
            content: parsed.content.trim(),
            scope: "always",
            globs: [],
            paths: [],
            priority: 0,
            source: {
              tool: "claude",
              filePath: `.claude/rules/${filename}`,
              originalFormat: "yaml-frontmatter",
            },
          };

          // If frontmatter has paths, set scope to "auto" and copy to globs
          if (Array.isArray(frontmatter.paths) && frontmatter.paths.length > 0) {
            rule.scope = "auto";
            rule.globs = frontmatter.paths as string[];
          }

          if (typeof frontmatter.description === "string") {
            rule.description = frontmatter.description;
          }

          if (typeof frontmatter.title === "string") {
            rule.title = frontmatter.title;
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
        message: `Failed to read .claude/rules directory: ${err}`,
        severity: "warn",
      });
    }
  }

  return { rules, warnings };
}

/** Import MCP servers from .mcp.json */
async function importMcp(projectRoot: string): Promise<{ mcpServers: Record<string, McpServerEntry>; warnings: Warning[] }> {
  const mcpServers: Record<string, McpServerEntry> = {};
  const warnings: Warning[] = [];

  const mcpPath = path.join(projectRoot, ".mcp.json");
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
          tool: "claude",
          filePath: ".mcp.json",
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
      message: `Failed to parse .mcp.json: ${err}`,
      severity: "error",
    });
  }

  return { mcpServers, warnings };
}

/** Detect whether Claude Code config exists in the project */
export async function detect(projectRoot: string): Promise<DetectionResult> {
  const files: string[] = [];

  const rootClaudeMd = path.join(projectRoot, "CLAUDE.md");
  const dotClaudeDir = path.join(projectRoot, ".claude");
  const mcpJson = path.join(projectRoot, ".mcp.json");

  const [hasClaudeMd, hasDotClaude, hasMcpJson] = await Promise.all([
    exists(rootClaudeMd),
    exists(dotClaudeDir),
    exists(mcpJson),
  ]);

  if (hasClaudeMd) files.push("CLAUDE.md");
  if (hasDotClaude) files.push(".claude/");
  if (hasMcpJson) files.push(".mcp.json");

  const detected = files.length > 0;
  let confidence = 0;
  if (hasClaudeMd) {
    confidence = 0.9;
  } else if (hasMcpJson) {
    confidence = 0.5;
  } else if (hasDotClaude) {
    confidence = 0.7;
  }

  return { detected, confidence, files };
}

/** Import Claude Code configuration into canonical format */
export async function importConfig(
  projectRoot: string,
  options?: ImportOptions,
): Promise<ImportResult> {
  const config = createEmptyConfig();
  config.provenance = {
    importedFrom: "claude",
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

  // Import MCP servers
  if (!features || features.includes("mcp")) {
    const { mcpServers, warnings } = await importMcp(projectRoot);
    config.mcpServers = mcpServers;
    allWarnings.push(...warnings);
  }

  return { config, warnings: allWarnings };
}
