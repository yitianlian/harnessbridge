import { Command } from "commander";
import fs from "fs/promises";
import path from "path";
import pc from "picocolors";
import { registry } from "@harnessbridge/converters";
import type { CanonicalConfig } from "@harnessbridge/schema";

export function registerExportCommand(program: Command): void {
  program
    .command("export")
    .description("Export canonical configuration to a specific tool format")
    .requiredOption("--to <tool>", "Target tool identifier")
    .option("--project-root <path>", "Project root directory", process.cwd())
    .option("--dry-run", "Preview changes without writing files", false)
    .action(async (opts) => {
      const { to, projectRoot, dryRun } = opts;
      const resolvedRoot = path.resolve(projectRoot);

      const canonicalPath = path.join(resolvedRoot, ".harnessbridge", "canonical.json");
      let config: CanonicalConfig;
      try {
        const raw = await fs.readFile(canonicalPath, "utf-8");
        config = JSON.parse(raw) as CanonicalConfig;
      } catch {
        console.error(
          pc.red("Error: No .harnessbridge/canonical.json found. Run `hb init` or `hb import` first."),
        );
        process.exit(1);
      }

      const converter = registry.get(to);
      if (!converter) {
        console.error(pc.red(`Error: Unknown tool "${to}".`));
        console.error(`Available tools: ${registry.ids().join(", ")}`);
        process.exit(1);
      }

      console.log(`Exporting to ${pc.bold(converter.displayName)}...`);

      const result = await converter.export(config, resolvedRoot);
      for (const w of result.warnings) {
        const color = w.severity === "error" ? pc.red : w.severity === "warn" ? pc.yellow : pc.dim;
        console.log(color(`  [${w.severity}] ${w.message}`));
      }

      if (dryRun) {
        console.log(pc.yellow("\nDry run — no files written.\n"));
        for (const file of result.files) {
          console.log(`  ${pc.dim("would write")} ${file.relativePath}`);
        }
      } else {
        for (const file of result.files) {
          const fullPath = path.join(resolvedRoot, file.relativePath);
          await fs.mkdir(path.dirname(fullPath), { recursive: true });
          await fs.writeFile(fullPath, file.content, "utf-8");
          console.log(`  ${pc.green("wrote")} ${file.relativePath}`);
        }
      }

      console.log(
        `\n${pc.green("Done.")} ${result.files.length} file(s)${dryRun ? " (dry run)" : " written"}, ${result.warnings.length} warning(s).`,
      );
    });
}
