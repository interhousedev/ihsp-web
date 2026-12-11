import { HttpResponse, http } from "msw"
import { apiUrl } from "./utils"

/** `GET /v1/sp/me/achievements` and the admission reads of the my.iht dashboard widgets: nothing yet. */
export const achievementsHandlers = [
  http.get(apiUrl("/v1/sp/me/achievements"), () =>
    HttpResponse.json({
      courses: [],
      badges: [],
      certificates: [],
      stats: { courses_enrolled: 0, courses_completed: 0, badges: 0, certificates: 0 },
    }),
  ),
  http.get(apiUrl("/v1/admission/opportunities"), () => HttpResponse.json({ items: [], page: 1, size: 0 })),
  http.get(apiUrl("/v1/admission/calendar"), () => HttpResponse.json({ items: [], sources: [] })),
]
