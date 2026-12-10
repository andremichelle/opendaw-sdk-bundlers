// Runs every tool folder in development and as a production build, opens it in headless Chromium and waits for the
// shared app's result. usage: node scripts/check.mjs [tool ...] [--dev-only | --build-only]
import {execFileSync, spawn} from "node:child_process"
import {copyFileSync, existsSync, mkdirSync} from "node:fs"
import {join, resolve} from "node:path"
import {chromium, firefox, webkit} from "playwright"
import {tools} from "./tools.mjs"

const root = resolve(import.meta.dirname, "..")
const args = process.argv.slice(2)
const selected = tools.filter(({name}) => args.filter(arg => !arg.startsWith("--")).length === 0 || args.includes(name))
const modes = args.includes("--dev-only") ? ["dev"] : args.includes("--build-only") ? ["build"] : ["dev", "build"]

const waitForPort = async (port, seconds) => {
    const until = Date.now() + seconds * 1000
    while (Date.now() < until) {
        const ok = await fetch(`http://localhost:${port}/`).then(response => response.status < 500, () => false)
        if (ok) {return}
        await new Promise(done => setTimeout(done, 500))
    }
    throw new Error(`nothing answers on port ${port} after ${seconds} s`)
}

const start = (command, cwd) => {
    const child = spawn(command[0], command.slice(1), {cwd, detached: true, stdio: ["ignore", "pipe", "pipe"]})
    const output = []
    child.stdout.on("data", chunk => output.push(String(chunk)))
    child.stderr.on("data", chunk => output.push(String(chunk)))
    return {output, stop: () => {try {process.kill(-child.pid, "SIGTERM")} catch {}}}
}

const open = async port => {
    // BROWSER=firefox or BROWSER=webkit (Safari's engine) runs the same check in another engine
    const engine = process.env.BROWSER ?? "chromium"
    const browser = engine === "firefox"
        ? await firefox.launch({firefoxUserPrefs: {"media.autoplay.default": 0, "media.autoplay.block-webaudio": false}})
        : engine === "webkit" ? await webkit.launch() : await chromium.launch({args: ["--autoplay-policy=no-user-gesture-required"]})
    const page = await browser.newPage()
    const errors = []
    page.on("pageerror", error => errors.push(String(error)))
    page.on("console", message => {if (message.type() === "error" || process.env.ALL_LOGS) {errors.push(`${message.type()}: ${message.text()}`)}})
    await page.goto(`http://localhost:${port}/`)
    const result = await page.waitForFunction(() => {
        const value = Reflect.get(window, "__result")
        return value !== undefined && value.status !== "running" ? value : null
    }, null, {timeout: 180_000, polling: 500}).then(handle => handle.jsonValue(), reason => ({status: "error", error: String(reason)}))
    await browser.close()
    return {...result, consoleErrors: process.env.ALL_LOGS ? errors.filter(line => !/vite|DedicatedWorker|exported/.test(line)).slice(-25) : errors.slice(0, 5)}
}

const report = []
for (const tool of selected) {
    const cwd = join(root, tool.name)
    mkdirSync(join(cwd, "src"), {recursive: true})
    copyFileSync(join(root, "shared", "app.ts"), join(cwd, "src", "app.ts"))
    copyFileSync(join(root, "shared", "third-party.ts"), join(cwd, "src", "third-party.ts"))
    if (!existsSync(join(cwd, "node_modules")) && !existsSync(join(cwd, ".pnp.cjs"))) {execFileSync("npm", ["install", "--no-audit", "--no-fund"], {cwd, stdio: "inherit"})}
    for (const mode of modes) {
        const label = `${tool.name} ${mode}`
        console.log(`== ${label}`)
        const step = {tool: tool.name, mode}
        try {
            if (mode === "build") {execFileSync(tool.build[0], tool.build.slice(1), {cwd, stdio: "inherit"})}
            const server = start(mode === "dev" ? tool.dev : tool.serve, cwd)
            try {
                await waitForPort(tool.port, 180)
                Object.assign(step, await open(tool.port))
            } finally {
                server.stop()
                if (step.status !== "ok") {step.serverOutput = server.output.join("").slice(-1500)}
            }
        } catch (reason) {
            Object.assign(step, {status: "error", error: String(reason).slice(0, 1500)})
        }
        console.log(`   ${step.status}${step.error === undefined ? "" : `: ${step.error.split("\n")[0]}`}`)
        report.push(step)
    }
}
console.log(JSON.stringify(report, null, 1))
process.exit(report.every(({status}) => status === "ok") ? 0 : 1)
