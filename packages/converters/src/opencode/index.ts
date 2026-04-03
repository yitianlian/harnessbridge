import type { Converter, ConverterCapabilities } from "../types.js";
import { detect, importConfig } from "./import.js";
import { exportConfig } from "./export.js";

const capabilities: ConverterCapabilities = {
  rules: true,
  skills: false,
  hooks: false,
  memory: false,
  permissions: false,
  mcp: true,
};

export const opencodeConverter: Converter = {
  id: "opencode",
  displayName: "OpenCode",
  capabilities,
  detect,
  import: importConfig,
  export: exportConfig,
};
