import { Command } from "commander";
import fs from "fs/promises";
import path from "path";
import pc from "picocolors";
import { registry } from "@harnessbridge/converters";
import { createEmptyConfig } from "@harnessbridge/schema";

export function registerInitCommand(program: Command): void {
  program
    .command("init")
    .description("Initialize HarnessBridge in the current project")
    .option("--project-root <path>", "Project root directory", process.cwd())
    .action(async (opts) => {
      const resolvedRoot = path.resolve(opts.projectRoot);
      const hbDir = path.join(resolvedRoot, ".harnessbridge");
      const canonicalPath = path.join(hbDir, "canonical.json");

      console.log(`\n  ${pc.bold("HarnessBridge")} ${pc.dim("v0.1.0")}\n`);
      console.log(pc.dim(`  project: ${resolvedRoot}\n`));

      // Detect existing tool configurations
      const detected = await registry.detect(resolvedRoot);

      if (detected.length > 0) {
        console.log("  Detected configurations:");
        for (const entry of detected) {
          console.log(
            `    ${pc.green("*")} ${pc.bold(entry.displayName)} ${pc.dim(`(${(entry.confidence * 100).toFixed(0)}% confidence)`)}`,
          );
          for (const f of entry.files) {
            console.log(`      ${pc.dim(f)}`);
          }
        }
        console.log();
      } else {
        console.log(pc.dim("  No existing tool configurations detected.\n"));
        console.log(pc.dim("  Tip: Create a CLAUDE.md, .cursorrules, or AGENTS.md file and run again.\n"));
      }

      // Create .harnessbridge directory
      await fs.mkdir(hbDir, { recursive: true });

      let config = createEmptyConfig();

      // Auto-import from highest-confidence tool
      if (detected.length > 0) {
        const best = detected[0];
        const converter = registry.get(best.tool);
        if (converter) {
          console.log(`  Importing from ${pc.bold(converter.displayName)}...`);
          const result = await converter.import(resolvedRoot);
          config = result.config;

          for (const w of result.warnings) {
            const color = w.severity === "error" ? pc.red : w.severity === "warn" ? pc.yellow : pc.dim;
            console.log(color(`    ${w.severity === "error" ? "x" : "!"} ${w.message}`));
          }
        }
      }

      await fs.writeFile(canonicalPath, JSON.stringify(config, null, 2) + "\n", "utf-8");
      console.log(`    ${pc.green("created")} .harnessbridge/canonical.json`);

      // Summary
      const parts: string[] = [];
      if (config.rules.length > 0) parts.push(`${config.rules.length} rule(s)`);
      if (config.skills.length > 0) parts.push(`${config.skills.length} skill(s)`);
      const mcpCount = Object.keys(config.mcpServers ?? {}).length;
      if (mcpCount > 0) parts.push(`${mcpCount} MCP server(s)`);

      if (parts.length > 0) {
        console.log(`\n  ${pc.green("Initialized!")} ${parts.join(", ")}`);
      } else {
        console.log(`\n  ${pc.green("Initialized!")} Empty canonical config created.`);
      }

      console.log(pc.dim("\n  Next steps:"));
      console.log(pc.dim("    hb convert --from claude --to cursor    # convert between tools"));
      console.log(pc.dim("    hb list --features                      # see supported tools"));
      console.log();
    });
}
