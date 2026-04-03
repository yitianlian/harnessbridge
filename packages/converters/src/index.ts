export type {
  Converter,
  ConverterCapabilities,
  ImportResult,
  ExportResult,
  ImportOptions,
  ExportOptions,
  OutputFile,
  Warning,
  DetectionResult,
} from "./types.js";
export { ConverterRegistry, registry } from "./registry.js";
export type { DetectionEntry } from "./registry.js";

// Import and register all built-in converters
import { claudeConverter } from "./claude/index.js";
import { cursorConverter } from "./cursor/index.js";
import { windsurfConverter } from "./windsurf/index.js";
import { copilotConverter } from "./copilot/index.js";
import { opencodeConverter } from "./opencode/index.js";
import { codexConverter } from "./codex/index.js";
import { registry } from "./registry.js";

registry.register(claudeConverter);
registry.register(cursorConverter);
registry.register(windsurfConverter);
registry.register(copilotConverter);
registry.register(opencodeConverter);
registry.register(codexConverter);
