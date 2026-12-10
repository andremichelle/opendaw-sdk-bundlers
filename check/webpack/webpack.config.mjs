import HtmlWebpackPlugin from "html-webpack-plugin"
import {OpenDAWWebpackPlugin} from "@opendaw/studio-sdk/webpack"

export default {
    entry: "./src/main.ts",
    output: {path: new URL("./dist", import.meta.url).pathname, filename: "main.[contenthash].js", clean: true},
    resolve: {extensions: [".ts", ".js"]},
    module: {rules: [{test: /\.ts$/, loader: "ts-loader", options: {transpileOnly: true}}]},
    plugins: [new HtmlWebpackPlugin({template: "./index.html"}), new OpenDAWWebpackPlugin()],
    devServer: {},
    performance: {hints: false}
}
