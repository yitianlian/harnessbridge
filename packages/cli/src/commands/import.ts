import { Command } from "commander";
import fs from "fs/promises";
import path from "path";
import pc from "picocolors";
import { registry } from "@harnessbridge/converters";
import type { CanonicalConfig } from "@harnessbridge/schema";
import { mergeConfigs } from "@harnessbridge/schema";

export function registerImportCommand(program: Command): void {
  program
    .command("import")
    .description("Import configuration from a tool into canonical format")
    .requiredOption("--from <tool>", "Source tool identifier")
    .option("--project-root <path>", "Project root directory", process.cwd())
    .option("--merge", "Merge with existing canonical config if present", false)
    .action(async (opts) => {
      const { from, projectRoot, merge } = opts;
      const resolvedRoot = path.resolve(projectRoot);

      const converter = registry.get(from);
      if (!converter) {
        console.error(pc.red(`Error: Unknown tool "${from}".`));
        console.error(`Available tools: ${registry.ids().join(", ")}`);
        process.exit(1);
      }

      console.log(`Importing from ${pc.bold(converter.displayName)}...`);

      const result = await converter.import(resolvedRoot);
      for (const w of result.warnings) {
        const color = w.severity === "error" ? pc.red : w.severity === "warn" ? pc.yellow : pc.dim;
        console.log(color(`  [${w.severity}] ${w.message}`));
      }

      let finalConfig = result.config;

      const canonicalPath = path.join(resolvedRoot, ".harnessbridge", "canonical.json");

      if (merge) {
        try {
          const existing = await fs.readFile(canonicalPath, "utf-8");
          const existingConfig = JSON.parse(existing) as CanonicalConfig;
          finalConfig = mergeConfigs(existingConfig, finalConfig);
          console.log(pc.dim("  Merged with existing canonical.json"));
        } catch {
          // No existing file, nothing to merge
        }
      }

      const hbDir = path.join(resolvedRoot, ".harnessbridge");
      await fs.mkdir(hbDir, { recursive: true });
      await fs.writeFile(canonicalPath, JSON.stringify(finalConfig, null, 2) + "\n", "utf-8");

      console.log(`  ${pc.green("wrote")} .harnessbridge/canonical.json`);
      console.log(
        `\n${pc.green("Done.")} Imported ${finalConfig.rules.length} rule(s), ${finalConfig.skills.length} skill(s), ${finalConfig.hooks.length} hook(s), ${Object.keys(finalConfig.mcpServers ?? {}).length} MCP server(s). ${result.warnings.length} warning(s).`,
      );
    });
}
