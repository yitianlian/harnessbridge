import { describe, it, expect } from "vitest";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { codexConverter } from "../src/codex/index.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const fixtureRoot = path.join(__dirname, "fixtures/codex/input");

describe("Codex CLI Converter", () => {
  describe("detect", () => {
    it("detects Codex config in fixture project", async () => {
      const result = await codexConverter.detect(fixtureRoot);
      expect(result.detected).toBe(true);
      expect(result.confidence).toBeGreaterThanOrEqual(0.8);
      expect(result.files).toContain("AGENTS.md");
    });

    it("does not detect in empty directory", async () => {
      const result = await codexConverter.detect("/tmp/nonexistent-hb-test");
      expect(result.detected).toBe(false);
    });
  });

  describe("import", () => {
    it("imports AGENTS.md as always-scope rule", async () => {
      const { config } = await codexConverter.import(fixtureRoot);

      const rule = config.rules.find((r) => r.id === "codex-rule-agents");
      expect(rule).toBeDefined();
      expect(rule!.scope).toBe("always");
      expect(rule!.content).toContain("TypeScript project");
      expect(rule!.source?.tool).toBe("codex");
    });

    it("imports inline instructions from config.toml", async () => {
      const { config } = await codexConverter.import(fixtureRoot);

      const inline = config.rules.find((r) => r.id === "codex-rule-inline");
      expect(inline).toBeDefined();
      expect(inline!.content).toContain("English");
    });

    it("imports MCP servers from config.toml", async () => {
      const { config } = await codexConverter.import(fixtureRoot);

      expect(Object.keys(config.mcpServers)).toContain("filesystem");
      expect(Object.keys(config.mcpServers)).toContain("github");
      expect(config.mcpServers.filesystem.command).toBe("npx");
      expect(config.mcpServers.filesystem.transport).toBe("stdio");
      expect(config.mcpServers.github.env.GITHUB_TOKEN).toBe("token123");
    });

    it("imports skills from .codex/skills/", async () => {
      const { config } = await codexConverter.import(fixtureRoot);

      expect(config.skills.length).toBe(1);
      const skill = config.skills[0];
      expect(skill.name).toBe("my-reviewer");
      expect(skill.description!.toLowerCase()).toContain("code review");
      expect(skill.allowedTools).toContain("Read");
      expect(skill.content).toContain("error handling");
    });
  });

  describe("export", () => {
    it("exports rules to AGENTS.md", async () => {
      const { config } = await codexConverter.import(fixtureRoot);
      const { files } = await codexConverter.export(config, "/tmp/test");

      const agentsMd = files.find((f) => f.relativePath === "AGENTS.md");
      expect(agentsMd).toBeDefined();
      expect(agentsMd!.content).toContain("TypeScript project");
    });

    it("exports skills to .codex/skills/", async () => {
      const { config } = await codexConverter.import(fixtureRoot);
      const { files } = await codexConverter.export(config, "/tmp/test");

      const skillFile = files.find((f) => f.relativePath.includes("skills/"));
      expect(skillFile).toBeDefined();
      expect(skillFile!.content).toContain("name: my-reviewer");
      expect(skillFile!.content).toContain("allowed-tools:");
    });

    it("exports MCP to .codex/config.toml", async () => {
      const { config } = await codexConverter.import(fixtureRoot);
      const { files } = await codexConverter.export(config, "/tmp/test");

      const toml = files.find((f) => f.relativePath === ".codex/config.toml");
      expect(toml).toBeDefined();
      expect(toml!.content).toContain("[mcp_servers.filesystem]");
      expect(toml!.content).toContain('command = "npx"');
    });

    it("warns about unsupported hooks", async () => {
      const config = {
        version: "1.0" as const,
        rules: [],
        skills: [],
        hooks: [{ id: "h1", event: "tool:pre" as const, handler: { type: "command" as const, command: "echo" }, fileGlobs: [] }],
        memory: [],
        mcpServers: {},
        extensions: {},
      };
      const { warnings } = await codexConverter.export(config, "/tmp/test");
      expect(warnings.some((w) => w.feature === "hooks")).toBe(true);
    });
  });
});
