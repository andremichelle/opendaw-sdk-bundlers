// a static server with the headers the engine needs (cross-origin isolation), usage: node serve.mjs <folder> <port>
import {createServer} from "node:http"
import {existsSync, readFileSync, statSync} from "node:fs"
import {extname, join, resolve} from "node:path"

const [folder = "dist", port = "8200"] = process.argv.slice(2)
const root = resolve(folder)
const types = {".js": "text/javascript", ".html": "text/html", ".wasm": "application/wasm", ".json": "application/json",
    ".css": "text/css", ".map": "application/json"}
createServer((request, response) => {
    const path = decodeURIComponent((request.url ?? "/").split("?")[0])
    const candidate = resolve(join(root, path))
    const file = existsSync(candidate) && statSync(candidate).isDirectory() ? join(candidate, "index.html") : candidate
    response.setHeader("Cross-Origin-Opener-Policy", "same-origin")
    response.setHeader("Cross-Origin-Embedder-Policy", "require-corp")
    if (!file.startsWith(root) || !existsSync(file)) {
        response.statusCode = 404
        response.end(`not found: ${path}`)
        return
    }
    response.setHeader("Content-Type", types[extname(file)] ?? "application/octet-stream")
    response.end(readFileSync(file))
}).listen(Number(port), () => console.log(`http://localhost:${port}/`))
