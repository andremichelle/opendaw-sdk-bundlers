import {DefaultObservableValue, Option, panic} from "@opendaw/lib-std"
import {PPQN} from "@opendaw/lib-dsp"
import {AnimationFrame} from "@opendaw/lib-dom"
import {InstrumentFactories} from "@opendaw/studio-adapters"
import {
    AudioWorklets, EffectFactories, GlobalSampleLoaderManager, GlobalSoundfontLoaderManager, OfflineEngineRenderer,
    Project, SampleService, SoundfontService
} from "@opendaw/studio-core"
import {WasmEngine} from "@opendaw/studio-core-wasm"
import {OPENDAW_SDK_VERSION, SdkAssets} from "@opendaw/studio-sdk"

// The same app in every build tool folder: install the SDK's files, build a project from stock plugins,
// render it offline and play it in realtime. The result lands in window.__result for scripts/check.mjs.
type Result = {
    status: "running" | "ok" | "error"
    sdk: string
    tool: string
    error?: string
    devices?: ReadonlyArray<string>
    rms?: ReadonlyArray<number>
    frames?: number
    position?: number
}

export const run = async (tool: string): Promise<void> => {
    const result: { value: Result } = {value: {status: "running", sdk: OPENDAW_SDK_VERSION, tool}}
    const publish = (value: Partial<Result>) => {
        result.value = {...result.value, ...value}
        Reflect.set(window, "__result", result.value)
        const output = document.querySelector("#result")
        if (output !== null) {output.textContent = JSON.stringify(result.value, null, 1)}
    }
    publish({})
    try {
        if (!crossOriginIsolated) {return panic("The page is not cross-origin isolated")}
        AnimationFrame.start(window)
        await SdkAssets.install()
        const audioContext = new AudioContext({sampleRate: 48000, latencyHint: 0})
        if (!await WasmEngine.ensureReady(audioContext)) {return panic("The engine is not available")}
        const noFiles = () => Promise.reject(new Error("This app loads no files"))
        const env = {
            audioContext,
            sampleManager: new GlobalSampleLoaderManager({fetch: noFiles}),
            soundfontManager: new GlobalSoundfontLoaderManager({fetch: noFiles}),
            sampleService: new SampleService(audioContext, {detect: async () => Option.None}),
            soundfontService: new SoundfontService(),
            audioWorklets: new AudioWorklets(audioContext)
        }
        const project = Project.new(env)
        project.editing.modify(() => {
            const {audioUnitBox} = project.api.createInstrument(InstrumentFactories.Neon)
            project.api.insertEffect(audioUnitBox.midiEffects, EffectFactories.MidiNamed.Euclid)
            project.api.insertEffect(audioUnitBox.midiEffects, EffectFactories.MidiNamed.Zeitgeist)
            project.api.insertEffect(audioUnitBox.audioEffects, EffectFactories.AudioNamed.Fold)
            project.api.insertEffect(audioUnitBox.audioEffects, EffectFactories.AudioNamed.Delay)
            project.api.insertEffect(audioUnitBox.audioEffects, EffectFactories.AudioNamed.Convolver)
        })
        const devices = project.boxGraph.boxes().map(box => box.name).filter(name => name.endsWith("DeviceBox"))
        publish({devices})
        const audio = await OfflineEngineRenderer.renderSection(project, Option.None,
            {type: "song", key: "check", label: "check", start: 0, end: PPQN.Bar * 2, passes: 1, tail: false}, new DefaultObservableValue(0))
        const rms = audio.frames.map(channel => Math.sqrt(channel.reduce((sum, sample) => sum + sample * sample, 0) / channel.length))
        publish({rms, frames: audio.numberOfFrames})
        if (rms.every(value => value === 0)) {return panic("The offline render is silent")}
        project.startAudioWorklet()
        await project.engine.isReady()
        await audioContext.resume()
        project.engine.play()
        await new Promise(resolve => setTimeout(resolve, 1500))
        const position = project.engine.position.getValue()
        project.engine.stop(true)
        publish({position})
        if (position <= 0) {return panic("The transport did not move")}
        publish({status: "ok"})
    } catch (reason) {
        publish({status: "error", error: reason instanceof Error ? String(reason.stack ?? reason.message) : String(reason)})
    }
}
