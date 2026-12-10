"use client"
import {useEffect, useState} from "react"
import type {Studio} from "../src/studio"

export default function Page() {
    const [studio, setStudio] = useState<Studio | null>(null)
    const [playing, setPlaying] = useState(false)
    const [status, setStatus] = useState("Loading the engine...")
    useEffect(() => {
        // the engine runs in the browser only, so it is imported on the client
        import("../src/studio").then(({Studio}) => Studio.create()).then(created => {
            setStudio(created)
            setStatus("Ready. The browser starts audio only after a click.")
        }, (reason: unknown) => setStatus(`Could not start: ${String(reason)}`))
    }, [])
    const toggle = async () => {
        if (studio === null) {return}
        const nowPlaying = await studio.toggle()
        setPlaying(nowPlaying)
        setStatus(nowPlaying ? "Playing Neon through Euclid and Delay" : "Stopped")
    }
    return <main>
        <h1>openDAW SDK + Next.js</h1>
        <button id="play" disabled={studio === null} onClick={toggle}>{playing ? "Stop" : "Play"}</button>
        <p id="status">{status}</p>
    </main>
}
