import { HttpResponse, http } from "msw"
import { apiUrl } from "./utils"

const BUILTIN = [
  "https://player.vimeo.com",
  "https://scratch.mit.edu",
  "https://turbowarp.org",
  "https://www.desmos.com",
  "https://www.geogebra.org",
  "https://www.youtube-nocookie.com",
]

let custom = [{ origin: "https://phet.colorado.edu", label: "PhET" }]

function list() {
  return [
    ...BUILTIN.map((origin) => ({ origin, label: "", builtin: true })),
    ...custom.map((c) => ({ ...c, builtin: false })),
  ]
}

/** Approved embed origins (`/v1/lms/embed-origins`): the built-in providers plus what an admin saved. */
export const lmsEmbedOriginsHandlers = [
  http.get(apiUrl("/v1/lms/embed-origins"), () => HttpResponse.json(list())),
  http.put(apiUrl("/v1/lms/embed-origins"), async ({ request }) => {
    const body = (await request.json()) as { origins: { origin: string; label?: string }[] }
    custom = body.origins.map((o) => ({ origin: o.origin, label: o.label ?? "" }))
    return HttpResponse.json(list())
  }),
]
