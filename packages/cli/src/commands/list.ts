import { Command } from "commander";
import pc from "picocolors";
import { registry } from "@harnessbridge/converters";
import type { ConverterCapabilities } from "@harnessbridge/converters";

const FEATURE_KEYS: Array<keyof ConverterCapabilities> = [
  "rules",
  "skills",
  "hooks",
  "memory",
  "permissions",
  "mcp",
];

export function registerListCommand(program: Command): void {
  program
    .command("list")
    .description("List all registered converters")
    .option("--features", "Show capabilities matrix", false)
    .action((opts) => {
      const converters = registry.list();

      if (converters.length === 0) {
        console.log(pc.dim("No converters registered."));
        return;
      }

      if (!opts.features) {
        console.log("Registered converters:\n");
        for (const c of converters) {
          console.log(`  ${pc.bold(c.id.padEnd(14))} ${c.displayName}`);
        }
        console.log(`\n${converters.length} converter(s) available.`);
        return;
      }

      // Capabilities matrix
      const idWidth = Math.max(4, ...converters.map((c) => c.id.length)) + 2;
      const colWidth = 12;

      // Header
      const header =
        "ID".padEnd(idWidth) +
        FEATURE_KEYS.map((k) => k.padEnd(colWidth)).join("");
      console.log(pc.bold(header));
      console.log("-".repeat(header.length));

      // Rows
      for (const c of converters) {
        const cols = FEATURE_KEYS.map((k) => {
          const supported = c.capabilities[k];
          const label = supported ? pc.green("yes") : pc.dim("no");
          // "yes" and "no" are 3/2 chars visible, pad after color codes
          const padding = supported ? colWidth - 3 : colWidth - 2;
          return label + " ".repeat(padding);
        }).join("");
        console.log(c.id.padEnd(idWidth) + cols);
      }

      console.log(`\n${converters.length} converter(s) available.`);
    });
}
