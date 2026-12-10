// every build tool folder: how it runs in development and as a production build, and the port it serves on
export const tools = [
    {name: "vite", port: 8201, dev: ["npx", "vite", "--port", "8201", "--strictPort"],
        build: ["npx", "vite", "build"], serve: ["npx", "vite", "preview", "--port", "8201", "--strictPort"]},
    {name: "webpack", port: 8202, dev: ["npx", "webpack", "serve", "--mode", "development", "--port", "8202"],
        build: ["npx", "webpack", "--mode", "production"], serve: ["node", "../scripts/serve.mjs", "dist", "8202"]},
    {name: "next-webpack", port: 8203, dev: ["npx", "next", "dev", "--webpack", "-p", "8203"],
        build: ["npx", "next", "build", "--webpack"], serve: ["npx", "next", "start", "-p", "8203"]},
    {name: "next-turbopack", port: 8204, dev: ["npx", "next", "dev", "--turbopack", "-p", "8204"],
        build: ["npx", "next", "build", "--turbopack"], serve: ["npx", "next", "start", "-p", "8204"]},
    {name: "esbuild", port: 8205, dev: ["node", "build.mjs", "--watch", "--serve", "8205"],
        build: ["node", "build.mjs"], serve: ["node", "../scripts/serve.mjs", "dist", "8205"]},
    {name: "parcel", port: 8206, dev: ["npm", "run", "dev"],
        build: ["npm", "run", "build"], serve: ["node", "../scripts/serve.mjs", "dist", "8206"]},
    {name: "vite-plugin", port: 8207, dev: ["npx", "vite", "--port", "8207", "--strictPort"],
        build: ["npx", "vite", "build"], serve: ["npx", "vite", "preview", "--port", "8207", "--strictPort"]},
    {name: "vite-pnpm", port: 8208, dev: ["npx", "vite", "--port", "8208", "--strictPort"],
        build: ["npx", "vite", "build"], serve: ["npx", "vite", "preview", "--port", "8208", "--strictPort"]},
    {name: "vite-yarn", port: 8209, dev: ["corepack", "yarn", "vite", "--port", "8209", "--strictPort"],
        build: ["corepack", "yarn", "vite", "build"], serve: ["corepack", "yarn", "vite", "preview", "--port", "8209", "--strictPort"]}
]
