import {defineConfig} from "vite"
import {openDAW} from "@opendaw/studio-sdk/vite"

// openDAW() serves the SDK's runtime files under /opendaw, sets the cross-origin isolation headers in dev and
// preview, and writes the files into the build
export default defineConfig({plugins: [openDAW()], build: {target: "es2022"}})
