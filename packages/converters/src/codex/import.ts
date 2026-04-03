import * as fs from "fs/promises";
import * as path from "path";
import matter from "gray-matter";
import type {
  CanonicalConfig,
  RuleEntry,
  SkillEntry,
  McpServerEntry,
  PermissionConfig,
} from "@harnessbridge/schema";
import { createEmptyConfig } from "@harnessbridge/schema";
import type {
  ImportResult,
  DetectionResult,
  ImportOptions,
  Warning,
} from "../types.js";

async function exists(p: string): Promise<boolean> {
  try {
    await fs.access(p);
    return true;
  } catch {
    return false;
  }
}

/** Parse a TOML-like config for MCP servers and permissions.
 *  Uses a simplified parser — full TOML parsing would need a dep. */
function parseConfigToml(raw: string): Record<string, unknown> {
  // Simple JSON-ish extraction from TOML for the fields we care about.
  // For MVP, we parse the mcpServers and permissions sections.
  // A proper TOML parser should be added later.
  try {
    // Try to extract mcp_servers sections
    const result: Record<string, unknown> = {};
    const mcpServers: Record<string, Record<string, unknown>> = {};
    const permissions: Record<string, unknown> = {};

    // Extract inline instructions
    const instrMatch = raw.match(/^instructions\s*=\s*"([^"]*)"/m);
    if (instrMatch) {
      result.instructions = instrMatch[1];
    }

    // Parse TOML line-by-line for mcp_servers sections
    const lines = raw.split("\n");
    let currentSection = "";
    let currentServerName = "";
    let currentServer: Record<string, unknown> = {};

    const flushServer = () => {
      if (currentServerName) {
        mcpServers[currentServerName] = currentServer;
      }
    };

    for (const line of lines) {
      const trimmed = line.trim();

      // Section header: [mcp_servers.name]
      const sectionMatch = trimmed.match(/^\[([^\]]+)\]$/);
      if (sectionMatch) {
        flushServer();
        currentSection = sectionMatch[1];
        const mcpMatch = currentSection.match(/^mcp_servers\.(.+)$/);
        if (mcpMatch) {
          currentServerName = mcpMatch[1];
          currentServer = {};
        } else {
          currentServerName = "";
          currentServer = {};
        }
        continue;
      }

      if (!currentServerName) continue;
      if (!trimmed || trimmed.startsWith("#")) continue;

      // Key = value
      const kvMatch = trimmed.match(/^(\w+)\s*=\s*(.+)$/);
      if (!kvMatch) continue;

      const key = kvMatch[1];
      let val = kvMatch[2].trim();

      if (val.startsWith('"') && val.endsWith('"')) {
        currentServer[key] = val.slice(1, -1);
      } else if (val.startsWith('[')) {
        // Array value — collect until closing ]
        try {
          currentServer[key] = JSON.parse(val.replace(/'/g, '"'));
        } catch {
          currentServer[key] = val;
        }
      } else if (val.startsWith('{')) {
        // Inline table: { KEY = "value", KEY2 = "value2" }
        const pairs: Record<string, string> = {};
        const pairRegex = /(\w+)\s*=\s*"([^"]*)"/g;
        let pm;
        while ((pm = pairRegex.exec(val)) !== null) {
          pairs[pm[1]] = pm[2];
        }
        currentServer[key] = pairs;
      } else if (val === "true" || val === "false") {
        currentServer[key] = val === "true";
      } else if (!isNaN(Number(val))) {
        currentServer[key] = Number(val);
      } else {
        currentServer[key] = val;
      }
    }
    flushServer();

    result.mcpServers = mcpServers;

    // Extract permissions blocks: [permissions.name.filesystem]
    const permRegex = /\[permissions\.([^\].]+)\.filesystem\]\s*\n((?:[^\[]*(?:\n|$))*)/g;
    let match;
    while ((match = permRegex.exec(raw)) !== null) {
      const block = match[2];
      const kvRegex = /^"([^"]+)"\s*=\s*"([^"]+)"$/gm;
      let kv;
      while ((kv = kvRegex.exec(block)) !== null) {
        if (kv[2] === 'read-write') {
          if (!permissions.allow) (permissions as Record<string, string[]>).allow = [];
          (permissions as Record<string, string[]>).allow.push(`Edit(${kv[1]}/**)`);
        }
      }
    }
    if (Object.keys(permissions).length > 0) {
      result.permissions = permissions;
    }

    return result;
  } catch {
    return {};
  }
}

