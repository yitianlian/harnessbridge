import type { Converter } from "../types.js";
import { detectWindsurf, importWindsurf } from "./import.js";
import { exportWindsurf } from "./export.js";

export const windsurfConverter: Converter = {
  id: "windsurf",
  displayName: "Windsurf",
  capabilities: {
    rules: true,
    skills: false,
    hooks: false,
    memory: false,
    permissions: false,
    mcp: false,
  },
  detect: detectWindsurf,
  import: importWindsurf,
  export: exportWindsurf,
};
