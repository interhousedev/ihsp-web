/** Whole-block translation variants in the step translation panel. */
import { describe, expect, it, setDefaultTimeout } from "bun:test"
import { ids, server } from "@ihsp/test-utils"
import { screen, waitFor, within } from "@testing-library/react"
import { http, HttpResponse } from "msw"
import { TranslationPanel } from "../features/step-editor/components/translation-panel"
import { newTestBlock } from "../features/step-editor/utils/content-ops"
import { authorSession, readBody, renderLms } from "./helpers"

setDefaultTimeout(60_000)

const stepId = "00000000-0000-7000-8000-0000000000a1"
const textId = "00000000-0000-7000-8000-0000000000b1"
const testId = "00000000-0000-7000-8000-0000000000b2"
const textSource = { id: textId, type: "text", html: "<p>Hello</p>" }
const testSource = { ...newTestBlock(), id: testId }
const missing = {
  block_id: textId,
  block_type: "text",
  lang: "uz",
  source: textSource,
  block: null,
  status: "missing",
  review: null,
  origin: null,
}
const stale = {
  block_id: testId,
  block_type: "test",
  lang: "uz",
  source: testSource,
  block: { ...testSource },
  status: "stale",
  review: "draft",
  origin: "ai",
}
const variants = { step_id: stepId, source_lang: "en", lang: "uz", blocks: [missing, stale] }
const field = (path: string) => ({
  entity_kind: "step",
  entity_id: stepId,
  field_path: path,
  source: `Source ${path}`,
  text: null,
  status: "missing",
  review: null,
  origin: null,
})
const translations = {
  source_lang: "en",
  languages: ["en", "uz"],
  fields: [field(`b:${textId}/html`), field(`b:${testId}/questions/0/text`)],
}
const base = "*/v1/lms/courses/:id/steps/:step/block-variants"

function serve() {
  server.use(
    http.get("*/v1/lms/courses/:id/translations", () => HttpResponse.json(translations)),
    http.get(base, ({ request }) => {
      expect(new URL(request.url).searchParams.get("lang")).toBe("uz")
      return HttpResponse.json(variants)
    }),
  )
}

const render = () =>
  renderLms(<TranslationPanel courseId={ids.course} stepId={stepId} lang="uz" canEdit />, { session: authorSession })

describe("block variants", () => {
  it("shows statuses and hides the fields of blocks with a variant", async () => {
    serve()
    render()
    const rows = await screen.findAllByTestId("block-variant")
    expect(rows).toHaveLength(2)
    expect(within(rows[0]!).getByText("No whole-block translation")).toBeInTheDocument()
    expect(within(rows[1]!).getByText("Source changed")).toBeInTheDocument()
    expect(within(rows[1]!).getByTestId("block-variant-graded-note")).toBeInTheDocument()
    await waitFor(() => expect(screen.getAllByTestId("translation-field")).toHaveLength(1))
    expect(screen.getByText(`Source b:${textId}/html`)).toBeInTheDocument()
    expect(screen.queryByText(`Source b:${testId}/questions/0/text`)).toBeNull()
  })

  it("copies the source into the editor and saves it with PUT", async () => {
    let body: { block?: Record<string, unknown> } | null = null
    let path = ""
    serve()
    server.use(
      http.put(`${base}/:block/:lang`, async ({ request, params }) => {
        body = await readBody(request)
        path = `${params.block}/${params.lang}`
        return HttpResponse.json({
          ...missing,
          block: body?.block,
          status: "current",
          review: "reviewed",
          origin: "human",
        })
      }),
    )
    const { user } = render()
    const [row] = await screen.findAllByTestId("block-variant")
    await user.click(within(row!).getByRole("button", { name: "Translate whole block" }))
    await user.click(within(row!).getByRole("button", { name: "Save" }))
    await waitFor(() => expect(body).not.toBeNull())
    expect(path).toBe(`${textId}/uz`)
    expect(body!.block).toEqual(textSource)
    await waitFor(() => expect(within(row!).getByText("Up to date")).toBeInTheDocument())
  })

  it("marks a variant reviewed and deletes it", async () => {
    let reviewed = false
    let deleted = false
    serve()
    server.use(
      http.post(`${base}/:block/:lang/review`, () => {
        reviewed = true
        return HttpResponse.json({ ...stale, status: "current", review: "reviewed" })
      }),
      http.delete(`${base}/:block/:lang`, ({ params }) => {
        deleted = params.block === testId
        return new HttpResponse(null, { status: 204 })
      }),
    )
    const { user } = render()
    const rows = await screen.findAllByTestId("block-variant")
    const row = rows[1]!
    await user.click(within(row).getByRole("button", { name: "Mark reviewed" }))
    await waitFor(() => expect(reviewed).toBe(true))
    await waitFor(() => expect(within(row).queryByText("Source changed")).toBeNull())
    await user.click(within(row).getByRole("button", { name: "Delete translation" }))
    const dialog = await screen.findByRole("alertdialog")
    await user.click(within(dialog).getByRole("button", { name: "Delete translation" }))
    await waitFor(() => expect(deleted).toBe(true))
    await waitFor(() => expect(within(row).getByText("No whole-block translation")).toBeInTheDocument())
    await waitFor(() => expect(screen.getAllByTestId("translation-field")).toHaveLength(2))
  })
})