/** Import rules from AGENTS.md files */
async function importRules(projectRoot: string): Promise<{ rules: RuleEntry[]; warnings: Warning[] }> {
  const rules: RuleEntry[] = [];
  const warnings: Warning[] = [];

  // Check AGENTS.override.md first, then AGENTS.md
  for (const filename of ["AGENTS.override.md", "AGENTS.md"]) {
    const filePath = path.join(projectRoot, filename);
    if (await exists(filePath)) {
      try {
        const content = await fs.readFile(filePath, "utf-8");
        const isOverride = filename.includes("override");
        rules.push({
          id: isOverride ? "codex-rule-override" : "codex-rule-agents",
          title: filename,
          content: content.trim(),
          scope: "always",
          globs: [],
          paths: [],
          priority: isOverride ? 10 : 0,
          source: {
            tool: "codex",
            filePath: filename,
            originalFormat: "markdown",
          },
        });
      } catch (err) {
        warnings.push({
          code: "PARSE_ERROR",
          message: `Failed to read ${filename}: ${err}`,
          severity: "error",
        });
      }
    }
  }

  // Check config.toml for inline instructions
  const configPath = path.join(projectRoot, ".codex", "config.toml");
  if (await exists(configPath)) {
    try {
      const raw = await fs.readFile(configPath, "utf-8");
      const parsed = parseConfigToml(raw);
      if (typeof parsed.instructions === "string" && parsed.instructions.trim()) {
        rules.push({
          id: "codex-rule-inline",
          title: "Inline Instructions (config.toml)",
          content: parsed.instructions as string,
          scope: "always",
          globs: [],
          paths: [],
          priority: 5,
          source: {
            tool: "codex",
            filePath: ".codex/config.toml",
            originalFormat: "toml",
          },
        });
      }
    } catch {
      // config.toml parse failure is non-fatal for rules
    }
  }

  return { rules, warnings };
}

/** Import skills from ~/.codex/skills/ or project skills */
async function importSkills(projectRoot: string): Promise<{ skills: SkillEntry[]; warnings: Warning[] }> {
  const skills: SkillEntry[] = [];
  const warnings: Warning[] = [];

  // Check project-level .codex/skills/ directory
  const skillsDir = path.join(projectRoot, ".codex", "skills");
  if (!(await exists(skillsDir))) return { skills, warnings };

  try {
    const entries = await fs.readdir(skillsDir);
    for (const entry of entries.sort()) {
      const skillMd = path.join(skillsDir, entry, "SKILL.md");
      if (!(await exists(skillMd))) continue;

      try {
        const raw = await fs.readFile(skillMd, "utf-8");
        const parsed = matter(raw);
        const fm = parsed.data as Record<string, unknown>;

        skills.push({
          id: `codex-skill-${entry}`,
          name: typeof fm.name === "string" ? fm.name : entry,
          description: typeof fm.description === "string" ? fm.description : undefined,
          content: parsed.content.trim(),
          userInvocable: fm["user-invocable"] !== false,
          allowedTools: Array.isArray(fm["allowed-tools"]) ? (fm["allowed-tools"] as string[]) : [],
          model: typeof fm.model === "string" ? fm.model : undefined,
          context: [],
          hooks: [],
          paths: [],
          source: {
            tool: "codex",
            filePath: `.codex/skills/${entry}/SKILL.md`,
            originalFormat: "yaml-frontmatter",
          },
        });
      } catch (err) {
        warnings.push({
          code: "PARSE_ERROR",
          message: `Failed to parse skill ${entry}: ${err}`,
          severity: "warn",
        });
      }
    }
  } catch (err) {
    warnings.push({
      code: "PARSE_ERROR",
      message: `Failed to read skills directory: ${err}`,
      severity: "warn",
    });
  }

  return { skills, warnings };
}

