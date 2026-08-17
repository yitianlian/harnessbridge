

<p align="center">
  <a href="https://www.npmjs.com/package/harnessbridge"><img src="https://img.shields.io/npm/v/harnessbridge?color=blue&label=npm" alt="npm" /></a>
  <a href="https://www.npmjs.com/package/harnessbridge"><img src="https://img.shields.io/npm/dm/harnessbridge?color=blue" alt="downloads" /></a>
  <img src="https://img.shields.io/badge/tools-6-green" alt="tools" />
  <img src="https://img.shields.io/badge/tests-40%20passed-brightgreen" alt="tests" />
  <img src="https://img.shields.io/badge/license-MIT-green" alt="license" />
</p>

<h1 align="center">HarnessBridge</h1>

<p align="center">
  <strong>One config. Every AI coding tool.</strong><br/>
  Zero-install CLI to convert rules, skills, MCP configs between<br/>
  Claude Code, Cursor, Windsurf, Copilot, Codex CLI, and OpenCode.
</p>

<p align="center">
  <code>npx harnessbridge convert --from cursor --to claude</code>
</p>

---

## 30-Second Demo

```bash
# You have Cursor rules and want to switch to Claude Code?
$ npx harnessbridge convert --from cursor --to claude

  Cursor -> Claude Code
  project: /Users/you/my-project

  Scanning Cursor config...
  Found: 3 rule(s) (1 global, 2 scoped), 2 MCP server(s)

  Output files:
    created CLAUDE.md
    created .claude/rules/typescript.md
    created .claude/rules/testing.md
    created .mcp.json

  Done! 4 file(s), 0 warning(s).
```

That's it. Your Cursor rules and MCP servers are now Claude Code configs. **No install, no config, no signup.**

---

## Why

Every AI coding tool has its own config format:

```
your-project/
  CLAUDE.md                          # Claude Code
  .claude/rules/*.md                 # Claude Code scoped rules
  .mcp.json                          # Claude Code MCP
  .cursor/rules/*.mdc                # Cursor
  .cursor/mcp.json                   # Cursor MCP
  .windsurfrules                     # Windsurf
  .github/copilot-instructions.md    # GitHub Copilot
  .github/agents/*.md                # Copilot agents
  AGENTS.md                          # Codex CLI
  .codex/config.toml                 # Codex CLI MCP
  opencode.md                        # OpenCode
```

Maintaining all of these is painful. **HarnessBridge** converts between any of them in one command.

---

## Install

```bash
# Option 1: No install needed (recommended)
npx harnessbridge convert --from cursor --to claude

# Option 2: Install globally for faster access
npm i -g harnessbridge
hb convert --from cursor --to claude

# Option 3: Add to project as dev dependency
npm i -D harnessbridge
npx hb convert --from cursor --to claude
```

---

## Usage

### Convert between tools

```bash
# Cursor → Claude Code
npx harnessbridge convert --from cursor --to claude

# Claude Code → Copilot
npx harnessbridge convert --from claude --to copilot

# Codex CLI → Cursor
npx harnessbridge convert --from codex --to cursor

# Any direction works — 6 tools, 30 conversion paths
npx harnessbridge convert --from <source> --to <target>
```

### Preview before writing (dry run)

```bash
$ npx harnessbridge convert --from claude --to cursor --dry-run

  Claude Code -> Cursor
  project: /Users/you/my-project

  Scanning Claude Code config...
  Found: 2 rule(s) (1 global, 1 scoped), 2 MCP server(s)

  Output files:
    create .cursor/rules/claude-rule-root.mdc
    create .cursor/rules/claude-rule-typescript.mdc
    create .cursor/mcp.json

  Dry run -- no files written.
```

### Overwrite protection

If target files already exist, HarnessBridge stops and warns you:

```bash
$ npx harnessbridge convert --from claude --to cursor

  The following files already exist and will be overwritten:
    ~ .cursor/mcp.json
  Use --force to skip this warning, or --dry-run to preview.

  Aborted. Use --force to overwrite existing files.

# Use --force to overwrite
$ npx harnessbridge convert --from claude --to cursor --force
```

### Feature gap warnings

When the target tool doesn't support something, you'll see clear warnings:

```bash
$ npx harnessbridge convert --from claude --to windsurf --dry-run

  Found: 2 rule(s), 3 skill(s), 2 MCP server(s)

  Feature gaps:
    ! Windsurf MCP is stored globally, not per-project

  Output files:
    create .windsurfrules

  Done! 1 file(s) (dry run), 1 warning(s).
```

### Auto-detect and initialize

```bash
$ npx harnessbridge init

  HarnessBridge v0.1.0

  Detected configurations:
    * Claude Code (90% confidence)
      CLAUDE.md
      .claude/rules/
      .mcp.json

  Importing from Claude Code...
    created .harnessbridge/canonical.json

  Initialized! 2 rule(s), 2 MCP server(s)

  Next steps:
    hb convert --from claude --to cursor    # convert between tools
    hb list --features                      # see supported tools
```

### See supported tools

```bash
$ npx harnessbridge list --features

ID        rules  skills  hooks  memory  permissions  mcp
---------------------------------------------------------
claude    yes    yes     yes    yes     yes          yes
cursor    yes     -       -      -       -           yes
windsurf  yes     -       -      -       -            -
copilot   yes    yes      -      -       -           yes
opencode  yes     -       -      -       -           yes
codex     yes    yes      -     yes     yes          yes
```

---

## All Commands

