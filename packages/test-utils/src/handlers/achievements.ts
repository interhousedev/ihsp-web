import { HttpResponse, http } from "msw"
import { apiUrl } from "./utils"

/** `GET /v1/sp/me/achievements`: a student with nothing earned yet. */
export const achievementsHandlers = [
  http.get(apiUrl("/v1/sp/me/achievements"), () =>
    HttpResponse.json({
      courses: [],
      badges: [],
      certificates: [],
      stats: { courses_enrolled: 0, courses_completed: 0, badges: 0, certificates: 0 },
    }),
  ),
]
