<p align="center">
  <img src="https://img.shields.io/badge/version-0.1.0-blue" alt="version" />
  <img src="https://img.shields.io/badge/license-MIT-green" alt="license" />
  <img src="https://img.shields.io/badge/node-%3E%3D20-brightgreen" alt="node" />
  <img src="https://img.shields.io/badge/tests-14%20passed-brightgreen" alt="tests" />
</p>

<h1 align="center">HarnessBridge</h1>

<p align="center">
  <strong>One config. Every AI coding tool.</strong><br/>
  Convert rules, skills, hooks, memory, permissions and MCP configs<br/>
  between Claude Code, Cursor, Windsurf and more.
</p>

<p align="center">
  <code>npx harnessbridge convert --from cursor --to claude</code>
</p>

---

## Why

Every AI coding tool invented its own config format. Working across tools means maintaining duplicate files:

```
your-project/
  CLAUDE.md                    # Claude Code rules
  .claude/rules/*.md           # Claude Code scoped rules
  .mcp.json                    # Claude Code MCP servers
  .cursor/rules/*.mdc          # Cursor rules
  .cursor/mcp.json             # Cursor MCP servers  
  .windsurfrules               # Windsurf rules
  .github/copilot-instructions.md  # Copilot rules (coming soon)
  .clinerules/                 # Cline rules (coming soon)
```

**HarnessBridge** converts between all of them through one canonical intermediate format. Write once, use everywhere.

---

## Quick Start

```bash
# No install needed - just run with npx
npx harnessbridge convert --from cursor --to claude
```

That's it. Your `.cursor/rules/*.mdc` files become `CLAUDE.md` + `.claude/rules/*.md`.

### More Examples

```bash
# Preview what would be generated (no files written)
npx harnessbridge convert --from claude --to cursor --dry-run

# Convert Claude Code config to Windsurf format
npx harnessbridge convert --from claude --to windsurf

# Auto-detect and initialize canonical config
npx harnessbridge init

# Two-step workflow: import → edit → export
npx harnessbridge import --from claude
# ... edit .harnessbridge/canonical.json ...
npx harnessbridge export --to cursor

# See all supported tools
npx harnessbridge list --features
```

### Output Preview

```
$ hb convert --from claude --to cursor --dry-run

Converting from Claude Code to Cursor...

Dry run - no files written.

  would write .cursor/rules/claude-rule-root.mdc
  would write .cursor/rules/claude-rule-typescript.mdc
  would write .cursor/mcp.json

Done. 3 file(s) (dry run), 0 warning(s).
```

```
$ hb convert --from cursor --to windsurf --dry-run

Converting from Cursor to Windsurf...
  [warn] Windsurf MCP is stored globally, not per-project

Dry run - no files written.

  would write .windsurfrules

Done. 1 file(s) (dry run), 1 warning(s).
```

---

## Supported Tools & Features

```
$ hb list --features

Tool       Rules  Skills  Hooks  Memory  Permissions  MCP
---------------------------------------------------------------
claude      yes    yes     yes    yes     yes          yes
cursor      yes     -       -      -       -           yes
windsurf    yes     -       -      -       -            -
copilot     yes    yes      -      -       -           yes
opencode    yes     -       -      -       -           yes
codex       yes    yes      -     yes     yes          yes
```

| Tool | Config Files | What Converts |
|------|-------------|---------------|
| **Claude Code** | `CLAUDE.md`, `.claude/rules/*.md`, `.mcp.json` | Rules (always + scoped), MCP servers |
| **Cursor** | `.cursor/rules/*.mdc`, `.cursorrules`, `.cursor/mcp.json` | Rules (alwaysApply + glob-scoped), MCP servers |
| **Windsurf** | `.windsurfrules` | Rules (single file) |
| **GitHub Copilot** | `.github/copilot-instructions.md`, `.github/instructions/*.instructions.md`, `.github/agents/*.md` | Rules, Skills (agents), MCP servers |
| **OpenCode** | `opencode.md`, `.opencode.json`, `.opencode/commands/*.md` | Rules, Custom commands, MCP servers |
| **Codex CLI** | `AGENTS.md`, `.codex/config.toml`, `.codex/skills/*/SKILL.md` | Rules, Skills, MCP servers, Permissions |

**Coming soon:** Cline, Continue.dev, Aider, oh-my-codex

---

## How It Works

All conversions flow through a **canonical intermediate format** - a JSON superset that can represent everything any tool supports:

```
 Claude Code      Cursor       Windsurf     Copilot      OpenCode
                                                                  
 CLAUDE.md     .cursor/rules/  .windsurfrules  .github/    opencode.md
 .claude/rules/   *.mdc                    instructions/  .opencode.json
 .mcp.json     .cursor/mcp.json            agents/*.md              
                                                                  
      \            |            |            |            /         
       \           |            |            |           /          
        v          v            v            v          v           
  ┌──────────────────────────────────────────────────────────┐     
  │              Canonical Schema (v1.0)                      │     
  │                                                           │     
  │   rules  |  skills  |  hooks  |  memory                  │     
  │   permissions  |  mcpServers  |  extensions               │     
  └──────────────────────────────────────────────────────────┘     
        |          |            |            |          |           
       /           |            |            |           \          
      v            v            v            v            v         
 Claude Code      Cursor       Windsurf     Copilot      OpenCode  
```

### Graceful Degradation

When the target tool doesn't support a feature, HarnessBridge warns you instead of silently dropping data:

