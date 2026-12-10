import {DefaultObservableValue, Option, panic} from "@opendaw/lib-std"
import {PPQN} from "@opendaw/lib-dsp"
import {AnimationFrame} from "@opendaw/lib-dom"
import {BooleanField, Float32Field, SchemaBox} from "@opendaw/lib-box"
import {InstrumentFactories, PluginBoxes} from "@opendaw/studio-adapters"
import {
    AudioWorklets, EffectFactories, GlobalSampleLoaderManager, GlobalSoundfontLoaderManager, OfflineEngineRenderer,
    PluginFactories, PluginPackages, Project, SampleService, SoundfontService
} from "@opendaw/studio-core"
import {WasmEngine} from "@opendaw/studio-core-wasm"
import {OPENDAW_SDK_VERSION, SdkAssets} from "@opendaw/studio-sdk"

// A plugin from outside: installs the tremolo built with @opendaw/plugin-kit from its .odplug, puts it after Neon,
// renders with depth 0 and with depth 1 and requires the second to be quieter. The result lands in window.__result.
const PLUGIN = "/acme.tremolo-1.0.0.odplug"
// an effect whose DSP gets its gain (0.25) from its own worker, silent until the worker answers
const JOB_PLUGIN = "/acme.jobgain-1.0.0.odplug"

type Result = {
    status: "running" | "ok" | "error"
    sdk: string
    tool: string
    error?: string
    plugin?: string
    rms?: ReadonlyArray<number>
    jobGain?: number
    realtimeJobGain?: number
}

const rmsOf = (frames: ReadonlyArray<Float32Array>): number =>
    Math.sqrt(frames.reduce((sum, channel) => sum + channel.reduce((inner, sample) => inner + sample * sample, 0), 0)
        / frames.reduce((count, channel) => count + channel.length, 0))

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
        const response = await fetch(PLUGIN)
        if (!response.ok) {return panic(`${PLUGIN}: ${response.status}`)}
        const plugin = await PluginPackages.install(await response.arrayBuffer())
        publish({plugin: `${plugin.manifest.id} ${plugin.manifest.version}`})
        const audioContext = new AudioContext({sampleRate: 48000, latencyHint: 0})
        if (!await WasmEngine.ensureReady(audioContext)) {return panic("The engine is not available")}
        const noFiles = () => Promise.reject(new Error("This app loads no files"))
        const project = Project.new({
            audioContext,
            sampleManager: new GlobalSampleLoaderManager({fetch: noFiles}),
            soundfontManager: new GlobalSoundfontLoaderManager({fetch: noFiles}),
            sampleService: new SampleService(audioContext, {detect: async () => Option.None}),
            soundfontService: new SoundfontService(),
            audioWorklets: new AudioWorklets(audioContext)
        })
        const {audioUnitBox, tremolo} = project.editing.modify(() => {
            const {audioUnitBox} = project.api.createInstrument(InstrumentFactories.Neon)
            project.api.insertEffect(audioUnitBox.midiEffects, EffectFactories.MidiNamed.Euclid)
            return {audioUnitBox, tremolo: project.api.insertEffect(audioUnitBox.audioEffects, PluginFactories.effect(plugin.manifest))}
        }).unwrap("tremolo")
        if (!(tremolo instanceof SchemaBox)) {return panic("the tremolo is no plugin box")}
        const depth = PluginBoxes.fieldAt(tremolo, "depth")
        if (!(depth instanceof Float32Field)) {return panic("depth is no float field")}
        const render = async (value: number): Promise<number> => {
            project.editing.modify(() => depth.setValue(value))
            const audio = await OfflineEngineRenderer.renderSection(project, Option.None,
                {type: "song", key: "check", label: "check", start: 0, end: PPQN.Bar * 2, passes: 1, tail: false},
                new DefaultObservableValue(0))
            return rmsOf(audio.frames)
        }
        const dry = await render(0)
        const deep = await render(1)
        publish({rms: [dry, deep]})
        if (dry === 0) {return panic("The offline render is silent")}
        if (deep > dry * 0.8) {return panic("The tremolo does not change the level")}
        const jobResponse = await fetch(JOB_PLUGIN)
        if (!jobResponse.ok) {return panic(`${JOB_PLUGIN}: ${jobResponse.status}`)}
        const jobPlugin = await PluginPackages.install(await jobResponse.arrayBuffer())
        project.editing.modify(() => depth.setValue(0))
        const jobGain = project.editing.modify(() => project.api.insertEffect(
            audioUnitBox.audioEffects, PluginFactories.effect(jobPlugin.manifest))).unwrap("jobGain")
        if (!(jobGain instanceof SchemaBox)) {return panic("the job gain is no plugin box")}
        const enabled = PluginBoxes.fieldAt(jobGain, "enabled")
        if (!(enabled instanceof BooleanField)) {return panic("enabled is no boolean field")}
        const renderJob = async (on: boolean): Promise<number> => {
            project.editing.modify(() => enabled.setValue(on))
            const audio = await OfflineEngineRenderer.renderSection(project, Option.None,
                {type: "song", key: "check", label: "check", start: 0, end: PPQN.Bar * 2, passes: 1, tail: false},
                new DefaultObservableValue(0))
            return rmsOf(audio.frames)
        }
        const bypassed = await renderJob(false)
        const scaled = await renderJob(true)
        publish({jobGain: scaled / bypassed})
        if (scaled / bypassed < 0.2 || scaled / bypassed > 0.26) {return panic(`The worker's gain is not applied: ${scaled / bypassed}`)}
        const worklet = project.startAudioWorklet()
        await project.engine.isReady()
        await audioContext.resume()
        const analyser = audioContext.createAnalyser()
        analyser.fftSize = 2048
        worklet.connect(analyser)
        const listen = async (on: boolean): Promise<number> => {
            project.editing.modify(() => enabled.setValue(on))
            project.engine.setPosition(0)
            project.engine.play()
            await new Promise(resolve => setTimeout(resolve, 500))
            const buffer = new Float32Array(analyser.fftSize)
            const levels: Array<number> = []
            for (let index = 0; index < 20; index++) {
                analyser.getFloatTimeDomainData(buffer)
                levels.push(rmsOf([buffer]))
                await new Promise(resolve => setTimeout(resolve, 50))
            }
            project.engine.stop(true)
            await new Promise(resolve => setTimeout(resolve, 200))
            return levels.reduce((sum, level) => sum + level, 0) / levels.length
        }
        const live = await listen(false)
        const liveScaled = await listen(true)
        publish({realtimeJobGain: liveScaled / live})
        if (live === 0) {return panic("The realtime output is silent")}
        if (liveScaled / live < 0.15 || liveScaled / live > 0.35) {return panic(`The worker's gain is not applied in realtime: ${liveScaled / live}`)}
        publish({status: "ok"})
    } catch (reason) {
        publish({status: "error", error: reason instanceof Error ? String(reason.stack ?? reason.message) : String(reason)})
    }
}
