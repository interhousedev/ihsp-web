import { ApiError } from "@ihsp/api"

/** Admission answers 403 or 404 to a student who is not an applicant; its widgets then render nothing. */
export function isNotApplicant(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 403 || error.status === 404)
}

/** TanStack `retry` for the admission widgets: a non-applicant is final, anything else retries once. */
export function retryAdmission(failureCount: number, error: unknown): boolean {
  return failureCount < 1 && !isNotApplicant(error)
}
