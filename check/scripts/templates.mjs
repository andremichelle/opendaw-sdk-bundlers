// Runs the templates (../vite, ../nextjs) as they are published, with the SDK from npm, in development and as a
// production build: clicks Play in headless Chromium, requires sound at the output, clicks Stop.
// usage: node scripts/templates.mjs [vite | nextjs ...]
import {execFileSync, spawn} from "node:child_process"
import {existsSync} from "node:fs"
import {join, resolve} from "node:path"
import {chromium} from "playwright"

const root = resolve(import.meta.dirname, "../..")
const templates = [
    {name: "vite", port: 8211, dev: ["npx", "vite", "--port", "8211", "--strictPort"],
        build: ["npm", "run", "build"], serve: ["npx", "vite", "preview", "--port", "8211", "--strictPort"]},
    {name: "nextjs", port: 8212, dev: ["npx", "next", "dev", "-p", "8212"],
        build: ["npm", "run", "build"], serve: ["npx", "next", "start", "-p", "8212"]}
]
const selected = templates.filter(({name}) => process.argv.length <= 2 || process.argv.includes(name))

const start = (command, cwd) => {
    const child = spawn(command[0], command.slice(1), {cwd, detached: true, stdio: "ignore"})
    return () => {try {process.kill(-child.pid, "SIGTERM")} catch {}}
}

const waitForPort = async port => {
    const until = Date.now() + 120_000
    while (Date.now() < until) {
        if (await fetch(`http://localhost:${port}/`).then(response => response.ok, () => false)) {return}
        await new Promise(done => setTimeout(done, 500))
    }
    throw new Error(`nothing answers on port ${port}`)
}

const check = async port => {
    const browser = await chromium.launch({args: ["--autoplay-policy=no-user-gesture-required"]})
    const page = await browser.newPage()
    const errors = []
    page.on("pageerror", error => errors.push(String(error)))
    page.on("console", message => {if (message.type() === "error") {errors.push(message.text())}})
    // taps everything that reaches the speakers
    await page.addInitScript(() => {
        const connect = AudioNode.prototype.connect
        AudioNode.prototype.connect = function (target, ...rest) {
            if (target instanceof AudioDestinationNode) {
                const analyser = this.context.createAnalyser()
                connect.call(this, analyser)
                Reflect.set(window, "__taps", [...(Reflect.get(window, "__taps") ?? []), analyser])
            }
            return connect.call(this, target, ...rest)
        }
    })
    const peak = () => page.evaluate(() => Math.max(0, ...(Reflect.get(window, "__taps") ?? []).map(analyser => {
        const data = new Float32Array(analyser.fftSize)
        analyser.getFloatTimeDomainData(data)
        return Math.max(...data.map(Math.abs))
    })))
    const listen = async () => {
        let loudest = 0
        for (let index = 0; index < 20; index++) {
            loudest = Math.max(loudest, await peak())
            await page.waitForTimeout(100)
        }
        return loudest
    }
    await page.goto(`http://localhost:${port}/`)
    const button = page.locator("#play")
    await button.waitFor()
    await page.waitForFunction(() => document.querySelector("#play")?.disabled === false, null, {timeout: 120_000})
    await button.click()
    await page.waitForTimeout(1000)
    const playing = await listen()
    const status = await page.locator("#status").textContent()
    await button.click()
    await page.waitForTimeout(1500)
    const stopped = await listen()
    const stoppedStatus = await page.locator("#status").textContent()
    await browser.close()
    const ok = playing > 0.01 && stopped < 0.001 && errors.length === 0
    return {ok, playing, stopped, status, stoppedStatus, errors: errors.slice(0, 5)}
}

const results = []
for (const template of selected) {
    const cwd = join(root, template.name)
    if (!existsSync(join(cwd, "node_modules"))) {execFileSync("npm", ["install", "--no-audit", "--no-fund"], {cwd, stdio: "inherit"})}
    for (const mode of ["dev", "build"]) {
        if (mode === "build") {execFileSync(template.build[0], template.build.slice(1), {cwd, stdio: "inherit"})}
        const stop = start(mode === "dev" ? template.dev : template.serve, cwd)
        const result = await waitForPort(template.port).then(() => check(template.port), reason => ({ok: false, error: String(reason)}))
        stop()
        console.log(`${template.name} ${mode}: ${JSON.stringify(result)}`)
        results.push(result)
        await new Promise(done => setTimeout(done, 1000))
    }
}
process.exit(results.every(({ok}) => ok) ? 0 : 1)
