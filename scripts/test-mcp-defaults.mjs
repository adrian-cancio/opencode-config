import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { fileURLToPath } from "node:url"

// The fixtures rely on POSIX permissions and shebang executables.
if (process.platform === "win32") {
  console.log("skip mcp defaults test: requires POSIX permissions and shebang executables")
  process.exit(0)
}

// The launcher copy is isolated from the real config and receives a clean env.
const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, "..")
const source = fs.readFileSync(path.join(root, ".opencode", "mcp.mjs"), "utf8")
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "mcp-defaults-"))
const fake = (name) => path.join(tmp, "fake", name)
fs.mkdirSync(fake("."), { recursive: true })
let patched = source
for (const [from, to] of [
  ['"/opt/google/chrome/chrome"', fake("chrome")],
  ['"/usr/bin/chromium-browser"', fake("chromium-browser")],
  ['"/usr/bin/chromium"', fake("chromium")],
]) {
  assert.ok(patched.includes(from), `missing path ${from}`)
  patched = patched.replace(from, JSON.stringify(to))
}
fs.mkdirSync(path.join(tmp, ".opencode"))
const launcher = path.join(tmp, ".opencode", "mcp.mjs")
fs.writeFileSync(launcher, patched)
fs.mkdirSync(path.join(tmp, "node_modules", ".bin"), { recursive: true })
fs.writeFileSync(path.join(tmp, "node_modules", ".bin", "playwright-mcp"),
  `#!${process.execPath}\nprocess.stdout.write(JSON.stringify({args: process.argv.slice(2)}))\n`, { mode: 0o755 })
function run(server, { env = {}, args = [], dry = false } = {}) {
  const result = spawnSync(process.execPath, [launcher, ...(dry ? ["--dry-run"] : []), server, ...args],
    { encoding: "utf8", env })
  assert.equal(result.status, 0, result.stderr)
  return dry ? result.stdout : JSON.parse(result.stdout)
}
let count = 0
function ok(label) { count++; console.log(`pass ${label}`) }
try {
  const exe = (p) => fs.writeFileSync(p, "", { mode: 0o755 })
  assert.deepEqual(run("playwright-mcp").args, [])
  exe(fake("chromium"))
  assert.deepEqual(run("playwright-mcp").args, ["--executable-path", fake("chromium")])
  exe(fake("chromium-browser"))
  const defaultArgs = ["--executable-path", fake("chromium-browser")]
  assert.deepEqual(run("playwright-mcp").args, defaultArgs)
  ok("playwright: absent candidates and preferred executable")
  for (const flag of ["executable-path", "browser", "config", "cdp-endpoint", "endpoint", "extension"]) {
    for (const args of [[`--${flag}`, "chosen"], [`--${flag}=chosen`]]) {
      assert.deepEqual(run("playwright-mcp", { args }).args, args)
    }
  }
  ok("playwright: all six flags in both forms")
  for (const key of ["PLAYWRIGHT_MCP_BROWSER", "PLAYWRIGHT_MCP_EXECUTABLE_PATH", "PLAYWRIGHT_MCP_CONFIG", "PLAYWRIGHT_MCP_CDP_ENDPOINT", "PLAYWRIGHT_MCP_ENDPOINT", "PLAYWRIGHT_MCP_EXTENSION"]) {
    assert.deepEqual(run("playwright-mcp", { env: { [key]: " chosen " } }).args, [])
    assert.deepEqual(run("playwright-mcp", { env: { [key]: "  " } }).args, defaultArgs)
    assert.deepEqual(run("playwright-mcp", { env: { [key]: "" } }).args, defaultArgs)
  }
  ok("playwright: all six env settings, including empty and whitespace")
  assert.deepEqual(run("playwright-mcp", { args: ["--browser-x"] }).args, ["--browser-x", ...defaultArgs])
  fs.chmodSync(fake("chromium-browser"), 0o644)
  assert.deepEqual(run("playwright-mcp").args, ["--executable-path", fake("chromium")])
  fs.chmodSync(fake("chromium"), 0o644)
  assert.deepEqual(run("playwright-mcp").args, [])
  fs.rmSync(fake("chromium-browser"))
  fs.mkdirSync(fake("chromium-browser"))
  fs.chmodSync(fake("chromium"), 0o755)
  assert.deepEqual(run("playwright-mcp").args, ["--executable-path", fake("chromium")])
  ok("playwright: execute permission and regular file checks")
  exe(fake("chrome"))
  assert.deepEqual(run("playwright-mcp").args, [])
  assert.ok(!run("playwright-mcp", { dry: true }).includes("--executable-path"))
  fs.rmSync(fake("chrome"))
  assert.ok(run("playwright-mcp", { dry: true }).includes(fake("chromium")))
  ok("playwright: existing Chrome and dry-run")
  console.log(`all ${count} groups passed`)
} finally {
  fs.rmSync(tmp, { recursive: true, force: true })
}
