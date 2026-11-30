import { HttpResponse, http } from "msw"
import { spGroupDetail, spGroups } from "../fixtures/sp-groups"
import { apiUrl } from "./utils"

/** The lyceum groups directory and the curator's visibility switch. */
export const spGroupsHandlers = [
  http.get(apiUrl("/v1/sp/groups"), () => HttpResponse.json(spGroups)),
  http.get(apiUrl("/v1/sp/groups/:id"), ({ params }) => {
    const found = spGroups.find((group) => group.id === params.id)
    if (!found) return HttpResponse.json({ type: "about:blank", status: 404, title: "Not found" }, { status: 404 })
    return HttpResponse.json(found.id === spGroupDetail.id ? spGroupDetail : { ...found, students: null })
  }),
  http.put(apiUrl("/v1/sp/groups/:id/visibility"), () => new HttpResponse(null, { status: 204 })),
]
