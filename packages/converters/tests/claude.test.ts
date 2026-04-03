import { describe, it, expect } from "vitest";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { claudeConverter } from "../src/claude/index.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const fixtureRoot = path.join(__dirname, "fixtures/claude/input");

describe("Claude Code Converter", () => {
  describe("detect", () => {
    it("detects Claude config in fixture project", async () => {
      const result = await claudeConverter.detect(fixtureRoot);
      expect(result.detected).toBe(true);
      expect(result.confidence).toBeGreaterThanOrEqual(0.9);
      expect(result.files.length).toBeGreaterThan(0);
    });

    it("does not detect in empty directory", async () => {
      const result = await claudeConverter.detect("/tmp/nonexistent-hb-test");
      expect(result.detected).toBe(false);
    });
  });

  describe("import", () => {
    it("imports rules from CLAUDE.md", async () => {
      const { config, warnings } = await claudeConverter.import(fixtureRoot);

      expect(config.version).toBe("1.0");
      expect(config.rules.length).toBe(2);

      const rootRule = config.rules.find((r) => r.id === "claude-rule-root");
      expect(rootRule).toBeDefined();
      expect(rootRule!.scope).toBe("always");
      expect(rootRule!.content).toContain("TypeScript project");
      expect(rootRule!.source?.tool).toBe("claude");
    });

    it("imports scoped rules from .claude/rules/", async () => {
      const { config } = await claudeConverter.import(fixtureRoot);

      const tsRule = config.rules.find((r) => r.id === "claude-rule-typescript");
      expect(tsRule).toBeDefined();
      expect(tsRule!.scope).toBe("auto");
      expect(tsRule!.globs).toEqual(["src/**/*.ts", "src/**/*.tsx"]);
      expect(tsRule!.description).toBe("TypeScript-specific conventions for source files");
    });

    it("imports MCP servers from .mcp.json", async () => {
      const { config } = await claudeConverter.import(fixtureRoot);

      expect(Object.keys(config.mcpServers)).toEqual(["filesystem", "github"]);
      expect(config.mcpServers.filesystem.command).toBe("npx");
      expect(config.mcpServers.filesystem.transport).toBe("stdio");
      expect(config.mcpServers.github.env.GITHUB_TOKEN).toBe("${GITHUB_TOKEN}");
    });
  });

  describe("export", () => {
    it("exports rules back to Claude format", async () => {
      const { config } = await claudeConverter.import(fixtureRoot);
      const { files, warnings } = await claudeConverter.export(config, "/tmp/hb-export-test");

      const claudeMd = files.find((f) => f.relativePath === "CLAUDE.md");
      expect(claudeMd).toBeDefined();
      expect(claudeMd!.content).toContain("TypeScript project");

      const tsRule = files.find((f) => f.relativePath.includes("typescript"));
      expect(tsRule).toBeDefined();
      expect(tsRule!.content).toContain("paths:");

      const mcpJson = files.find((f) => f.relativePath === ".mcp.json");
      expect(mcpJson).toBeDefined();
      const mcp = JSON.parse(mcpJson!.content);
      expect(mcp.mcpServers.filesystem.command).toBe("npx");
    });
  });
});
