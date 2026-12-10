# openDAW SDK: build tool checks

For SDK maintainers. The templates are in `../vite` and `../nextjs`, `npm run templates` checks them with the SDK from
npm. The folders here check an SDK built from a local openDAW checkout before it is published.

One small app (`shared/app.ts`) in a folder per build tool. It installs the SDK's runtime files with
`SdkAssets.install()`, builds a project from stock plugins (Neon, Euclid, Zeitgeist, Fold, Delay, Convolver), renders
it offline and plays it in realtime. Each folder serves the runtime files the way the SDK documents for that tool.

| Folder           | Runtime files                                   | Headers (cross-origin isolation)        |
|------------------|-------------------------------------------------|-----------------------------------------|
| `vite`           | `openDAW()` from `@opendaw/studio-sdk/vite`     | the plugin, dev and preview             |
| `webpack`        | `OpenDAWWebpackPlugin` from `.../webpack`       | the plugin (dev), `scripts/serve.mjs`   |
| `next-webpack`   | `withOpenDAW` from `.../next`, `next --webpack` | the wrapper                             |
| `next-turbopack` | `withOpenDAW`, `next --turbopack`               | the wrapper                             |
| `esbuild`        | `npx opendaw-sdk copy dist/opendaw`             | `scripts/serve.mjs`                     |
| `parcel`         | `npx opendaw-sdk copy dist/opendaw`             | `.proxyrc.cjs` (dev), `scripts/serve.mjs` |
| `vite-plugin`    | as `vite`, plus a third-party plugin            | the plugin, dev and preview             |
| `vite-pnpm`      | as `vite`, installed with pnpm (strict)         | the plugin, dev and preview             |
| `vite-yarn`      | as `vite`, installed with Yarn Plug'n'Play      | the plugin, dev and preview             |

`vite-plugin` installs `public/acme.tremolo-1.0.0.odplug` (built with `@opendaw/plugin-kit` in
`../opendaw-plugin-tremolo`) with `PluginPackages.install`, puts it after Neon with `PluginFactories.effect` and
requires a render with full depth to be quieter than one without (`shared/third-party.ts`). It also installs
`public/acme.jobgain-1.0.0.odplug` (`../opendaw-plugin-jobgain`), an effect whose DSP gets its gain (0.25) from its
own worker, and requires that gain offline and in realtime.

`vite-pnpm` is installed with `pnpm install` and does not list `@opendaw/stock-plugins`: the SDK's wrapper must
find it through the SDK's own dependencies. `vite-yarn` is installed with `corepack yarn install` (Plug'n'Play, every package may
only import what it declares), the check skips `npm install` for it.

Parcel needs two settings in `package.json`: `"@parcel/resolver-default": {"packageExports": true}`, and an alias of
`zod` to `zod-shim.js`, because Parcel breaks zod 4's `export * as z` (`z.boolean is not a function`).

## Run

Everything runs from this folder (`cd check`), next to an openDAW checkout at `../../openDAW`.

1. Build the SDK in the openDAW checkout: `npx turbo run build --filter=@opendaw/studio-sdk...`
2. `npm install`, then `npm run pack`: packs the SDK and every package it pulls in into `tarballs/` and points every
   folder at them, nothing comes from the registry.
3. `npm run check` runs every folder in development and as a production build and opens it in headless Chromium.
   `node scripts/check.mjs vite --dev-only` checks one folder in one mode. After a new pack, delete the folders'
   `node_modules` AND `package-lock.json`: a lockfile pins the old tarball's checksum and npm reinstalls the cached
   old package.
