import fs from "node:fs"
import net from "node:net"
import os from "node:os"
import path from "node:path"
import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { fileURLToPath } from "node:url"

// The launcher copy is isolated from the real config and receives a clean env.
const here = path.dirname(fileURLToPath(import.meta.url))
const root = fs.existsSync(path.join(here, "..", ".opencode", "mcp.mjs"))
  ? path.resolve(here, "..") : "/home/cancio/.config/opencode"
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
// Also redirect the removed docker paths if a regression restores them.
for (const [from, to] of [
  ['"/var/run/docker.sock"', fake("std.sock")],
  ['`/run/user/${uid}/podman/podman.sock`', fake("podman.sock")],
  ['`/run/user/${uid}/docker.sock`', fake("docker.sock")],
]) patched = patched.replace(from, JSON.stringify(to))
fs.mkdirSync(path.join(tmp, ".opencode"))
const launcher = path.join(tmp, ".opencode", "mcp.mjs")
fs.writeFileSync(launcher, patched)
fs.mkdirSync(path.join(tmp, "node_modules", ".bin"), { recursive: true })
for (const name of ["mcp-docker-server", "playwright-mcp"]) {
  fs.writeFileSync(path.join(tmp, "node_modules", ".bin", name),
    `#!${process.execPath}\nprocess.stdout.write(JSON.stringify({args: process.argv.slice(2), dockerHost: process.env.DOCKER_HOST ?? null}))\n`, { mode: 0o755 })
}
function run(server, { env = {}, args = [], dry = false } = {}) {
  const result = spawnSync(process.execPath, [launcher, ...(dry ? ["--dry-run"] : []), server, ...args],
    { encoding: "utf8", env })
  assert.equal(result.status, 0, result.stderr)
  return dry ? result.stdout : JSON.parse(result.stdout)
}
let count = 0
function ok(label) { count++; console.log(`pass ${label}`) }
const servers = []
async function socket(p) {
  const server = net.createServer()
  await new Promise((resolve, reject) => { server.once("error", reject); server.listen(p, resolve) })
  servers.push(server)
}
try {
  // Exercise all combinations of present/absent sockets and inaccessible socket
  // permissions. Inaccessible stat traversal is tested separately below.
  for (let combination = 0; combination < 27; combination++) {
    const names = ["std.sock", "podman.sock", "docker.sock"]
    for (let i = 0; i < names.length; i++) {
      const state = Math.floor(combination / 3 ** i) % 3
      if (state) {
        await socket(fake(names[i]))
        fs.chmodSync(fake(names[i]), state === 1 ? 0o700 : 0o000)
      }
    }
    for (const host of [undefined, "", "   ", "unix:///explicit"]) {
      const env = host === undefined ? {} : { DOCKER_HOST: host }
      assert.equal(run("mcp-docker-server", { env }).dockerHost, host ?? null)
    }
    for (const server of servers.splice(0)) await new Promise((resolve) => server.close(resolve))
    for (const name of names) fs.rmSync(fake(name), { force: true })
  }
  ok("docker: all socket presence and permission combinations preserve DOCKER_HOST")
  fs.mkdirSync(fake("locked"))
  fs.symlinkSync(fake("locked/socket"), fake("std.sock"))
  fs.chmodSync(fake("locked"), 0o000)
  assert.equal(run("mcp-docker-server").dockerHost, null)
  fs.chmodSync(fake("locked"), 0o700)
  fs.rmSync(fake("std.sock"))
  ok("docker: inaccessible socket path does not set DOCKER_HOST")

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
  for (const server of servers) await new Promise((resolve) => server.close(resolve))
  if (fs.existsSync(fake("locked"))) fs.chmodSync(fake("locked"), 0o700)
  fs.rmSync(tmp, { recursive: true, force: true })
}
