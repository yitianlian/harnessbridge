import { describe, it, expect } from "vitest";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { copilotConverter } from "../src/copilot/index.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const fixtureRoot = path.join(__dirname, "fixtures/copilot/input");

describe("GitHub Copilot Converter", () => {
  describe("detect", () => {
    it("detects Copilot config in fixture project", async () => {
      const result = await copilotConverter.detect(fixtureRoot);
      expect(result.detected).toBe(true);
      expect(result.confidence).toBeGreaterThanOrEqual(0.9);
    });

    it("does not detect in empty directory", async () => {
      const result = await copilotConverter.detect("/tmp/nonexistent-hb-test");
      expect(result.detected).toBe(false);
    });
  });

  describe("import", () => {
    it("imports global instructions", async () => {
      const { config } = await copilotConverter.import(fixtureRoot);

      const global = config.rules.find((r) => r.id === "copilot-rule-global");
      expect(global).toBeDefined();
      expect(global!.scope).toBe("always");
      expect(global!.content).toContain("TypeScript project");
      expect(global!.source?.tool).toBe("copilot");
    });

    it("imports scoped instructions with applyTo", async () => {
      const { config } = await copilotConverter.import(fixtureRoot);

      const ts = config.rules.find((r) => r.id === "copilot-rule-typescript");
      expect(ts).toBeDefined();
      expect(ts!.scope).toBe("auto");
      expect(ts!.globs).toContain("src/**/*.ts");
      expect(ts!.globs).toContain("src/**/*.tsx");
    });

    it("imports agents as skills", async () => {
      const { config } = await copilotConverter.import(fixtureRoot);

      expect(config.skills.length).toBe(1);
      const reviewer = config.skills[0];
      expect(reviewer.name).toBe("reviewer");
      expect(reviewer.description!.toLowerCase()).toContain("code review");
      expect(reviewer.allowedTools).toContain("bash");
      expect(reviewer.content).toContain("error handling");
    });
  });

  describe("export", () => {
    it("round-trips rules correctly", async () => {
      const { config } = await copilotConverter.import(fixtureRoot);
      const { files } = await copilotConverter.export(config, "/tmp/test");

      const globalFile = files.find((f) => f.relativePath.includes("copilot-instructions.md"));
      expect(globalFile).toBeDefined();
      expect(globalFile!.content).toContain("TypeScript project");

      const scopedFile = files.find((f) => f.relativePath.includes(".instructions.md"));
      expect(scopedFile).toBeDefined();
      expect(scopedFile!.content).toContain("applyTo:");

      const agentFile = files.find((f) => f.relativePath.includes("agents/"));
      expect(agentFile).toBeDefined();
      expect(agentFile!.content).toContain("description:");
    });

    it("warns about unsupported features", async () => {
      const config = {
        version: "1.0" as const,
        rules: [],
        skills: [],
        hooks: [{ id: "h1", event: "tool:pre" as const, handler: { type: "command" as const, command: "echo hi" }, fileGlobs: [] }],
        memory: [{ id: "m1", content: "test", memoryType: "general" as const, tags: [] }],
        mcpServers: {},
        extensions: {},
      };
      const { warnings } = await copilotConverter.export(config, "/tmp/test");
      expect(warnings.some((w) => w.feature === "hooks")).toBe(true);
      expect(warnings.some((w) => w.feature === "memory")).toBe(true);
    });
  });
});
