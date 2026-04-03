import type { CanonicalConfig } from "@harnessbridge/schema";

/** What features a tool natively supports */
export interface ConverterCapabilities {
  rules: boolean;
  skills: boolean;
  hooks: boolean;
  memory: boolean;
  permissions: boolean;
  mcp: boolean;
}

/** A file to write to disk */
export interface OutputFile {
  /** Path relative to project root */
  relativePath: string;
  /** File content */
  content: string;
}

/** Warning about feature gaps or lossy conversions */
export interface Warning {
  /** Machine-readable code */
  code: "UNSUPPORTED_FEATURE" | "LOSSY_CONVERSION" | "PARSE_ERROR" | "MISSING_FILE" | "UNKNOWN";
  /** Human-readable message */
  message: string;
  /** Feature that caused the warning */
  feature?: string;
  /** Severity level */
  severity: "info" | "warn" | "error";
}

/** Result of an import operation */
export interface ImportResult {
  config: CanonicalConfig;
  warnings: Warning[];
}

/** Result of an export operation */
export interface ExportResult {
  files: OutputFile[];
  warnings: Warning[];
}

/** Options for import */
export interface ImportOptions {
  /** Only import specific features */
  features?: Array<keyof ConverterCapabilities>;
}

/** Options for export */
export interface ExportOptions {
  /** Only export specific features */
  features?: Array<keyof ConverterCapabilities>;
  /** Dry run — don't write files */
  dryRun?: boolean;
}

/** Detection result for auto-discovery */
export interface DetectionResult {
  /** Whether this tool's config was detected */
  detected: boolean;
  /** Confidence score 0-1 */
  confidence: number;
  /** Config files found */
  files: string[];
}

/** Bidirectional converter for a specific tool */
export interface Converter {
  /** Tool identifier: "claude", "cursor", "windsurf", etc. */
  id: string;
  /** Human-readable tool name */
  displayName: string;
  /** What this tool natively supports */
  capabilities: ConverterCapabilities;

  /** Detect if the project contains config for this tool */
  detect(projectRoot: string): Promise<DetectionResult>;

  /** Import: read tool-specific files → CanonicalConfig */
  import(projectRoot: string, options?: ImportOptions): Promise<ImportResult>;

  /** Export: CanonicalConfig → OutputFile[] */
  export(config: CanonicalConfig, projectRoot: string, options?: ExportOptions): Promise<ExportResult>;
}
