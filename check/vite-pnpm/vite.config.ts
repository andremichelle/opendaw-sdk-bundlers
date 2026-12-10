import {defineConfig} from "vite"
import {openDAW} from "@opendaw/studio-sdk/vite"

export default defineConfig({plugins: [openDAW()], build: {target: "es2022"}})
