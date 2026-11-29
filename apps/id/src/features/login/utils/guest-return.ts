import { getConfig } from "@ihsp/config"

/**
 * The `return_to` of the login page when it names a public course page of the LMS (`<LMS_URL>/course/...`): the
 * "Continue as a guest" button may open it. Foreign hosts, other LMS pages and non-http(s) URLs give `null`.
 */
export function guestReturnTarget(value: string | null): string | null {
  if (!value) return null
  let target: URL
  let lms: URL
  try {
    lms = new URL(getConfig().LMS_URL)
    target = new URL(value, lms)
  } catch {
    return null
  }
  if (target.origin !== lms.origin || (target.protocol !== "http:" && target.protocol !== "https:")) return null
  if (target.pathname !== "/course" && !target.pathname.startsWith("/course/")) return null
  return target.toString()
}
