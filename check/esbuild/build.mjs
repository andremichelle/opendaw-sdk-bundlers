// esbuild has no dev server with custom headers: --watch rebuilds, --serve <port> serves dist with ../scripts/serve.mjs
import {execFileSync, spawn} from "node:child_process"
import {copyFileSync, mkdirSync} from "node:fs"
import {context} from "esbuild"

const watch = process.argv.includes("--watch")
const port = process.argv[process.argv.indexOf("--serve") + 1]
mkdirSync("dist", {recursive: true})
execFileSync("npx", ["opendaw-sdk", "copy", "dist/opendaw"], {stdio: "inherit"})
copyFileSync("index.html", "dist/index.html")
const build = await context({
    entryPoints: ["src/main.ts"], outdir: "dist", bundle: true, format: "esm", platform: "browser", target: "es2022",
    splitting: true, sourcemap: true, logLevel: "info"
})
if (watch) {
    await build.rebuild()
    await build.watch()
    if (process.argv.includes("--serve")) {spawn("node", ["../scripts/serve.mjs", "dist", port], {stdio: "inherit"})}
} else {
    await build.rebuild()
    await build.dispose()
}
