import type { Converter, ConverterCapabilities } from "../types.js";
import { detect, importConfig } from "./import.js";
import { exportConfig } from "./export.js";

const capabilities: ConverterCapabilities = {
  rules: true,
  skills: true,
  hooks: true,
  memory: true,
  permissions: true,
  mcp: true,
};

export const claudeConverter: Converter = {
  id: "claude",
  displayName: "Claude Code",
  capabilities,
  detect,
  import: importConfig,
  export: exportConfig,
};
