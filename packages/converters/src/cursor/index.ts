import type { Converter } from "../types.js";
import { detect, importConfig } from "./import.js";
import { exportConfig } from "./export.js";

export const cursorConverter: Converter = {
  id: "cursor",
  displayName: "Cursor",
  capabilities: {
    rules: true,
    skills: false,
    hooks: false,
    memory: false,
    permissions: false,
    mcp: true,
  },
  detect,
  import: importConfig,
  export: exportConfig,
};
