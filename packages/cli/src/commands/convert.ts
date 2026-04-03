import { Command } from "commander";
import fs from "fs/promises";
import path from "path";
import pc from "picocolors";
import { registry } from "@harnessbridge/converters";
import type { CanonicalConfig } from "@harnessbridge/schema";

async function fileExists(p: string): Promise<boolean> {
  try {
    await fs.access(p);
    return true;
  } catch {
    return false;
  }
}

function summarizeConfig(config: CanonicalConfig): string {
  const parts: string[] = [];
  if (config.rules.length > 0) {
    const always = config.rules.filter((r) => r.scope === "always").length;
    const scoped = config.rules.filter((r) => r.scope === "auto").length;
    const manual = config.rules.filter((r) => r.scope === "manual").length;
    const detail: string[] = [];
    if (always > 0) detail.push(`${always} global`);
    if (scoped > 0) detail.push(`${scoped} scoped`);
    if (manual > 0) detail.push(`${manual} manual`);
    parts.push(`${config.rules.length} rule(s) (${detail.join(", ")})`);
  }
  if (config.skills.length > 0) parts.push(`${config.skills.length} skill(s)`);
  if (config.hooks.length > 0) parts.push(`${config.hooks.length} hook(s)`);
  if (config.memory.length > 0) parts.push(`${config.memory.length} memory entry(ies)`);
  const mcpCount = Object.keys(config.mcpServers).length;
  if (mcpCount > 0) parts.push(`${mcpCount} MCP server(s)`);
  if (config.permissions) parts.push("permissions");
  return parts.length > 0 ? parts.join(", ") : "nothing";
}

export function registerConvertCommand(program: Command): void {
  program
    .command("convert")
    .description("Convert configuration from one tool to another")
    .requiredOption("--from <tool>", "Source tool identifier")
    .requiredOption("--to <tool>", "Target tool identifier")
    .option("--dry-run", "Preview changes without writing files", false)
    .option("--force", "Overwrite existing files without warning", false)
    .option("--project-root <path>", "Project root directory", process.cwd())
    .action(async (opts) => {
      const { from, to, dryRun, force, projectRoot } = opts;
      const resolvedRoot = path.resolve(projectRoot);

      const sourceConverter = registry.get(from);
      if (!sourceConverter) {
        console.error(pc.red(`Error: Unknown source tool "${from}".`));
        console.error(`Available tools: ${registry.ids().join(", ")}`);
        process.exit(1);
      }

      const targetConverter = registry.get(to);
      if (!targetConverter) {
        console.error(pc.red(`Error: Unknown target tool "${to}".`));
        console.error(`Available tools: ${registry.ids().join(", ")}`);
        process.exit(1);
      }

      console.log(
        `\n  ${pc.bold(sourceConverter.displayName)} ${pc.dim("->")} ${pc.bold(targetConverter.displayName)}`,
      );
      console.log(`  ${pc.dim(`project: ${resolvedRoot}`)}\n`);

      // Step 1: Import
      console.log(pc.dim("  Scanning ") + pc.bold(sourceConverter.displayName) + pc.dim(" config..."));
      const importResult = await sourceConverter.import(resolvedRoot);
      for (const w of importResult.warnings) {
        const color = w.severity === "error" ? pc.red : w.severity === "warn" ? pc.yellow : pc.dim;
        console.log(color(`  ${w.severity === "error" ? "x" : "!"} ${w.message}`));
      }

      // Step 2: Show what was found
      const config = importResult.config;
      console.log(`  ${pc.green("Found:")} ${summarizeConfig(config)}\n`);

      if (config.rules.length === 0 && config.skills.length === 0 && Object.keys(config.mcpServers).length === 0) {
        console.log(pc.yellow("  Nothing to convert. Check that the source tool has config files in this project."));
        return;
      }

      // Step 3: Export
      const exportResult = await targetConverter.export(config, resolvedRoot);

      // Show feature warnings (unsupported features)
      const featureWarnings = exportResult.warnings.filter((w) => w.code === "UNSUPPORTED_FEATURE");
      const otherWarnings = exportResult.warnings.filter((w) => w.code !== "UNSUPPORTED_FEATURE");

      if (featureWarnings.length > 0) {
        console.log(pc.yellow("  Feature gaps:"));
        for (const w of featureWarnings) {
          console.log(pc.yellow(`    ! ${w.message}`));
        }
        console.log();
      }

      for (const w of otherWarnings) {
        const color = w.severity === "error" ? pc.red : w.severity === "warn" ? pc.yellow : pc.dim;
        console.log(color(`  ${w.severity === "error" ? "x" : "!"} ${w.message}`));
      }

      // Step 4: Check for existing files (overwrite warnings)
      const existingFiles: string[] = [];
      for (const file of exportResult.files) {
        const fullPath = path.join(resolvedRoot, file.relativePath);
        if (await fileExists(fullPath)) {
          existingFiles.push(file.relativePath);
        }
      }

      if (existingFiles.length > 0 && !force && !dryRun) {
        console.log(pc.yellow("  The following files already exist and will be overwritten:"));
        for (const f of existingFiles) {
          console.log(pc.yellow(`    ~ ${f}`));
        }
        console.log(pc.dim("  Use --force to skip this warning, or --dry-run to preview.\n"));
        console.log(pc.red("  Aborted. Use --force to overwrite existing files."));
        process.exit(1);
      }

      // Step 5: Write or preview
      console.log(pc.dim("  Output files:"));
      if (dryRun) {
        for (const file of exportResult.files) {
          const isExisting = existingFiles.includes(file.relativePath);
          const label = isExisting ? pc.yellow("overwrite") : pc.green("create");
          console.log(`    ${label} ${file.relativePath}`);
        }
        console.log(pc.yellow("\n  Dry run -- no files written."));
      } else {
        for (const file of exportResult.files) {
          const fullPath = path.join(resolvedRoot, file.relativePath);
          const isExisting = existingFiles.includes(file.relativePath);
          await fs.mkdir(path.dirname(fullPath), { recursive: true });
          await fs.writeFile(fullPath, file.content, "utf-8");
          const label = isExisting ? pc.yellow("updated") : pc.green("created");
          console.log(`    ${label} ${file.relativePath}`);
        }
      }

      const totalWarnings = importResult.warnings.length + exportResult.warnings.length;
      console.log(
        `\n  ${pc.green("Done!")} ${exportResult.files.length} file(s)${dryRun ? " (dry run)" : ""}, ${totalWarnings} warning(s).\n`,
      );
    });
}
