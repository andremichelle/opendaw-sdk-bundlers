// the engine needs a cross-origin isolated page, Parcel's dev server takes extra headers from here
module.exports = app => app.use((request, response, next) => {
    response.setHeader("Cross-Origin-Opener-Policy", "same-origin")
    response.setHeader("Cross-Origin-Embedder-Policy", "require-corp")
    next()
})
