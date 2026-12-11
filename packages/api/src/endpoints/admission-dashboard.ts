// Admission reads the student dashboard shows: the opportunity catalogue and the deadline calendar.

import { api } from "../client"
import { queryOptions, type RequestOptions } from "../query"
import type { AdmissionOpportunityList } from "../types/admission"
import type { components } from "../generated/openapi"

/** One dated line of the admission calendar (`GET /v1/admission/calendar`). */
export type AdmissionCalendarEntry = components["schemas"]["CalendarEntryOut"]

/** `GET /v1/admission/calendar` body: the entries and the sources that fed them. */
export type AdmissionCalendarResponse = components["schemas"]["CalendarOut"]

/** GET /v1/admission/opportunities — the catalogue, nearest deadline first; 403 or 404 for a non-applicant. */
export function getAdmissionOpportunities(
  params?: { sort?: "deadline"; limit?: number },
  opts?: RequestOptions,
): Promise<AdmissionOpportunityList> {
  return api.get<AdmissionOpportunityList>("/v1/admission/opportunities", { ...opts, query: params })
}
export const getAdmissionOpportunitiesQuery = (params?: { sort?: "deadline"; limit?: number }) =>
  queryOptions({
    queryKey: ["admission", "opportunities", "dashboard", params ?? {}] as const,
    queryFn: ({ signal }) => getAdmissionOpportunities(params, { signal }),
  })

/** GET /v1/admission/calendar — dated entries between two days (`YYYY-MM-DD`); 403 or 404 for a non-applicant. */
export function getAdmissionCalendar(
  range: { from: string; to: string },
  locale: string,
  opts?: RequestOptions,
): Promise<AdmissionCalendarResponse> {
  return api.get<AdmissionCalendarResponse>("/v1/admission/calendar", {
    ...opts,
    query: range,
    headers: { "Accept-Language": locale },
  })
}
export const getAdmissionCalendarQuery = (range: { from: string; to: string }, locale: string) =>
  queryOptions({
    queryKey: ["admission", "calendar", range.from, range.to, locale] as const,
    queryFn: ({ signal }) => getAdmissionCalendar(range, locale, { signal }),
  })
