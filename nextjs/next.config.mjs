import {withOpenDAW} from "@opendaw/studio-sdk/next"

// withOpenDAW copies the SDK's runtime files into public/opendaw and adds the cross-origin isolation headers
export default withOpenDAW({})