/** Import MCP servers from .codex/config.toml */
async function importMcp(projectRoot: string): Promise<{ mcpServers: Record<string, McpServerEntry>; warnings: Warning[] }> {
  const mcpServers: Record<string, McpServerEntry> = {};
  const warnings: Warning[] = [];

  const configPath = path.join(projectRoot, ".codex", "config.toml");
  if (!(await exists(configPath))) return { mcpServers, warnings };

  try {
    const raw = await fs.readFile(configPath, "utf-8");
    const parsed = parseConfigToml(raw);
    const servers = (parsed.mcpServers ?? {}) as Record<string, Record<string, unknown>>;

    for (const [name, entry] of Object.entries(servers)) {
      const server: McpServerEntry = {
        transport: "stdio",
        args: [],
        env: {},
        headers: {},
        tools: [],
        source: {
          tool: "codex",
          filePath: ".codex/config.toml",
          originalFormat: "toml",
        },
      };

      if (typeof entry.url === "string") {
        server.transport = "http";
        server.url = entry.url;
      } else if (typeof entry.command === "string") {
        server.transport = "stdio";
        server.command = entry.command;
      }

      if (Array.isArray(entry.args)) {
        server.args = entry.args as string[];
      }

      if (entry.env && typeof entry.env === "object" && !Array.isArray(entry.env)) {
        server.env = entry.env as Record<string, string>;
      }

      if (entry.http_headers && typeof entry.http_headers === "object") {
        server.headers = entry.http_headers as Record<string, string>;
      }

      mcpServers[name] = server;
    }
  } catch (err) {
    warnings.push({
      code: "PARSE_ERROR",
      message: `Failed to parse .codex/config.toml for MCP: ${err}`,
      severity: "error",
    });
  }

  return { mcpServers, warnings };
}

/** Detect whether Codex CLI config exists in the project */
export async function detect(projectRoot: string): Promise<DetectionResult> {
  const files: string[] = [];

  const [hasAgents, hasOverride, hasCodexDir, hasConfig] = await Promise.all([
    exists(path.join(projectRoot, "AGENTS.md")),
    exists(path.join(projectRoot, "AGENTS.override.md")),
    exists(path.join(projectRoot, ".codex")),
    exists(path.join(projectRoot, ".codex", "config.toml")),
  ]);

  if (hasAgents) files.push("AGENTS.md");
  if (hasOverride) files.push("AGENTS.override.md");
  if (hasCodexDir) files.push(".codex/");
  if (hasConfig) files.push(".codex/config.toml");

  const detected = files.length > 0;
  let confidence = 0;
  if (hasAgents || hasOverride) confidence = 0.9;
  else if (hasConfig) confidence = 0.8;
  else if (hasCodexDir) confidence = 0.6;

  return { detected, confidence, files };
}

/** Import Codex CLI configuration into canonical format */
export async function importConfig(
  projectRoot: string,
  options?: ImportOptions,
): Promise<ImportResult> {
  const config = createEmptyConfig();
  config.provenance = {
    importedFrom: "codex",
    importedAt: new Date().toISOString(),
    projectRoot,
  };

  const allWarnings: Warning[] = [];
  const features = options?.features;

  if (!features || features.includes("rules")) {
    const { rules, warnings } = await importRules(projectRoot);
    config.rules = rules;
    allWarnings.push(...warnings);
  }

  if (!features || features.includes("skills")) {
    const { skills, warnings } = await importSkills(projectRoot);
    config.skills = skills;
    allWarnings.push(...warnings);
  }

  if (!features || features.includes("mcp")) {
    const { mcpServers, warnings } = await importMcp(projectRoot);
    config.mcpServers = mcpServers;
    allWarnings.push(...warnings);
  }

  return { config, warnings: allWarnings };
}
