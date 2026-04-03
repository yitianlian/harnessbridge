import { describe, it, expect } from "vitest";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { opencodeConverter } from "../src/opencode/index.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const fixtureRoot = path.join(__dirname, "fixtures/opencode/input");

describe("OpenCode Converter", () => {
  describe("detect", () => {
    it("detects OpenCode config in fixture project", async () => {
      const result = await opencodeConverter.detect(fixtureRoot);
      expect(result.detected).toBe(true);
      expect(result.confidence).toBeGreaterThanOrEqual(0.8);
    });

    it("does not detect in empty directory", async () => {
      const result = await opencodeConverter.detect("/tmp/nonexistent-hb-test");
      expect(result.detected).toBe(false);
    });
  });

  describe("import", () => {
    it("imports opencode.md as always-scope rule", async () => {
      const { config } = await opencodeConverter.import(fixtureRoot);

      const rule = config.rules.find((r) => r.id === "opencode-rule-opencode");
      expect(rule).toBeDefined();
      expect(rule!.scope).toBe("always");
      expect(rule!.content).toContain("TypeScript project");
      expect(rule!.source?.tool).toBe("opencode");
    });

    it("imports custom commands as manual-scope rules", async () => {
      const { config } = await opencodeConverter.import(fixtureRoot);

      const cmd = config.rules.find((r) => r.id === "opencode-cmd-deploy");
      expect(cmd).toBeDefined();
      expect(cmd!.scope).toBe("manual");
      expect(cmd!.content).toContain("deployment pipeline");
    });

    it("imports MCP servers from .opencode.json", async () => {
      const { config } = await opencodeConverter.import(fixtureRoot);

      expect(Object.keys(config.mcpServers)).toContain("filesystem");
      expect(Object.keys(config.mcpServers)).toContain("remote-api");

      expect(config.mcpServers.filesystem.transport).toBe("stdio");
      expect(config.mcpServers.filesystem.command).toBe("npx");

      expect(config.mcpServers["remote-api"].transport).toBe("sse");
      expect(config.mcpServers["remote-api"].url).toBe("https://api.example.com/mcp");
    });
  });

  describe("export", () => {
    it("exports rules to opencode.md", async () => {
      const { config } = await opencodeConverter.import(fixtureRoot);
      const { files } = await opencodeConverter.export(config, "/tmp/test");

      const mainFile = files.find((f) => f.relativePath === "opencode.md");
      expect(mainFile).toBeDefined();
      expect(mainFile!.content).toContain("TypeScript project");
    });

    it("exports manual rules as commands", async () => {
      const { config } = await opencodeConverter.import(fixtureRoot);
      const { files } = await opencodeConverter.export(config, "/tmp/test");

      const cmdFile = files.find((f) => f.relativePath.includes(".opencode/commands/"));
      expect(cmdFile).toBeDefined();
      expect(cmdFile!.content).toContain("deployment pipeline");
    });

    it("exports MCP to .opencode.json", async () => {
      const { config } = await opencodeConverter.import(fixtureRoot);
      const { files } = await opencodeConverter.export(config, "/tmp/test");

      const configFile = files.find((f) => f.relativePath === ".opencode.json");
      expect(configFile).toBeDefined();
      const parsed = JSON.parse(configFile!.content);
      expect(parsed.mcpServers.filesystem.type).toBe("stdio");
      expect(parsed.mcpServers["remote-api"].type).toBe("sse");
    });

    it("warns about unsupported features", async () => {
      const config = {
        version: "1.0" as const,
        rules: [],
        skills: [{ id: "s1", name: "test", content: "test", userInvocable: true, allowedTools: [], context: [], hooks: [], paths: [] }],
        hooks: [],
        memory: [],
        mcpServers: {},
        extensions: {},
      };
      const { warnings } = await opencodeConverter.export(config, "/tmp/test");
      expect(warnings.some((w) => w.feature === "skills")).toBe(true);
    });
  });
});
