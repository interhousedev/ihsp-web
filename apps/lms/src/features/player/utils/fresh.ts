import { api, getLmsCourseStep, keys, seg, type CoursePage, type StepView } from "@ihsp/api"
import type { QueryClient } from "@tanstack/react-query"

/**
 * Learning GETs are served with `Cache-Control: private, max-age=60`, so a plain refetch right after a submit would
 * show the old `attempts_left`, `best` and progress. `cache: "no-cache"` revalidates against the server instead.
 */
export function getStepFresh(courseId: string, stepId: string, signal?: AbortSignal, lang?: string): Promise<StepView> {
  return getLmsCourseStep(courseId, stepId, { cache: "no-cache", signal, lang })
}

/** The cached copies of a step: the plain key and one per course language (`[...step, lang]`), not its video keys. */
function cachedStepLangs(queryClient: QueryClient, courseId: string, stepId: string): (string | undefined)[] {
  const base = keys.lms.step(courseId, stepId)
  const langs = queryClient
    .getQueryCache()
    .findAll({ queryKey: base })
    .map(({ queryKey }) => queryKey)
    .filter((key) => key.length === base.length + 1 && typeof key[base.length] === "string")
    .map((key) => key[base.length] as string)
  return [undefined, ...langs]
}

export function getCourseFresh(slug: string, signal?: AbortSignal): Promise<CoursePage> {
  return api.get<CoursePage>(`/v1/lms/courses/${seg(slug)}`, { cache: "no-cache", signal })
}

/**
 * After a submit or a "viewed" mark: loads the step (every cached language copy, which is what the player reads) and
 * the course page again past the HTTP cache and puts them into the query cache; the course list refetches normally.
 */
export async function refreshProgress(
  queryClient: QueryClient,
  { courseId, stepId, slug, step = true }: { courseId: string; stepId: string; slug: string | null; step?: boolean },
): Promise<void> {
  const tasks: Promise<unknown>[] = [queryClient.invalidateQueries({ queryKey: keys.lms.myCourses() })]
  if (step) {
    for (const lang of cachedStepLangs(queryClient, courseId, stepId)) {
      tasks.push(
        queryClient.fetchQuery({
          queryKey: lang ? [...keys.lms.step(courseId, stepId), lang] : keys.lms.step(courseId, stepId),
          queryFn: ({ signal }) => getStepFresh(courseId, stepId, signal, lang),
          staleTime: 0,
        }),
      )
    }
  }
  if (slug) {
    tasks.push(
      queryClient.fetchQuery({
        queryKey: keys.lms.course(slug),
        queryFn: ({ signal }) => getCourseFresh(slug, signal),
        staleTime: 0,
      }),
    )
  }
  await Promise.allSettled(tasks)
}
