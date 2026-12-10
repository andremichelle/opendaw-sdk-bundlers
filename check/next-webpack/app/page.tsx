"use client"
import {useEffect} from "react"

export default function Page() {
    useEffect(() => {import("../src/app").then(({run}) => run("next-webpack"))}, [])
    return <pre id="result"/>
}
