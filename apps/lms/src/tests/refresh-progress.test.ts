import { describe, expect, it } from "bun:test"
import { keys, type StepView } from "@ihsp/api"
import { apiUrl, server } from "@ihsp/test-utils"
import { QueryClient } from "@tanstack/react-query"
import { http, HttpResponse } from "msw"
import { refreshProgress } from "../features/player/utils/fresh"

const COURSE = "c1"
const STEP = "s1"

function step(passed: boolean): StepView {
  return { step_id: STEP, blocks: [{ id: "iv", type: "interactive_video", passed }] } as unknown as StepView
}

describe("refreshProgress", () => {
  it("refreshes the language copy of the step the player reads, keeping its language", async () => {
    const langs: (string | null)[] = []
    server.use(
      http.get(apiUrl(`/v1/lms/courses/${COURSE}/steps/${STEP}`), ({ request }) => {
        langs.push(new URL(request.url).searchParams.get("lang"))
        return HttpResponse.json(step(true))
      }),
    )
    const client = new QueryClient()
    const shown = [...keys.lms.step(COURSE, STEP), "ru"]
    client.setQueryData(shown, step(false))
    client.setQueryData([...keys.lms.step(COURSE, STEP), "video", "iv"], { url: "v" })

    await refreshProgress(client, { courseId: COURSE, stepId: STEP, slug: null })

    expect(client.getQueryData<StepView>(shown)?.blocks[0]?.passed).toBe(true)
    expect(langs.sort()).toEqual([null, "ru"].sort())
    expect(client.getQueryData([...keys.lms.step(COURSE, STEP), "video", "iv"])).toEqual({ url: "v" })
  })
})
