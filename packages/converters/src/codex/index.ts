import type { Converter, ConverterCapabilities } from "../types.js";
import { detect, importConfig } from "./import.js";
import { exportConfig } from "./export.js";

const capabilities: ConverterCapabilities = {
  rules: true,
  skills: true,
  hooks: false,
  memory: true,
  permissions: true,
  mcp: true,
};

export const codexConverter: Converter = {
  id: "codex",
  displayName: "Codex CLI",
  capabilities,
  detect,
  import: importConfig,
  export: exportConfig,
};
