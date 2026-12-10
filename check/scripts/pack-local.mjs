// Packs @opendaw/studio-sdk and every workspace package it pulls in from a local openDAW checkout into tarballs/,
// and points every tool folder at them, so npm install resolves no openDAW package from the registry.
// usage: node scripts/pack-local.mjs ../../openDAW
import {execFileSync} from "node:child_process"
import {existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync} from "node:fs"
import {dirname, join, resolve} from "node:path"
import {fileURLToPath} from "node:url"
import {tools} from "./tools.mjs"

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const checkout = resolve(process.argv[2] ?? "../../openDAW")
const tarballs = join(root, "tarballs")

const workspaces = new Map()
const walk = dir => readdirSync(dir, {withFileTypes: true}).forEach(entry => {
    if (!entry.isDirectory() || entry.name === "node_modules") {return}
    const folder = join(dir, entry.name)
    const manifest = join(folder, "package.json")
    if (existsSync(manifest)) {
        const json = JSON.parse(readFileSync(manifest, "utf8"))
        workspaces.set(json.name, {folder, json})
    } else {
        walk(folder)
    }
})
walk(join(checkout, "packages"))

const closure = new Set()
const visit = name => {
    const workspace = workspaces.get(name)
    if (workspace === undefined || closure.has(name)) {return}
    if (workspace.json.private === true) {throw new Error(`${name} is private, the SDK must not depend on it`)}
    closure.add(name)
    Object.keys(workspace.json.dependencies ?? {}).forEach(visit)
}
visit("@opendaw/studio-sdk")

rmSync(tarballs, {recursive: true, force: true})
mkdirSync(tarballs)
const files = Object.fromEntries([...closure].sort().map(name => {
    const output = execFileSync("npm", ["pack", "--pack-destination", tarballs, "--ignore-scripts"],
        {cwd: workspaces.get(name).folder, encoding: "utf8"})
    const file = output.trim().split("\n").pop()
    console.log(`packed ${file}`)
    return [name, `file:../tarballs/${file}`]
}))
tools.forEach(({name}) => {
    const path = join(root, name, "package.json")
    const pkg = JSON.parse(readFileSync(path, "utf8"))
    pkg.dependencies = {...pkg.dependencies, "@opendaw/studio-sdk": files["@opendaw/studio-sdk"]}
    pkg.overrides = files
    writeFileSync(path, JSON.stringify(pkg, null, 2) + "\n")
})
console.log(`${closure.size} packages, ${tools.length} tool folders updated`)
