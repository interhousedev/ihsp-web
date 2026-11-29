"use client"

import { useCallback, useEffect, useState } from "react"

const key = (courseId: string) => `lms:lang:${courseId}`

/**
 * The content language a learner picked for one course, kept in `localStorage`. `undefined` is the source language
 * (no `?lang=` is sent). Attempts and progress belong to the stable ids, so switching never loses them.
 */
export function useCourseLang(courseId: string): {
  lang: string | undefined
  setLang: (next: string | undefined) => void
} {
  const [lang, setState] = useState<string | undefined>(undefined)
  useEffect(() => {
    try {
      setState(window.localStorage.getItem(key(courseId)) || undefined)
    } catch {
      setState(undefined)
    }
  }, [courseId])
  const setLang = useCallback(
    (next: string | undefined) => {
      setState(next)
      try {
        if (next) window.localStorage.setItem(key(courseId), next)
        else window.localStorage.removeItem(key(courseId))
      } catch {
        // Storage is blocked: the choice lasts until the page closes.
      }
    },
    [courseId],
  )
  return { lang, setLang }
}
