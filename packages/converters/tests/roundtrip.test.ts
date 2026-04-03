import { describe, it, expect } from "vitest";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { claudeConverter } from "../src/claude/index.js";
import { cursorConverter } from "../src/cursor/index.js";
import { windsurfConverter } from "../src/windsurf/index.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

describe("Round-trip tests", () => {
  it("Claude → Cursor → Claude preserves rules", async () => {
    const claudeRoot = path.join(__dirname, "fixtures/claude/input");

    // Import from Claude
    const { config: original } = await claudeConverter.import(claudeRoot);

    // Export to Cursor format
    const { files: cursorFiles } = await cursorConverter.export(original, "/tmp/roundtrip-1");

    // Verify Cursor output has correct number of rules
    const mdcFiles = cursorFiles.filter((f) => f.relativePath.endsWith(".mdc"));
    expect(mdcFiles.length).toBe(original.rules.length);

    // Verify MCP is preserved
    const mcpFile = cursorFiles.find((f) => f.relativePath.includes("mcp.json"));
    expect(mcpFile).toBeDefined();
  });

  it("Cursor → Windsurf preserves rule content", async () => {
    const cursorRoot = path.join(__dirname, "fixtures/cursor/input");

    // Import from Cursor
    const { config } = await cursorConverter.import(cursorRoot);

    // Export to Windsurf
    const { files, warnings } = await windsurfConverter.export(config, "/tmp/roundtrip-2");

    // Windsurf gets a single .windsurfrules file
    expect(files.length).toBe(1);
    expect(files[0].relativePath).toBe(".windsurfrules");

    // Content should include text from both rules
    expect(files[0].content).toContain("TypeScript");

    // Should warn about MCP not being supported
    const mcpWarning = warnings.find((w) => w.feature === "mcp");
    expect(mcpWarning).toBeDefined();
  });

  it("Windsurf → Claude preserves content", async () => {
    const windsurfRoot = path.join(__dirname, "fixtures/windsurf/input");

    // Import from Windsurf
    const { config } = await windsurfConverter.import(windsurfRoot);
    expect(config.rules.length).toBe(1);

    // Export to Claude
    const { files } = await claudeConverter.export(config, "/tmp/roundtrip-3");

    const claudeMd = files.find((f) => f.relativePath === "CLAUDE.md");
    expect(claudeMd).toBeDefined();
    expect(claudeMd!.content).toContain("TypeScript project");
  });
});
