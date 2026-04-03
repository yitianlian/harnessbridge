import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/index.ts"],
  format: ["esm"],
  splitting: false,
  clean: true,
  // Bundle workspace packages, keep npm deps external
  noExternal: ["@harnessbridge/schema", "@harnessbridge/converters"],
  banner: {
    js: "#!/usr/bin/env node",
  },
});
