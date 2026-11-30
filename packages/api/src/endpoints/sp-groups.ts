// The lyceum groups directory (sp) and the curator's visibility switch.

import { api } from "../client"
import { queryOptions, seg, type RequestOptions } from "../query"
import type { NoContent } from "../types/common"
import type { SpGroupDetail, SpGroupItem } from "../types/sp-groups"

export const spGroupsKey = () => ["sp", "groups"] as const

/** GET /v1/sp/groups — any signed-in user, sorted naturally by name. */
export function getSpGroups(opts?: RequestOptions): Promise<SpGroupItem[]> {
  return api.get<SpGroupItem[]>("/v1/sp/groups", opts)
}
export const getSpGroupsQuery = () =>
  queryOptions({ queryKey: spGroupsKey(), queryFn: ({ signal }) => getSpGroups({ signal }) })

/** GET /v1/sp/groups/{id} — `students` is null when hidden from the viewer. */
export function getSpGroup(id: string, opts?: RequestOptions): Promise<SpGroupDetail> {
  return api.get<SpGroupDetail>(`/v1/sp/groups/${seg(id)}`, opts)
}
export const getSpGroupQuery = (id: string) =>
  queryOptions({ queryKey: [...spGroupsKey(), id] as const, queryFn: ({ signal }) => getSpGroup(id, { signal }) })

/** PUT /v1/sp/groups/{id}/visibility — the group's curator hides or shows the student list; 204. */
export function putSpGroupVisibility(id: string, studentsHidden: boolean, opts?: RequestOptions): Promise<NoContent> {
  return api.put<NoContent>(`/v1/sp/groups/${seg(id)}/visibility`, { students_hidden: studentsHidden }, opts)
}
