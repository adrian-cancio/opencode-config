# OpenCode Global Config

Global OpenCode configuration for `~/.config/opencode`.

This repository contains the user-wide OpenCode setup used across projects.

## What This Adds

- Global MCP configuration for:
  - `github`
  - `context7`
  - `playwright`
  - `chrome-devtools`
  - `docker`
  - `brave-search`
- Global fallback rules in `AGENTS.md`
- Reusable global skills in `skills/`
- A global `review` subagent in `agents/`
- Reusable global slash commands in `commands/`
- Global terminal client settings in `cli.json`
- Global runtime config in `opencode.jsonc`
- Local launcher scripts in `.opencode/` for MCP startup and env loading

## Main Files

- `opencode.jsonc`: global OpenCode runtime config
- `cli.json`: terminal client behavior such as notifications and sound
- `AGENTS.md`: global fallback instructions and config directory guide
- `skills/`: reusable workflows that OpenCode can load on demand
- `agents/`: custom global agents (`YOLO`, `review`, `security`)
- `commands/`: custom global slash commands
- `.opencode/mcp.mjs`: unified launcher for local and remote MCP servers
- `.env.example`: example env file for secrets (copy to `.env`)

## Included Global Workflows

### Skills

- `project-onboarding`: understand an existing repository quickly
- `new-project-bootstrap`: create a new project with a minimal sensible setup
- `bug-triage`: reproduce, diagnose, and fix bugs
- `change-review`: review diffs and changes with a bug-focused mindset

### Agent

- `review`: read-only code review subagent focused on regressions, bugs, and missing tests

### Commands

- `/onboard`: summarize how a project works
- `/bug`: investigate a bug through to a fix
- `/review`: review current changes
- `/bootstrap`: scaffold a new project or starter

## References

The global config defines these reusable `@` references:

- `@opencode-config` -> `~/.config/opencode`
- `@code` -> `~/Code`

These can be used from any OpenCode session.

## MCP Notes

- `plugins/dotenv.ts` reads `.env` only to inject the `cliproxy` provider settings (`CLIPROXY_BASE_URL`, `CLIPROXY_API_KEY`; the process environment takes precedence). Local MCP servers get their variables from `.opencode/mcp.mjs`, which merges `.env` itself, so OpenCode's agent shell tools do not inherit the other `.env` secrets. `{env:VAR}` placeholders in `opencode.jsonc` are resolved before plugins run, so values that exist only in `.env` are not supplied to them.
- `playwright` launches its own managed browser instance (headed by default, persistent profile).
- `brave-search` requires `BRAVE_API_KEY`.
- `github` and `context7` are remote stdio servers proxied through `mcp-remote`.
- The local MCP commands use a `node -e` import that resolves `.opencode/mcp.mjs` relative to the home config directory, so `opencode.jsonc` is identical on Windows and Linux.

## Validation

Useful commands for checking this setup:

- `opencode debug config`
- `opencode mcp list`

## Restart Required

OpenCode loads config at startup. After changing `opencode.jsonc`, `cli.json`, `AGENTS.md`, `skills/`, `agents/`, `commands/`, or plugins, restart OpenCode.
