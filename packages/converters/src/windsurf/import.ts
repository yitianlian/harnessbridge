import { readFile, access } from "fs/promises";
import { join } from "path";
import type { CanonicalConfig, RuleEntry } from "@harnessbridge/schema";
import type { ImportResult, DetectionResult } from "../types.js";

const WINDSURFRULES_FILE = ".windsurfrules";

export async function detectWindsurf(projectRoot: string): Promise<DetectionResult> {
  const filePath = join(projectRoot, WINDSURFRULES_FILE);
  try {
    await access(filePath);
    return { detected: true, confidence: 0.9, files: [WINDSURFRULES_FILE] };
  } catch {
    return { detected: false, confidence: 0, files: [] };
  }
}

export async function importWindsurf(projectRoot: string): Promise<ImportResult> {
  const filePath = join(projectRoot, WINDSURFRULES_FILE);
  const warnings: ImportResult["warnings"] = [];

  let content: string;
  try {
    content = await readFile(filePath, "utf-8");
  } catch {
    return {
      config: {
        version: "1.0",
        rules: [],
        skills: [],
        hooks: [],
        memory: [],
        mcpServers: {},
        extensions: {},
      },
      warnings: [
        {
          code: "MISSING_FILE",
          message: `${WINDSURFRULES_FILE} not found`,
          severity: "warn",
        },
      ],
    };
  }

  const rule: RuleEntry = {
    id: "windsurf-rule-main",
    content,
    scope: "always",
    globs: [],
    paths: [],
    priority: 0,
    source: { tool: "windsurf", originalPath: WINDSURFRULES_FILE },
  };

  const config: CanonicalConfig = {
    version: "1.0",
    rules: [rule],
    skills: [],
    hooks: [],
    memory: [],
    mcpServers: {},
    extensions: {},
  };

  return { config, warnings };
}
