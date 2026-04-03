import fs from "fs/promises";
import path from "path";
import matter from "gray-matter";
import type { CanonicalConfig, RuleEntry, McpServerEntry } from "@harnessbridge/schema";
import { createEmptyConfig } from "@harnessbridge/schema";
import type { ImportResult, DetectionResult, ImportOptions, Warning } from "../types.js";

/**
 * Parse a single .mdc rule file into a RuleEntry.
 */
function parseMdcFile(filename: string, raw: string, relPath: string): RuleEntry {
  const { data, content } = matter(raw);
  const nameWithoutExt = filename.replace(/\.mdc$/, "");
  const id = `cursor-rule-${nameWithoutExt}`;

  let scope: RuleEntry["scope"] = "manual";
  const globs: string[] = [];

  if (data.alwaysApply === true) {
    scope = "always";
  } else if (data.globs) {
    scope = "auto";
    const globStr = String(data.globs);
    for (const g of globStr.split(",")) {
      const trimmed = g.trim();
      if (trimmed) globs.push(trimmed);
    }
  }

  return {
    id,
    title: data.description ?? undefined,
    content: content.trim(),
    scope,
    globs,
    paths: [],
    description: data.description ?? undefined,
    priority: 0,
    source: {
      tool: "cursor",
      filePath: relPath,
      originalFormat: "mdc",
    },
  };
}

/**
 * Import rules from .cursor/rules/*.mdc files.
 */
async function importRules(projectRoot: string): Promise<{ rules: RuleEntry[]; warnings: Warning[] }> {
  const rules: RuleEntry[] = [];
  const warnings: Warning[] = [];
  const rulesDir = path.join(projectRoot, ".cursor", "rules");

  // Import .cursor/rules/*.mdc files
  try {
    const entries = await fs.readdir(rulesDir);
    const mdcFiles = entries.filter((f) => f.endsWith(".mdc")).sort();

    for (const file of mdcFiles) {
      try {
        const filePath = path.join(rulesDir, file);
        const raw = await fs.readFile(filePath, "utf-8");
        const relPath = path.join(".cursor", "rules", file);
        rules.push(parseMdcFile(file, raw, relPath));
      } catch {
        warnings.push({
          code: "PARSE_ERROR",
          message: `Failed to parse rule file: .cursor/rules/${file}`,
          severity: "warn",
        });
      }
    }
  } catch {
    // Directory doesn't exist — not an error
  }

  // Import legacy .cursorrules file
  try {
    const legacyPath = path.join(projectRoot, ".cursorrules");
    const raw = await fs.readFile(legacyPath, "utf-8");
    rules.push({
      id: "cursor-rule-legacy",
      content: raw.trim(),
      scope: "always",
      globs: [],
      paths: [],
      priority: 0,
      source: {
        tool: "cursor",
        filePath: ".cursorrules",
        originalFormat: "markdown",
      },
    });
  } catch {
    // File doesn't exist — not an error
  }

  return { rules, warnings };
}

/**
 * Import MCP servers from .cursor/mcp.json.
 */
async function importMcp(projectRoot: string): Promise<{ mcpServers: Record<string, McpServerEntry>; warnings: Warning[] }> {
  const mcpServers: Record<string, McpServerEntry> = {};
  const warnings: Warning[] = [];
  const mcpPath = path.join(projectRoot, ".cursor", "mcp.json");

  try {
    const raw = await fs.readFile(mcpPath, "utf-8");
    const parsed = JSON.parse(raw);
    const servers = parsed.mcpServers ?? {};

    for (const [name, config] of Object.entries<Record<string, unknown>>(servers)) {
      const entry: McpServerEntry = {
        transport: "stdio",
        args: [],
        env: {},
        headers: {},
        tools: [],
        source: {
          tool: "cursor",
          filePath: ".cursor/mcp.json",
          originalFormat: "json",
        },
      };

      if (typeof config.url === "string") {
        entry.transport = "http";
        entry.url = config.url;
      } else {
        if (typeof config.command === "string") entry.command = config.command;
        if (Array.isArray(config.args)) entry.args = config.args as string[];
        if (config.env && typeof config.env === "object") {
          entry.env = config.env as Record<string, string>;
        }
      }

      mcpServers[name] = entry;
    }
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== "ENOENT") {
      warnings.push({
        code: "PARSE_ERROR",
        message: "Failed to parse .cursor/mcp.json",
        severity: "warn",
      });
    }
  }

  return { mcpServers, warnings };
}

/**
 * Detect whether Cursor configuration exists in the project.
 */
export async function detect(projectRoot: string): Promise<DetectionResult> {
  const files: string[] = [];
  let confidence = 0;

  // Check .cursor/rules/ for .mdc files
  try {
    const entries = await fs.readdir(path.join(projectRoot, ".cursor", "rules"));
    const mdcFiles = entries.filter((f) => f.endsWith(".mdc"));
    if (mdcFiles.length > 0) {
      for (const f of mdcFiles) {
        files.push(path.join(".cursor", "rules", f));
      }
      confidence = 0.9;
    }
  } catch {
    // Directory doesn't exist
  }

  // Check .cursorrules
  try {
    await fs.access(path.join(projectRoot, ".cursorrules"));
    files.push(".cursorrules");
    if (confidence < 0.7) confidence = 0.7;
  } catch {
    // File doesn't exist
  }

  // Check .cursor/mcp.json
  try {
    await fs.access(path.join(projectRoot, ".cursor", "mcp.json"));
    files.push(".cursor/mcp.json");
    if (confidence < 0.5) confidence = 0.5;
  } catch {
    // File doesn't exist
  }

  return {
    detected: files.length > 0,
    confidence,
    files,
  };
}

/**
 * Import Cursor configuration into canonical format.
 */
export async function importConfig(projectRoot: string, options?: ImportOptions): Promise<ImportResult> {
  const config = createEmptyConfig();
  config.provenance = {
    importedFrom: "cursor",
    importedAt: new Date().toISOString(),
    projectRoot,
  };

  const warnings: Warning[] = [];
  const features = options?.features;

  if (!features || features.includes("rules")) {
    const result = await importRules(projectRoot);
    config.rules = result.rules;
    warnings.push(...result.warnings);
  }

  if (!features || features.includes("mcp")) {
    const result = await importMcp(projectRoot);
    config.mcpServers = result.mcpServers;
    warnings.push(...result.warnings);
  }

  return { config, warnings };
}
