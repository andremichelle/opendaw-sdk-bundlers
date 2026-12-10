import {Option} from "@opendaw/lib-std"
import {AnimationFrame} from "@opendaw/lib-dom"
import {InstrumentFactories} from "@opendaw/studio-adapters"
import {
    AudioWorklets, EffectFactories, GlobalSampleLoaderManager, GlobalSoundfontLoaderManager, Project, SampleService,
    SoundfontService
} from "@opendaw/studio-core"
import {WasmEngine} from "@opendaw/studio-core-wasm"
import {SdkAssets} from "@opendaw/studio-sdk"

// A project with one instrument and two effects, all stock plugins, played by the openDAW engine in this page.
export class Studio {
    static async create(): Promise<Studio> {
        // the engine needs a SharedArrayBuffer, the build tool wrapper sets the headers that allow it
        if (!crossOriginIsolated) {throw new Error("The page is not cross-origin isolated")}
        // workers, engine and stock plugins, served by the build tool wrapper under /opendaw
        await SdkAssets.install()
        // the engine reports its state (playing, position, meters) once per animation frame
        AnimationFrame.start(window)
        const audioContext = new AudioContext({latencyHint: 0})
        if (!await WasmEngine.ensureReady(audioContext)) {throw new Error("This browser cannot run the engine")}
        // this project loads no samples or soundfonts, a real app fetches them from its own storage here
        const noFiles = () => Promise.reject(new Error("This app loads no files"))
        const project = Project.new({
            audioContext,
            sampleManager: new GlobalSampleLoaderManager({fetch: noFiles}),
            soundfontManager: new GlobalSoundfontLoaderManager({fetch: noFiles}),
            sampleService: new SampleService(audioContext, {detect: async () => Option.None}),
            soundfontService: new SoundfontService(),
            audioWorklets: new AudioWorklets(audioContext)
        })
        // every change to a project is one undoable transaction
        project.editing.modify(() => {
            const {audioUnitBox} = project.api.createInstrument(InstrumentFactories.Neon)
            // Euclid writes the notes, so the project needs no note regions
            project.api.insertEffect(audioUnitBox.midiEffects, EffectFactories.MidiNamed.Euclid)
            project.api.insertEffect(audioUnitBox.audioEffects, EffectFactories.AudioNamed.Delay)
        })
        project.startAudioWorklet()
        await project.engine.isReady()
        return new Studio(audioContext, project)
    }

    readonly #audioContext: AudioContext
    readonly #project: Project

    private constructor(audioContext: AudioContext, project: Project) {
        this.#audioContext = audioContext
        this.#project = project
    }

    get project(): Project {return this.#project}

    // call from a click: browsers start audio only after a user gesture
    async toggle(): Promise<boolean> {
        const {engine} = this.#project
        if (engine.isPlaying.getValue()) {
            engine.stop(true)
            return false
        }
        await this.#audioContext.resume()
        engine.play()
        return true
    }
}
