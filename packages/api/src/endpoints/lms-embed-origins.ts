// LMS — origins a lesson may frame (`<iframe>` in text blocks, embed HTML blocks).

import { api } from "../client"
import type { components } from "../generated/openapi"
import { queryOptions, type RequestOptions } from "../query"

export type EmbedOrigin = components["schemas"]["EmbedOriginResponse"]
export type EmbedOriginItem = components["schemas"]["EmbedOriginItem"]
export type EmbedOriginsBody = components["schemas"]["EmbedOriginsBody"]

export const embedOriginKeys = { list: () => ["lms", "embed-origins"] as const }

/** GET /v1/lms/embed-origins — anyone signed in; built-in origins first, then the ones administrators added. */
export function getEmbedOrigins(opts?: RequestOptions): Promise<EmbedOrigin[]> {
  return api.get<EmbedOrigin[]>("/v1/lms/embed-origins", opts)
}

/** PUT /v1/lms/embed-origins — admin, lms_admin, su; replaces the added origins and returns the whole list. */
export function putEmbedOrigins(body: EmbedOriginsBody, opts?: RequestOptions): Promise<EmbedOrigin[]> {
  return api.put<EmbedOrigin[]>("/v1/lms/embed-origins", body, opts)
}

export const getEmbedOriginsQuery = () =>
  queryOptions({
    queryKey: embedOriginKeys.list(),
    queryFn: ({ signal }) => getEmbedOrigins({ signal }),
    staleTime: 5 * 60_000,
  })
