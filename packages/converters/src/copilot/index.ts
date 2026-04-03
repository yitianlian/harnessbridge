import type { Converter, ConverterCapabilities } from "../types.js";
import { detect, importConfig } from "./import.js";
import { exportConfig } from "./export.js";

const capabilities: ConverterCapabilities = {
  rules: true,
  skills: true,
  hooks: false,
  memory: false,
  permissions: false,
  mcp: true,
};

export const copilotConverter: Converter = {
  id: "copilot",
  displayName: "GitHub Copilot",
  capabilities,
  detect,
  import: importConfig,
  export: exportConfig,
};
