"use client"

import { useSession } from "@ihsp/auth"
import {
  getLmsCourseLandingQuery,
  getLmsCourseQuery,
  getLmsCoursesQuery,
  getLmsCourseStepQuery,
  getPublicLmsCourseLandingQuery,
  getPublicLmsCourseQuery,
  getPublicLmsCoursesQuery,
  getPublicLmsCourseStepQuery,
} from "@ihsp/api"
import { useSyncExternalStore } from "react"

/** Nobody is signed in (the session is known and empty): the pages read the public endpoints and hide personal parts. */
export function useGuest(): boolean {
  return useSession().status === "anonymous"
}

/** The query options of each read, by who looks: a guest reads the public endpoints, a signed-in user the personal ones. */
export const reads = {
  courses: (guest: boolean, query: string) =>
    guest ? getPublicLmsCoursesQuery(query ? { query } : undefined) : getLmsCoursesQuery(query ? { query } : undefined),
  course: (guest: boolean, ref: string, lang?: string) =>
    guest ? getPublicLmsCourseQuery(ref, lang) : getLmsCourseQuery(ref, lang),
  landing: (guest: boolean, slug: string, preview = false, lang?: string) =>
    guest ? getPublicLmsCourseLandingQuery(slug, lang) : getLmsCourseLandingQuery(slug, preview, lang),
  step: (guest: boolean, courseId: string, stepId: string, lang?: string) =>
    guest ? getPublicLmsCourseStepQuery(courseId, stepId, lang) : getLmsCourseStepQuery(courseId, stepId, lang),
}

const GUEST_KEY = "ihsp.lms.guest"
const listeners = new Set<() => void>()

function readChosen(): boolean {
  try {
    return window.localStorage.getItem(GUEST_KEY) === "1"
  } catch {
    return false
  }
}

/** The visitor chose "Continue as a guest" on this device: progress is kept in this browser only. */
export function useGuestChosen(): boolean {
  return useSyncExternalStore(
    (notify) => {
      listeners.add(notify)
      return () => void listeners.delete(notify)
    },
    readChosen,
    () => false,
  )
}

export function chooseGuest(): void {
  try {
    window.localStorage.setItem(GUEST_KEY, "1")
  } catch {
    // Storage is blocked: the guest still browses, only the remembered choice is lost.
  }
  listeners.forEach((notify) => notify())
}
