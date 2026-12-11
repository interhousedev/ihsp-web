// Own achievements — any signed-in user.

import { api } from "../client"
import { queryOptions, type RequestOptions } from "../query"
import type { StudentAchievementsResponse } from "../types/sp-achievements"

/** GET /v1/sp/me/achievements — courses with progress, LMS badges, certificates and counts. */
export function getSpMyAchievements(opts?: RequestOptions): Promise<StudentAchievementsResponse> {
  return api.get<StudentAchievementsResponse>("/v1/sp/me/achievements", opts)
}
export const getSpMyAchievementsQuery = () =>
  queryOptions({
    queryKey: ["sp", "me", "achievements"] as const,
    queryFn: ({ signal }) => getSpMyAchievements({ signal }),
  })
