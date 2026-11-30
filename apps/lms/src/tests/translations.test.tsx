/** Course translations: the step translation panel and the learner's content language. */
import { beforeEach, describe, expect, it, setDefaultTimeout } from "bun:test"
import { ids, server } from "@ihsp/test-utils"
import { useQuery } from "@tanstack/react-query"
import { screen, waitFor, within } from "@testing-library/react"
import { http, HttpResponse } from "msw"
import { LanguageSwitch } from "../features/player/components/language-switch"
import { useCourseLang } from "../features/player/hooks/use-course-lang"
import { reads } from "../features/shared/hooks/use-guest"
import { TranslationPanel } from "../features/step-editor/components/translation-panel"
import { filterFields } from "../features/step-editor/utils/translation-fields"
import { authorSession, readBody, renderLms } from "./helpers"

setDefaultTimeout(60_000)
beforeEach(() => window.localStorage.clear())

const stepId = "00000000-0000-7000-8000-0000000000a1"
const field = (path: string, over: Record<string, unknown> = {}) => ({
  entity_kind: "step",
  entity_id: stepId,
  field_path: path,
  source: `Source ${path}`,
  text: null,
  status: "missing",
  review: null,
  origin: null,
  ...over,
})
const fields = [
  field("title", { text: "Sarlavha", status: "current", review: "reviewed", origin: "human" }),
  field("blocks.0.text", { text: "Eski matn", status: "stale", review: "draft", origin: "ai" }),
  field("blocks.1.text"),
]
const view = { source_lang: "en", languages: ["en", "uz"], fields }

describe("translation panel", () => {
  it("shows stale and missing fields and filters them", async () => {
    server.use(http.get("*/v1/lms/courses/:id/translations", () => HttpResponse.json(view)))
    const { user } = renderLms(<TranslationPanel courseId={ids.course} stepId={stepId} lang="uz" canEdit />, {
      session: authorSession,
    })
    const rows = await screen.findAllByTestId("translation-field")
    expect(rows).toHaveLength(3)
    expect(within(rows[1]!).getByText("Source changed")).toBeInTheDocument()
    expect(within(rows[2]!).getByText("Missing")).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Stale" }))
    expect(screen.getAllByTestId("translation-field")).toHaveLength(1)
    expect(filterFields(fields as never, "missing")).toHaveLength(1)
  })

  it("saves an edit with PUT", async () => {
    let body: { lang?: string; items?: Record<string, string>[] } | null = null
    server.use(
      http.get("*/v1/lms/courses/:id/translations", () => HttpResponse.json(view)),
      http.put("*/v1/lms/courses/:id/translations", async ({ request }) => {
        body = await readBody(request)
        return HttpResponse.json({
          ...view,
          fields: [field("blocks.1.text", { text: "Yangi", status: "current", review: "reviewed", origin: "human" })],
        })
      }),
    )
    const { user } = renderLms(<TranslationPanel courseId={ids.course} stepId={stepId} lang="uz" canEdit />, {
      session: authorSession,
    })
    const rows = await screen.findAllByTestId("translation-field")
    const row = rows[2]!
    await user.type(within(row).getByRole("textbox"), "Yangi")
    await user.click(within(row).getByRole("button", { name: "Save translation" }))
    await waitFor(() => expect(body).not.toBeNull())
    expect(body!.lang).toBe("uz")
    expect(body!.items).toEqual([
      { entity_kind: "step", entity_id: stepId, field_path: "blocks.1.text", text: "Yangi" },
    ])
    expect(await within(row).findByText("Reviewed")).toBeInTheDocument()
  })

  it("marks a draft reviewed with POST", async () => {
    let body: unknown = null
    server.use(
      http.get("*/v1/lms/courses/:id/translations", () => HttpResponse.json(view)),
      http.post("*/v1/lms/courses/:id/translations/review", async ({ request }) => {
        body = await readBody(request)
        return HttpResponse.json({
          ...view,
          fields: [field("blocks.0.text", { text: "Eski matn", status: "current", review: "reviewed", origin: "ai" })],
        })
      }),
    )
    const { user } = renderLms(<TranslationPanel courseId={ids.course} stepId={stepId} lang="uz" canEdit />, {
      session: authorSession,
    })
    const row = (await screen.findAllByTestId("translation-field"))[1]!
    await user.click(within(row).getByRole("button", { name: "Mark reviewed" }))
    await waitFor(() =>
      expect(body).toEqual({
        lang: "uz",
        items: [{ entity_kind: "step", entity_id: stepId, field_path: "blocks.0.text" }],
      }),
    )
    expect(await within(row).findByText("Reviewed")).toBeInTheDocument()
  })

  it("starts an AI draft with POST", async () => {
    let body: unknown = null
    server.use(
      http.get("*/v1/lms/courses/:id/translations", () => HttpResponse.json(view)),
      http.post("*/v1/lms/courses/:id/translations/ai-draft", async ({ request }) => {
        body = await readBody(request)
        return HttpResponse.json({ job_id: "job-1" }, { status: 202 })
      }),
    )
    const { user } = renderLms(
      <TranslationPanel courseId={ids.course} stepId={stepId} lang="uz" canEdit pollMs={20} />,
      { session: authorSession },
    )
    await user.click(await screen.findByRole("button", { name: "Draft with AI" }))
    await waitFor(() => expect(body).toEqual({ lang: "uz", step_id: stepId }))
  })
})

function Harness() {
  const { lang, setLang } = useCourseLang(ids.course)
  const step = useQuery(reads.step(false, ids.course, stepId, lang))
  return (
    <>
      <LanguageSwitch languages={["en", "uz"]} source="en" value={lang} onChange={setLang} />
      <span data-testid="state">{step.isSuccess ? "loaded" : "loading"}</span>
    </>
  )
}

describe("learner language switch", () => {
  it("adds ?lang= to the step fetch and remembers the choice", async () => {
    const seen: (string | null)[] = []
    server.use(
      http.get("*/v1/lms/courses/:id/steps/:step", ({ request }) => {
        seen.push(new URL(request.url).searchParams.get("lang"))
        return HttpResponse.json({ step_id: stepId, blocks: [] })
      }),
    )
    const { user } = renderLms(<Harness />, { session: authorSession })
    await waitFor(() => expect(seen).toContain(null))
    await user.click(screen.getByRole("button", { name: "Content language: English" }))
    await user.click(await screen.findByRole("menuitem", { name: /Oʻzbekcha/ }))
    await waitFor(() => expect(seen).toContain("uz"))
    expect(window.localStorage.getItem(`lms:lang:${ids.course}`)).toBe("uz")
  })
})
