import * as fs from "fs/promises";
import * as path from "path";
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

async function exists(p: string): Promise<boolean> {
  try {
    await fs.access(p);
    return true;
  } catch {
    return false;
  }
}

/** Known instruction file names that OpenCode auto-loads via contextPaths */
const OPENCODE_INSTRUCTION_FILES = [
  "opencode.md",
  "OpenCode.md",
  "OPENCODE.md",
  "opencode.local.md",
  "OpenCode.local.md",
  "OPENCODE.local.md",
];

/** Import rules from OpenCode context files */
async function importRules(projectRoot: string): Promise<{ rules: RuleEntry[]; warnings: Warning[] }> {
  const rules: RuleEntry[] = [];
  const warnings: Warning[] = [];
  const seenInodes = new Set<number | bigint>();

  // Read all known instruction files, dedup by inode (handles case-insensitive FS)
  for (const filename of OPENCODE_INSTRUCTION_FILES) {
    const filePath = path.join(projectRoot, filename);
    if (await exists(filePath)) {
      try {
        const stat = await fs.stat(filePath);
        if (seenInodes.has(stat.ino)) continue;
        seenInodes.add(stat.ino);

        const content = await fs.readFile(filePath, "utf-8");
        const baseName = filename.replace(/\.md$/, "").replace(/\./g, "-").toLowerCase();
        rules.push({
          id: `opencode-rule-${baseName}`,
          title: filename,
          content: content.trim(),
          scope: "always",
          globs: [],
          paths: [],
          priority: 0,
          source: {
            tool: "opencode",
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

  // Also check .opencode/commands/*.md as project commands → rules with scope "manual"
  const commandsDir = path.join(projectRoot, ".opencode", "commands");
  if (await exists(commandsDir)) {
    try {
      const entries = await fs.readdir(commandsDir, { recursive: true });
      const mdFiles = (entries as string[]).filter((f) => f.endsWith(".md")).sort();

      for (const filename of mdFiles) {
        const filePath = path.join(commandsDir, filename);
        try {
          const stat = await fs.stat(filePath);
          if (!stat.isFile()) continue;

          const content = await fs.readFile(filePath, "utf-8");
          const baseName = filename.replace(/\.md$/, "").replace(/[/\\]/g, "-").toLowerCase();
          rules.push({
            id: `opencode-cmd-${baseName}`,
            title: `project:${filename.replace(/\.md$/, "").replace(/[/\\]/g, ":")}`,
            content: content.trim(),
            scope: "manual",
            globs: [],
            paths: [],
            priority: 0,
            source: {
              tool: "opencode",
              filePath: `.opencode/commands/${filename}`,
              originalFormat: "markdown",
            },
          });
        } catch (err) {
          warnings.push({
            code: "PARSE_ERROR",
            message: `Failed to parse command ${filename}: ${err}`,
            severity: "warn",
          });
        }
      }
    } catch (err) {
      warnings.push({
        code: "PARSE_ERROR",
        message: `Failed to read .opencode/commands directory: ${err}`,
        severity: "warn",
      });
    }
  }

  return { rules, warnings };
}

/** Import MCP servers from .opencode.json */
async function importMcp(projectRoot: string): Promise<{ mcpServers: Record<string, McpServerEntry>; warnings: Warning[] }> {
  const mcpServers: Record<string, McpServerEntry> = {};
  const warnings: Warning[] = [];

  const configPath = path.join(projectRoot, ".opencode.json");
  if (!(await exists(configPath))) {
    return { mcpServers, warnings };
  }

  try {
    const raw = await fs.readFile(configPath, "utf-8");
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
          tool: "opencode",
          filePath: ".opencode.json",
          originalFormat: "json",
        },
      };

      const type = typeof entry.type === "string" ? entry.type : "stdio";
      if (type === "sse" && typeof entry.url === "string") {
        server.transport = "sse";
        server.url = entry.url;
      } else if (typeof entry.command === "string") {
        server.transport = "stdio";
        server.command = entry.command;
      } else if (typeof entry.url === "string") {
        server.transport = "http";
        server.url = entry.url;
      }

      if (Array.isArray(entry.args)) {
        server.args = entry.args as string[];
      }

      // OpenCode uses env as array ["KEY=VALUE"] or object
      if (Array.isArray(entry.env)) {
        for (const item of entry.env) {
          if (typeof item === "string") {
            const eqIdx = item.indexOf("=");
            if (eqIdx > 0) {
              server.env[item.slice(0, eqIdx)] = item.slice(eqIdx + 1);
            }
          }
        }
      } else if (entry.env && typeof entry.env === "object") {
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
      message: `Failed to parse .opencode.json: ${err}`,
      severity: "error",
    });
  }

  return { mcpServers, warnings };
}

/** Detect whether OpenCode config exists in the project */
export async function detect(projectRoot: string): Promise<DetectionResult> {
  const files: string[] = [];

  const configJson = path.join(projectRoot, ".opencode.json");
  const opencodeDir = path.join(projectRoot, ".opencode");

  const checks = await Promise.all([
    exists(configJson),
    exists(opencodeDir),
    ...OPENCODE_INSTRUCTION_FILES.map((f) => exists(path.join(projectRoot, f))),
  ]);

  const hasConfig = checks[0];
  const hasDir = checks[1];
  const hasInstructions = checks.slice(2).some(Boolean);

  if (hasConfig) files.push(".opencode.json");
  if (hasDir) files.push(".opencode/");
  for (let i = 0; i < OPENCODE_INSTRUCTION_FILES.length; i++) {
    if (checks[i + 2]) files.push(OPENCODE_INSTRUCTION_FILES[i]);
  }

  const detected = files.length > 0;
  let confidence = 0;
  if (hasConfig) confidence = 0.9;
  else if (hasInstructions) confidence = 0.8;
  else if (hasDir) confidence = 0.6;

  return { detected, confidence, files };
}

/** Import OpenCode configuration into canonical format */
export async function importConfig(
  projectRoot: string,
  options?: ImportOptions,
): Promise<ImportResult> {
  const config = createEmptyConfig();
  config.provenance = {
    importedFrom: "opencode",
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

  if (!features || features.includes("mcp")) {
    const { mcpServers, warnings } = await importMcp(projectRoot);
    config.mcpServers = mcpServers;
    allWarnings.push(...warnings);
  }

  return { config, warnings: allWarnings };
}
