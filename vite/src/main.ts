import {Studio} from "./studio"

const button = document.querySelector<HTMLButtonElement>("#play")
const status = document.querySelector<HTMLParagraphElement>("#status")
if (button === null || status === null) {throw new Error("index.html lacks #play or #status")}

Studio.create().then(studio => {
    status.textContent = "Ready. The browser starts audio only after a click."
    button.disabled = false
    button.onclick = async () => {
        const playing = await studio.toggle()
        button.textContent = playing ? "Stop" : "Play"
        status.textContent = playing ? "Playing Neon through Euclid and Delay" : "Stopped"
    }
}, (reason: unknown) => {status.textContent = `Could not start: ${String(reason)}`})