| Command | What it does |
|---------|-------------|
| `hb convert --from <tool> --to <tool>` | Convert config directly between two tools |
| `hb init` | Auto-detect existing configs, create canonical.json |
| `hb import --from <tool>` | Import to `.harnessbridge/canonical.json` |
| `hb export --to <tool>` | Export canonical.json to a tool format |
| `hb list [--features]` | Show supported tools and capabilities |

| Flag | Description |
|------|-------------|
| `--dry-run` | Preview what would be created, no files written |
| `--force` | Overwrite existing files without warning |
| `--project-root <path>` | Target directory (default: current dir) |
| `--merge` | Merge with existing canonical config (import only) |

---

## Supported Tools

| Tool | Config Files | What Converts |
|------|-------------|---------------|
| **Claude Code** | `CLAUDE.md`, `.claude/rules/*.md`, `.mcp.json` | Rules (global + scoped), MCP servers |
| **Cursor** | `.cursor/rules/*.mdc`, `.cursorrules`, `.cursor/mcp.json` | Rules (alwaysApply + glob-scoped), MCP servers |
| **Windsurf** | `.windsurfrules` | Rules (single file) |
| **GitHub Copilot** | `.github/copilot-instructions.md`, `.github/instructions/`, `.github/agents/`, `.github/copilot-mcp.json` | Rules, Skills (agents), MCP servers |
| **Codex CLI** | `AGENTS.md`, `.codex/config.toml`, `.codex/skills/*/SKILL.md` | Rules, Skills, MCP servers, Permissions |
| **OpenCode** | `opencode.md`, `.opencode.json`, `.opencode/commands/*.md` | Rules, Custom commands, MCP servers |

### How scope mapping works

Rules are intelligently mapped between each tool's scoping system:

| Claude Code | Cursor | Copilot | Codex CLI | Canonical |
|------------|--------|---------|-----------|-----------|
| `CLAUDE.md` | `alwaysApply: true` | `copilot-instructions.md` | `AGENTS.md` | `scope: "always"` |
| `.claude/rules/*.md` (with `paths:`) | `alwaysApply: false` + `globs:` | `*.instructions.md` (with `applyTo:`) | - | `scope: "auto"` |
| - | `alwaysApply: false`, no globs | - | - | `scope: "manual"` |

### How skills/agents map

| Claude Code | Copilot | Codex CLI | Canonical |
|------------|---------|-----------|-----------|
| `.claude/skills/*/SKILL.md` | `.github/agents/*.md` | `.codex/skills/*/SKILL.md` | `SkillEntry` |

---

## How It Works

```
 Claude    Cursor    Windsurf   Copilot   OpenCode   Codex
    \        |         |          |         |        /
     v       v         v          v         v       v
   ┌─────────────────────────────────────────────────┐
   │          Canonical Schema (v1.0)                 │
   │   rules | skills | hooks | memory               │
   │   permissions | mcpServers | extensions          │
   └─────────────────────────────────────────────────┘
     |       |         |          |         |       |
     v       v         v          v         v       v
 Claude    Cursor    Windsurf   Copilot   OpenCode   Codex
```

Every conversion goes through a universal JSON intermediate format. This means:
- **Lossless round-trips** (Claude → Canonical → Claude = identical)
- **Smart degradation** (Claude → Windsurf = rules preserved, hooks warned)
- **No lock-in** (canonical.json is human-readable and editable)

---

## Common Recipes

### Migrate from Cursor to Claude Code

```bash
npx harnessbridge convert --from cursor --to claude
```

### Set up a project for multiple tools

```bash
# Start with your Claude Code config as source of truth
npx harnessbridge convert --from claude --to cursor
npx harnessbridge convert --from claude --to copilot
npx harnessbridge convert --from claude --to codex
```

### Share MCP servers across tools

```bash
# Your .mcp.json has all MCP servers configured for Claude Code
# Sync them to Cursor and Codex CLI
npx harnessbridge convert --from claude --to cursor   # writes .cursor/mcp.json
npx harnessbridge convert --from claude --to codex    # writes .codex/config.toml
```

### Convert Copilot agents to Claude Code skills

```bash
npx harnessbridge convert --from copilot --to claude
# .github/agents/*.md → .claude/skills/*/SKILL.md (coming in skills export)
```

---

## Contributing

```bash
git clone https://github.com/yitianlian/harnessbridge.git
cd harnessbridge
pnpm install && pnpm build && pnpm test    # 40 tests across 6 suites
```

### Adding a new converter

1. Create `packages/converters/src/<tool>/import.ts` and `export.ts`
2. Implement the `Converter` interface (`detect`, `import`, `export`)
3. Register in `packages/converters/src/index.ts`
4. Add test fixtures in `packages/converters/tests/fixtures/<tool>/`
5. Write tests in `packages/converters/tests/<tool>.test.ts`

### Project structure

```
packages/
  schema/        Canonical Zod schemas (RuleEntry, SkillEntry, HookEntry, etc.)
  converters/    Bidirectional converters for each tool
  cli/           CLI entry point (hb / harnessbridge commands)
```

---

## Roadmap

- [x] Claude Code, Cursor, Windsurf converters
- [x] GitHub Copilot converter (rules + agents + MCP)
- [x] Codex CLI converter (AGENTS.md + skills + MCP + TOML parsing)
- [x] OpenCode converter (opencode.md + commands + MCP)
- [x] Overwrite protection and dry-run preview
- [ ] `hb sync` — auto-detect source, export to all targets at once
- [ ] `hb diff` — show differences between two tool formats
- [ ] Cline, Continue.dev, Aider converters
- [ ] Full Claude Code skills/hooks import/export
- [ ] GitHub Action for auto-sync on config changes
- [ ] Plugin system for community converters

---

## License

MIT