```
$ hb convert --from claude --to windsurf

Converting from Claude Code to Windsurf...
  [warn] Windsurf does not support skills - 2 skill(s) skipped
  [warn] Windsurf does not support hooks - 4 hook(s) skipped
  [warn] Windsurf MCP is stored globally, not per-project
  wrote .windsurfrules

Done. 1 file(s) written, 3 warning(s).
```

### Smart Scope Mapping

Rules are intelligently mapped between different scoping systems:

| Claude Code | Cursor | Canonical |
|------------|--------|-----------|
| `CLAUDE.md` (root) | `alwaysApply: true` | `scope: "always"` |
| `.claude/rules/*.md` with `paths:` | `alwaysApply: false` + `globs:` | `scope: "auto"` |
| - | `alwaysApply: false`, no globs | `scope: "manual"` |

---

## Commands

| Command | Description |
|---------|-------------|
| `hb convert --from <tool> --to <tool>` | Direct tool-to-tool conversion |
| `hb init` | Auto-detect configs and create canonical.json |
| `hb import --from <tool>` | Import into `.harnessbridge/canonical.json` |
| `hb export --to <tool>` | Export canonical.json to tool format |
| `hb list [--features]` | Show supported tools and capabilities |

### Global Options

| Flag | Description |
|------|-------------|
| `--project-root <path>` | Project directory (default: cwd) |
| `--dry-run` | Preview changes without writing |
| `--merge` | Merge with existing canonical config (import only) |

---

## Canonical Format

The intermediate JSON format your configs pass through:

```jsonc
{
  "version": "1.0",
  "rules": [
    {
      "id": "typescript-conventions",
      "title": "TypeScript Rules",
      "content": "- Use strict mode\n- No `any` types",
      "scope": "auto",              // "always" | "auto" | "manual" | "agent"
      "globs": ["src/**/*.ts"],     // file patterns for scope: "auto"
      "description": "TypeScript-specific conventions"
    }
  ],
  "skills": [],      // Claude Code skills, Copilot agents
  "hooks": [],       // lifecycle hooks (pre/post tool use, etc.)
  "memory": [],      // persistent agent memory
  "permissions": {   // tool-level allow/deny
    "allow": ["Bash(git *)"],
    "deny": ["Bash(rm -rf *)"]
  },
  "mcpServers": {
    "filesystem": {
      "transport": "stdio",
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-filesystem", "/tmp"]
    }
  }
}
```

You can edit this file directly, then export to any tool format.

---

## Programmatic API

Use HarnessBridge as a library in your own tools:

```typescript
import { registry } from "@harnessbridge/converters";

// Import from Cursor
const cursor = registry.get("cursor")!;
const { config, warnings } = await cursor.import("./my-project");

// Export to Claude Code
const claude = registry.get("claude")!;
const { files } = await claude.export(config, "./my-project");

// Write files
for (const file of files) {
  await fs.writeFile(path.join(root, file.relativePath), file.content);
}
```

### Packages

| Package | npm | Description |
|---------|-----|-------------|
| `harnessbridge` | CLI | `hb` / `harnessbridge` commands |
| `@harnessbridge/converters` | Library | Bidirectional converters for each tool |
| `@harnessbridge/schema` | Library | Zod schemas + TypeScript types |

---

## Development

```bash
git clone https://github.com/anthropics/harnessbridge.git
cd harnessbridge

pnpm install        # install dependencies
pnpm build          # build all packages
pnpm test           # run tests (14 tests across 3 suites)
```

### Project Structure

```
harnessbridge/
├── packages/
│   ├── schema/            # Canonical Zod schemas
│   │   └── src/
│   │       ├── canonical.ts    # Top-level config schema
│   │       ├── rules.ts        # RuleEntry schema
│   │       ├── skills.ts       # SkillEntry schema
│   │       ├── hooks.ts        # HookEntry schema
│   │       ├── memory.ts       # MemoryEntry schema
│   │       ├── permissions.ts  # PermissionConfig schema
│   │       └── mcp.ts          # McpServerEntry schema
│   │
│   ├── converters/        # Tool-specific converters
│   │   └── src/
│   │       ├── types.ts        # Converter interface
│   │       ├── registry.ts     # Auto-discovery registry
│   │       ├── claude/         # Claude Code converter
│   │       ├── cursor/         # Cursor converter
│   │       └── windsurf/       # Windsurf converter
│   │
│   └── cli/               # CLI entry point
│       └── src/
│           ├── index.ts        # Commander setup
│           └── commands/       # init, import, export, convert, list
│
└── fixtures/              # Test fixtures (real config files)
```

### Adding a New Converter

1. Create `packages/converters/src/<tool>/import.ts` and `export.ts`
2. Implement the `Converter` interface (detect, import, export)
3. Register in `packages/converters/src/index.ts`
4. Add test fixtures and tests

---

## Roadmap

- [ ] **More tools:** GitHub Copilot, Cline, Continue.dev, Aider, oh-my-codex
- [ ] **Skills & hooks:** Full Claude Code skills import/export, OMX hooks
- [ ] **`hb sync`:** Auto-detect source, export to all detected targets
- [ ] **`hb diff`:** Show what changes between two tool formats
- [ ] **`hb watch`:** File watcher for auto-sync on config changes
- [ ] **Plugin system:** `harnessbridge-plugin-<tool>` for community converters
- [ ] **GitHub Action:** Auto-sync configs on PR
- [ ] **VS Code extension:** GUI for conversion operations

---

## License

MIT
