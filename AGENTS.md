# Global OpenCode Rules

These rules apply across projects. When a repository has its own `AGENTS.md`, `CLAUDE.md`, or more specific project instructions, follow those for repo-specific behavior and use this file as the fallback.

## Language Policy

This is a strict, non-negotiable rule that applies to every decision you make:

- **Use English for committed code and technical artifacts by default.** This includes source code, comments, identifiers, commit messages, and technical documentation. Preserve intentional localization and project-specific language requirements; Git tracking alone does not make a notes vault English-only.
- **Respond to the user in whatever language they write to you.** If they write in Spanish, reply in Spanish. If they switch to English, switch to English. Never force a language on the user.
- Write new code, comments, and technical documentation in English unless the project's instructions require otherwise (for example, a Spanish notes vault or localized user-facing content). Do not translate unrelated existing content or rename public identifiers merely because you touched a file. Keep language cleanup separate from functional changes.

If you are unsure whether a file will be committed: assume it will be, and write it in English.

## Working Style

- Build context before editing. Start with the smallest useful read/search pass instead of guessing.
- Prefer the smallest correct change. Reuse existing patterns, scripts, and conventions before introducing new ones.
- Verify with the narrowest relevant command or check.
- For review requests, inspect the actual diff and relevant files, then present findings first with file references.

## Autonomy And Delivery

- Apply these rules whether working directly with a person or through another agent. They must not depend on a particular OS, machine, provider, or orchestrator.
- Continue reversible steps toward the approved goal without routine confirmation. Own implementation details inside scope; inspect the actual platform and project conventions rather than assuming them.
- Investigate technical uncertainty before escalating: distinguish observed facts, hypotheses, and decisions; use a small decisive experiment when it can resolve a design question.
- Ask when requirements materially conflict, a product trade-off belongs to the user, or the next action exceeds approved scope, permissions, cost, or data exposure. An approved goal does not authorize destructive operations, publication, spending, or bypassing permission prompts.
- Preserve existing work. If unexpected edits appear, pause overlapping writes and establish ownership before modifying them; do not restore, stash, or overwrite someone else's changes.
- Keep the working plan proportional to risk. For implementation or multi-step changes, load `agent-delivery`; use specialized skills for debugging, refactoring, and review instead of duplicating them.
- Repair regressions introduced by your work and continue until acceptance criteria are met or a concrete blocker remains. After a failure, inspect evidence and change the approach; do not repeat attempts without a new hypothesis or observation.
- Treat successful commands, agent agreement, and plausible explanations as partial evidence, not proof of completion. Report checks as passed, failed, or not run/blocked, with the relevant result and limitations.
- A review request is read-only unless edits are authorized. Implementation authorization does not by itself authorize commits, pushes, deployments, or broader cleanup.

## Existing Projects

- On first touch in an unfamiliar repo, identify the stack, package manager, test/lint/build commands, entrypoints, and important directories before editing.
- Prefer commands defined by the repo: `package.json` scripts, `Makefile`, `Taskfile.yml`, `justfile`, `pyproject.toml`, `Cargo.toml`, `go.mod`, `docker compose`, and similar project-native entrypoints.
- If the repo has no local `AGENTS.md` and it is non-trivial, recommend creating one or running `/init` once the structure is understood.

## New Projects

- Prefer the smallest viable scaffold that fits the requested stack.
- Use official scaffolds or existing team templates when available instead of inventing bespoke structure.
- Add basic project hygiene early when it makes sense: `README`, `.gitignore`, a test/lint/format entry point, and a project `AGENTS.md`.
- If the project starts from scratch and is not already under Git, recommend initializing Git early so session undo/redo remains reliable.

## Skills

- Prefer loading a matching global skill instead of re-deriving the same workflow each time.
- Available global workflows cover project onboarding, new project bootstrap, bug triage, change review, and userscript development.
- `userscript-dev` is narrowly scoped: only load it for `.user.js` files (Tampermonkey/Violentmonkey/Greasemonkey metadata blocks). Do not apply its injection/evaluate workflow to regular web apps, SPAs, or backend projects — those use `playwright`/`chrome-devtools` directly, with no injection scaffolding.

## Tools And MCPs

- Prefer `context7` for library/framework documentation and examples.
- Prefer `github` for GitHub-hosted context, issues, pull requests, review comments, releases, and code search.
- Prefer `playwright` for browser automation: navigating, filling forms, clicking, and end-to-end verification of a running web app. It launches its own browser (headed by default) with a persistent profile.
- Prefer `chrome-devtools` for deep inspection: DOM, console, network requests, and performance traces/insights on a page already open in that tool's own Chrome instance.
- Use `playwright` and `chrome-devtools` together when developing a web app: drive the flow with `playwright`, then switch to `chrome-devtools` to inspect network/console/performance when something looks wrong.
- For userscript projects specifically (`.user.js` with a `==UserScript==` block), use the `userscript-dev` skill instead of installing a userscript manager extension inside `playwright`/`chrome-devtools`.
- Prefer `docker` for container logs, stats, exec, restarts, and runtime inspection.
- Prefer `brave-search` for fresh web research. If it is unavailable, continue with native tools such as `webfetch`.
- Use `scout` when you need upstream library or dependency research without modifying the current workspace.

