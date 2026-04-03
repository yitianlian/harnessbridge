#!/usr/bin/env node

import { Command } from "commander";
import { registerConvertCommand } from "./commands/convert.js";
import { registerImportCommand } from "./commands/import.js";
import { registerExportCommand } from "./commands/export.js";
import { registerInitCommand } from "./commands/init.js";
import { registerListCommand } from "./commands/list.js";

const program = new Command();

program
  .name("hb")
  .description("HarnessBridge - Portable agent harness configuration")
  .version("0.1.0");

registerInitCommand(program);
registerImportCommand(program);
registerExportCommand(program);
registerConvertCommand(program);
registerListCommand(program);

program.parse();
