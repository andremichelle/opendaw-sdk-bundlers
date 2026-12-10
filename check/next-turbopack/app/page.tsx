"use client"
import {useEffect} from "react"

export default function Page() {
    useEffect(() => {import("../src/app").then(({run}) => run("next-turbopack"))}, [])
    return <pre id="result"/>
}
