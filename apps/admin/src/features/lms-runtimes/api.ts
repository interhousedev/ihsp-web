import { api, queryOptions } from "@ihsp/api"

// Typed adapter for `/v1/admin/lms/runtimes*`: the admin routes have no function in `@ihsp/api` yet.

export type RuntimeStatus = "pending" | "downloading" | "ready" | "failed"

export type RuntimeAsset = {
  id: string
  runtime: string
  version: string
  kind: string
  source_url: string
  entry: string
  status: RuntimeStatus
  bytes_done: number
  bytes_total: number | null
  size: number | null
  file_count: number
  sha256: string | null
  error: string | null
  active: boolean
}

export type RuntimeSuggestion = { runtime: string; version: string; source_url: string; entry: string; note: string }

export type RuntimeList = { items: RuntimeAsset[]; runtimes: string[]; suggestions: RuntimeSuggestion[] }

export type RuntimeBody = { runtime: string; version: string; source_url: string; entry: string }

export const runtimeKeys = { list: () => ["admin", "lms", "runtimes"] as const }

export const isBusy = (item: Pick<RuntimeAsset, "status">) => item.status === "pending" || item.status === "downloading"

export const getRuntimesQuery = () =>
  queryOptions({
    queryKey: runtimeKeys.list(),
    queryFn: ({ signal }) => api.get<RuntimeList>("/v1/admin/lms/runtimes", { signal }),
  })

export const saveRuntime = (body: RuntimeBody) => api.put<RuntimeAsset>("/v1/admin/lms/runtimes", body)
export const retryRuntime = (id: string) => api.post<RuntimeAsset>(`/v1/admin/lms/runtimes/${id}/retry`)
export const activateRuntime = (id: string) => api.post<RuntimeAsset>(`/v1/admin/lms/runtimes/${id}/activate`)
