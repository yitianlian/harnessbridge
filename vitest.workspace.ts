import { defineWorkspace } from "vitest/config";

export default defineWorkspace([
  "packages/schema",
  "packages/converters",
  "packages/cli",
]);