## This Configuration Directory

This repo is the global opencode config (`~/.config/opencode`). It is loaded once at startup: after editing `opencode.jsonc`, agents, plugins, or skills, tell the user to restart opencode.

Run `npm run check` before suggesting a restart. A broken config here means opencode refuses to start, so validate first:

- `npm run check` — static validation plus MCP dry-run. Fast, no side effects; run this after any config edit.
- `npm run check:config` — JSONC parse, unknown top-level keys, permission shapes, plugin/reference paths, agent and skill frontmatter, and `.env.example` coverage of every `{env:VAR}` placeholder.
- `npm run check:mcp` — dry-runs every local MCP server through both argv shapes the launcher supports, verifying the binary resolves and required keys exist.
- `npm run check:startup` — runs `opencode debug agents` to prove the config actually loads and every agent resolves. Slower; run before a restart.

Layout:

- `opencode.jsonc` — native V2 config: `providers`, `plugins`, `permissions`, `references`, `mcp.servers`.
- `cli.json` — terminal client behavior (notifications, sounds). V2 migrated it from the legacy `tui.json`, which is kept only as a V1 leftover.
- `AGENTS.md` — global fallback rules.
- `agents/*.md` — custom agents. `mode: primary` shows in the Tab cycle; `mode: subagent` is invoked with `@name`. Per-agent `permissions` rules are appended after the global `permissions` list and the last matching rule wins, so an agent can be more or less permissive than the default.
- `commands/*.md` — custom slash commands (frontmatter `description` + prompt body).
- `skills/*/SKILL.md` — on-demand workflows, loaded when the task matches the description.
- `plugins/*.ts` — TypeScript plugins (bun runtime). `dotenv.ts` reads `.env` only to inject the `cliproxy` provider settings (process env takes precedence); it does not copy `.env` entries into `process.env`.
- `.opencode/` — helpers. `mcp.mjs` is the single launcher for all local MCP servers; `--dry-run` resolves a server without spawning it.
- `scripts/*.mjs` — config validation, MCP dry-run, and startup smoke test.
- `node_modules/` — the MCP server binaries are npm packages installed here.
- `.env` (gitignored) — secrets. `.env.example` is the committed template.

## Adding an MCP Server

Local servers are launched through `.opencode/mcp.mjs`, which resolves the binary in `node_modules/.bin`, merges `.env` variables, and forwards stdio. To add one:

1. `npm install <package>` in this directory so the binary exists under `node_modules/.bin`.
2. Add an entry to `mcp.servers` in `opencode.jsonc`:
   ```json
   "name": {
     "type": "local",
     "command": ["node", "-e", "import(require('url').pathToFileURL(require('os').homedir()+'/.config/opencode/.opencode/mcp.mjs'))", "<bin-name>"]
   }
   ```
   Timeouts default to the shared `mcp.timeout` block (`startup`, `catalog`, `execution`); add a per-server `timeout` object only to override them.
   The `-e` import resolves `.opencode/mcp.mjs` relative to the user's home config directory in one short line. It works identically on Windows, Linux, and macOS without hardcoding paths or backslashes, and needs no TypeScript flag because the launcher is plain ESM (`.mjs`).
3. If the server needs a key, add it to `.env.example` and, if it must exist at startup, to `REQUIRED_ENV_BY_EXECUTABLE` in `.opencode/mcp.mjs`.
4. Remote stdio servers that run through `mcp-remote` (like `github` and `context7`) get an entry in `REMOTE_SERVERS` in `.opencode/mcp.mjs` instead, then a matching `command` entry pointing at the server key.

Never put real secrets in `opencode.jsonc` or any committed file. Use `{env:VAR}` placeholders and keep values in `.env`.

## Secrets Handling

- `.env` is gitignored; `.env.example` lists every required variable and is the source of truth for the variables that the launcher (`.opencode/mcp.mjs`, which merges `.env` for MCP children) and `dotenv.ts` (`CLIPROXY_*` provider settings only) expect. Other `.env` secrets are not exposed to agent shell tools, and `{env:VAR}` placeholders in `opencode.jsonc` are not filled from `.env` by the plugin.
- The global `permissions` rules ask before reading `*.env` and `*.env.*` files (`.env.example` stays allowed), before shell commands that would print those files, and before `git push/reset/restore/clean` and `rm`. Do not bypass these with bash.
- The `security` subagent (`@security`) scans staged diffs for leaked secrets before committing; run it when a commit includes new files or config.
