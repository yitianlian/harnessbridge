import { describe, it, expect } from "vitest";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { cursorConverter } from "../src/cursor/index.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const fixtureRoot = path.join(__dirname, "fixtures/cursor/input");

describe("Cursor Converter", () => {
  describe("detect", () => {
    it("detects Cursor config in fixture project", async () => {
      const result = await cursorConverter.detect(fixtureRoot);
      expect(result.detected).toBe(true);
      expect(result.confidence).toBeGreaterThanOrEqual(0.7);
    });
  });

  describe("import", () => {
    it("imports rules from .cursor/rules/*.mdc", async () => {
      const { config } = await cursorConverter.import(fixtureRoot);

      expect(config.rules.length).toBe(2);

      const general = config.rules.find((r) => r.id === "cursor-rule-general");
      expect(general).toBeDefined();
      expect(general!.scope).toBe("always");
      expect(general!.description).toBe("General project conventions");

      const ts = config.rules.find((r) => r.id === "cursor-rule-typescript");
      expect(ts).toBeDefined();
      expect(ts!.scope).toBe("auto");
      expect(ts!.globs).toContain("src/**/*.ts");
    });

    it("imports MCP servers", async () => {
      const { config } = await cursorConverter.import(fixtureRoot);
      expect(config.mcpServers.filesystem).toBeDefined();
      expect(config.mcpServers.filesystem.command).toBe("npx");
    });
  });

  describe("export", () => {
    it("exports rules as .mdc files", async () => {
      const { config } = await cursorConverter.import(fixtureRoot);
      const { files } = await cursorConverter.export(config, "/tmp/hb-cursor-test");

      const mdcFiles = files.filter((f) => f.relativePath.endsWith(".mdc"));
      expect(mdcFiles.length).toBe(2);

      const alwaysFile = mdcFiles.find((f) => f.content.includes("alwaysApply: true"));
      expect(alwaysFile).toBeDefined();

      const scopedFile = mdcFiles.find((f) => f.content.includes("alwaysApply: false"));
      expect(scopedFile).toBeDefined();
      expect(scopedFile!.content).toContain("globs:");
    });

    it("warns about unsupported features", async () => {
      const config = {
        version: "1.0" as const,
        rules: [],
        skills: [{ id: "s1", name: "test", content: "test", userInvocable: true, allowedTools: [], context: [], hooks: [], paths: [] }],
        hooks: [{ id: "h1", event: "tool:pre" as const, handler: { type: "command" as const, command: "echo hi" }, fileGlobs: [] }],
        memory: [],
        mcpServers: {},
        extensions: {},
      };
      const { warnings } = await cursorConverter.export(config, "/tmp/test");
      const featureWarnings = warnings.filter((w) => w.code === "UNSUPPORTED_FEATURE");
      expect(featureWarnings.length).toBeGreaterThanOrEqual(2);
    });
  });
});
