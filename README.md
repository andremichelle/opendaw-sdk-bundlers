# openDAW SDK templates

Starting points for a web app that runs the [openDAW](https://opendaw.studio) audio engine with
[`@opendaw/studio-sdk`](https://www.npmjs.com/package/@opendaw/studio-sdk).

| Folder               | Build tool                    |
|----------------------|-------------------------------|
| [`vite`](vite)       | Vite                          |
| [`nextjs`](nextjs)   | Next.js (App Router)          |

Both build the same small app: a project with one instrument (Neon), a MIDI effect that writes the notes (Euclid)
and an audio effect (Delay), and a button that plays and stops it.

## Start

Copy one folder:

```sh
npx degit andremichelle/opendaw-sdk-bundlers/vite my-app
cd my-app
npm install
npm run dev
```

For Next.js take `andremichelle/opendaw-sdk-bundlers/nextjs`. Open the address the dev server prints and press Play.

## What the templates show

1. **Runtime files.** The SDK runs code that cannot be bundled into your app: a worker, the audio engine (a worklet
   and wasm binaries) and the stock devices. The build tool wrapper serves them under `/opendaw` in development and
   writes them into the build: `openDAW()` in `vite.config.ts`, `withOpenDAW()` in `next.config.mjs`.
   `SdkAssets.install()` loads them at startup.
2. **Cross-origin isolation.** The engine needs a `SharedArrayBuffer`, so the page must be served with
   `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp`. The wrappers set
   both. Your production host must send them too.
3. **A project.** `src/studio.ts` creates the project, adds the devices in one `editing.modify` transaction (one undo
   step) and starts the engine.
4. **Audio after a click.** Browsers start audio only after a user gesture, so `toggle()` resumes the
   `AudioContext` from the button.

## Next steps

1. [SDK README](https://github.com/andremichelle/openDAW/tree/next-release/packages/studio/sdk): runtime files, other build
   tools (webpack, esbuild, Parcel), latency calibration, notifications.
2. [Migrating to SDK 0.1.0](https://github.com/andremichelle/openDAW/blob/next-release/packages/studio/sdk/MIGRATION.md):
   the stock devices are plugins, their fields are addressed by name.
3. [Create a plugin](https://opendaw.community/manuals/create-a-plugin): write your own devices.

## check

[`check`](check) holds the tests the SDK is released with: the templates with the SDK from npm, and every build tool
against an SDK built from a local openDAW checkout.

## License

[AGPL v3 (or later)](https://www.gnu.org/licenses/agpl-3.0.txt), like openDAW and the SDK. An app built from a
template is AGPL too.
